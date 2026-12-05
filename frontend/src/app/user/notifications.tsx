import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { NotificationItem } from '@/types';
import { bookingService } from '@/services/bookingService';
import { notificationService } from '@/services/notificationService';
import { showAlert } from '@/utils/alert';
import { formatDate } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { SERIF_STYLE } from '@/constants/theme';

export default function UserNotificationsScreen() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await bookingService.getMyNotifications();
      setItems(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: number) => {
    try {
      const updated = await notificationService.markRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch (err: any) {
      showAlert('Error', err?.message || 'Could not update notification.');
    }
  };

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#047857" />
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
                loadNotifications();
              }}
            />
          }
        >
          <View className="mx-auto w-full max-w-[1440px]">
            <Text className="text-xs font-bold uppercase tracking-[2px] text-[#b69d68]">
              ACTIVITY &amp; ALERTS
            </Text>
            <Text
              style={SERIF_STYLE}
              className="mt-1 text-4xl font-semibold text-[#1d4d40]"
            >
              Notifications
            </Text>
            <Text className="mb-5 mt-1 text-sm text-[#5C6B62]">
              Updates on your bookings, payments &amp; documents
            </Text>

            {items.length === 0 ? (
              <Card>
                <Text className="text-center text-xs text-slate-500">
                  No notifications yet.
                </Text>
              </Card>
            ) : (
              items.map((item) => (
                <Card
                  key={item.id}
                  className={`mb-3 ${
                    !item.is_read ? 'border-emerald-300 bg-emerald-50/30' : ''
                  }`}
                >
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-slate-900">
                        {item.title}
                      </Text>
                      <Text className="mt-1 text-xs leading-5 text-slate-600">
                        {item.message}
                      </Text>
                      <Text className="mt-1.5 text-[11px] text-slate-400">
                        {formatDate(item.created_at)}
                      </Text>
                    </View>
                    <Badge
                      label={item.is_read ? 'read' : 'unread'}
                      variant={item.is_read ? 'neutral' : 'success'}
                    />
                  </View>

                  {!item.is_read && (
                    <Button
                      title="Mark as Read"
                      variant="outline"
                      onPress={() => handleMarkRead(item.id)}
                      className="mt-3 self-start px-3 py-1.5"
                    />
                  )}
                </Card>
              ))
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
