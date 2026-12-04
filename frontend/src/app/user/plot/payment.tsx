import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CreditCard, Lock, ShieldCheck } from 'lucide-react-native';
import paymentLoadingAnim from '@/assets/animations/payment_loading.json';
import paymentSuccessAnim from '@/assets/animations/payment_success.json';
import paymentPendingAnim from '@/assets/animations/payment_pending.json';
import paymentFailedAnim from '@/assets/animations/payment_failed.json';
import {
  Booking,
  EnrichedPlot,
  PaymentMode,
  PaymentWithGateway,
  SavedPaymentMethod,
} from '@/types';
import { propertyService } from '@/services/propertyService';
import { bookingService } from '@/services/bookingService';
import { showAlert } from '@/utils/alert';
import {
  calculateMonthlyEmi,
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
} from '@/utils/format';
import { LottieBox } from '@/components/common/LottieBox';
import { SavedPaymentsModal } from '@/components/common/SavedPaymentsModal';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

type MethodType = 'upi' | 'card' | 'netbanking' | 'bank';
type FlowPhase = 'select' | 'processing' | 'success' | 'pending' | 'failed';

const BANK_OPTIONS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'Axis Bank',
];

export default function PlotPaymentScreen() {
  const { plotId, units, paymentMode: modeParam, emiMonths: emiParam } =
    useLocalSearchParams<{
      plotId: string;
      units: string;
      paymentMode?: string;
      emiMonths?: string;
    }>();

  const paymentMode: PaymentMode = modeParam === 'emi' ? 'emi' : 'full';
  const emiMonths = Math.max(6, Number(emiParam) || 12);
  const fractionUnits = Math.max(1, Number(units) || 1);

  const [plot, setPlot] = useState<EnrichedPlot | null>(null);
  const [loading, setLoading] = useState(true);
  const [savedMethods, setSavedMethods] = useState<SavedPaymentMethod[]>([]);
  const [manageSavedOpen, setManageSavedOpen] = useState(false);

  // Selected method state
  const [selectedSavedId, setSelectedSavedId] = useState<number | null>(null);
  const [savedCardCvv, setSavedCardCvv] = useState('');
  const [activeType, setActiveType] = useState<MethodType | null>('upi');
  const [saveMethod, setSaveMethod] = useState(true);
  const [autoPayEnabled, setAutoPayEnabled] = useState(false);

  // Method-specific inputs
  const [upiId, setUpiId] = useState('');
  const [netBank, setNetBank] = useState(BANK_OPTIONS[0]);
  const [bankRef, setBankRef] = useState('');

  // Add New Card Modal
  const [addCardOpen, setAddCardOpen] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [pendingNewCard, setPendingNewCard] = useState<{
    last4: string;
    expiry: string;
  } | null>(null);

  // Processing & Outcome
  const [phase, setPhase] = useState<FlowPhase>('select');
  const [processingMsg, setProcessingMsg] = useState(
    'Creating booking reservation...'
  );
  const [gatewayNotice, setGatewayNotice] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [createdPayment, setCreatedPayment] =
    useState<PaymentWithGateway | null>(null);
  const [chosenLabel, setChosenLabel] = useState('UPI');

  const loadInitial = useCallback(async () => {
    if (!plotId) return;
    try {
      const [plotData, saved] = await Promise.all([
        propertyService.getEnrichedPlotById(plotId),
        bookingService.getSavedPaymentMethods().catch(() => []),
      ]);
      setPlot(plotData);
      setSavedMethods(saved);
      if (saved.length > 0) {
        setSelectedSavedId(saved[0].id);
        setActiveType(null);
      }
    } finally {
      setLoading(false);
    }
  }, [plotId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  if (loading || !plot) {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4]">
        <ActivityIndicator size="large" color="#15382f" />
      </View>
    );
  }

  const sharePct = calculateSharePercentage(
    fractionUnits,
    plot.total_fraction_units
  );
  const ownedArea = calculateOwnedArea(
    plot.area_sqft,
    fractionUnits,
    plot.total_fraction_units
  );
  const payableAmount =
    (Number(plot.total_price) / Math.max(plot.total_fraction_units, 1)) *
    fractionUnits;
  const emiDetails = calculateMonthlyEmi(payableAmount, emiMonths);
  const dueNowAmount =
    paymentMode === 'emi' ? emiDetails.monthlyEmi : payableAmount;

  const buildSavePayload = () => {
    if (selectedSavedId || !saveMethod || !activeType) return undefined;
    if (activeType === 'upi') {
      const clean = upiId.trim();
      if (!clean) return undefined;
      return {
        method_type: 'upi' as const,
        title: 'Saved UPI ID',
        badge: 'UPI',
        label: clean,
      };
    }
    if (activeType === 'card' && pendingNewCard) {
      return {
        method_type: 'card' as const,
        title: 'Saved Card',
        badge: 'CARD',
        label: `Card ending in ...${pendingNewCard.last4}`,
        expiry: pendingNewCard.expiry,
      };
    }
    if (activeType === 'netbanking') {
      return {
        method_type: 'netbanking' as const,
        title: 'Saved Net Banking',
        badge: 'BANK',
        label: netBank,
        bank_name: netBank,
      };
    }
    return undefined;
  };

  const resolveSelectedLabel = (): {
    methodKey: string;
    display: string;
  } | null => {
    if (selectedSavedId) {
      const sm = savedMethods.find((m) => m.id === selectedSavedId);
      if (!sm) return null;
      if (sm.method_type === 'card' && savedCardCvv.trim().length < 3) {
        showAlert('CVV Required', 'Please enter the CVV for your saved card.');
        return null;
      }
      return { methodKey: sm.method_type, display: `${sm.title} (${sm.label})` };
    }
    if (!activeType) {
      showAlert('Select Payment Method', 'Please select a payment method.');
      return null;
    }
    if (activeType === 'upi') {
      if (!upiId.trim()) {
        showAlert('UPI ID Required', 'Please enter your UPI ID.');
        return null;
      }
      return { methodKey: 'upi', display: `UPI (${upiId.trim()})` };
    }
    if (activeType === 'card') {
      if (!pendingNewCard) {
        showAlert('Card Required', 'Please click "+ Add New Card" to enter your card details.');
        return null;
      }
      return {
        methodKey: 'card',
        display: `Card (•••• ${pendingNewCard.last4})`,
      };
    }
    if (activeType === 'netbanking') {
      return { methodKey: 'netbanking', display: `Net Banking (${netBank})` };
    }
    if (!bankRef.trim()) {
      showAlert('Reference Required', 'Please enter your UTR / Reference number.');
      return null;
    }
    return {
      methodKey: 'bank_transfer',
      display: `Bank Transfer (${bankRef.trim()})`,
    };
  };

  const handlePayNow = async () => {
    const selected = resolveSelectedLabel();
    if (!selected) return;

    setChosenLabel(selected.display);
    setPhase('processing');
    setProcessingMsg('Creating booking reservation...');

    try {
      const booking = await bookingService.createBooking(plot.id, fractionUnits);
      setCreatedBooking(booking);

      setProcessingMsg(`Connecting via ${selected.display}...`);
      const savedMethodPayload = buildSavePayload();
      const paymentRes = await bookingService.createPayment(booking.id, {
        payment_method: selected.methodKey,
        payment_mode: paymentMode,
        emi_months: paymentMode === 'emi' ? emiMonths : undefined,
        autopay_enabled: paymentMode === 'emi' ? autoPayEnabled : false,
        saved_method_id: selectedSavedId || undefined,
        reference_number:
          !selectedSavedId && activeType === 'bank'
            ? bankRef.trim()
            : undefined,
        save_method: !!savedMethodPayload,
        saved_method: savedMethodPayload,
      });
      setCreatedPayment(paymentRes);

      await bookingService.saveLocalAgreement({
        bookingId: booking.id,
        plotId: plot.id,
        acceptedAt: new Date().toISOString(),
        lockYears: 3,
        paymentMode,
        emiMonths: paymentMode === 'emi' ? emiMonths : undefined,
        monthlyEmi: paymentMode === 'emi' ? emiDetails.monthlyEmi : undefined,
      });

      const gw = paymentRes.gateway;
      if (gw && !gw.gateway_connected) {
        setGatewayNotice(gw.message);
      }

      if (gw?.status === 'paid') {
        setPhase('success');
      } else if (gw?.status === 'failed') {
        setPhase('failed');
      } else {
        setPhase('pending');
      }
    } catch (err: any) {
      setPhase('select');
      showAlert('Payment Failed', err?.message || 'Unable to process payment.');
    }
  };

  const handleUseNewCard = () => {
    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 12) {
      showAlert('Invalid Card', 'Please enter a valid card number.');
      return;
    }
    if (!cardExpiry.trim() || cardCvv.trim().length < 3) {
      showAlert('Card Details Required', 'Please enter expiry and CVV.');
      return;
    }
    setPendingNewCard({
      last4: digits.slice(-4),
      expiry: cardExpiry.trim(),
    });
    setAddCardOpen(false);
  };

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <View className="mx-auto w-full max-w-5xl">
          {/* STEP 3: SELECT PAYMENT METHOD */}
          {phase === 'select' && (
            <View className="gap-4">
              <Pressable
                onPress={() => router.back()}
                className="self-start rounded-full border border-[#DFD8C8] bg-white px-4 py-2"
              >
                <Text className="text-xs font-bold text-[#15382f]">
                  ← Back to Agreement
                </Text>
              </Pressable>

              <View className="flex-col gap-6 lg:flex-row lg:items-start">
                {/* Left Column: Saved Payment Methods + Payment Options */}
                <View className="flex-1 gap-3">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-xl font-bold text-[#15382f]">
                      Saved Payment Methods
                    </Text>
                    <Pressable
                      onPress={() => setManageSavedOpen(true)}
                      className="flex-row items-center gap-1.5 rounded-full border border-[#dce3da] bg-white px-3 py-1.5"
                    >
                      <CreditCard size={14} color="#15382f" strokeWidth={2} />
                      <Text className="text-xs font-bold text-[#15382f]">
                        Manage ({savedMethods.length})
                      </Text>
                    </Pressable>
                  </View>

                  {savedMethods.map((m) => {
                    const active = selectedSavedId === m.id;
                    return (
                      <Pressable
                        key={m.id}
                        onPress={() => {
                          setSelectedSavedId(m.id);
                          setActiveType(null);
                        }}
                        className={`flex-row flex-wrap items-center justify-between gap-3 rounded-xl p-4 ${
                          active
                            ? 'border-2 border-[#15382f] bg-[#eaf0e8]/55'
                            : 'border border-[#e2e7df] bg-white'
                        }`}
                      >
                        <View className="flex-row items-start gap-3">
                          <View
                            className={`mt-0.5 h-4 w-4 rounded-full bg-white ${
                              active
                                ? 'border-4 border-[#15382f]'
                                : 'border border-slate-400'
                            }`}
                          />
                          <View>
                            <Text className="text-sm font-bold text-[#15382f]">
                              {m.title}
                            </Text>
                            <View className="mt-1 flex-row items-center gap-2">
                              <View className="rounded border border-slate-200 bg-white px-1.5 py-0.5">
                                <Text className="text-[10px] font-extrabold text-[#15382f]">
                                  {m.badge || m.method_type.toUpperCase()}
                                </Text>
                              </View>
                              <Text className="text-xs text-[#5C6B62]">
                                {m.label}
                              </Text>
                            </View>
                          </View>
                        </View>

                        {m.method_type === 'card' && active && (
                          <View className="rounded-lg border border-[#dce3da] bg-white px-2.5 py-1">
                            <Text className="text-[10px] font-semibold text-[#5C6B62]">
                              CVV
                            </Text>
                            <TextInput
                              value={savedCardCvv}
                              onChangeText={setSavedCardCvv}
                              placeholder="•••"
                              secureTextEntry
                              maxLength={4}
                              keyboardType="number-pad"
                              className="w-12 py-0.5 text-xs font-bold text-[#15382f]"
                            />
                          </View>
                        )}
                      </Pressable>
                    );
                  })}

                  {/* Expandable New Payment Methods */}
                  {/* 1. UPI */}
                  <View
                    className={`overflow-hidden rounded-xl bg-white ${
                      activeType === 'upi'
                        ? 'border-2 border-[#15382f]'
                        : 'border border-[#e2e7df]'
                    }`}
                  >
                    <Pressable
                      onPress={() => {
                        setSelectedSavedId(null);
                        setActiveType('upi');
                      }}
                      className="flex-row items-center gap-3 p-4"
                    >
                      <View
                        className={`h-4 w-4 rounded-full bg-white ${
                          activeType === 'upi'
                            ? 'border-4 border-[#15382f]'
                            : 'border border-slate-400'
                        }`}
                      />
                      <Text className="text-sm font-semibold text-[#15382f]">
                        UPI (GPay, PhonePe, Paytm)
                      </Text>
                    </Pressable>
                    {activeType === 'upi' && (
                      <View className="gap-3 border-t border-[#e2e7df] px-4 pb-4 pt-3">
                        <TextInput
                          value={upiId}
                          onChangeText={setUpiId}
                          placeholder="UPI ID (e.g. rajat1@okaxis)"
                          autoCapitalize="none"
                          className="rounded-lg border border-[#dce3da] bg-white px-3 py-2.5 text-xs text-[#15382f]"
                        />
                        <Pressable
                          onPress={() => setSaveMethod((v) => !v)}
                          className="flex-row items-center gap-2"
                        >
                          <View
                            className={`h-4 w-4 items-center justify-center rounded border ${
                              saveMethod
                                ? 'border-[#15382f] bg-[#15382f]'
                                : 'border-slate-400 bg-white'
                            }`}
                          >
                            {saveMethod && (
                              <Text className="text-[10px] font-bold text-white">
                                ✓
                              </Text>
                            )}
                          </View>
                          <Text className="text-xs font-medium text-[#5C6B62]">
                            Secure &amp; save this UPI ID for future payments
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>

                  {/* 2. Credit / Debit Card (Add New Card Modal) */}
                  <View
                    className={`overflow-hidden rounded-xl bg-white ${
                      activeType === 'card'
                        ? 'border-2 border-[#15382f]'
                        : 'border border-[#e2e7df]'
                    }`}
                  >
                    <Pressable
                      onPress={() => {
                        setSelectedSavedId(null);
                        setActiveType('card');
                      }}
                      className="flex-row items-center gap-3 p-4"
                    >
                      <View
                        className={`h-4 w-4 rounded-full bg-white ${
                          activeType === 'card'
                            ? 'border-4 border-[#15382f]'
                            : 'border border-slate-400'
                        }`}
                      />
                      <Text className="text-sm font-semibold text-[#15382f]">
                        Credit / Debit Card
                      </Text>
                    </Pressable>
                    {activeType === 'card' && (
                      <View className="gap-3 border-t border-[#e2e7df] px-4 pb-4 pt-3">
                        {pendingNewCard && (
                          <View className="flex-row items-center justify-between rounded-lg border border-[#15382f]/30 bg-[#f7f8f4] px-3 py-2.5">
                            <View>
                              <Text className="text-xs font-bold text-[#15382f]">
                                Card ending in ...{pendingNewCard.last4}
                              </Text>
                              <Text className="text-[11px] text-[#5C6B62]">
                                Expires {pendingNewCard.expiry} • Ready to pay
                              </Text>
                            </View>
                            <Pressable onPress={() => setAddCardOpen(true)}>
                              <Text className="text-xs font-bold text-[#15382f] underline">
                                Edit
                              </Text>
                            </Pressable>
                          </View>
                        )}
                        <Pressable
                          onPress={() => setAddCardOpen(true)}
                          className="items-center rounded-lg border border-dashed border-[#15382f]/40 bg-[#f7f8f4] px-3 py-2.5"
                        >
                          <Text className="text-xs font-bold text-[#15382f]">
                            {pendingNewCard
                              ? '+ Add Another Card'
                              : '+ Add New Card'}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>

                  {/* 3. Net Banking */}
                  <View
                    className={`overflow-hidden rounded-xl bg-white ${
                      activeType === 'netbanking'
                        ? 'border-2 border-[#15382f]'
                        : 'border border-[#e2e7df]'
                    }`}
                  >
                    <Pressable
                      onPress={() => {
                        setSelectedSavedId(null);
                        setActiveType('netbanking');
                      }}
                      className="flex-row items-center gap-3 p-4"
                    >
                      <View
                        className={`h-4 w-4 rounded-full bg-white ${
                          activeType === 'netbanking'
                            ? 'border-4 border-[#15382f]'
                            : 'border border-slate-400'
                        }`}
                      />
                      <Text className="text-sm font-semibold text-[#15382f]">
                        Net Banking
                      </Text>
                    </Pressable>
                    {activeType === 'netbanking' && (
                      <View className="gap-3 border-t border-[#e2e7df] px-4 pb-4 pt-3">
                        <View className="flex-row flex-wrap gap-2">
                          {BANK_OPTIONS.map((bank) => {
                            const active = netBank === bank;
                            return (
                              <Pressable
                                key={bank}
                                onPress={() => setNetBank(bank)}
                                className={`rounded-lg border px-3 py-2 ${
                                  active
                                    ? 'border-[#15382f] bg-[#15382f]'
                                    : 'border-[#dce3da] bg-[#f7f8f4]'
                                }`}
                              >
                                <Text
                                  className={`text-xs font-semibold ${
                                    active ? 'text-white' : 'text-[#15382f]'
                                  }`}
                                >
                                  {bank}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        <Pressable
                          onPress={() => setSaveMethod((v) => !v)}
                          className="flex-row items-center gap-2"
                        >
                          <View
                            className={`h-4 w-4 items-center justify-center rounded border ${
                              saveMethod
                                ? 'border-[#15382f] bg-[#15382f]'
                                : 'border-slate-400 bg-white'
                            }`}
                          >
                            {saveMethod && (
                              <Text className="text-[10px] font-bold text-white">
                                ✓
                              </Text>
                            )}
                          </View>
                          <Text className="text-xs font-medium text-[#5C6B62]">
                            Secure &amp; save preferred bank
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>

                  {/* 4. Bank Transfer (NEFT / RTGS) */}
                  <View
                    className={`overflow-hidden rounded-xl bg-white ${
                      activeType === 'bank'
                        ? 'border-2 border-[#15382f]'
                        : 'border border-[#e2e7df]'
                    }`}
                  >
                    <Pressable
                      onPress={() => {
                        setSelectedSavedId(null);
                        setActiveType('bank');
                      }}
                      className="flex-row items-center gap-3 p-4"
                    >
                      <View
                        className={`h-4 w-4 rounded-full bg-white ${
                          activeType === 'bank'
                            ? 'border-4 border-[#15382f]'
                            : 'border border-slate-400'
                        }`}
                      />
                      <Text className="text-sm font-semibold text-[#15382f]">
                        Bank Transfer (NEFT / RTGS)
                      </Text>
                    </Pressable>
                    {activeType === 'bank' && (
                      <View className="border-t border-[#e2e7df] px-4 pb-4 pt-3">
                        <TextInput
                          value={bankRef}
                          onChangeText={setBankRef}
                          placeholder="UTR / Reference Number (e.g. UTR9823712389)"
                          className="rounded-lg border border-[#dce3da] bg-white px-3 py-2.5 text-xs text-[#15382f]"
                        />
                      </View>
                    )}
                  </View>

                  {/* AutoPay Toggle (EMI Only) */}
                  {paymentMode === 'emi' && (
                    <Pressable
                      onPress={() => setAutoPayEnabled((v) => !v)}
                      className="flex-row items-center justify-between rounded-xl border border-[#dce3da] bg-white p-4"
                    >
                      <View className="flex-1 pr-3">
                        <Text className="text-sm font-bold text-[#15382f]">
                          Enable AutoPay (UPI AutoPay / e-Mandate)
                        </Text>
                        <Text className="mt-0.5 text-xs text-[#5C6B62]">
                          Automatically debit monthly EMI installments on the due date
                        </Text>
                      </View>
                      <View
                        className={`h-5 w-5 items-center justify-center rounded border ${
                          autoPayEnabled
                            ? 'border-[#15382f] bg-[#15382f]'
                            : 'border-slate-400 bg-white'
                        }`}
                      >
                        {autoPayEnabled && (
                          <Text className="text-xs font-bold text-white">
                            ✓
                          </Text>
                        )}
                      </View>
                    </Pressable>
                  )}
                </View>

                {/* Right Column: Sticky Order Summary */}
                <View className="w-full rounded-2xl border border-[#e2e7df] bg-white p-5 lg:w-[340px]">
                  <Text className="text-base font-bold text-[#15382f]">
                    Order Summary
                  </Text>

                  <View className="mt-4 flex-row items-center gap-3 border-b border-[#f0f3ee] pb-4">
                    <View className="h-11 w-11 items-center justify-center rounded-xl bg-[#15382f]">
                      <Text className="text-xs font-bold text-[#c6ad78]">
                        P{plot.plot_number.match(/\d+/)?.[0] || plot.id}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-[#15382f]">
                        Plot #{plot.plot_number} •{' '}
                        {plot.project_obj?.name || 'Land'}
                      </Text>
                      <Text className="text-xs text-[#5C6B62]">
                        {sharePct.toFixed(0)}% Share ({formatArea(ownedArea)})
                      </Text>
                    </View>
                  </View>

                  <View className="mt-4 gap-2.5">
                    <View className="flex-row justify-between">
                      <Text className="text-xs text-[#5C6B62]">
                        {paymentMode === 'emi'
                          ? `First EMI (${emiMonths} mo)`
                          : 'Share Subtotal'}
                      </Text>
                      <Text className="text-xs font-semibold text-[#15382f]">
                        {formatCurrency(dueNowAmount)}
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-xs text-[#5C6B62]">
                        Platform Fee
                      </Text>
                      <Text className="text-xs font-semibold text-[#15382f]">
                        ₹0
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-xs text-[#5C6B62]">
                        3-Year Covenant
                      </Text>
                      <Text className="text-xs font-semibold text-emerald-700">
                        Included
                      </Text>
                    </View>
                  </View>

                  <View className="mt-4 flex-row items-center justify-between border-t border-[#f0f3ee] pt-4">
                    <Text className="text-sm font-bold text-[#15382f]">
                      Total
                    </Text>
                    <Text className="text-xl font-extrabold text-[#15382f]">
                      {formatCurrency(dueNowAmount)}
                      {paymentMode === 'emi' ? '/mo' : ''}
                    </Text>
                  </View>

                  <Pressable
                    onPress={handlePayNow}
                    className="mt-4 flex-row items-center justify-center gap-2 rounded-xl bg-[#15382f] px-4 py-3.5 active:opacity-90"
                  >
                    <Lock size={15} color="#ffffff" strokeWidth={2} />
                    <Text className="text-sm font-bold text-white">
                      Pay {formatCurrency(dueNowAmount)}
                      {paymentMode === 'emi' ? '/mo' : ''}
                    </Text>
                  </Pressable>

                  <View className="mt-3 flex-row items-center justify-center gap-1.5">
                    <ShieldCheck size={14} color="#5C6B62" strokeWidth={2} />
                    <Text className="text-[11px] text-[#5C6B62]">
                      256-bit SSL Secure Checkout
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* STEP 4A: PROCESSING */}
          {phase === 'processing' && (
            <View className="mx-auto w-full max-w-xl items-center rounded-2xl border border-[#e2e7df] bg-white p-8">
              <LottieBox animationData={paymentLoadingAnim} loop size={170} />
              <Text className="mt-2 text-xl font-bold text-[#15382f]">
                Processing Your Payment...
              </Text>
              <Text className="mt-1.5 text-center text-xs text-[#5C6B62]">
                {processingMsg}
              </Text>
            </View>
          )}

          {/* STEP 4B: PENDING */}
          {phase === 'pending' && (
            <View className="mx-auto w-full max-w-xl rounded-2xl border border-amber-200 bg-white p-7">
              <View className="items-center">
                <LottieBox
                  animationData={paymentPendingAnim}
                  loop
                  size={130}
                />
                <Text className="text-xs font-bold uppercase tracking-wider text-amber-700">
                  PAYMENT PENDING
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="mt-1 text-2xl font-semibold text-[#15382f]"
                >
                  Awaiting Confirmation
                </Text>
                <Text className="mt-2 text-center text-xs text-[#5C6B62]">
                  Your reservation is held under{' '}
                  {createdBooking?.booking_ref || `BK-${createdBooking?.id}`}{' '}
                  while settlement is verified. We will notify you in My
                  Bookings once confirmed.
                </Text>
              </View>

              <View className="mt-5 gap-2.5 rounded-xl bg-[#f7f8f4] p-4">
                <View className="flex-row justify-between">
                  <Text className="text-xs text-[#5C6B62]">
                    Booking Reference
                  </Text>
                  <Text className="text-xs font-bold text-[#15382f]">
                    {createdBooking?.booking_ref || `BK-${createdBooking?.id}`}
                  </Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-xs text-[#5C6B62]">Payment Method</Text>
                  <Text className="text-xs font-bold text-[#15382f]">
                    {chosenLabel}
                  </Text>
                </View>
                <View className="flex-row justify-between">
                  <Text className="text-xs text-[#5C6B62]">Status</Text>
                  <Text className="text-xs font-bold text-amber-700">
                    Pending Verification
                  </Text>
                </View>
              </View>

              <View className="mt-5 flex-row flex-wrap justify-center gap-3">
                <Pressable
                  onPress={() => router.replace('/user/bookings')}
                  className="rounded-xl bg-[#15382f] px-5 py-3"
                >
                  <Text className="text-xs font-bold text-white">
                    Go to My Bookings →
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.replace('/user/layouts')}
                  className="rounded-xl border border-[#e2e7df] px-4 py-3"
                >
                  <Text className="text-xs font-bold text-[#15382f]">
                    Browse Plots
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* STEP 4C: SUCCESS */}
          {phase === 'success' && (
            <View className="mx-auto w-full max-w-xl rounded-2xl border border-emerald-200 bg-white p-7">
              <View className="flex-row items-center gap-3">
                <LottieBox
                  animationData={paymentSuccessAnim}
                  loop={false}
                  size={72}
                />
                <View className="flex-1">
                  <Text className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    PAYMENT SUCCESSFUL
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="text-2xl font-semibold text-[#15382f]"
                  >
                    Ownership Confirmed!
                  </Text>
                </View>
              </View>

              <View className="mt-4 gap-2 rounded-xl bg-[#f7f8f4] p-4">
                <Text className="text-xs font-bold text-[#15382f]">
                  {createdBooking?.booking_ref} • {createdPayment?.invoice_id}
                </Text>
                <Text className="text-xs text-[#5C6B62]">
                  You now own {sharePct.toFixed(0)}% ({formatArea(ownedArea)})
                  of Plot #{plot.plot_number}.
                </Text>
              </View>

              <View className="mt-5 flex-row flex-wrap gap-3">
                <Pressable
                  onPress={() => router.replace('/user/bookings')}
                  className="rounded-xl bg-[#15382f] px-5 py-3"
                >
                  <Text className="text-xs font-bold text-white">
                    Go to My Bookings →
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* STEP 4D: FAILED */}
          {phase === 'failed' && (
            <View className="mx-auto w-full max-w-xl items-center rounded-2xl border border-rose-200 bg-white p-7">
              <LottieBox
                animationData={paymentFailedAnim}
                loop={false}
                size={130}
              />
              <Text className="text-xs font-bold uppercase tracking-wider text-rose-700">
                PAYMENT FAILED
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-2xl font-semibold text-[#15382f]"
              >
                Transaction Declined
              </Text>
              <Text className="mt-2 text-center text-xs text-[#5C6B62]">
                Your transaction could not be completed. No amount was deducted.
              </Text>
              <View className="mt-5 flex-row gap-3">
                <Pressable
                  onPress={() => setPhase('select')}
                  className="rounded-xl bg-[#15382f] px-5 py-3"
                >
                  <Text className="text-xs font-bold text-white">
                    ← Choose Another Method
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* No Gateway Integrated Notification Overlay */}
      <Modal
        visible={!!gatewayNotice}
        transparent
        animationType="fade"
        onRequestClose={() => setGatewayNotice(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/45 p-4">
          <View className="w-full max-w-sm rounded-2xl border border-amber-200 bg-white p-6">
            <Text className="text-xs font-bold uppercase tracking-wider text-amber-700">
              GATEWAY NOTICE
            </Text>
            <Text className="mt-1 text-lg font-bold text-[#15382f]">
              No Payment Gateway Connected
            </Text>
            <Text className="mt-2 text-xs leading-5 text-[#5C6B62]">
              {gatewayNotice}
            </Text>
            <Pressable
              onPress={() => setGatewayNotice(null)}
              className="mt-4 items-center rounded-xl bg-[#15382f] py-2.5"
            >
              <Text className="text-xs font-bold text-white">Okay</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Add New Card Modal */}
      <Modal
        visible={addCardOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAddCardOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/45 p-4">
          <View className="w-full max-w-md rounded-2xl border border-[#e2e7df] bg-white p-6">
            <View className="flex-row items-start justify-between gap-3">
              <View>
                <Text className="text-xs font-bold uppercase tracking-[1.6px] text-[#b69d68]">
                  NEW CARD
                </Text>
                <Text className="mt-0.5 text-lg font-bold text-[#15382f]">
                  Add Credit / Debit Card
                </Text>
              </View>
              <Pressable
                onPress={() => setAddCardOpen(false)}
                className="rounded-full border border-[#e2e7df] px-3 py-1"
              >
                <Text className="text-xs font-semibold text-[#5C6B62]">
                  Close
                </Text>
              </Pressable>
            </View>

            <View className="mt-4 gap-3">
              <View>
                <Text className="text-xs font-semibold text-[#15382f]">
                  Card Number
                </Text>
                <TextInput
                  value={cardNumber}
                  onChangeText={setCardNumber}
                  placeholder="4532 1100 2200 8899"
                  keyboardType="number-pad"
                  maxLength={19}
                  className="mt-1 rounded-lg border border-[#dce3da] px-3 py-2 text-xs text-[#15382f]"
                />
              </View>

              <View className="flex-row gap-2.5">
                <View className="flex-1">
                  <Text className="text-xs font-semibold text-[#15382f]">
                    Expiry (MM/YY)
                  </Text>
                  <TextInput
                    value={cardExpiry}
                    onChangeText={setCardExpiry}
                    placeholder="08/29"
                    maxLength={5}
                    className="mt-1 rounded-lg border border-[#dce3da] px-3 py-2 text-xs text-[#15382f]"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-xs font-semibold text-[#15382f]">
                    CVV
                  </Text>
                  <TextInput
                    value={cardCvv}
                    onChangeText={setCardCvv}
                    placeholder="•••"
                    secureTextEntry
                    keyboardType="number-pad"
                    maxLength={4}
                    className="mt-1 rounded-lg border border-[#dce3da] px-3 py-2 text-xs text-[#15382f]"
                  />
                </View>
              </View>

              <View>
                <Text className="text-xs font-semibold text-[#15382f]">
                  Name on Card
                </Text>
                <TextInput
                  value={cardHolder}
                  onChangeText={setCardHolder}
                  placeholder="Rajat Sharma"
                  className="mt-1 rounded-lg border border-[#dce3da] px-3 py-2 text-xs text-[#15382f]"
                />
              </View>

              <Pressable
                onPress={() => setSaveMethod((v) => !v)}
                className="flex-row items-center gap-2 pt-1"
              >
                <View
                  className={`h-4 w-4 items-center justify-center rounded border ${
                    saveMethod
                      ? 'border-[#15382f] bg-[#15382f]'
                      : 'border-slate-400 bg-white'
                  }`}
                >
                  {saveMethod && (
                    <Text className="text-[10px] font-bold text-white">✓</Text>
                  )}
                </View>
                <Text className="text-xs font-medium text-[#5C6B62]">
                  Secure &amp; save card (tokenized, CVV not stored)
                </Text>
              </Pressable>

              <Pressable
                onPress={handleUseNewCard}
                className="mt-2 items-center rounded-xl bg-[#15382f] py-3"
              >
                <Text className="text-xs font-bold text-white">
                  Use This Card
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Manage Saved Payments Modal (view & delete) */}
      <SavedPaymentsModal
        visible={manageSavedOpen}
        onClose={() => setManageSavedOpen(false)}
        onChanged={(next) => {
          setSavedMethods(next);
          if (selectedSavedId && !next.some((m) => m.id === selectedSavedId)) {
            setSelectedSavedId(next[0]?.id ?? null);
          }
        }}
      />
    </View>
  );
}
