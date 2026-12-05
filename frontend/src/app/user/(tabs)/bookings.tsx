import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  FileText,
  Info,
  Lock,
  Map,
  MapPin,
  Maximize2,
  PieChart,
} from 'lucide-react-native';
import { Booking } from '@/types';
import { bookingService, LocalAgreementRecord } from '@/services/bookingService';
import { showAlert } from '@/utils/alert';
import {
  calculateMonthlyEmi,
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
  formatDate,
  getThreeYearLockEndDate,
} from '@/utils/format';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { PageAlertBanner } from '@/components/common/PageAlertBanner';
import { SavedPaymentsModal } from '@/components/common/SavedPaymentsModal';
import { SERIF_STYLE } from '@/constants/theme';
import { useSyncData } from '@/hooks/useSyncData';

type BookingFilter = 'all' | 'paid' | 'pending';

function getPlotShortCode(plotNumber?: string, plotId?: number): string {
  const raw = (plotNumber || '').trim();
  const digits = raw.match(/\d+/)?.[0];
  if (digits) return `P${digits}`;
  if (raw) return raw.slice(0, 3).toUpperCase();
  return `P${plotId ?? ''}`;
}

function formatElapsedTime(isoString: string): string {
  const start = new Date(isoString).getTime();
  if (Number.isNaN(start)) return '—';
  const diffDays = Math.max(0, Math.floor((Date.now() - start) / 86_400_000));
  if (diffDays === 0) return 'Today';
  if (diffDays < 30) return `${diffDays} ${diffDays === 1 ? 'day' : 'days'}`;
  const months = Math.floor(diffDays / 30);
  const remDays = diffDays % 30;
  if (months < 12) {
    return remDays > 0 ? `${months} mo ${remDays} d` : `${months} mo`;
  }
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  return remMonths > 0 ? `${years} yr ${remMonths} mo` : `${years} yr`;
}

function addMonthsIso(isoString: string, months: number): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
}

export default function UserBookingsScreen() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [agreementsMap, setAgreementsMap] = useState<
    Record<number, LocalAgreementRecord>
  >({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<BookingFilter>('all');
  const [highlightedId, setHighlightedId] = useState<number | null>(null);
  const [docsBooking, setDocsBooking] = useState<Booking | null>(null);
  const [detailsBooking, setDetailsBooking] = useState<Booking | null>(null);
  const [savedPaymentsOpen, setSavedPaymentsOpen] = useState(false);
  const listRef = useRef<FlatList<Booking>>(null);

  const loadBookings = useCallback(async () => {
    try {
      const data = await bookingService.getMyBookings();
      setBookings(data);
      const syncedAgreements =
        await bookingService.syncLocalAgreementsWithBackend(data);
      const map: Record<number, LocalAgreementRecord> = {};
      syncedAgreements.forEach((a) => {
        map[a.bookingId] = a;
      });
      setAgreementsMap(map);
    } catch {
      // Offline / backend unreachable fallback: use cached local agreements
      const localAgreements = await bookingService
        .getLocalAgreements()
        .catch(() => []);
      const map: Record<number, LocalAgreementRecord> = {};
      localAgreements.forEach((a) => {
        map[a.bookingId] = a;
      });
      setAgreementsMap(map);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useSyncData(loadBookings, {
    intervalMs: 30_000,
    enabled: !docsBooking && !detailsBooking && !savedPaymentsOpen,
  });

  const handlePayNow = async (booking: Booking) => {
    try {
      const payment = await bookingService.createPayment(booking.id);
      await bookingService.confirmDemoPayment(payment.id);
      showAlert('Payment Complete', 'Your ownership share is now active.');
      loadBookings();
    } catch (err: any) {
      showAlert('Payment Error', err?.message || 'Could not process payment.');
    }
  };

  const paidBookings = useMemo(
    () => bookings.filter((b) => b.status === 'paid' || b.status === 'confirmed'),
    [bookings]
  );
  const pendingBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'pending' || b.status === 'payment_pending'
      ),
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    if (filter === 'paid') return paidBookings;
    if (filter === 'pending') return pendingBookings;
    return bookings;
  }, [bookings, paidBookings, pendingBookings, filter]);

  const summary = useMemo(() => {
    const ownedSqft = paidBookings.reduce((sum, b) => {
      return (
        sum +
        calculateOwnedArea(
          b.plot_area_sqft || 0,
          b.fraction_units,
          b.total_fraction_units || 100
        )
      );
    }, 0);
    const totalPaid = paidBookings.reduce(
      (sum, b) => sum + Number(b.quoted_amount || 0),
      0
    );
    return {
      activePlots: paidBookings.length,
      ownedSqft,
      totalPaid,
    };
  }, [paidBookings]);

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#1d4d40" />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={filteredBookings}
          keyExtractor={(item) => String(item.id)}
          className="px-4 sm:px-6 lg:px-8"
          contentContainerStyle={{
            paddingTop: 24,
            paddingBottom: 48,
            maxWidth: 1440,
            width: '100%',
            alignSelf: 'center',
          }}
          ListHeaderComponent={
            <View className="mb-5 gap-4">
              {/* Header + Filter Pills */}
              <View className="flex-row flex-wrap items-end justify-between gap-3">
                <View>
                  <Text className="text-xs font-bold uppercase tracking-[2px] text-[#b69d68]">
                    BUYER RESERVATIONS
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="mt-1 text-4xl font-semibold text-[#1d4d40]"
                  >
                    My Bookings
                  </Text>
                  <Text className="mt-1 text-sm text-[#5C6B62]">
                    Your reserved plots, invoices, and ownership proofs
                  </Text>
                </View>

                <View className="flex-row flex-wrap items-center gap-2">
                  <Pressable
                    onPress={() => setSavedPaymentsOpen(true)}
                    className="flex-row items-center gap-1.5 rounded-full border border-[#dce3da] bg-white px-3.5 py-1.5 hover:bg-[#eaf0e8] active:opacity-80"
                  >
                    <CreditCard size={14} color="#1d4d40" strokeWidth={2} />
                    <Text className="text-xs font-bold text-[#1d4d40]">
                      Saved Payments
                    </Text>
                  </Pressable>

                  <View className="flex-row items-center gap-1 rounded-full border border-[#dce3da] bg-white p-1">
                  {(
                    [
                      { key: 'all', label: `All (${bookings.length})` },
                      { key: 'paid', label: `Paid (${paidBookings.length})` },
                      {
                        key: 'pending',
                        label: `Pending (${pendingBookings.length})`,
                      },
                    ] as { key: BookingFilter; label: string }[]
                  ).map((tab) => {
                    const active = filter === tab.key;
                    return (
                      <Pressable
                        key={tab.key}
                        onPress={() => setFilter(tab.key)}
                        className={`rounded-full px-3.5 py-1.5 ${
                          active ? 'bg-[#1d4d40]' : 'hover:bg-[#eaf0e8]'
                        }`}
                      >
                        <Text
                          className={`text-xs font-semibold ${
                            active ? 'text-white' : 'text-[#5C6B62]'
                          }`}
                        >
                          {tab.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                  </View>
                </View>
              </View>

              <PageAlertBanner
                page="bookings"
                onJumpToTarget={(targetId) => {
                  if (!targetId) return;
                  setFilter('all');
                  const idx = bookings.findIndex((b) => b.id === targetId);
                  if (idx >= 0) {
                    listRef.current?.scrollToIndex({
                      index: idx,
                      animated: true,
                      viewPosition: 0.2,
                    });
                  }
                  setHighlightedId(targetId);
                  setTimeout(() => setHighlightedId(null), 1800);
                }}
              />

              {/* Emerald & Gold Summary Strip */}
              {bookings.length > 0 && (
                <View className="flex-col gap-3 sm:flex-row">
                  <View className="w-full flex-row items-center gap-3.5 rounded-2xl border border-[#dce3da] bg-white p-4 sm:flex-1">
                    <View className="h-11 w-11 items-center justify-center rounded-xl bg-[#eaf0e8]">
                      <Map size={20} color="#1d4d40" strokeWidth={1.8} />
                    </View>
                    <View>
                      <Text className="text-xs font-medium text-[#5C6B62]">
                        Active Plots
                      </Text>
                      <Text className="text-lg font-bold text-[#1d4d40]">
                        {summary.activePlots}{' '}
                        {summary.activePlots === 1 ? 'Plot' : 'Plots'}
                      </Text>
                    </View>
                  </View>

                  <View className="w-full flex-row items-center gap-3.5 rounded-2xl border border-[#dce3da] bg-white p-4 sm:flex-1">
                    <View className="h-11 w-11 items-center justify-center rounded-xl bg-[#faf3e4]">
                      <Maximize2 size={20} color="#9a7b3e" strokeWidth={1.8} />
                    </View>
                    <View>
                      <Text className="text-xs font-medium text-[#5C6B62]">
                        Owned Area
                      </Text>
                      <Text className="text-lg font-bold text-[#1d4d40]">
                        {formatArea(summary.ownedSqft)}
                      </Text>
                    </View>
                  </View>

                  <View className="w-full flex-row items-center gap-3.5 rounded-2xl border border-[#dce3da] bg-white p-4 sm:flex-1">
                    <View className="h-11 w-11 items-center justify-center rounded-xl bg-emerald-50">
                      <CheckCircle2
                        size={20}
                        color="#047857"
                        strokeWidth={1.8}
                      />
                    </View>
                    <View>
                      <Text className="text-xs font-medium text-[#5C6B62]">
                        Total Paid
                      </Text>
                      <Text className="text-lg font-bold text-emerald-700">
                        {formatCurrency(summary.totalPaid)}
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadBookings();
              }}
            />
          }
          renderItem={({ item }) => {
            const totalUnits = item.total_fraction_units || 100;
            const sharePct = calculateSharePercentage(
              item.fraction_units,
              totalUnits
            );
            const ownedArea = calculateOwnedArea(
              item.plot_area_sqft || 0,
              item.fraction_units,
              totalUnits
            );
            const plotTitle = item.plot_number || `Plot #${item.plot}`;
            const projectTitle = item.project_name
              ? `${plotTitle} • ${item.project_name}`
              : plotTitle;
            const refLabel = item.booking_ref || `BK-${item.id}`;

            return (
              <View
                className={`relative mb-3.5 overflow-hidden rounded-2xl border bg-white p-5 ${
                  highlightedId === item.id
                    ? 'border-2 border-[#c6ad78] bg-[#eaf0e8]/40'
                    : 'border-[#e2e7df]'
                }`}
              >
                {/* Gold Left Accent Bar */}
                <View className="absolute bottom-0 left-0 top-0 w-1.5 bg-[#b69d68]" />

                <View className="pl-2.5">
                  {/* Top Row */}
                  <View className="flex-row flex-wrap items-start justify-between gap-3">
                    <View className="flex-row items-center gap-3">
                      <View className="h-12 w-12 items-center justify-center rounded-xl bg-[#1d4d40]">
                        <Text className="text-base font-bold text-[#c6ad78]">
                          {getPlotShortCode(item.plot_number, item.plot)}
                        </Text>
                      </View>
                      <View>
                        <Text
                          style={SERIF_STYLE}
                          className="text-xl font-bold text-[#1d4d40]"
                        >
                          {projectTitle}
                        </Text>
                        {!!item.layout_name && (
                          <View className="mt-0.5 flex-row items-center gap-1.5">
                            <MapPin
                              size={14}
                              color="#b69d68"
                              strokeWidth={2}
                            />
                            <Text className="text-sm text-[#5C6B62]">
                              {item.layout_name}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <Badge
                      label={
                        item.status === 'payment_pending' &&
                        item.payment_status === 'pending'
                          ? 'Pending Payment Verification'
                          : item.status
                      }
                      variant={getStatusVariant(item.status)}
                    />
                  </View>

                  {/* Middle Share & Price Box */}
                  <View className="mt-4 flex-row flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f7f8f4] px-4 py-3.5">
                    <View className="flex-row flex-wrap items-center gap-4">
                      <View className="flex-row items-center gap-1.5">
                        <PieChart size={16} color="#b69d68" strokeWidth={1.8} />
                        <Text className="text-sm font-semibold text-[#1d4d40]">
                          {sharePct.toFixed(0)}% Share ({formatArea(ownedArea)})
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1.5">
                        <Calendar size={16} color="#849188" strokeWidth={1.8} />
                        <Text className="text-sm text-[#5C6B62]">
                          {formatDate(item.created_at)}
                        </Text>
                      </View>
                    </View>
                    <Text className="text-lg font-bold text-[#1d4d40]">
                      {formatCurrency(item.quoted_amount)}
                    </Text>
                  </View>

                  {/* Footer Row: Refs + Actions */}
                  <View className="mt-4 flex-row flex-wrap items-center justify-between gap-3">
                    <View className="flex-row flex-wrap items-center gap-2">
                      <View className="rounded-md bg-[#f0f3ee] px-2.5 py-1">
                        <Text className="text-xs font-semibold text-[#5C6B62]">
                          {refLabel}
                        </Text>
                      </View>
                      {!!item.invoice_id && (
                        <View className="rounded-md bg-[#f0f3ee] px-2.5 py-1">
                          <Text className="text-xs font-semibold text-[#5C6B62]">
                            {item.invoice_id}
                          </Text>
                        </View>
                      )}
                      {(() => {
                        const localAgr = agreementsMap[item.id];
                        const mode = item.emi_plan
                          ? 'emi'
                          : item.payment_mode || localAgr?.paymentMode || 'full';
                        const months =
                          item.emi_plan?.total_months ||
                          item.emi_months ||
                          localAgr?.emiMonths ||
                          12;
                        return (
                          <View className="rounded-md bg-[#eaf0e8] px-2.5 py-1">
                            <Text className="text-xs font-semibold text-[#1d4d40]">
                              {mode === 'emi'
                                ? `EMI Plan (${months} mo)`
                                : 'Full Payment'}
                            </Text>
                          </View>
                        );
                      })()}
                      {item.status === 'payment_pending' &&
                        item.payment_status === 'pending' && (
                          <View className="rounded-md bg-amber-50 px-2.5 py-1">
                            <Text className="text-xs font-semibold text-amber-800">
                              Awaiting payment verification
                            </Text>
                          </View>
                        )}
                    </View>

                    <View className="flex-row flex-wrap items-center gap-2.5">
                      <Pressable
                        onPress={() => setDetailsBooking(item)}
                        className="flex-row items-center gap-1.5 rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-2 active:opacity-80"
                      >
                        <Info size={14} color="#1d4d40" strokeWidth={2} />
                        <Text className="text-sm font-bold text-[#1d4d40]">
                          View Details
                        </Text>
                      </Pressable>

                      {item.status === 'payment_pending' &&
                      item.payment_status !== 'pending' ? (
                        <Button
                          title="Complete Payment"
                          onPress={() => handlePayNow(item)}
                        />
                      ) : item.status === 'paid' ||
                        item.status === 'confirmed' ? (
                        <Pressable
                          onPress={() => setDocsBooking(item)}
                          className="flex-row items-center gap-1.5 rounded-lg border border-[#dce3da] bg-white px-3.5 py-2 active:opacity-80"
                        >
                          <FileText
                            size={15}
                            color="#b69d68"
                            strokeWidth={2}
                          />
                          <Text className="text-sm font-bold text-[#1d4d40]">
                            View Docs
                          </Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => router.push(`/user/plot/${item.plot}`)}
                        className="flex-row items-center gap-1 rounded-lg bg-[#1d4d40] px-4 py-2 active:opacity-85"
                      >
                        <Text className="text-sm font-bold text-white">
                          View Plot
                        </Text>
                        <ChevronRight size={16} color="#ffffff" strokeWidth={2} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View className="mt-12 items-center rounded-2xl border border-[#e2e7df] bg-white px-6 py-12">
              <Text className="text-base font-bold text-[#1d4d40]">
                {filter === 'pending'
                  ? 'No pending bookings'
                  : filter === 'paid'
                    ? 'No paid bookings yet'
                    : 'No bookings yet'}
              </Text>
              <Text className="mt-1 text-center text-sm text-[#5C6B62]">
                {filter === 'pending'
                  ? 'All your reservations are currently paid and confirmed.'
                  : 'Select any plot from Layouts to reserve a full or fractional share.'}
              </Text>
            </View>
          }
        />
      )}

      {/* Booking Proofs & Documents Modal */}
      <Modal
        visible={!!docsBooking}
        transparent
        animationType="fade"
        onRequestClose={() => setDocsBooking(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/45 p-4">
          <View className="w-full max-w-md rounded-2xl border border-[#e2e7df] bg-white p-6">
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1">
                <Text className="text-xs font-bold uppercase tracking-[1.6px] text-[#b69d68]">
                  BOOKING PROOFS & DOCUMENTS
                </Text>
                <Text className="mt-1 text-xl font-bold text-[#1d4d40]">
                  {docsBooking?.plot_number || `Plot #${docsBooking?.plot}`} •{' '}
                  {docsBooking?.booking_ref || `BK-${docsBooking?.id}`}
                </Text>
              </View>
              <Pressable
                onPress={() => setDocsBooking(null)}
                className="rounded-full border border-[#e2e7df] px-3.5 py-1.5"
              >
                <Text className="text-xs font-semibold text-[#5C6B62]">
                  Close
                </Text>
              </Pressable>
            </View>

            <View className="mt-4 gap-2.5">
              <View className="flex-row items-center justify-between rounded-xl bg-[#f7f8f4] p-3.5">
                <View className="flex-1 pr-2">
                  <Text className="text-sm font-bold text-[#1d4d40]">
                    Payment Invoice
                  </Text>
                  <Text className="text-xs text-[#5C6B62]">
                    {docsBooking?.invoice_id || 'Pending'} •{' '}
                    {formatCurrency(docsBooking?.quoted_amount)}
                  </Text>
                </View>
                <Badge
                  label={docsBooking?.invoice_id ? 'Ready' : 'Pending'}
                  variant={docsBooking?.invoice_id ? 'success' : 'warning'}
                />
              </View>

              <View className="flex-row items-center justify-between rounded-xl bg-[#f7f8f4] p-3.5">
                <View className="flex-1 pr-2">
                  <Text className="text-sm font-bold text-[#1d4d40]">
                    3-Year Lock-In Agreement
                  </Text>
                  <Text className="text-xs text-[#5C6B62]">
                    Signed Digital Covenant
                  </Text>
                </View>
                <Badge label="Ready" variant="success" />
              </View>

              <View className="flex-row items-center justify-between rounded-xl bg-[#f7f8f4] p-3.5">
                <View className="flex-1 pr-2">
                  <Text className="text-sm font-bold text-[#1d4d40]">
                    Ownership / Allotment Proof
                  </Text>
                  <Text className="text-xs text-[#5C6B62]">
                    Admin-uploaded receipt & registry copy
                  </Text>
                </View>
                <Badge label="Pending Upload" variant="warning" />
              </View>
            </View>
          </View>
        </View>
      </Modal>
      <SavedPaymentsModal
        visible={savedPaymentsOpen}
        onClose={() => setSavedPaymentsOpen(false)}
      />

      {/* Booking Details Modal */}
      <Modal
        visible={!!detailsBooking}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailsBooking(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/45 p-4">
          {detailsBooking &&
            (() => {
              const b = detailsBooking;
              const localAgr = agreementsMap[b.id];
              const dbPlan = b.emi_plan;
              const mode = dbPlan
                ? 'emi'
                : b.payment_mode || localAgr?.paymentMode || 'full';
              const emiMonths =
                dbPlan?.total_months ||
                b.emi_months ||
                localAgr?.emiMonths ||
                12;
              const totalUnits = b.total_fraction_units || 100;
              const sharePct = calculateSharePercentage(
                b.fraction_units,
                totalUnits
              );
              const ownedArea = calculateOwnedArea(
                b.plot_area_sqft || 0,
                b.fraction_units,
                totalUnits
              );
              const totalQuoted = Number(b.quoted_amount || 0);
              const isConfirmedPaid =
                b.status === 'paid' || b.status === 'confirmed';
              const emiCalc = calculateMonthlyEmi(totalQuoted, emiMonths);
              const monthlyEmiAmount = dbPlan
                ? Number(dbPlan.monthly_amount)
                : emiCalc.monthlyEmi;
              const paidAmount = dbPlan
                ? Number(dbPlan.total_paid_amount)
                : !isConfirmedPaid
                  ? 0
                  : mode === 'emi'
                    ? monthlyEmiAmount
                    : totalQuoted;
              const remainingAmount = Math.max(0, totalQuoted - paidAmount);
              const lockEnd = b.lock_end_date
                ? formatDate(b.lock_end_date)
                : getThreeYearLockEndDate(b.created_at);
              const nextPayDate = dbPlan?.next_due_date
                ? formatDate(dbPlan.next_due_date)
                : formatDate(addMonthsIso(b.created_at, 1));
              const emiEndDate = dbPlan?.end_date
                ? formatDate(dbPlan.end_date)
                : formatDate(addMonthsIso(b.created_at, emiMonths));

              const progressPct =
                totalQuoted > 0
                  ? Math.min(100, Math.round((paidAmount / totalQuoted) * 100))
                  : 0;
              const paidInstallments =
                dbPlan?.paid_installments_count ?? (isConfirmedPaid ? 1 : 0);
              const isPendingVerification =
                b.status === 'payment_pending' && b.payment_status === 'pending';

              return (
                <View className="w-full max-w-xl overflow-hidden rounded-3xl border border-[#dce3da] bg-white">
                  {/* Deep Emerald Modal Header */}
                  <View className="bg-[#1d4d40] px-6 py-5">
                    <View className="flex-row flex-wrap items-start justify-between gap-3">
                      <View className="flex-1">
                        <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#c6ad78]">
                          BOOKING DETAILS
                        </Text>
                        <Text
                          style={SERIF_STYLE}
                          className="mt-1 text-2xl font-semibold text-white"
                        >
                          {b.plot_number || `Plot #${b.plot}`} •{' '}
                          {b.project_name || 'Verified Land'}
                        </Text>
                        {!!b.layout_name && (
                          <View className="mt-1 flex-row items-center gap-1.5">
                            <MapPin size={13} color="#c6ad78" strokeWidth={2} />
                            <Text className="text-xs text-white/80">
                              {b.layout_name}
                            </Text>
                          </View>
                        )}
                      </View>

                      <View className="flex-row items-center gap-2">
                        {isConfirmedPaid && (
                          <Pressable
                            onPress={() => {
                              setDetailsBooking(null);
                              setDocsBooking(b);
                            }}
                            className="flex-row items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 active:opacity-80"
                          >
                            <FileText
                              size={13}
                              color="#c6ad78"
                              strokeWidth={2}
                            />
                            <Text className="text-xs font-bold text-white">
                              View Docs
                            </Text>
                          </Pressable>
                        )}
                        <Pressable
                          onPress={() => setDetailsBooking(null)}
                          className="rounded-full border border-white/25 px-3 py-1.5"
                        >
                          <Text className="text-xs font-semibold text-white/85">
                            Close
                          </Text>
                        </Pressable>
                      </View>
                    </View>

                    <View className="mt-3 flex-row flex-wrap items-center justify-between gap-2">
                      <Text className="text-xs font-medium text-white/75">
                        {b.booking_ref || `BK-${b.id}`}
                        {b.invoice_id
                          ? ` • ${b.invoice_id}`
                          : ' • Awaiting Invoice'}
                      </Text>
                      <Badge
                        label={
                          isPendingVerification
                            ? 'Pending Payment Verification'
                            : b.status
                        }
                        variant={getStatusVariant(b.status)}
                      />
                    </View>
                  </View>

                  {/* Body */}
                  <View className="gap-4 p-6">
                    {/* Payment Progress Card */}
                    <View className="rounded-2xl border border-[#e2e7df] bg-[#f7f8f4] p-4">
                      <View className="flex-row flex-wrap items-center justify-between gap-2">
                        <View className="flex-1">
                          <Text className="text-xs text-[#5C6B62]">
                            Payment Progress
                          </Text>
                          <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                            {mode === 'emi'
                              ? `EMI Plan • ${emiMonths} Months (${formatCurrency(
                                  monthlyEmiAmount
                                )}/mo)`
                              : 'Full Payment (One-Time Settlement)'}
                          </Text>
                        </View>
                        <View className="rounded-full bg-[#eaf0e8] px-3 py-1">
                          <Text className="text-xs font-bold text-[#1d4d40]">
                            {mode === 'emi'
                              ? `${paidInstallments} / ${emiMonths} Installments`
                              : `${progressPct}% Paid`}
                          </Text>
                        </View>
                      </View>

                      <View className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#dce3da]">
                        <View
                          style={{
                            width: `${Math.max(progressPct, isPendingVerification ? 4 : 0)}%`,
                          }}
                          className={`h-full rounded-full ${
                            isPendingVerification
                              ? 'bg-amber-500'
                              : 'bg-[#047857]'
                          }`}
                        />
                      </View>

                      <View className="mt-3 flex-row justify-between">
                        <Text className="text-xs text-[#5C6B62]">
                          Paid:{' '}
                          <Text className="text-sm font-bold text-emerald-700">
                            {formatCurrency(paidAmount)}
                          </Text>
                        </Text>
                        <Text className="text-xs text-[#5C6B62]">
                          Remaining:{' '}
                          <Text className="text-sm font-bold text-[#1d4d40]">
                            {formatCurrency(remainingAmount)}
                          </Text>
                        </Text>
                      </View>
                    </View>

                    {/* 2x2 Metrics */}
                    <View className="flex-row flex-wrap justify-between gap-3">
                      <View className="w-full flex-row items-start gap-3 rounded-xl border border-[#e7ebe4] bg-white p-3.5 sm:w-[48%]">
                        <View className="h-9 w-9 items-center justify-center rounded-lg bg-[#eaf0e8]">
                          <PieChart
                            size={16}
                            color="#1d4d40"
                            strokeWidth={2}
                          />
                        </View>
                        <View className="flex-1">
                          <Text className="text-xs text-[#5C6B62]">
                            Ownership Share
                          </Text>
                          <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                            {sharePct.toFixed(0)}% ({formatArea(ownedArea)})
                          </Text>
                        </View>
                      </View>

                      <View className="w-full flex-row items-start gap-3 rounded-xl border border-[#e7ebe4] bg-white p-3.5 sm:w-[48%]">
                        <View className="h-9 w-9 items-center justify-center rounded-lg bg-[#faf3e4]">
                          <Calendar
                            size={16}
                            color="#9a7b3e"
                            strokeWidth={2}
                          />
                        </View>
                        <View className="flex-1">
                          <Text className="text-xs text-[#5C6B62]">
                            Booking Date &amp; Elapsed
                          </Text>
                          <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                            {formatDate(b.created_at)} •{' '}
                            {formatElapsedTime(b.created_at)}
                          </Text>
                        </View>
                      </View>

                      <View className="w-full flex-row items-start gap-3 rounded-xl border border-[#e7ebe4] bg-white p-3.5 sm:w-[48%]">
                        <View className="h-9 w-9 items-center justify-center rounded-lg bg-emerald-50">
                          <Lock size={16} color="#047857" strokeWidth={2} />
                        </View>
                        <View className="flex-1">
                          <Text className="text-xs text-[#5C6B62]">
                            3-Year Lock-In Covenant
                          </Text>
                          <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                            Ends {lockEnd}
                          </Text>
                        </View>
                      </View>

                      <View className="w-full flex-row items-start gap-3 rounded-xl border border-[#e7ebe4] bg-white p-3.5 sm:w-[48%]">
                        <View className="h-9 w-9 items-center justify-center rounded-lg bg-[#f0f3ee]">
                          <CreditCard
                            size={16}
                            color="#1d4d40"
                            strokeWidth={2}
                          />
                        </View>
                        <View className="flex-1">
                          <Text className="text-xs text-[#5C6B62]">
                            Payment Plan
                          </Text>
                          <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                            {mode === 'emi'
                              ? `EMI (${emiMonths} mo)${
                                  dbPlan?.autopay_enabled ? ' • AutoPay' : ''
                                }`
                              : 'Full Payment'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* EMI Schedule Strip */}
                    {mode === 'emi' && (
                      <View className="gap-2.5 rounded-2xl border border-[#e2e7df] bg-white p-4">
                        <View className="flex-row items-center justify-between">
                          <Text className="text-xs font-bold uppercase tracking-wider text-[#b69d68]">
                            EMI SCHEDULE
                          </Text>
                          <Text className="text-xs font-semibold text-[#5C6B62]">
                            Paid Until {emiEndDate}
                          </Text>
                        </View>
                        <View className="flex-col gap-2 sm:flex-row">
                          <View className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 sm:flex-1">
                            <Text className="text-xs text-[#5C6B62]">
                              Next EMI Date
                            </Text>
                            <Text className="mt-0.5 text-xs font-bold text-amber-800">
                              {nextPayDate}
                            </Text>
                          </View>
                          <View className="w-full rounded-xl bg-[#f7f8f4] px-3 py-2.5 sm:flex-1">
                            <Text className="text-xs text-[#5C6B62]">
                              Monthly Amount
                            </Text>
                            <Text className="mt-0.5 text-xs font-bold text-[#1d4d40]">
                              {formatCurrency(monthlyEmiAmount)}/mo
                            </Text>
                          </View>
                        </View>
                      </View>
                    )}

                    {/* Footer Actions */}
                    <View className="flex-row flex-wrap items-center justify-end gap-2.5 border-t border-[#f0f3ee] pt-3">
                      <Pressable
                        onPress={() => setDetailsBooking(null)}
                        className="rounded-xl border border-[#dce3da] px-4 py-2"
                      >
                        <Text className="text-xs font-bold text-[#1d4d40]">
                          Close
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setDetailsBooking(null);
                          router.push(`/user/plot/${b.plot}`);
                        }}
                        className="rounded-xl bg-[#1d4d40] px-4 py-2"
                      >
                        <Text className="text-xs font-bold text-white">
                          View Plot →
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })()}
        </View>
      </Modal>
    </View>
  );
}
