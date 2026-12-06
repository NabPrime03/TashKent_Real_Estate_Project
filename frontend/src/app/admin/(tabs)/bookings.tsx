import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  useWindowDimensions,
  View,
} from 'react-native';
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  FileText,
  MapPin,
  PieChart,
  Printer,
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
import { Card } from '@/components/common/Card';
import { PageAlertBanner } from '@/components/common/PageAlertBanner';
import { showAlert } from '@/utils/alert';
import {
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
  formatDate,
} from '@/utils/format';
import {
  downloadBookingInvoice,
  printBookingInvoice,
} from '@/utils/invoice';

import { SERIF_STYLE } from '@/constants/theme';

type BookingFilter = 'all' | 'pending' | 'paid';
type SearchScope = 'all' | 'land' | 'plot' | 'buyer';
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

function formatPlotTitle(plotNumber?: string | null, plotId?: number): string {
  const raw = (plotNumber || '').trim();
  if (!raw) return `Plot #${plotId ?? ''}`;
  if (/^plot[\s#-]*\w+/i.test(raw)) {
    return raw.replace(/^plot\s*/i, 'Plot ');
  }
  return `Plot ${raw}`;
}

function formatPlotBadgeCode(plotNumber?: string | null, plotId?: number): string {
  const raw = (plotNumber || '').trim();
  if (!raw) return `P${plotId ?? ''}`;
  const stripped = raw.replace(/^plot[\s#-]*/i, '');
  return (stripped ? `P${stripped}` : raw).slice(0, 5).toUpperCase();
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
  const { width } = useWindowDimensions();
  const isSplitPane = width >= 1024;
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<BookingFilter>('all');
  const [searchScope, setSearchScope] = useState<SearchScope>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);
  const [drawerBooking, setDrawerBooking] = useState<Booking | null>(null);
  const [invoiceBooking, setInvoiceBooking] = useState<Booking | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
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

      const landFields = [b.project_name || '', b.layout_name || '']
        .join(' ')
        .toLowerCase();
      const plotFields = [
        b.plot_number || '',
        formatPlotTitle(b.plot_number, b.plot),
        `#${b.plot}`,
      ]
        .join(' ')
        .toLowerCase();
      const buyerFields = [b.username || '', `user #${b.user}`]
        .join(' ')
        .toLowerCase();

      if (searchScope === 'land') return landFields.includes(q);
      if (searchScope === 'plot') return plotFields.includes(q);
      if (searchScope === 'buyer') return buyerFields.includes(q);

      const haystack = [
        landFields,
        plotFields,
        buyerFields,
        b.booking_ref || '',
        b.invoice_id || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [bookings, filter, searchQuery, searchScope]);

  useEffect(() => {
    if (filteredBookings.length === 0) {
      setSelectedBookingId(null);
      return;
    }
    setSelectedBookingId((prev) =>
      prev && filteredBookings.some((b) => b.id === prev)
        ? prev
        : filteredBookings[0].id
    );
  }, [filteredBookings]);

  const activeBooking = useMemo(
    () =>
      filteredBookings.find((b) => b.id === selectedBookingId) ||
      filteredBookings[0] ||
      null,
    [filteredBookings, selectedBookingId]
  );

  const handleCopyText = (key: string, value?: string | null) => {
    if (!value) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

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

  const renderDetailPanel = (b: Booking, isModal: boolean) => {
    const statusMeta = getStatusMeta(b.status);
    const { mode, emiMonths, modeLabel, methodLabel } = getPaymentSummary(b);
    const totalUnits = b.total_fraction_units || 100;
    const sharePct = calculateSharePercentage(b.fraction_units, totalUnits);
    const ownedArea = calculateOwnedArea(
      b.plot_area_sqft || 0,
      b.fraction_units,
      totalUnits
    );
    const plotTitle = formatPlotTitle(b.plot_number, b.plot);
    const projectTitle = b.project_name || 'Project';
    const buyerName = b.username ? `@${b.username}` : `User #${b.user}`;
    const monthlyAmt = b.emi_plan?.monthly_amount
      ? Number(b.emi_plan.monthly_amount)
      : null;
    const quotedNum = Number(b.quoted_amount || 0);
    const effectiveRatePerSqft = ownedArea > 0 ? quotedNum / ownedArea : 0;
    const emiPaidAmt = b.emi_plan ? Number(b.emi_plan.total_paid_amount || 0) : 0;
    const emiRemainingAmt = Math.max(0, quotedNum - emiPaidAmt);

  return (
      <View className="overflow-hidden rounded-2xl border border-[#dce3da] bg-white">
        {/* Panel Header */}
        <View className="flex-row items-start justify-between gap-3 border-b border-[#dce3da] bg-[#1d4d40] px-6 py-4">
          <View className="flex-1">
            <View className="flex-row items-center gap-1.5">
              <ShieldCheck size={14} color="#c6ad78" />
              <Text className="text-[11px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
                Payment Verification & Actions
              </Text>
            </View>
            <Text className="mt-1 text-lg font-bold text-white">
              {projectTitle} · {plotTitle}
            </Text>
            <View className="mt-1 flex-row flex-wrap items-center gap-2">
              <Pressable
                onPress={() =>
                  handleCopyText('booking_ref', b.booking_ref || `#${b.id}`)
                }
                className="flex-row items-center gap-1 rounded bg-white/10 px-2 py-0.5"
              >
                <Text className="text-[11px] font-semibold text-white/90">
                  {b.booking_ref || `Booking #${b.id}`}
                </Text>
                <Copy size={11} color="#c6ad78" />
                {copiedKey === 'booking_ref' && (
                  <Text className="text-[10px] font-bold text-[#c6ad78]">
                    Copied
                  </Text>
                )}
              </Pressable>
              {b.invoice_id ? (
                <Pressable
                  onPress={() => handleCopyText('invoice_id', b.invoice_id)}
                  className="flex-row items-center gap-1 rounded bg-white/10 px-2 py-0.5"
                >
                  <Text className="text-[11px] font-semibold text-white/90">
                    {b.invoice_id}
                  </Text>
                  <Copy size={11} color="#c6ad78" />
                  {copiedKey === 'invoice_id' && (
                    <Text className="text-[10px] font-bold text-[#c6ad78]">
                      Copied
                    </Text>
                  )}
                </Pressable>
              ) : null}
            </View>
          </View>
          {isModal && (
            <Pressable
              onPress={() => !submittingAction && setDrawerBooking(null)}
              className="rounded-full bg-white/10 p-2"
            >
              <X size={16} color="#ffffff" />
            </Pressable>
          )}
        </View>

        <ScrollView
          className={isModal ? 'max-h-[78vh]' : undefined}
          contentContainerStyle={{ padding: 24, gap: 14 }}
        >
          {/* Status Row */}
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <View className="flex-row items-center gap-2">
              <Text className="text-xs font-semibold text-[#5C6B62]">
                Booking Status:
              </Text>
              <View className={`rounded-full px-3 py-1 ${statusMeta.badgeBg}`}>
                <Text
                  className={`text-[11px] font-bold uppercase ${statusMeta.badgeText}`}
                >
                  {statusMeta.label}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center gap-1.5">
              <Text className="text-xs font-semibold text-[#5C6B62]">
                Payment:
              </Text>
              <View className="rounded-full bg-[#f0f3ee] px-2.5 py-1">
                <Text className="text-[11px] font-bold uppercase text-[#1d4d40]">
                  {b.payment_status || 'pending'}
                </Text>
              </View>
            </View>
          </View>

          {/* Buyer & Property Details Grid */}
          <View className="gap-3.5 rounded-2xl border border-[#dce3da] bg-[#f7f8f4] p-4">
            <View className="flex-col gap-3 sm:flex-row">
              <View className="flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                  Buyer Contact & Identity
                </Text>
                <Text className="mt-1 text-xs font-bold text-[#1d4d40]">
                  {buyerName} (ID #{b.user})
                </Text>
                {b.user_email ? (
                  <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                    {b.user_email}
                  </Text>
                ) : null}
                {b.user_phone ? (
                  <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                    {b.user_phone}
                  </Text>
                ) : null}
              </View>

              <View className="flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                  Property, Fraction & Rate
                </Text>
                <Text className="mt-1 text-xs font-bold text-[#1d4d40]">
                  {b.fraction_units} / {totalUnits} units ({sharePct}%) •{' '}
                  {formatArea(ownedArea)}
                </Text>
                <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                  Plot Area:{' '}
                  {b.plot_area_sqft ? formatArea(b.plot_area_sqft) : '—'}
                  {b.layout_name ? ` • ${b.layout_name}` : ''}
                </Text>
                {effectiveRatePerSqft > 0 && (
                  <Text className="mt-0.5 text-[11px] font-semibold text-[#1d4d40]">
                    Effective Rate: {formatCurrency(effectiveRatePerSqft)}/sq.ft
                  </Text>
                )}
              </View>
            </View>

            <View className="h-[1px] bg-[#dce3da]" />

            <View className="flex-col gap-3 sm:flex-row">
              <View className="flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                  Payment Method & Reference
                </Text>
                <Text className="mt-1 text-xs font-bold text-[#1d4d40]">
                  {methodLabel} • {modeLabel}
                </Text>
                {b.reference_number ? (
                  <Pressable
                    onPress={() =>
                      handleCopyText('reference_number', b.reference_number)
                    }
                    className="mt-1 flex-row items-center gap-1.5 self-start rounded border border-[#dce3da] bg-white px-2 py-0.5"
                  >
                    <Text className="text-[11px] font-semibold text-[#1d4d40]">
                      Ref / UTR: {b.reference_number}
                    </Text>
                    <Copy size={11} color="#5C6B62" />
                    {copiedKey === 'reference_number' && (
                      <Text className="text-[10px] font-bold text-[#047857]">
                        Copied
                      </Text>
                    )}
                  </Pressable>
                ) : (
                  <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                    No UTR / reference submitted
                  </Text>
                )}
              </View>

              <View className="flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                  Amount Payable
                </Text>
                <Text className="mt-1 text-base font-bold text-[#047857]">
                  {formatCurrency(b.quoted_amount)}
                </Text>
                <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                  {mode === 'emi' && monthlyAmt
                    ? `${formatCurrency(monthlyAmt)}/mo × ${emiMonths} mos`
                    : 'One-time full settlement'}
                </Text>
              </View>
            </View>

            <View className="h-[1px] bg-[#dce3da]" />

            {/* Agreement, Lock-in & Audit Timestamps */}
            <View className="flex-row flex-wrap gap-3">
              <View className="min-w-[130px] flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                  Agreement Accepted
                </Text>
                <Text className="mt-0.5 text-[11px] font-semibold text-[#1d4d40]">
                  {b.agreement_accepted_at
                    ? formatDate(b.agreement_accepted_at)
                    : 'Not accepted'}
                </Text>
              </View>
              <View className="min-w-[130px] flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                  Lock-in End Date
                </Text>
                <Text className="mt-0.5 text-[11px] font-semibold text-[#1d4d40]">
                  {b.lock_end_date ? formatDate(b.lock_end_date) : 'No lock-in'}
                </Text>
              </View>
              <View className="min-w-[130px] flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                  Booked / Updated
                </Text>
                <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                  {formatDate(b.created_at)} • {formatDate(b.updated_at)}
                </Text>
              </View>
            </View>
          </View>

          {/* EMI Banner / Schedule Progress */}
          {mode === 'emi' && (
            <View className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              {b.emi_plan ? (
                <View className="gap-1.5">
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text className="text-xs font-bold text-amber-900">
                      EMI Plan ({b.emi_plan.status.toUpperCase()})
                    </Text>
                    <Text className="text-xs font-bold text-amber-900">
                      {b.emi_plan.paid_installments_count} /{' '}
                      {b.emi_plan.total_months} installments paid
                    </Text>
                  </View>
                  <Text className="text-xs text-amber-900">
                    Paid: {formatCurrency(emiPaidAmt)} • Remaining:{' '}
                    {formatCurrency(emiRemainingAmt)}
                    {b.emi_plan.next_due_date
                      ? ` • Next Due: ${formatDate(b.emi_plan.next_due_date)}`
                      : ''}
                  </Text>
                  {b.emi_plan.overdue_count > 0 && (
                    <Text className="text-[11px] font-bold text-rose-700">
                      {b.emi_plan.overdue_count} overdue installment(s)
                    </Text>
                  )}
                </View>
              ) : (
                <Text className="text-xs leading-5 text-amber-900">
                  <Text className="font-bold">EMI Plan: </Text>
                  {emiMonths} monthly installments
                  {monthlyAmt ? ` of ${formatCurrency(monthlyAmt)}` : ''}.
                  Confirming payment marks the first installment paid and
                  activates the EMI schedule.
                </Text>
              )}
            </View>
          )}

          {/* Invoice / Receipt Bar */}
          <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce3da] bg-[#f7f8f4] px-4 py-3">
            <View className="flex-row items-center gap-2">
              <FileText size={15} color="#1d4d40" />
              <View>
                <Text className="text-xs font-bold text-[#1d4d40]">
                  {b.invoice_id ? `Invoice ${b.invoice_id}` : 'Proforma Booking Receipt'}
                </Text>
                <Text className="text-[10px] text-[#5C6B62]">
                  {b.invoice_id
                    ? 'Official payment invoice ready to view or download'
                    : 'Proforma receipt available before payment confirmation'}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={() => setInvoiceBooking(b)}
                className="flex-row items-center gap-1.5 rounded-lg border border-[#1d4d40] bg-white px-3 py-1.5"
              >
                <FileText size={12} color="#1d4d40" />
                <Text className="text-[11px] font-bold text-[#1d4d40]">
                  View
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  if (!printBookingInvoice(b)) {
                    showAlert(
                      'Print Unavailable',
                      'Print / PDF export is available on the web dashboard.'
                    );
                  }
                }}
                className="flex-row items-center gap-1.5 rounded-lg border border-[#dce3da] bg-white px-3 py-1.5"
              >
                <Printer size={12} color="#1d4d40" />
                <Text className="text-[11px] font-bold text-[#1d4d40]">
                  PDF
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  if (!downloadBookingInvoice(b)) {
                    showAlert(
                      'Download Unavailable',
                      'Invoice file download is available on the web dashboard.'
                    );
                  }
                }}
                className="flex-row items-center gap-1.5 rounded-lg bg-[#1d4d40] px-3 py-1.5"
              >
                <Download size={12} color="#ffffff" />
                <Text className="text-[11px] font-bold text-white">
                  Download
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Actions */}
          {isPendingStatus(b.status) ? (
            <View className="flex-col gap-2.5 sm:flex-row">
              <Pressable
                disabled={!!submittingAction}
                onPress={() => handleAction(b.id, 'approve_payment')}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-[#1d4d40] px-4 py-3.5"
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
                className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5"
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
            <View className="flex-col gap-2.5 sm:flex-row">
              <Pressable
                disabled={!!submittingAction}
                onPress={() => handleAction(b.id, 'approve')}
                className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-[#047857] px-4 py-3.5"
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
                className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5"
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
      </View>
    );
  };

  const renderDrawer = () => {
    if (isSplitPane || !drawerBooking) return null;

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
            className="w-full max-w-2xl"
          >
            {renderDetailPanel(drawerBooking, true)}
          </Pressable>
        </Pressable>
      </Modal>
    );
  };

  const renderHeaderSection = () => (
    <View className="mb-5 gap-4">
      {/* Top Header (consistent with Lands & other admin pages) */}
      <View className="flex-row flex-wrap items-end justify-between gap-3">
        <View>
          <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#b69d68]">
            RESERVATIONS & APPROVALS
          </Text>
          <Text
            style={SERIF_STYLE}
            className="mt-1 text-3xl font-semibold text-[#1d4d40]"
          >
            Manage Bookings
          </Text>
          <Text className="mt-0.5 text-xs text-[#5C6B62]">
            Verify pending buyer payments, issue invoices, or release held
            shares
          </Text>
        </View>
      </View>

      <PageAlertBanner
        page="bookings"
        onJumpToTarget={(targetId) => {
          if (!targetId) return;
          setSelectedBookingId(targetId);
          const idx = filteredBookings.findIndex((b) => b.id === targetId);
          if (idx >= 0 && !isSplitPane) {
            listRef.current?.scrollToIndex({
              index: idx,
              animated: true,
              viewPosition: 0.2,
            });
          }
        }}
      />

              {/* Dashboard-style KPI Strip */}
              <View className="-mx-1.5 flex-row flex-wrap">
                <View className="mb-3 w-full px-1.5 sm:w-1/3">
                  <Card accent="copper" className="pt-6">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                      Pending Verification
                    </Text>
                    <Text className="mt-1.5 text-xl font-bold text-[#1d4d40]">
                      {stats.pendingCount}{' '}
                      {stats.pendingCount === 1 ? 'Booking' : 'Bookings'}
                    </Text>
                    <Text className="mt-1 text-[11px] font-semibold text-[#b69d68]">
                      Awaiting payment review
                    </Text>
                  </Card>
                </View>

                <View className="mb-3 w-full px-1.5 sm:w-1/3">
                  <Card accent="copper" className="pt-6">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                      Pending Settlement
                    </Text>
                    <Text className="mt-1.5 text-xl font-bold text-[#1d4d40]">
                      {formatCurrency(stats.pendingValue)}
                    </Text>
                    <Text className="mt-1 text-[11px] font-semibold text-[#b69d68]">
                      Quoted value in queue
                    </Text>
                  </Card>
                </View>

                <View className="mb-3 w-full px-1.5 sm:w-1/3">
                  <Card accent="forest" className="pt-6">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                      Confirmed & Paid
                    </Text>
                    <Text className="mt-1.5 text-xl font-bold text-[#1d4d40]">
                      {stats.paidCount}{' '}
                      {stats.paidCount === 1 ? 'Booking' : 'Bookings'}
                    </Text>
                    <Text className="mt-1 text-[11px] font-semibold text-[#047857]">
                      Settled & allotted
                    </Text>
                  </Card>
                </View>
              </View>

              {/* Search & Filter Bar (placed below header & KPIs) */}
              <View className="gap-2.5 rounded-xl border border-[#dce3da] bg-white p-3">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <View className="w-full flex-row items-center gap-2 rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-2 md:flex-1">
                    <Search size={14} color="#849188" />
                    <TextInput
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      placeholder={
                        searchScope === 'land'
                          ? 'Search by land name...'
                          : searchScope === 'plot'
                            ? 'Search by plot number...'
                            : searchScope === 'buyer'
                              ? 'Search by buyer name...'
                              : 'Search by land, plot, buyer, or booking ref...'
                      }
                      placeholderTextColor="#8B968F"
                      style={
                        Platform.OS === 'web'
                          ? ({ outlineStyle: 'none', outlineWidth: 0 } as any)
                          : undefined
                      }
                      className="flex-1 text-xs text-[#1d4d40]"
                    />
                    {searchQuery.length > 0 && (
                      <Pressable onPress={() => setSearchQuery('')}>
                        <X size={14} color="#849188" />
                      </Pressable>
                    )}
                  </View>

                  <View className="flex-row flex-wrap gap-1.5">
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
                          className={`rounded-lg border px-3 py-1.5 ${
                            active
                              ? 'border-[#1d4d40] bg-[#1d4d40]'
                              : 'border-[#dce3da] bg-white'
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold ${
                              active ? 'text-white' : 'text-[#1d4d40]'
                            }`}
                          >
                            {tab.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View className="flex-row flex-wrap items-center gap-1.5">
                  <Text className="mr-1 text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                    Search By:
                  </Text>
                  {(
                    [
                      { key: 'all', label: 'All Fields' },
                      { key: 'land', label: 'Land' },
                      { key: 'plot', label: 'Plot' },
                      { key: 'buyer', label: 'Buyer' },
                    ] as const
                  ).map((sc) => {
                    const active = searchScope === sc.key;
  return (
                      <Pressable
                        key={sc.key}
                        onPress={() => setSearchScope(sc.key)}
                        className={`rounded-full border px-2.5 py-1 ${
                          active
                            ? 'border-[#1d4d40] bg-[#eef4ed]'
                            : 'border-[#e7ebe4] bg-[#f7f8f4]'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-semibold ${
                            active ? 'text-[#1d4d40]' : 'text-[#5C6B62]'
                          }`}
                        >
                          {sc.label}
                        </Text>
                      </Pressable>
                    );
                  })}
        </View>
      </View>
    </View>
  );

  const renderInvoiceModal = () => {
    if (!invoiceBooking) return null;
    const b = invoiceBooking;
    const invoiceNo = b.invoice_id || b.booking_ref || `BOOK-${b.id}`;
    const totalUnits = b.total_fraction_units || 100;
    const sharePct = calculateSharePercentage(b.fraction_units, totalUnits);
    const ownedArea = calculateOwnedArea(
      b.plot_area_sqft || 0,
      b.fraction_units,
      totalUnits
    );
    const quotedNum = Number(b.quoted_amount || 0);
    const ratePerSqft = ownedArea > 0 ? quotedNum / ownedArea : 0;
    const plotTitle = formatPlotTitle(b.plot_number, b.plot);
    const projectTitle = b.project_name || 'Land';
    const buyerName = b.username ? `@${b.username}` : `User #${b.user}`;
    const { modeLabel, methodLabel } = getPaymentSummary(b);

    return (
      <Modal
        visible={!!invoiceBooking}
        transparent
        animationType="fade"
        onRequestClose={() => setInvoiceBooking(null)}
      >
        <Pressable
          onPress={() => setInvoiceBooking(null)}
          className="flex-1 items-center justify-center bg-[#0d1f1a]/60 p-4"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-[#dce3da] bg-white"
          >
            {/* Header */}
            <View className="flex-row items-start justify-between bg-[#1d4d40] px-6 py-4">
              <View>
                <Text
                  style={SERIF_STYLE}
                  className="text-xl font-bold text-white"
                >
                  MabRealities
                </Text>
                <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
                  {b.invoice_id ? 'Official Payment Invoice' : 'Proforma Booking Receipt'}
                </Text>
              </View>
              <View className="flex-row items-center gap-3">
                <View className="items-end">
                  <Text className="text-sm font-bold text-white">
                    {invoiceNo}
                  </Text>
                  <Text className="text-[11px] text-white/75">
                    {formatDate(b.updated_at || b.created_at)}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setInvoiceBooking(null)}
                  className="rounded-full bg-white/10 p-2"
                >
                  <X size={16} color="#ffffff" />
                </Pressable>
              </View>
            </View>

            <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
              <View className="flex-col gap-3 sm:flex-row">
                <View className="flex-1 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] p-3.5">
                  <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                    Billed To
                  </Text>
                  <Text className="mt-1 text-xs font-bold text-[#1d4d40]">
                    {buyerName} (User ID #{b.user})
                  </Text>
                  {b.user_email ? (
                    <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                      {b.user_email}
                    </Text>
                  ) : null}
                  {b.user_phone ? (
                    <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                      {b.user_phone}
                    </Text>
                  ) : null}
                </View>

                <View className="flex-1 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] p-3.5">
                  <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                    Booking & Payment
                  </Text>
                  <Text className="mt-1 text-xs font-bold text-[#1d4d40]">
                    Ref: {b.booking_ref || `#${b.id}`}
                  </Text>
                  <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                    {methodLabel} • {modeLabel}
                  </Text>
                  {b.reference_number ? (
                    <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                      UTR / Ref: {b.reference_number}
                    </Text>
                  ) : null}
                </View>
              </View>

              {/* Line Item */}
              <View className="overflow-hidden rounded-xl border border-[#dce3da]">
                <View className="flex-row justify-between bg-[#f7f8f4] px-4 py-2.5">
                  <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                    Property & Share
                  </Text>
                  <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                    Amount
                  </Text>
                </View>
                <View className="flex-row items-center justify-between gap-3 px-4 py-3.5">
                  <View className="flex-1">
                    <Text className="text-xs font-bold text-[#1d4d40]">
                      {projectTitle} · {plotTitle}
                    </Text>
                    <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                      {b.fraction_units} / {totalUnits} units ({sharePct}%) •{' '}
                      {formatArea(ownedArea)}
                      {ratePerSqft > 0
                        ? ` • ${formatCurrency(ratePerSqft)}/sq.ft`
                        : ''}
                    </Text>
                  </View>
                  <Text className="text-base font-bold text-[#1d4d40]">
                    {formatCurrency(b.quoted_amount)}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center justify-between rounded-xl border border-[#dce3da] bg-[#f7f8f4] px-4 py-3">
                <Text className="text-xs font-bold text-[#5C6B62]">
                  Total Amount ({(b.payment_status || 'pending').toUpperCase()})
                </Text>
                <Text className="text-lg font-bold text-[#047857]">
                  {formatCurrency(b.quoted_amount)}
                </Text>
              </View>

              {/* Modal Actions */}
              <View className="flex-row flex-wrap justify-end gap-2.5 pt-1">
                <Pressable
                  onPress={() => {
                    if (!printBookingInvoice(b)) {
                      showAlert(
                        'Print Unavailable',
                        'Print / PDF export is available on the web dashboard.'
                      );
                    }
                  }}
                  className="flex-row items-center gap-1.5 rounded-xl border border-[#1d4d40] bg-white px-4 py-2.5"
                >
                  <Printer size={14} color="#1d4d40" />
                  <Text className="text-xs font-bold text-[#1d4d40]">
                    Print / Save PDF
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!downloadBookingInvoice(b)) {
                      showAlert(
                        'Download Unavailable',
                        'Invoice file download is available on the web dashboard.'
                      );
                    }
                  }}
                  className="flex-row items-center gap-1.5 rounded-xl bg-[#1d4d40] px-4 py-2.5"
                >
                  <Download size={14} color="#ffffff" />
                  <Text className="text-xs font-bold text-white">
                    Download Invoice
                  </Text>
                </Pressable>
              </View>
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
      ) : isSplitPane ? (
        <ScrollView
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
        >
          {renderHeaderSection()}

          {filteredBookings.length === 0 ? (
            <View className="items-center rounded-2xl border border-[#dce3da] bg-white p-10">
              <Text className="text-sm font-semibold text-[#1d4d40]">
                No bookings match your current filter
              </Text>
              <Text className="mt-1 text-xs text-[#5C6B62]">
                Try switching filters or clearing the search box.
              </Text>
            </View>
          ) : (
            <View className="flex-row items-start gap-5">
              {/* Left Pane: Compact Booking Queue */}
              <View className="w-[42%] gap-2.5">
                {filteredBookings.map((item) => {
                  const statusMeta = getStatusMeta(item.status);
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
                  const plotCode = formatPlotBadgeCode(
                    item.plot_number,
                    item.plot
                  );
                  const plotTitle = formatPlotTitle(
                    item.plot_number,
                    item.plot
                  );
                  const projectTitle = item.project_name || 'Land';
                  const buyerName = item.username
                    ? `@${item.username}`
                    : `User #${item.user}`;
                  const isSelected = activeBooking?.id === item.id;

  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setSelectedBookingId(item.id)}
                      className={`relative overflow-hidden rounded-2xl border p-4 ${
                        isSelected
                          ? 'border-[#1d4d40] bg-[#f4f8f3]'
                          : 'border-[#dce3da] bg-white hover:border-[#b69d68]'
                      }`}
                    >
                      <View
                        className={`absolute bottom-0 left-0 top-0 w-1.5 ${statusMeta.barClass}`}
                      />
                      <View className="gap-2 pl-2">
                        <View className="flex-row items-start justify-between gap-2">
                          <View className="flex-1 flex-row items-center gap-2.5">
                            <View className="h-9 w-9 items-center justify-center rounded-lg bg-[#1d4d40]">
                              <Text className="text-[11px] font-bold text-[#c6ad78]">
                                {plotCode}
                              </Text>
                            </View>
                            <View className="flex-1">
                              <Text
                                numberOfLines={1}
                                className="text-sm font-bold text-[#1d4d40]"
                              >
                                {projectTitle} · {plotTitle}
                              </Text>
                              <Text
                                numberOfLines={1}
                                className="mt-0.5 text-[11px] text-[#5C6B62]"
                              >
                                {buyerName} • {item.booking_ref || `#${item.id}`}
                              </Text>
                            </View>
                          </View>

                          <View
                            className={`rounded-full px-2 py-0.5 ${statusMeta.badgeBg}`}
                          >
                            <Text
                              className={`text-[10px] font-bold uppercase ${statusMeta.badgeText}`}
                            >
                              {isPendingStatus(item.status)
                                ? 'Pending'
                                : item.status === 'paid'
                                  ? 'Paid'
                                  : item.status === 'confirmed'
                                    ? 'Confirmed'
                                    : 'Cancelled'}
                            </Text>
                          </View>
                        </View>

                        <View className="flex-row items-center justify-between border-t border-[#e7ebe4] pt-2">
                          <Text className="text-[11px] text-[#5C6B62]">
                            {item.fraction_units} units ({sharePct}%) •{' '}
                            {formatArea(ownedArea)} •{' '}
                            {formatDate(item.created_at)}
                          </Text>
                          <Text className="text-sm font-bold text-[#1d4d40]">
                            {formatCurrency(item.quoted_amount)}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {/* Right Pane: Inline Verify & Actions */}
              <View className="flex-1">
                {activeBooking ? (
                  renderDetailPanel(activeBooking, false)
                ) : null}
              </View>
            </View>
          )}
        </ScrollView>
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
          ListHeaderComponent={renderHeaderSection}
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
            const plotCode = formatPlotBadgeCode(item.plot_number, item.plot);
            const plotTitle = formatPlotTitle(item.plot_number, item.plot);
            const projectTitle = item.project_name || 'Land';
            const buyerName = item.username
              ? `@${item.username}`
              : `User #${item.user}`;
            const showLayoutSub =
              Boolean(item.layout_name) &&
              item.layout_name?.toLowerCase() !== projectTitle.toLowerCase() &&
              item.layout_name?.toLowerCase() !== `${projectTitle.toLowerCase()} layout`;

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
                        <Text className="text-xs font-bold text-[#c6ad78]">
                          {plotCode}
                        </Text>
                      </View>
                      <View className="flex-1">
                        <View className="flex-row flex-wrap items-center gap-2">
                          <Text className="text-lg font-bold text-[#1d4d40]">
                            {projectTitle} · {plotTitle}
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
                            <User size={13} color="#1d4d40" />
                            <Text className="text-xs font-semibold text-[#1d4d40]">
                              {buyerName}
                            </Text>
                          </View>
                          {showLayoutSub && (
                            <View className="flex-row items-center gap-1">
                              <MapPin size={13} color="#b69d68" />
                              <Text className="text-xs text-[#5C6B62]">
                                {item.layout_name}
                              </Text>
                            </View>
                          )}
                          <View className="flex-row items-center gap-1">
                            <Calendar size={13} color="#849188" />
                            <Text className="text-xs text-[#5C6B62]">
                              {formatDate(item.created_at)}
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
                          {item.fraction_units} units ({sharePct}%) • {formatArea(ownedArea)}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1.5">
                        <CreditCard size={14} color="#1d4d40" />
                        <Text className="text-xs font-semibold text-[#1d4d40]">
                          {methodLabel} • {modeLabel}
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
      {renderInvoiceModal()}
    </View>
  );
}
