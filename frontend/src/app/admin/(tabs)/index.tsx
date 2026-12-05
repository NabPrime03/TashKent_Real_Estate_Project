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
import { formatCurrency, formatDate } from '@/utils/format';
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

  const totalPlots = stats?.properties.plots || 0;
  const availPct = totalPlots
    ? Math.round(((stats?.properties.available_plots || 0) / totalPlots) * 100)
    : 0;
  const reservedPct = totalPlots
    ? Math.round(((stats?.properties.reserved_plots || 0) / totalPlots) * 100)
    : 0;
  const soldPct = Math.max(0, 100 - availPct - reservedPct);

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
                      <Text
                        style={SERIF_STYLE}
                        className="mt-1 text-lg font-bold text-white"
                      >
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
                      <Text
                        style={SERIF_STYLE}
                        className="mt-1.5 text-3xl font-bold text-[#1d4d40]"
                      >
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
                      <Text
                        style={SERIF_STYLE}
                        className="mt-1.5 text-3xl font-bold text-[#1d4d40]"
                      >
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
                      <Text
                        style={SERIF_STYLE}
                        className="mt-1.5 text-3xl font-bold text-[#1d4d40]"
                      >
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
                      <Text
                        style={SERIF_STYLE}
                        className="mt-1.5 text-3xl font-bold text-[#1d4d40]"
                      >
                        {formatCurrency(stats.payments.paid_amount)}
                      </Text>
                      <Text className="mt-1 text-[11px] text-[#5C6B62]">
                        {stats.payments.paid_count} paid orders
                      </Text>
                    </Card>
                  </View>
                </View>

                {/* Two-Column Breakdown: Plot Inventory & Bookings/Payments */}
                <View className="mb-6 flex-col gap-4 md:flex-row">
                  <Card className="flex-1">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                      INVENTORY & OWNERSHIP
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-1 text-xl font-bold text-[#1d4d40]"
                    >
                      Plot Distribution
                    </Text>

                    {/* Segmented Bar */}
                    <View className="mt-4 h-2.5 w-full flex-row overflow-hidden rounded-full bg-[#EFEAE0]">
                      {availPct > 0 && (
                        <View
                          style={{ width: `${availPct}%` }}
                          className="h-full bg-[#1d4d40]"
                        />
                      )}
                      {reservedPct > 0 && (
                        <View
                          style={{ width: `${reservedPct}%` }}
                          className="h-full bg-[#b69d68]"
                        />
                      )}
                      {soldPct > 0 && totalPlots > 0 && (
                        <View
                          style={{ width: `${soldPct}%` }}
                          className="h-full bg-[#8B968E]"
                        />
                      )}
                    </View>

                    <View className="mt-4 flex-row justify-between">
                      <View>
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Available
                        </Text>
                        <Text className="text-sm font-extrabold text-[#1d4d40]">
                          {stats.properties.available_plots}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Reserved
                        </Text>
                        <Text className="text-sm font-extrabold text-[#b69d68]">
                          {stats.properties.reserved_plots}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Sold
                        </Text>
                        <Text className="text-sm font-extrabold text-slate-700">
                          {stats.properties.sold_plots}
                        </Text>
                      </View>
                      <View className="items-end">
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Transferred
                        </Text>
                        <Text className="text-sm font-extrabold text-slate-700">
                          {stats.ownership.transferred}
                        </Text>
                      </View>
                    </View>
                  </Card>

                  <Card className="flex-1">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                      SETTLEMENT PIPELINE
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-1 text-xl font-bold text-[#1d4d40]"
                    >
                      Bookings & Payments
                    </Text>

                    <View className="mt-4 flex-row flex-wrap justify-between gap-3">
                      <View>
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Confirmed
                        </Text>
                        <Text className="text-sm font-extrabold text-[#1d4d40]">
                          {stats.bookings.confirmed}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Paid Bookings
                        </Text>
                        <Text className="text-sm font-extrabold text-emerald-700">
                          {stats.bookings.paid}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Pending Pay
                        </Text>
                        <Text className="text-sm font-extrabold text-[#b69d68]">
                          {stats.bookings.payment_pending}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Cancelled
                        </Text>
                        <Text className="text-sm font-extrabold text-rose-700">
                          {stats.bookings.cancelled}
                        </Text>
                      </View>
                    </View>

                    <View className="mt-4 border-t border-[#EFEAE0] pt-3 flex-row justify-between">
                      <Text className="text-xs text-[#5C6B62]">
                        Payments: {stats.payments.paid_count} paid •{' '}
                        {stats.payments.pending_count} pending •{' '}
                        {stats.payments.failed_count} failed
                      </Text>
                    </View>
                  </Card>
                </View>
              </>
            )}

            {/* Recent Bookings */}
            <Card>
              <View className="mb-3 flex-row items-center justify-between">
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
                  className="rounded-lg border border-[#e7ebe4] bg-[#f7f8f4] px-3 py-1.5"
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
                recentBookings.map((b, idx) => (
                  <View
                    key={b.id}
                    className={`flex-row flex-wrap items-center justify-between gap-2 py-2.5 ${
                      idx > 0 ? 'border-t border-[#EFEAE0]' : ''
                    }`}
                  >
                    <View>
                      <Text className="text-xs font-bold text-[#1d4d40]">
                        Booking #{b.id} • Plot #{b.plot} ({b.fraction_units} units)
                      </Text>
                      <Text className="text-[11px] text-[#5C6B62]">
                        User #{b.user} • {formatDate(b.created_at)}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2.5">
                      <Text className="text-xs font-extrabold text-[#1d4d40]">
                        {formatCurrency(b.quoted_amount)}
                      </Text>
                      <Badge
                        label={b.status}
                        variant={getStatusVariant(b.status)}
                      />
                    </View>
                  </View>
                ))
              )}
            </Card>
          </View>
        </ScrollView>
      )}
    </View>
  );
}
