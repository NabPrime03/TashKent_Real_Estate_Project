import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { adminService } from '@/services/adminService';
import { AdminDashboardStats } from '@/types';
import { formatCurrency } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function AdminDashboardScreen() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await adminService.getDashboard();
      setStats(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <View className="flex-1 bg-[#FCFBF7]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#154F47" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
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
          <View className="mx-auto w-full max-w-6xl">
            <View className="mb-6 flex-row flex-wrap items-center justify-between gap-3">
              <View>
                <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#C9825B]">
                  01 · ADMINISTRATION CONTROL
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="mt-1 text-3xl font-semibold text-[#154F47]"
                >
                  Admin Dashboard
                </Text>
                <Text className="mt-0.5 text-xs text-[#5C6B62]">
                  Land, Plot & Verification Control
                </Text>
              </View>
              <Button
                title="+ Create New Land with Plots"
                onPress={() => router.push('/admin/create-land')}
              />
            </View>

            {/* Admin Identity Card */}
            <View className="mb-6 rounded-xl bg-[#154F47] p-6">
              <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#EFB38E]">
                SIGNED IN ADMIN
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1.5 text-2xl font-semibold text-[#FCFBF7]"
              >
                {[user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
                  user?.username}
              </Text>
              <Text className="mt-1 text-xs text-[#D2E0D7]">{user?.email}</Text>
              {user?.phone ? (
                <Text className="mt-0.5 text-xs text-[#D2E0D7]">{user.phone}</Text>
              ) : null}
              {user?.address ? (
                <Text className="mt-0.5 text-xs text-[#B7CEC0]">{user.address}</Text>
              ) : null}
            </View>

            {/* KPI Grid */}
            {stats && (
              <View className="flex-row flex-wrap -mx-1.5">
                <View className="w-1/2 px-1.5 mb-3 lg:w-1/4">
                  <Card accent="forest" className="pt-6">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                      Lands / Projects
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-1.5 text-3xl font-bold text-[#154F47]"
                    >
                      {stats.properties.projects}
                    </Text>
                    <Text className="mt-1 text-[11px] font-semibold text-[#C9825B]">
                      {stats.properties.active_projects} active
                    </Text>
                  </Card>
                </View>
                <View className="w-1/2 px-1.5 mb-3 lg:w-1/4">
                  <Card accent="copper" className="pt-6">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                      Total Plots
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-1.5 text-3xl font-bold text-[#154F47]"
                    >
                      {stats.properties.plots}
                    </Text>
                    <Text className="mt-1 text-[11px] font-semibold text-[#154F47]">
                      {stats.properties.available_plots} available
                    </Text>
                  </Card>
                </View>
                <View className="w-1/2 px-1.5 mb-3 lg:w-1/4">
                  <Card accent="copper" className="pt-6">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                      Bookings
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-1.5 text-3xl font-bold text-[#154F47]"
                    >
                      {stats.bookings.total}
                    </Text>
                    <Text className="mt-1 text-[11px] font-semibold text-[#C9825B]">
                      {stats.bookings.payment_pending} pending payment
                    </Text>
                  </Card>
                </View>
                <View className="w-1/2 px-1.5 mb-3 lg:w-1/4">
                  <Card accent="forest" className="pt-6">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
                      Revenue Collected
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-1.5 text-3xl font-bold text-[#154F47]"
                    >
                      {formatCurrency(stats.payments.paid_amount)}
                    </Text>
                    <Text className="mt-1 text-[11px] text-[#5C6B62]">
                      {stats.payments.paid_count} paid orders
                    </Text>
                  </Card>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
