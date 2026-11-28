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
import { bookingService } from '@/services/bookingService';
import { showAlert } from '@/utils/alert';
import { formatCurrency, formatDate } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function UserBookingsScreen() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      const data = await bookingService.getMyBookings();
      setBookings(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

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

  return (
    <View className="flex-1 bg-[#FCFBF7]">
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
              <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#C9825B]">
                BUYER RESERVATIONS
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-3xl font-semibold text-[#154F47]"
              >
                My Bookings
              </Text>
              <Text className="mt-0.5 text-xs text-[#5C6B62]">
                Track reservations and payments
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
                <Text className="text-base font-bold text-slate-900">
                  Booking #{item.id} • Plot #{item.plot}
                </Text>
                <Badge label={item.status} variant={getStatusVariant(item.status)} />
              </View>
              <View className="mt-2.5 flex-row justify-between">
                <Text className="text-xs text-slate-500">
                  Units: {item.fraction_units} • {formatDate(item.created_at)}
                </Text>
                <Text className="text-sm font-bold text-emerald-700">
                  {formatCurrency(item.quoted_amount)}
                </Text>
              </View>
              {item.status === 'payment_pending' && (
                <Button
                  title="Complete Payment"
                  onPress={() => handlePayNow(item)}
                  className="mt-3"
                />
              )}
            </Card>
          )}
          ListEmptyComponent={
            <View className="mt-16 items-center px-6">
              <Text className="text-base font-bold text-slate-700">No bookings yet</Text>
              <Text className="mt-1 text-center text-xs text-slate-500">
                Select any plot from the Plots tab to reserve a full or fractional share.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
