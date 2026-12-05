import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  IndianRupee,
  MapPin,
  PieChart,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react-native';
import { Booking } from '@/types';
import { adminService } from '@/services/adminService';
import { useDealerCompliance } from '@/hooks/useDealerCompliance';
import { useSyncData } from '@/hooks/useSyncData';
import { PageAlertBanner } from '@/components/common/PageAlertBanner';
import { showAlert } from '@/utils/alert';
import {
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
  formatDate,
} from '@/utils/format';

import { SERIF_STYLE } from '@/constants/theme';

type BookingFilter = 'all' | 'pending' | 'paid';
type VerificationAction =
  | 'approve_payment'
  | 'reject_payment'
  | 'approve'
  | 'cancel';

function isPendingStatus(status: Booking['status']): boolean {
  return status === 'pending' || status === 'payment_pending';
}

function isPaidOrConfirmedStatus(status: Booking['status']): boolean {
  return status === 'paid' || status === 'confirmed';
}

function formatMethodLabel(method?: string | null): string {
  if (!method) return 'Online';
  const map: Record<string, string> = {
    upi: 'UPI',
    card: 'Card',
    netbanking: 'NetBanking',
    bank: 'Bank Transfer',
  };
  return map[method.toLowerCase()] || method.toUpperCase();
}

function getStatusMeta(status: Booking['status']) {
  if (isPendingStatus(status)) {
    return {
      barClass: 'bg-amber-400',
      badgeBg: 'bg-amber-100',
      badgeText: 'text-amber-800',
      label: 'Pending Payment Verification',
    };
  }
  if (status === 'paid') {
    return {
      barClass: 'bg-[#047857]',
      badgeBg: 'bg-emerald-100',
      badgeText: 'text-emerald-800',
      label: 'Paid & Active',
    };
  }
  if (status === 'confirmed') {
    return {
      barClass: 'bg-[#1d4d40]',
      badgeBg: 'bg-[#1d4d40]/10',
      badgeText: 'text-[#1d4d40]',
      label: 'Confirmed Allotment',
    };
  }
  return {
    barClass: 'bg-rose-400',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-800',
    label: 'Cancelled',
  };
}

function getPaymentSummary(b: Booking) {
  const mode = b.emi_plan ? 'emi' : b.payment_mode || 'full';
  const emiMonths = b.emi_plan?.total_months || b.emi_months || 12;
  const modeLabel = mode === 'emi' ? `EMI (${emiMonths} Months)` : 'Full Payment';
  const methodLabel = formatMethodLabel(b.payment_method);
  return { mode, emiMonths, modeLabel, methodLabel };
}

export default function AdminBookingsScreen() {
  const { guardAction } = useDealerCompliance();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<BookingFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerBooking, setDrawerBooking] = useState<Booking | null>(null);
  const [submittingAction, setSubmittingAction] =
    useState<VerificationAction | null>(null);
  const listRef = useRef<FlatList<Booking>>(null);

  const loadBookings = useCallback(async () => {
    try {
      const data = await adminService.getBookings();
      setBookings(data);
      setDrawerBooking((prev) =>
        prev ? data.find((b) => b.id === prev.id) || prev : null
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useSyncData(loadBookings, { intervalMs: 30_000, enabled: !drawerBooking });

  const stats = useMemo(() => {
    const pendingList = bookings.filter((b) => isPendingStatus(b.status));
    const paidList = bookings.filter((b) => isPaidOrConfirmedStatus(b.status));
    const pendingValue = pendingList.reduce(
      (sum, b) => sum + Number(b.quoted_amount || 0),
      0
    );
    return {
      totalCount: bookings.length,
      pendingCount: pendingList.length,
      paidCount: paidList.length,
      pendingValue,
    };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (filter === 'pending' && !isPendingStatus(b.status)) return false;
      if (filter === 'paid' && !isPaidOrConfirmedStatus(b.status)) return false;
      if (!q) return true;
      const haystack = [
        b.plot_number ? `Plot ${b.plot_number}` : `Plot #${b.plot}`,
        b.project_name || '',
        b.layout_name || '',
        b.username || '',
        b.booking_ref || '',
        b.invoice_id || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [bookings, filter, searchQuery]);

  const handleAction = async (id: number, action: VerificationAction) => {
    if (!guardAction('manage bookings')) return;
    setSubmittingAction(action);
    try {
      let updated: Booking;
      if (action === 'approve_payment') {
        updated = await adminService.approveBookingPayment(id);
      } else if (action === 'reject_payment') {
        updated = await adminService.rejectBookingPayment(id);
      } else if (action === 'approve') {
        updated = await adminService.approveBooking(id);
      } else {
        updated = await adminService.cancelBooking(id);
      }
      setDrawerBooking(updated);
      await loadBookings();
    } catch (err: any) {
      showAlert('Action Failed', err?.message || 'Could not update booking.');
    } finally {
      setSubmittingAction(null);
    }
  };

  const renderDrawer = () => {
    if (!drawerBooking) return null;
    const b = drawerBooking;
    const statusMeta = getStatusMeta(b.status);
    const { mode, emiMonths, modeLabel, methodLabel } = getPaymentSummary(b);
    const totalUnits = b.total_fraction_units || 100;
    const sharePct = calculateSharePercentage(b.fraction_units, totalUnits);
    const ownedArea = calculateOwnedArea(
      b.plot_area_sqft || 0,
      b.fraction_units,
      totalUnits
    );
    const plotTitle = b.plot_number
      ? `Plot ${b.plot_number}`
      : `Plot #${b.plot}`;
    const projectTitle = b.project_name || 'Project';
    const buyerName = b.username ? `@${b.username}` : `User #${b.user}`;
    const monthlyAmt = b.emi_plan?.monthly_amount
      ? Number(b.emi_plan.monthly_amount)
      : null;

    return (
      <Modal
        visible={!!drawerBooking}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!submittingAction) setDrawerBooking(null);
        }}
      >
        <Pressable
          onPress={() => !submittingAction && setDrawerBooking(null)}
          className="flex-1 items-center justify-end bg-[#0d1f1a]/55 sm:justify-center sm:p-4"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-t-3xl border border-[#dce3da] bg-white sm:rounded-3xl"
          >
            {/* Modal Header */}
            <View className="flex-row items-start justify-between gap-3 border-b border-[#dce3da] bg-[#1d4d40] px-6 py-4">
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <ShieldCheck size={14} color="#c6ad78" />
                  <Text className="text-[11px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
                    Payment Verification & Actions
                  </Text>
                </View>
                <Text
                  style={SERIF_STYLE}
                  className="mt-1 text-xl font-semibold text-white"
                >
                  {plotTitle} • {projectTitle}
                </Text>
                <Text className="mt-0.5 text-xs text-white/75">
                  {b.booking_ref || `Booking #${b.id}`}
                  {b.invoice_id ? ` • ${b.invoice_id}` : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => !submittingAction && setDrawerBooking(null)}
                className="rounded-full bg-white/10 p-2"
              >
                <X size={16} color="#ffffff" />
              </Pressable>
            </View>

            <ScrollView
              className="max-h-[75vh]"
              contentContainerStyle={{ padding: 24, gap: 16 }}
            >
              {/* Status Row */}
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-[#5C6B62]">
                  Current Status
                </Text>
                <View className={`rounded-full px-3 py-1 ${statusMeta.badgeBg}`}>
                  <Text
                    className={`text-[11px] font-bold uppercase ${statusMeta.badgeText}`}
                  >
                    {statusMeta.label}
                  </Text>
                </View>
              </View>

              {/* Details Grid */}
              <View className="gap-3.5 rounded-2xl border border-[#dce3da] bg-[#f7f8f4] p-4">
                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#5C6B62]">Buyer</Text>
                    <Text className="mt-0.5 text-xs font-bold text-[#1d4d40]">
                      {buyerName}
                    </Text>
                    <Text className="text-[11px] text-[#5C6B62]">
                      {b.user_phone || b.user_email || `User ID #${b.user}`}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#5C6B62]">
                      Property & Share
                    </Text>
                    <Text className="mt-0.5 text-xs font-bold text-[#1d4d40]">
                      {sharePct}% ({formatArea(ownedArea)})
                    </Text>
                    <Text className="text-[11px] text-[#5C6B62]">
                      {b.layout_name || 'Main Layout'}
                    </Text>
                  </View>
                </View>

                <View className="h-[1px] bg-[#dce3da]" />

                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#5C6B62]">
                      Payment Method
                    </Text>
                    <Text className="mt-0.5 text-xs font-bold text-[#1d4d40]">
                      {methodLabel} • {modeLabel}
                    </Text>
                    <Text className="text-[11px] text-[#5C6B62]">
                      {b.reference_number
                        ? `Ref: ${b.reference_number}`
                        : `Booked ${formatDate(b.created_at)}`}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#5C6B62]">
                      Amount Payable
                    </Text>
                    <Text className="mt-0.5 text-base font-bold text-[#047857]">
                      {formatCurrency(b.quoted_amount)}
                    </Text>
                    <Text className="text-[11px] text-[#5C6B62]">
                      {mode === 'emi' && monthlyAmt
                        ? `${formatCurrency(monthlyAmt)}/mo × ${emiMonths} mos`
                        : formatDate(b.created_at)}
                    </Text>
                  </View>
                </View>
              </View>

              {/* EMI Banner */}
              {mode === 'emi' && (
                <View className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <Text className="text-xs leading-5 text-amber-900">
                    <Text className="font-bold">EMI Plan: </Text>
                    {emiMonths} monthly installments
                    {monthlyAmt ? ` of ${formatCurrency(monthlyAmt)}` : ''}.
                    Confirming payment marks the first installment paid and
                    activates the EMI schedule.
                  </Text>
                </View>
              )}

              {/* Actions */}
              {isPendingStatus(b.status) ? (
                <View className="gap-2.5">
                  <Pressable
                    disabled={!!submittingAction}
                    onPress={() => handleAction(b.id, 'approve_payment')}
                    className="flex-row items-center justify-center gap-2 rounded-xl bg-[#1d4d40] px-4 py-3.5"
                  >
                    {submittingAction === 'approve_payment' ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Check size={15} color="#ffffff" />
                    )}
                    <Text className="text-xs font-bold text-white">
                      Confirm Payment Received
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={!!submittingAction}
                    onPress={() => handleAction(b.id, 'reject_payment')}
                    className="flex-row items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5"
                  >
                    {submittingAction === 'reject_payment' ? (
                      <ActivityIndicator size="small" color="#be123c" />
                    ) : (
                      <X size={15} color="#be123c" />
                    )}
                    <Text className="text-xs font-bold text-rose-700">
                      Reject & Release Shares
                    </Text>
                  </Pressable>
                </View>
              ) : b.status === 'paid' ? (
                <View className="gap-2.5">
                  <Pressable
                    disabled={!!submittingAction}
                    onPress={() => handleAction(b.id, 'approve')}
                    className="flex-row items-center justify-center gap-2 rounded-xl bg-[#047857] px-4 py-3.5"
                  >
                    {submittingAction === 'approve' ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Check size={15} color="#ffffff" />
                    )}
                    <Text className="text-xs font-bold text-white">
                      Confirm Allotment
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={!!submittingAction}
                    onPress={() => handleAction(b.id, 'cancel')}
                    className="flex-row items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5"
                  >
                    {submittingAction === 'cancel' ? (
                      <ActivityIndicator size="small" color="#be123c" />
                    ) : (
                      <X size={15} color="#be123c" />
                    )}
                    <Text className="text-xs font-bold text-rose-700">
                      Cancel Booking
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View className="rounded-xl bg-[#f7f8f4] p-3.5">
                  <Text className="text-center text-xs font-semibold text-[#5C6B62]">
                    No further verification actions required.
                  </Text>
                </View>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    );
  };

  return (
    <View className="flex-1 bg-[#f5f6f2]">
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
            paddingBottom: 56,
            maxWidth: 1440,
            width: '100%',
            alignSelf: 'center',
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadBookings();
              }}
            />
          }
          ListHeaderComponent={
            <View className="mb-5 gap-4">
              {/* Top Header + Search & Filter Bar */}
              <View className="flex-row flex-wrap items-end justify-between gap-4">
                <View>
                  <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#b69d68]">
                    RESERVATIONS & APPROVALS
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="mt-1 text-3xl font-semibold text-[#1d4d40]"
                  >
                    Manage Bookings
                  </Text>
                  <Text className="mt-0.5 text-xs text-[#5C6B62]">
                    Verify pending buyer payments, issue invoices, or release
                    held shares
                  </Text>
                </View>

                <View className="flex-row flex-wrap items-center gap-2">
                  <View className="flex-row items-center gap-2 rounded-full border border-[#dce3da] bg-white px-3 py-1.5">
                    <Search size={14} color="#849188" />
                    <TextInput
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      placeholder="Search plot, buyer, ref..."
                      placeholderTextColor="#849188"
                      className="w-44 text-xs text-[#1d4d40]"
                    />
                  </View>

                  <View className="flex-row items-center gap-1 rounded-full border border-[#dce3da] bg-white p-1">
                    {(
                      [
                        { key: 'all', label: `All (${stats.totalCount})` },
                        {
                          key: 'pending',
                          label: `Pending (${stats.pendingCount})`,
                        },
                        { key: 'paid', label: `Paid (${stats.paidCount})` },
                      ] as const
                    ).map((tab) => {
                      const active = filter === tab.key;
                      return (
                        <Pressable
                          key={tab.key}
                          onPress={() => setFilter(tab.key)}
                          className={`rounded-full px-3 py-1 ${
                            active ? 'bg-[#1d4d40]' : 'bg-transparent'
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
                  const idx = filteredBookings.findIndex(
                    (b) => b.id === targetId
                  );
                  if (idx >= 0) {
                    listRef.current?.scrollToIndex({
                      index: idx,
                      animated: true,
                      viewPosition: 0.2,
                    });
                  }
                }}
              />

              {/* Icon-Led KPI Strip */}
              <View className="flex-col gap-3 sm:flex-row">
                <View className="w-full flex-row items-center gap-3.5 rounded-2xl border border-[#dce3da] bg-white p-4 sm:flex-1">
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
                    <Clock size={20} color="#b45309" />
                  </View>
                  <View>
                    <Text className="text-xs text-[#5C6B62]">
                      Pending Verification
                    </Text>
                    <Text className="text-base font-bold text-amber-700">
                      {stats.pendingCount}{' '}
                      {stats.pendingCount === 1 ? 'Booking' : 'Bookings'}
                    </Text>
                  </View>
                </View>

                <View className="w-full flex-row items-center gap-3.5 rounded-2xl border border-[#dce3da] bg-white p-4 sm:flex-1">
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#faf3e4]">
                    <IndianRupee size={20} color="#9a7b3e" />
                  </View>
                  <View>
                    <Text className="text-xs text-[#5C6B62]">
                      Pending Settlement
                    </Text>
                    <Text className="text-base font-bold text-[#1d4d40]">
                      {formatCurrency(stats.pendingValue)}
                    </Text>
                  </View>
                </View>

                <View className="w-full flex-row items-center gap-3.5 rounded-2xl border border-[#dce3da] bg-white p-4 sm:flex-1">
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
                    <CheckCircle2 size={20} color="#047857" />
                  </View>
                  <View>
                    <Text className="text-xs text-[#5C6B62]">
                      Confirmed & Paid
                    </Text>
                    <Text className="text-base font-bold text-emerald-700">
                      {stats.paidCount}{' '}
                      {stats.paidCount === 1 ? 'Booking' : 'Bookings'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View className="items-center rounded-2xl border border-[#dce3da] bg-white p-10">
              <Text className="text-sm font-semibold text-[#1d4d40]">
                No bookings match your current filter
              </Text>
              <Text className="mt-1 text-xs text-[#5C6B62]">
                Try switching filters or clearing the search box.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const statusMeta = getStatusMeta(item.status);
            const { modeLabel, methodLabel } = getPaymentSummary(item);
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
            const plotCode = item.plot_number
              ? `P${item.plot_number}`
              : `P${item.plot}`;
            const plotTitle = item.plot_number
              ? `Plot ${item.plot_number}`
              : `Plot #${item.plot}`;
            const projectTitle = item.project_name || 'Project';
            const buyerName = item.username
              ? `@${item.username}`
              : `User #${item.user}`;

            return (
              <View className="relative mb-3.5 overflow-hidden rounded-2xl border border-[#dce3da] bg-white p-5">
                <View
                  className={`absolute bottom-0 left-0 top-0 w-1.5 ${statusMeta.barClass}`}
                />
                <View className="gap-3.5 pl-2.5">
                  {/* Top Row */}
                  <View className="flex-row flex-wrap items-start justify-between gap-3">
                    <View className="flex-1 flex-row items-center gap-3">
                      <View className="h-11 w-11 items-center justify-center rounded-xl bg-[#1d4d40]">
                        <Text className="text-sm font-bold text-[#c6ad78]">
                          {plotCode}
                        </Text>
                      </View>
                      <View className="flex-1">
                        <View className="flex-row flex-wrap items-center gap-2">
                          <Text
                            style={SERIF_STYLE}
                            className="text-xl font-bold text-[#1d4d40]"
                          >
                            {plotTitle} • {projectTitle}
                          </Text>
                          <View className="rounded bg-[#f0f3ee] px-2 py-0.5">
                            <Text className="text-xs font-semibold text-[#5C6B62]">
                              {item.booking_ref || `#${item.id}`}
                            </Text>
                          </View>
                          {!!item.invoice_id && (
                            <View className="rounded bg-emerald-50 px-2 py-0.5">
                              <Text className="text-xs font-semibold text-emerald-700">
                                {item.invoice_id}
                              </Text>
                            </View>
                          )}
                        </View>

                        <View className="mt-1 flex-row flex-wrap items-center gap-3">
                          <View className="flex-row items-center gap-1">
                            <MapPin size={13} color="#b69d68" />
                            <Text className="text-xs text-[#5C6B62]">
                              {item.layout_name || 'Main Layout'}
                            </Text>
                          </View>
                          <View className="flex-row items-center gap-1">
                            <User size={13} color="#849188" />
                            <Text className="text-xs text-[#5C6B62]">
                              {buyerName}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View
                      className={`rounded-full px-2.5 py-1 ${statusMeta.badgeBg}`}
                    >
                      <Text
                        className={`text-[11px] font-bold uppercase ${statusMeta.badgeText}`}
                      >
                        {statusMeta.label}
                      </Text>
                    </View>
                  </View>

                  {/* Bottom Summary Bar + Single Action Button */}
                  <View className="flex-row flex-wrap items-center justify-between gap-3">
                    <View className="min-w-[260px] flex-1 flex-row flex-wrap items-center gap-4 rounded-xl bg-[#f7f8f4] px-4 py-3">
                      <View className="flex-row items-center gap-1.5">
                        <PieChart size={14} color="#b69d68" />
                        <Text className="text-xs font-semibold text-[#1d4d40]">
                          {sharePct}% Share ({formatArea(ownedArea)})
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1.5">
                        <CreditCard size={14} color="#1d4d40" />
                        <Text className="text-xs font-semibold text-[#1d4d40]">
                          {methodLabel} • {modeLabel}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1.5">
                        <Calendar size={14} color="#849188" />
                        <Text className="text-xs text-[#5C6B62]">
                          {formatDate(item.created_at)}
                        </Text>
                      </View>
                      <Text className="ml-auto text-base font-bold text-[#1d4d40]">
                        {formatCurrency(item.quoted_amount)}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => setDrawerBooking(item)}
                      className="flex-row items-center gap-2 rounded-xl bg-[#1d4d40] px-4 py-3"
                    >
                      <SlidersHorizontal size={14} color="#ffffff" />
                      <Text className="text-xs font-bold text-white">
                        Verify & Actions
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}
      {renderDrawer()}
    </View>
  );
}
