import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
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
} from '@/types';
import { propertyService } from '@/services/propertyService';
import { bookingService } from '@/services/bookingService';
import { openRazorpayCheckout } from '@/services/razorpayCheckout';
import { showAlert } from '@/utils/alert';
import {
  calculateMonthlyEmi,
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
} from '@/utils/format';
import { LottieBox } from '@/components/common/LottieBox';

import { SERIF_STYLE } from '@/constants/theme';

type FlowPhase = 'select' | 'processing' | 'success' | 'pending' | 'failed';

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
  const [phase, setPhase] = useState<FlowPhase>('select');
  const [processingMsg, setProcessingMsg] = useState(
    'Creating booking reservation...'
  );
  const [checkoutError, setCheckoutError] = useState('');
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [createdPayment, setCreatedPayment] =
    useState<PaymentWithGateway | null>(null);

  const loadInitial = useCallback(async () => {
    if (!plotId) return;
    try {
      const plotData = await propertyService.getEnrichedPlotById(plotId);
      setPlot(plotData);
    } catch (error) {
      showAlert(
        'Unable to load payment',
        error instanceof Error ? error.message : 'Please try again.'
      );
      router.back();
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
        <ActivityIndicator size="large" color="#1d4d40" />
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

  const launchCheckout = async (payment: PaymentWithGateway) => {
    const gateway = payment.gateway;
    if (
      !gateway?.key_id ||
      !gateway.order_id ||
      !gateway.amount ||
      !gateway.currency
    ) {
      throw new Error('Checkout order details were not returned by the server.');
    }

    setPhase('processing');
    setProcessingMsg('Opening secure Razorpay Checkout...');
    setCheckoutError('');

    const result = await openRazorpayCheckout({
      key: gateway.key_id,
      order_id: gateway.order_id,
      amount: gateway.amount,
      currency: gateway.currency,
      name: 'Tashkent Real Estate',
      description:
        paymentMode === 'emi'
          ? `EMI installment for ${plot.plot_number}`
          : `Plot ${plot.plot_number} payment`,
    });

    setProcessingMsg('Verifying payment with the server...');
    const verifiedPayment = await bookingService.verifyPayment(
      payment.id,
      result
    );
    const updatedPayment: PaymentWithGateway = {
      ...payment,
      ...verifiedPayment,
      gateway,
    };
    setCreatedPayment(updatedPayment);

    if (verifiedPayment.status === 'paid') {
      setPhase('success');
    } else if (verifiedPayment.status === 'failed') {
      setPhase('failed');
    } else {
      setPhase('pending');
      setCheckoutError(
        'Razorpay has not confirmed the payment yet. You can reopen Checkout to try again.'
      );
    }
  };

  const handlePayNow = async () => {
    if (Platform.OS !== 'web') {
      showAlert(
        'Web checkout required',
        'Razorpay Checkout is set up for the website. Native app payments need a separate Razorpay SDK integration.'
      );
      return;
    }

    setPhase('processing');
    setProcessingMsg('Checking payment availability...');
    setCheckoutError('');
    let bookingForAttempt = createdBooking;
    let paymentForAttempt: PaymentWithGateway | null = null;

    try {
      const gatewayConfig = await bookingService.getPaymentGatewayConfig();
      if (!gatewayConfig.enabled) {
        setPhase('select');
        showAlert(
          'Payments unavailable',
          'Razorpay test keys are not configured on the server yet.'
        );
        return;
      }

      setProcessingMsg('Creating booking reservation...');
      if (!bookingForAttempt) {
        bookingForAttempt = await bookingService.createBooking(
          plot.id,
          fractionUnits
        );
        setCreatedBooking(bookingForAttempt);
      }

      setProcessingMsg('Creating a secure Razorpay order...');
      paymentForAttempt = await bookingService.createPayment(
        bookingForAttempt.id,
        {
          payment_method: 'razorpay_checkout',
          payment_mode: paymentMode,
          emi_months: paymentMode === 'emi' ? emiMonths : undefined,
          autopay_enabled: false,
        }
      );
      setCreatedPayment(paymentForAttempt);

      await bookingService.saveLocalAgreement({
        bookingId: bookingForAttempt.id,
        plotId: plot.id,
        acceptedAt: new Date().toISOString(),
        lockYears: 3,
        paymentMode,
        emiMonths: paymentMode === 'emi' ? emiMonths : undefined,
        monthlyEmi: paymentMode === 'emi' ? emiDetails.monthlyEmi : undefined,
      });

      await launchCheckout(paymentForAttempt);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to process payment.';
      if (paymentForAttempt) {
        setCreatedPayment(paymentForAttempt);
        setPhase('pending');
        setCheckoutError(message);
      } else if (bookingForAttempt) {
        setCreatedBooking(bookingForAttempt);
        setPhase('pending');
        setCheckoutError(message);
      } else {
        setPhase('select');
        setCheckoutError(message);
      }
      showAlert('Checkout not completed', message);
    }
  };

  const handleResumeCheckout = async () => {
    if (!createdPayment) return;
    try {
      await launchCheckout(createdPayment);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to open Checkout.';
      setPhase('pending');
      setCheckoutError(message);
      showAlert('Checkout not completed', message);
    }
  };

  const handleCheckPaymentStatus = async () => {
    if (!createdPayment) return;
    try {
      const updatedPayment = await bookingService.checkPaymentStatus(
        createdPayment.id
      );
      setCreatedPayment({
        ...createdPayment,
        ...updatedPayment,
        gateway: createdPayment.gateway,
      });
      if (updatedPayment.status === 'paid') {
        setPhase('success');
      } else if (updatedPayment.status === 'failed') {
        setPhase('failed');
      } else {
        setCheckoutError(
          'Razorpay has not confirmed a captured payment yet. You can reopen Checkout if you did not finish paying.'
        );
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to check payment.';
      setCheckoutError(message);
      showAlert('Status check failed', message);
    }
  };

  const goToBookings = () => router.replace('/user/(tabs)/bookings');

  if (phase === 'processing') {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4] px-6">
        <LottieBox source={paymentLoadingAnim} style={{ width: 220, height: 220 }} />
        <Text
          style={SERIF_STYLE}
          className="mt-4 text-2xl font-bold text-[#1d4d40]"
        >
          Secure checkout
        </Text>
        <Text className="mt-2 text-center text-sm text-[#5C6B62]">
          {processingMsg}
        </Text>
      </View>
    );
  }

  if (phase === 'success') {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4] px-6">
        <LottieBox source={paymentSuccessAnim} style={{ width: 220, height: 220 }} />
        <Text
          style={SERIF_STYLE}
          className="mt-4 text-center text-3xl font-bold text-[#1d4d40]"
        >
          Payment verified
        </Text>
        <Text className="mt-2 text-center text-sm text-[#5C6B62]">
          Your payment was confirmed by Razorpay. Your booking is being updated.
        </Text>
        <Pressable
          onPress={goToBookings}
          className="mt-8 rounded-xl bg-[#1d4d40] px-8 py-4"
        >
          <Text className="font-bold text-white">View My Bookings</Text>
        </Pressable>
      </View>
    );
  }

  if (phase === 'failed') {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4] px-6">
        <LottieBox source={paymentFailedAnim} style={{ width: 220, height: 220 }} />
        <Text
          style={SERIF_STYLE}
          className="mt-4 text-center text-3xl font-bold text-[#1d4d40]"
        >
          Payment not completed
        </Text>
        <Text className="mt-2 text-center text-sm text-[#5C6B62]">
          Razorpay reported that this payment failed. You can return to your
          bookings and contact the team for another attempt.
        </Text>
        <Pressable
          onPress={goToBookings}
          className="mt-8 rounded-xl bg-[#1d4d40] px-8 py-4"
        >
          <Text className="font-bold text-white">View My Bookings</Text>
        </Pressable>
      </View>
    );
  }

  if (phase === 'pending') {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4] px-6">
        <LottieBox source={paymentPendingAnim} style={{ width: 220, height: 220 }} />
        <Text
          style={SERIF_STYLE}
          className="mt-4 text-center text-3xl font-bold text-[#1d4d40]"
        >
          Payment pending
        </Text>
        <Text className="mt-2 max-w-lg text-center text-sm text-[#5C6B62]">
          {checkoutError ||
            'Your payment has not been confirmed yet. Do not make a second booking; you can reopen the same secure checkout.'}
        </Text>
        {createdPayment && (
          <Pressable
            onPress={handleCheckPaymentStatus}
            className="mt-6 rounded-xl border border-[#1d4d40] px-8 py-4"
          >
            <Text className="font-bold text-[#1d4d40]">
              Check Payment Status
            </Text>
          </Pressable>
        )}
        {createdPayment?.gateway?.order_id ? (
          <Pressable
            onPress={handleResumeCheckout}
            className="mt-3 rounded-xl bg-[#1d4d40] px-8 py-4"
          >
            <Text className="font-bold text-white">Open Checkout Again</Text>
          </Pressable>
        ) : createdBooking ? (
          <Pressable
            onPress={handlePayNow}
            className="mt-6 rounded-xl bg-[#1d4d40] px-8 py-4"
          >
            <Text className="font-bold text-white">Retry Secure Checkout</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={goToBookings} className="mt-4 px-6 py-3">
          <Text className="font-bold text-[#1d4d40]">View My Bookings</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      <ScrollView
        className="flex-1 px-4 sm:px-6 lg:px-8"
        contentContainerStyle={{ paddingTop: 24, paddingBottom: 48 }}
      >
        <View className="mx-auto w-full max-w-[1120px] gap-6">
          <Pressable
            onPress={() => router.back()}
            className="self-start rounded-full border border-[#dce3da] bg-white px-4 py-2"
          >
            <Text className="text-xs font-bold text-[#1d4d40]">
              ← Back to Agreement
            </Text>
          </Pressable>

          <View className="flex-col gap-6 lg:flex-row lg:items-start">
            <View className="flex-1 gap-5 rounded-2xl border border-[#dce3da] bg-white p-5 sm:p-7">
              <View>
                <Text
                  style={SERIF_STYLE}
                  className="text-2xl font-bold text-[#1d4d40]"
                >
                  Pay securely
                </Text>
                <Text className="mt-2 text-sm leading-6 text-[#5C6B62]">
                  Razorpay Checkout securely collects your payment details.
                  Choose an available UPI app, card, or netbanking option in
                  Checkout.
                </Text>
              </View>

              <View className="flex-row items-start gap-3 rounded-xl bg-[#f3f6f1] p-4">
                <ShieldCheck size={20} color="#1d4d40" />
                <View className="flex-1">
                  <Text className="text-sm font-bold text-[#1d4d40]">
                    Payment details stay with Razorpay
                  </Text>
                  <Text className="mt-1 text-xs leading-5 text-[#5C6B62]">
                    Card numbers, CVV, and UPI credentials are entered only in
                    Razorpay Checkout and are not stored by this site.
                  </Text>
                </View>
              </View>

              {paymentMode === 'emi' && (
                <View className="rounded-xl border border-[#e5e9e2] p-4">
                  <Text className="text-sm font-bold text-[#1d4d40]">
                    EMI schedule
                  </Text>
                  <Text className="mt-2 text-sm text-[#5C6B62]">
                    {emiMonths} monthly installments of{' '}
                    <Text className="font-bold text-[#1d4d40]">
                      {formatCurrency(emiDetails.monthlyEmi)}
                    </Text>
                  </Text>
                  <Text className="mt-1 text-xs text-[#738078]">
                    Only the first installment is charged now. Future
                    installments are not collected automatically; AutoPay is
                    not configured.
                  </Text>
                </View>
              )}

              {checkoutError ? (
                <Text className="text-sm text-red-700">{checkoutError}</Text>
              ) : null}

              <Pressable
                onPress={handlePayNow}
                className="flex-row items-center justify-center gap-2 rounded-xl bg-[#1d4d40] px-5 py-4"
              >
                <Lock size={16} color="#fff" />
                <Text className="font-bold text-white">
                  Pay {formatCurrency(dueNowAmount)} with Razorpay
                </Text>
              </Pressable>

              <View className="flex-row items-center justify-center gap-2">
                <CreditCard size={14} color="#738078" />
                <Text className="text-xs text-[#738078]">
                  Secure payment processing by Razorpay
                </Text>
              </View>
            </View>

            <View className="w-full gap-4 rounded-2xl border border-[#dce3da] bg-white p-5 lg:w-[360px]">
              <Text
                style={SERIF_STYLE}
                className="text-xl font-bold text-[#1d4d40]"
              >
                Booking summary
              </Text>

              <View className="gap-1">
                <Text className="text-xs font-semibold uppercase tracking-wide text-[#738078]">
                  {plot.project_name || 'Property'}
                </Text>
                <Text className="text-base font-bold text-[#1d4d40]">
                  Plot {plot.plot_number}
                </Text>
              </View>

              <View className="h-px bg-[#e5e9e2]" />
              <SummaryLine label="Ownership share" value={`${sharePct}%`} />
              <SummaryLine label="Area" value={formatArea(ownedArea)} />
              <SummaryLine
                label="Payment plan"
                value={
                  paymentMode === 'emi'
                    ? `${emiMonths} month EMI`
                    : 'Full payment'
                }
              />
              <View className="h-px bg-[#e5e9e2]" />
              {paymentMode === 'emi' && (
                <SummaryLine
                  label="Total plan amount"
                  value={formatCurrency(emiDetails.totalPayable)}
                />
              )}
              <SummaryLine
                label={paymentMode === 'emi' ? 'Due today' : 'Total'}
                value={formatCurrency(dueNowAmount)}
                strong
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function SummaryLine({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View className="flex-row items-center justify-between gap-4">
      <Text
        className={`text-sm ${strong ? 'font-bold text-[#1d4d40]' : 'text-[#5C6B62]'}`}
      >
        {label}
      </Text>
      <Text
        className={`text-right ${strong ? 'text-lg font-extrabold text-[#1d4d40]' : 'text-sm font-semibold text-[#1d4d40]'}`}
      >
        {value}
      </Text>
    </View>
  );
}
