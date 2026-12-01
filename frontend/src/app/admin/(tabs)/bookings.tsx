import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { Booking } from '@/types';
import { adminService } from '@/services/adminService';
import { useDealerCompliance } from '@/hooks/useDealerCompliance';
import { showAlert } from '@/utils/alert';
import { formatCurrency, formatDate } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function AdminBookingsScreen() {
  const { guardAction } = useDealerCompliance();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      const data = await adminService.getBookings();
      setBookings(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleAction = async (id: number, action: 'approve' | 'cancel') => {
    if (!guardAction('manage bookings')) return;
    try {
      if (action === 'approve') {
        await adminService.approveBooking(id);
      } else {
        await adminService.cancelBooking(id);
      }
      loadBookings();
    } catch (err: any) {
      showAlert('Action Failed', err?.message || 'Could not update booking.');
    }
  };

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#047857" />
        </View>
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{
            padding: 20,
            paddingBottom: 48,
            maxWidth: 1024,
            width: '100%',
            alignSelf: 'center',
          }}
          ListHeaderComponent={
            <View className="mb-5">
              <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#b69d68]">
                RESERVATIONS & APPROVALS
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-3xl font-semibold text-[#15382f]"
              >
                Manage Bookings
              </Text>
              <Text className="mt-0.5 text-xs text-[#5C6B62]">
                Approve or cancel buyer reservations
              </Text>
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
          renderItem={({ item }) => (
            <Card className="mb-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-bold text-slate-900">
                  Booking #{item.id} • Plot #{item.plot}
                </Text>
                <Badge label={item.status} variant={getStatusVariant(item.status)} />
              </View>
              <View className="mt-2 flex-row justify-between">
                <Text className="text-xs text-slate-500">
                  User #{item.user} • {item.fraction_units} units •{' '}
                  {formatDate(item.created_at)}
                </Text>
                <Text className="text-sm font-bold text-emerald-700">
                  {formatCurrency(item.quoted_amount)}
                </Text>
              </View>
              {item.status !== 'cancelled' && item.status !== 'confirmed' && (
                <View className="mt-3 flex-row gap-2">
                  <Button
                    title="Approve"
                    onPress={() => handleAction(item.id, 'approve')}
                    className="flex-1 py-2.5"
                  />
                  <Button
                    title="Cancel"
                    variant="danger"
                    onPress={() => handleAction(item.id, 'cancel')}
                    className="flex-1 py-2.5"
                  />
                </View>
              )}
            </Card>
          )}
          ListEmptyComponent={
            <View className="mt-16 items-center px-6">
              <Text className="text-base font-bold text-slate-700">
                No bookings yet
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
