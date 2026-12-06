import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useSyncData } from '@/hooks/useSyncData';
import { useDealerCompliance } from '@/hooks/useDealerCompliance';
import { adminService } from '@/services/adminService';
import { AdminDashboardStats, Booking } from '@/types';
import {
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
  formatDate,
} from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';

import { SERIF_STYLE } from '@/constants/theme';

export default function AdminDashboardScreen() {
  const { user } = useAuth();
  const { isComplete, loadingCompliance, missingFields, guardAction } =
    useDealerCompliance();
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setError(null);
    try {
      const [dashData, bookingsData] = await Promise.all([
        adminService.getDashboard(),
        adminService.getBookings().catch(() => [] as Booking[]),
      ]);
      setStats(dashData);
      setRecentBookings(bookingsData.slice(0, 5));
    } catch (err: any) {
      setError(err?.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useSyncData(loadDashboard, { intervalMs: 30_000 });

  const adminName =
    [user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
    user?.username ||
    'Administrator';

  const totalAreaSqft = Number(stats?.properties.total_area_sqft || 0);
  const soldAreaSqft = Number(stats?.properties.sold_area_sqft || 0);
  const reservedAreaSqft = Number(stats?.properties.reserved_area_sqft || 0);
  const availableAreaSqft = Number(stats?.properties.available_area_sqft || 0);

  const soldAreaPct =
    totalAreaSqft > 0 ? Math.round((soldAreaSqft / totalAreaSqft) * 100) : 0;
  const reservedAreaPct =
    totalAreaSqft > 0
      ? Math.round((reservedAreaSqft / totalAreaSqft) * 100)
      : 0;
  const availAreaPct = Math.max(0, 100 - soldAreaPct - reservedAreaPct);

  const totalBookingsCount = stats?.bookings.total || 0;
  const settledBookingsCount =
    (stats?.bookings.confirmed || 0) + (stats?.bookings.paid || 0);
  const pendingBookingsCount =
    (stats?.bookings.payment_pending || 0) + (stats?.bookings.pending || 0);
  const cancelledBookingsCount = stats?.bookings.cancelled || 0;

  const settledBookingsPct = totalBookingsCount
    ? Math.round((settledBookingsCount / totalBookingsCount) * 100)
    : 0;
  const pendingBookingsPct = totalBookingsCount
    ? Math.round((pendingBookingsCount / totalBookingsCount) * 100)
    : 0;
  const cancelledBookingsPct = Math.max(
    0,
    100 - settledBookingsPct - pendingBookingsPct
  );

  const totalPaymentsCount = stats?.payments.total || 0;
  const paidPaymentsPct = totalPaymentsCount
    ? Math.round(((stats?.payments.paid_count || 0) / totalPaymentsCount) * 100)
    : 0;
  const pendingPaymentsPct = totalPaymentsCount
    ? Math.round(
        ((stats?.payments.pending_count || 0) / totalPaymentsCount) * 100
      )
    : 0;
  const failedPaymentsPct = Math.max(
    0,
    100 - paidPaymentsPct - pendingPaymentsPct
  );

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#1d4d40" />
        </View>
      ) : error && !stats ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-sm font-medium text-[#7A2E2E]">
            {error}
          </Text>
          <Pressable
            onPress={() => {
              setLoading(true);
              loadDashboard();
            }}
            className="mt-4 rounded-lg bg-[#1d4d40] px-5 py-2.5"
          >
            <Text className="text-xs font-bold text-[#f7f8f4]">Retry</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-4 sm:px-6 lg:px-8"
          contentContainerStyle={{ paddingTop: 24, paddingBottom: 48 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadDashboard();
              }}
            />
          }
        >
          <View className="mx-auto w-full max-w-[1440px]">
            {/* Hero Banner (matching Explore) with Integrated 4-Card Stats */}
            <View className="mb-6 gap-5">
              <View className="gap-5 rounded-2xl bg-[#1d4d40] p-5 sm:p-7">
                <View className="flex-col justify-between gap-5 lg:flex-row lg:items-center">
                  <View className="flex-1">
                    <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#c6ad78]">
                      01 · ADMINISTRATION CONTROL
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-1.5 text-3xl font-medium text-white sm:text-4xl"
                    >
                      Welcome back,{' '}
                      <Text className="italic text-[#c6ad78]">{adminName}</Text>
                    </Text>
                    <Text className="mt-1.5 text-xs text-[#c4d0c9]">
                      {user?.email}
                      {user?.phone ? ` • ${user.phone}` : ''}
                      {user?.address ? ` • ${user.address}` : ''}
                    </Text>
                  </View>

                  <View className="w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
                    <Pressable
                      onPress={() => router.push('/admin/create-land')}
                      className="w-full items-center justify-center rounded-lg bg-[#c6ad78] px-5 py-2.5 hover:opacity-95 active:opacity-85 sm:w-auto"
                    >
                      <Text className="text-xs font-bold text-[#1d4d40]">
                        + Create Land &amp; Plots
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => router.push('/admin/buyer-requests')}
                      className="w-full items-center justify-center rounded-lg border border-white/25 px-4 py-2.5 hover:bg-white/10 active:opacity-85 sm:w-auto"
                    >
                      <Text className="text-xs font-semibold text-white">
                        💬 Buyer Requests
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => router.push('/admin/doc-requests')}
                      className="w-full items-center justify-center rounded-lg border border-white/25 px-4 py-2.5 hover:bg-white/10 active:opacity-85 sm:w-auto"
                    >
                      <Text className="text-xs font-semibold text-white">
                        📄 Doc Requests
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {/* 4-Card Quick Strip inside Green Hero */}
                <View className="flex-row flex-wrap gap-3">
                  {[
                    {
                      title: 'ACTIVE LANDS',
                      sub: `${stats?.properties.active_projects ?? 0} of ${
                        stats?.properties.projects ?? 0
                      } Projects`,
                    },
                    {
                      title: 'AVAILABLE PLOTS',
                      sub: `${stats?.properties.available_plots ?? 0} of ${
                        stats?.properties.plots ?? 0
                      } Plots`,
                    },
                    {
                      title: 'ACTIVE OWNERSHIPS',
                      sub: `${stats?.ownership.active ?? 0} Active Shares`,
                    },
                    {
                      title: 'REGISTERED BUYERS',
                      sub: `${stats?.users.customers ?? 0} Customers (${
                        stats?.users.active ?? 0
                      } Active)`,
                    },
                  ].map((item) => (
                    <View
                      key={item.title}
                      className="w-[47%] rounded-xl border border-white/15 bg-white/10 p-4 sm:w-auto sm:flex-1"
                    >
                      <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#c6ad78]">
                        {item.title}
                      </Text>
                      <Text className="mt-1 text-base font-bold text-white">
                        {item.sub}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {!loadingCompliance && !isComplete && (
                <Pressable
                  onPress={() => router.push('/admin/account' as any)}
                  className="flex-row flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e2c28d] bg-[#fdf3e3] p-4"
                >
                  <View className="flex-1">
                    <Text className="text-xs font-extrabold uppercase tracking-wider text-[#9a6521]">
                      Admin Account Incomplete ({missingFields.length} missing)
                    </Text>
                    <Text className="mt-0.5 text-xs text-[#6d4512]">
                      Fill required details before posting lands to clients:{' '}
                      {missingFields.join(' • ')}
                    </Text>
                  </View>
                  <View className="rounded-lg bg-[#1d4d40] px-3.5 py-2">
                    <Text className="text-xs font-bold text-white">
                      Complete Account →
                    </Text>
                  </View>
                </Pressable>
              )}
            </View>

            {/* Primary KPI Grid */}
            {stats && (
              <>
                <View className="-mx-1.5 mb-5 flex-row flex-wrap">
                  <View className="mb-3 w-1/2 px-1.5 lg:w-1/4">
                    <Card accent="forest" className="pt-6">
                      <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                        Lands & Layouts
                      </Text>
                      <Text className="mt-1.5 text-xl font-bold text-[#1d4d40]">
                        {stats.properties.projects}
                      </Text>
                      <Text className="mt-1 text-[11px] font-semibold text-[#b69d68]">
                        {stats.properties.layouts} layouts •{' '}
                        {stats.properties.active_projects} active
                      </Text>
                    </Card>
                  </View>

                  <View className="mb-3 w-1/2 px-1.5 lg:w-1/4">
                    <Card accent="copper" className="pt-6">
                      <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                        Total Plots
                      </Text>
                      <Text className="mt-1.5 text-xl font-bold text-[#1d4d40]">
                        {stats.properties.plots}
                      </Text>
                      <Text className="mt-1 text-[11px] font-semibold text-[#1d4d40]">
                        {stats.properties.available_plots} available
                      </Text>
                    </Card>
                  </View>

                  <View className="mb-3 w-1/2 px-1.5 lg:w-1/4">
                    <Card accent="copper" className="pt-6">
                      <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                        Bookings
                      </Text>
                      <Text className="mt-1.5 text-xl font-bold text-[#1d4d40]">
                        {stats.bookings.total}
                      </Text>
                      <Text className="mt-1 text-[11px] font-semibold text-[#b69d68]">
                        {stats.bookings.payment_pending} pending payment
                      </Text>
                    </Card>
                  </View>

                  <View className="mb-3 w-1/2 px-1.5 lg:w-1/4">
                    <Card accent="forest" className="pt-6">
                      <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                        Revenue Collected
                      </Text>
                      <Text className="mt-1.5 text-xl font-bold text-[#1d4d40]">
                        {formatCurrency(stats.payments.paid_amount)}
                      </Text>
                      <Text className="mt-1 text-[11px] text-[#5C6B62]">
                        {stats.payments.paid_count} paid orders
                      </Text>
                    </Card>
                  </View>
                </View>

                {/* Two-Column Breakdown: Land Area Distribution & Bookings/Payments Charts */}
                <View className="mb-6 flex-col gap-4 lg:flex-row">
                  <Card className="flex-1 p-5">
                    <View className="flex-row items-start justify-between gap-2">
                      <View>
                        <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                          INVENTORY &amp; LAND SOLD
                        </Text>
                        <Text
                          style={SERIF_STYLE}
                          className="mt-1 text-xl font-bold text-[#1d4d40]"
                        >
                          Plot &amp; Area Distribution
                        </Text>
                      </View>
                      <View className="rounded-full bg-[#eaf0e8] px-3 py-1">
                        <Text className="text-[11px] font-bold text-[#1d4d40]">
                          {formatArea(totalAreaSqft)} Total
                        </Text>
                      </View>
                    </View>

                    {/* Segmented Area Bar (Sold / Reserved / Available) */}
                    <View className="mt-4 h-3 w-full flex-row overflow-hidden rounded-full bg-[#e7ebe4]">
                      {soldAreaPct > 0 && (
                        <View
                          style={{ width: `${soldAreaPct}%` }}
                          className="h-full bg-[#1d4d40]"
                        />
                      )}
                      {reservedAreaPct > 0 && (
                        <View
                          style={{ width: `${reservedAreaPct}%` }}
                          className="h-full bg-[#b69d68]"
                        />
                      )}
                      {availAreaPct > 0 && totalAreaSqft > 0 && (
                        <View
                          style={{ width: `${availAreaPct}%` }}
                          className="h-full bg-[#c9d6cc]"
                        />
                      )}
                    </View>

                    <View className="mt-4 flex-row flex-wrap justify-between gap-3">
                      <View>
                        <View className="flex-row items-center gap-1.5">
                          <View className="h-2 w-2 rounded-full bg-[#1d4d40]" />
                          <Text className="text-[10px] font-semibold uppercase text-[#5C6B62]">
                            Sold Area ({soldAreaPct}%)
                          </Text>
                        </View>
                        <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                          {formatArea(soldAreaSqft)}
                        </Text>
                      </View>
                      <View>
                        <View className="flex-row items-center gap-1.5">
                          <View className="h-2 w-2 rounded-full bg-[#b69d68]" />
                          <Text className="text-[10px] font-semibold uppercase text-[#5C6B62]">
                            Held / Pending ({reservedAreaPct}%)
                          </Text>
                        </View>
                        <Text className="mt-0.5 text-sm font-bold text-[#b69d68]">
                          {formatArea(reservedAreaSqft)}
                        </Text>
                      </View>
                      <View>
                        <View className="flex-row items-center gap-1.5">
                          <View className="h-2 w-2 rounded-full bg-[#c9d6cc]" />
                          <Text className="text-[10px] font-semibold uppercase text-[#5C6B62]">
                            Available ({availAreaPct}%)
                          </Text>
                        </View>
                        <Text className="mt-0.5 text-sm font-bold text-[#5C6B62]">
                          {formatArea(availableAreaSqft)}
                        </Text>
                      </View>
                    </View>

                    <View className="mt-4 flex-row flex-wrap justify-between gap-2 border-t border-[#e7ebe4] pt-3">
                      <Text className="text-[11px] text-[#5C6B62]">
                        Plots: <Text className="font-bold text-[#1d4d40]">{stats.properties.available_plots}</Text> Open •{' '}
                        <Text className="font-bold text-[#b69d68]">{stats.properties.partially_booked_plots ?? 0}</Text> Partial •{' '}
                        <Text className="font-bold text-[#1d4d40]">{stats.properties.reserved_plots + stats.properties.sold_plots}</Text> Full •{' '}
                        <Text className="font-bold text-slate-700">{stats.ownership.transferred}</Text> Transferred
                      </Text>
                    </View>
                  </Card>

                  <Card className="flex-1 p-5">
                    <View className="flex-row items-start justify-between gap-2">
                      <View>
                        <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                          SETTLEMENT PIPELINE
                        </Text>
                        <Text
                          style={SERIF_STYLE}
                          className="mt-1 text-xl font-bold text-[#1d4d40]"
                        >
                          Bookings &amp; Payments
                        </Text>
                      </View>
                      <View className="rounded-full bg-[#faf3e4] px-3 py-1">
                        <Text className="text-[11px] font-bold text-[#9a7b3e]">
                          {totalBookingsCount} Total Bookings
                        </Text>
                      </View>
                    </View>

                    {/* Bookings Status Chart Bar */}
                    <View className="mt-4 h-3 w-full flex-row overflow-hidden rounded-full bg-[#e7ebe4]">
                      {settledBookingsPct > 0 && (
                        <View
                          style={{ width: `${settledBookingsPct}%` }}
                          className="h-full bg-[#1d4d40]"
                        />
                      )}
                      {pendingBookingsPct > 0 && (
                        <View
                          style={{ width: `${pendingBookingsPct}%` }}
                          className="h-full bg-[#b69d68]"
                        />
                      )}
                      {cancelledBookingsPct > 0 && totalBookingsCount > 0 && (
                        <View
                          style={{ width: `${cancelledBookingsPct}%` }}
                          className="h-full bg-rose-500"
                        />
                      )}
                    </View>

                    <View className="mt-4 flex-row flex-wrap justify-between gap-3">
                      <View>
                        <View className="flex-row items-center gap-1.5">
                          <View className="h-2 w-2 rounded-full bg-[#1d4d40]" />
                          <Text className="text-[10px] font-semibold uppercase text-[#5C6B62]">
                            Settled
                          </Text>
                        </View>
                        <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                          {settledBookingsCount}
                        </Text>
                      </View>
                      <View>
                        <View className="flex-row items-center gap-1.5">
                          <View className="h-2 w-2 rounded-full bg-[#b69d68]" />
                          <Text className="text-[10px] font-semibold uppercase text-[#5C6B62]">
                            Pending Pay
                          </Text>
                        </View>
                        <Text className="mt-0.5 text-sm font-bold text-[#b69d68]">
                          {pendingBookingsCount}
                        </Text>
                      </View>
                      <View>
                        <View className="flex-row items-center gap-1.5">
                          <View className="h-2 w-2 rounded-full bg-rose-500" />
                          <Text className="text-[10px] font-semibold uppercase text-[#5C6B62]">
                            Cancelled
                          </Text>
                        </View>
                        <Text className="mt-0.5 text-sm font-bold text-rose-700">
                          {cancelledBookingsCount}
                        </Text>
                      </View>
                    </View>

                    {/* Payments Mini Bar + Summary */}
                    <View className="mt-4 gap-2 border-t border-[#e7ebe4] pt-3">
                      <View className="h-1.5 w-full flex-row overflow-hidden rounded-full bg-[#e7ebe4]">
                        {paidPaymentsPct > 0 && (
                          <View
                            style={{ width: `${paidPaymentsPct}%` }}
                            className="h-full bg-emerald-600"
                          />
                        )}
                        {pendingPaymentsPct > 0 && (
                          <View
                            style={{ width: `${pendingPaymentsPct}%` }}
                            className="h-full bg-[#b69d68]"
                          />
                        )}
                        {failedPaymentsPct > 0 && totalPaymentsCount > 0 && (
                          <View
                            style={{ width: `${failedPaymentsPct}%` }}
                            className="h-full bg-rose-500"
                          />
                        )}
                      </View>
                      <Text className="text-[11px] text-[#5C6B62]">
                        Payments: <Text className="font-bold text-emerald-700">{stats.payments.paid_count} paid</Text> •{' '}
                        <Text className="font-bold text-[#b69d68]">{stats.payments.pending_count} pending</Text> •{' '}
                        <Text className="font-bold text-rose-700">{stats.payments.failed_count} failed</Text>
                      </Text>
                    </View>
                  </Card>
                </View>
              </>
            )}

            {/* Recent Bookings */}
            <Card className="p-5">
              <View className="mb-4 flex-row items-center justify-between">
                <View>
                  <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                    ACTIVITY
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="text-xl font-bold text-[#1d4d40]"
                  >
                    Recent Bookings
                  </Text>
                </View>
                <Pressable
                  onPress={() => router.push('/admin/bookings')}
                  className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3.5 py-1.5 hover:bg-[#eaf0e8] active:opacity-80"
                >
                  <Text className="text-xs font-bold text-[#1d4d40]">
                    View All →
                  </Text>
                </Pressable>
              </View>

              {recentBookings.length === 0 ? (
                <Text className="py-4 text-center text-xs text-[#5C6B62]">
                  No bookings recorded yet.
                </Text>
              ) : (
                <View className="gap-2.5">
                  {recentBookings.map((b) => {
                    const totalUnits = b.total_fraction_units || 100;
                    const sharePct = calculateSharePercentage(
                      b.fraction_units,
                      totalUnits
                    );
                    const soldSqft = calculateOwnedArea(
                      b.plot_area_sqft || 0,
                      b.fraction_units,
                      totalUnits
                    );
                    const plotLabel = b.plot_number || `Plot #${b.plot}`;
                    const landLabel = [b.project_name, b.layout_name]
                      .filter(Boolean)
                      .join(' • ');
                    const buyerLabel = b.username
                      ? `@${b.username}`
                      : `User #${b.user}`;
                    const modeLabel =
                      b.payment_mode === 'emi'
                        ? `EMI (${b.emi_months || 12} mo)`
                        : 'Full Payment';

                    return (
                      <Pressable
                        key={b.id}
                        onPress={() => router.push('/admin/bookings')}
                        className="flex-col justify-between gap-3 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4]/70 p-3.5 hover:border-[#1d4d40] active:opacity-90 md:flex-row md:items-center"
                      >
                        <View className="flex-1 gap-1">
                          <View className="flex-row flex-wrap items-center gap-2">
                            <View className="rounded bg-[#1d4d40] px-2 py-0.5">
                              <Text className="text-[10px] font-bold text-[#c6ad78]">
                                {b.booking_ref || `BK-${b.id}`}
                              </Text>
                            </View>
                            <Text className="text-sm font-bold text-[#1d4d40]">
                              {plotLabel}
                              {landLabel ? ` • ${landLabel}` : ''}
                            </Text>
                          </View>

                          <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
                            <Text className="text-xs font-semibold text-[#1d4d40]">
                              {buyerLabel}
                              {b.user_email ? ` (${b.user_email})` : ''}
                            </Text>
                            <Text className="text-xs text-[#5C6B62]">
                              • {sharePct.toFixed(0)}% Share ({formatArea(soldSqft)})
                            </Text>
                            <Text className="text-xs text-[#5C6B62]">
                              • {formatDate(b.created_at)}
                            </Text>
                          </View>
                        </View>

                        <View className="flex-row flex-wrap items-center justify-between gap-2.5 md:justify-end">
                          <View className="items-start md:items-end">
                            <Text className="text-sm font-bold text-[#1d4d40]">
                              {formatCurrency(b.quoted_amount)}
                            </Text>
                            <Text className="text-[11px] text-[#5C6B62]">
                              {modeLabel}
                              {b.payment_method ? ` • ${b.payment_method}` : ''}
                              {b.invoice_id ? ` • ${b.invoice_id}` : ''}
                            </Text>
                          </View>

                          <Badge
                            label={b.status}
                            variant={getStatusVariant(b.status)}
                          />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </Card>
          </View>
        </ScrollView>
      )}
    </View>
  );
}
