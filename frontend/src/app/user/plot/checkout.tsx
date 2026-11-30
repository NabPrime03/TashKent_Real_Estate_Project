import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;
import { router, useLocalSearchParams } from 'expo-router';
import { EnrichedPlot, PaymentMode } from '@/types';
import { propertyService } from '@/services/propertyService';
import { bookingService } from '@/services/bookingService';
import { showAlert } from '@/utils/alert';
import {
  calculateMonthlyEmi,
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
  getThreeYearLockEndDate,
} from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';

const EMI_TENURES = [6, 12, 24, 36];

export default function PlotCheckoutScreen() {
  const { plotId, units } = useLocalSearchParams<{ plotId: string; units: string }>();
  const [plot, setPlot] = useState<EnrichedPlot | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [paymentMode, setPaymentMode] = useState<PaymentMode>('full');
  const [emiMonths, setEmiMonths] = useState(12);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const fractionUnits = Math.max(1, Number(units) || 100);

  useEffect(() => {
    if (!plotId) return;
    (async () => {
      try {
        const data = await propertyService.getEnrichedPlotById(plotId);
        setPlot(data);
      } finally {
        setLoading(false);
      }
    })();
  }, [plotId]);

  if (loading || !plot) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-50">
        <ActivityIndicator size="large" color="#047857" />
      </View>
    );
  }

  const sharePct = calculateSharePercentage(fractionUnits, plot.total_fraction_units);
  const ownedArea = calculateOwnedArea(
    plot.area_sqft,
    fractionUnits,
    plot.total_fraction_units
  );
  const payableAmount =
    (Number(plot.total_price) / Math.max(plot.total_fraction_units, 1)) * fractionUnits;
  const emiDetails = calculateMonthlyEmi(payableAmount, emiMonths);
  const lockEndDate = getThreeYearLockEndDate(new Date().toISOString());

  const handleConfirmPurchase = async () => {
    if (!acceptedTerms) {
      showAlert(
        'Agreement Required',
        'Please accept the 3-year lock-in Terms & Conditions before proceeding.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const booking = await bookingService.createBooking(plot.id, fractionUnits);
      const payment = await bookingService.createPayment(booking.id);
      await bookingService.confirmDemoPayment(payment.id);
      await bookingService.saveLocalAgreement({
        bookingId: booking.id,
        plotId: plot.id,
        acceptedAt: new Date().toISOString(),
        lockYears: 3,
        paymentMode,
        emiMonths: paymentMode === 'emi' ? emiMonths : undefined,
        monthlyEmi: paymentMode === 'emi' ? emiDetails.monthlyEmi : undefined,
      });

      showAlert(
        'Ownership Confirmed!',
        `You now own ${sharePct.toFixed(0)}% (${formatArea(ownedArea)}) of Plot #${
          plot.plot_number
        }.`
      );
      router.replace('/user/account');
    } catch (err: any) {
      showAlert('Checkout Failed', err?.message || 'Unable to complete booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <View className="mx-auto w-full max-w-3xl">
          <Pressable
            onPress={() => router.back()}
            className="mb-4 self-start rounded-full border border-[#DFD8C8] bg-white px-4 py-2"
          >
            <Text className="text-xs font-bold text-[#15382f]">← Back to Plot</Text>
          </Pressable>
          <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#b69d68]">
            SETTLEMENT & COVENANT
          </Text>
          <Text
            style={SERIF_STYLE}
            className="mt-1 mb-1 text-3xl font-semibold text-[#15382f]"
          >
            Agreement & Checkout
          </Text>
          <Text className="mb-5 text-xs text-[#5C6B62]">
            Plot #{plot.plot_number} • {sharePct.toFixed(0)}% Ownership Share
          </Text>
        {/* Order Summary */}
        <Card className="mb-4">
          <Text className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Ownership Summary
          </Text>
          <View className="mt-2.5 flex-row justify-between">
            <Text className="text-sm text-slate-600">Plot</Text>
            <Text className="text-sm font-bold text-slate-900">
              #{plot.plot_number} ({plot.project_obj?.name || 'Land'})
            </Text>
          </View>
          <View className="mt-2 flex-row justify-between">
            <Text className="text-sm text-slate-600">Ownership Share</Text>
            <Text className="text-sm font-bold text-slate-900">
              {sharePct.toFixed(0)}% ({fractionUnits}/{plot.total_fraction_units} units)
            </Text>
          </View>
          <View className="mt-2 flex-row justify-between">
            <Text className="text-sm text-slate-600">Your Owned Area</Text>
            <Text className="text-sm font-bold text-emerald-700">
              {formatArea(ownedArea)}
            </Text>
          </View>
          <View className="mt-3 flex-row justify-between border-t border-slate-100 pt-3">
            <Text className="text-sm font-semibold text-slate-700">Total Amount</Text>
            <Text className="text-lg font-extrabold text-emerald-700">
              {formatCurrency(payableAmount)}
            </Text>
          </View>
        </Card>

        {/* Payment Mode: Full vs EMI */}
        <Text className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          Select Payment Option
        </Text>
        <View className="mb-4 flex-row gap-3">
          <Pressable
            onPress={() => setPaymentMode('full')}
            className={`flex-1 rounded-2xl border p-3.5 ${
              paymentMode === 'full'
                ? 'border-emerald-700 bg-emerald-50'
                : 'border-slate-200 bg-white'
            }`}
          >
            <Text
              className={`text-sm font-bold ${
                paymentMode === 'full' ? 'text-emerald-800' : 'text-slate-800'
              }`}
            >
              Full Payment
            </Text>
            <Text className="mt-1 text-xs text-slate-500">
              One-time settlement of {formatCurrency(payableAmount)}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setPaymentMode('emi')}
            className={`flex-1 rounded-2xl border p-3.5 ${
              paymentMode === 'emi'
                ? 'border-emerald-700 bg-emerald-50'
                : 'border-slate-200 bg-white'
            }`}
          >
            <Text
              className={`text-sm font-bold ${
                paymentMode === 'emi' ? 'text-emerald-800' : 'text-slate-800'
              }`}
            >
              EMI Plan
            </Text>
            <Text className="mt-1 text-xs text-slate-500">
              Monthly installments (9.5% p.a.)
            </Text>
          </Pressable>
        </View>

        {paymentMode === 'emi' && (
          <Card className="mb-4">
            <Text className="text-xs font-bold uppercase text-slate-500">
              Choose EMI Tenure
            </Text>
            <View className="mt-2.5 flex-row gap-2">
              {EMI_TENURES.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setEmiMonths(m)}
                  className={`flex-1 rounded-xl border py-2 ${
                    emiMonths === m
                      ? 'border-emerald-700 bg-emerald-700'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <Text
                    className={`text-center text-xs font-bold ${
                      emiMonths === m ? 'text-white' : 'text-slate-700'
                    }`}
                  >
                    {m} mo
                  </Text>
                </Pressable>
              ))}
            </View>
            <View className="mt-3 flex-row items-center justify-between border-t border-slate-100 pt-3">
              <Text className="text-xs text-slate-500">Monthly Installment</Text>
              <Text className="text-base font-extrabold text-emerald-700">
                {formatCurrency(emiDetails.monthlyEmi)} / mo
              </Text>
            </View>
          </Card>
        )}

        {/* 3-Year Lock-In Terms & Conditions */}
        <Text className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          Terms & Conditions (3-Year Agreement)
        </Text>
        <Card className="mb-5 border-amber-200 bg-amber-50/50">
          <Text className="text-sm font-bold text-slate-900">
            3-Year Non-Transfer & Lock-In Agreement
          </Text>
          <Text className="mt-2 text-xs leading-5 text-slate-700">
            1. This agreement is executed between the Land Admin and the Buyer for{' '}
            {sharePct.toFixed(0)}% ({formatArea(ownedArea)}) of Plot #{plot.plot_number}.
            {'\n'}2. The Buyer agrees that they will NOT sell, transfer, or sub-lease
            this land/plot share to any third party for the next 3 years (until{' '}
            {lockEndDate}).{'\n'}3. All legal documents (Ownership Record, EC, NOC) are
            verified and subject to this 3-year lock-in covenant.
          </Text>

          <Pressable
            onPress={() => setAcceptedTerms((v) => !v)}
            className="mt-3.5 flex-row items-center rounded-xl border border-amber-300 bg-white p-3"
          >
            <View
              className={`mr-3 h-5 w-5 items-center justify-center rounded border ${
                acceptedTerms
                  ? 'border-emerald-700 bg-emerald-700'
                  : 'border-slate-400 bg-white'
              }`}
            >
              {acceptedTerms && <Text className="text-xs font-bold text-white">✓</Text>}
            </View>
            <Text className="flex-1 text-xs font-semibold text-slate-800">
              I agree to the 3-year lock-in Terms & Conditions and cannot sell this land
              for 3 years.
            </Text>
          </Pressable>
        </Card>

        <Button
          title={
            paymentMode === 'emi'
              ? `Confirm 3-Year Agreement & Start EMI (${formatCurrency(
                  emiDetails.monthlyEmi
                )}/mo)`
              : `Confirm 3-Year Agreement & Pay ${formatCurrency(payableAmount)}`
          }
          onPress={handleConfirmPurchase}
          loading={submitting}
          disabled={!acceptedTerms}
        />
        </View>
      </ScrollView>
    </View>
  );
}
