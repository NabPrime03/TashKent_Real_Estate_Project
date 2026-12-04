import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSyncData } from '@/hooks/useSyncData';
import { notificationService } from '@/services/notificationService';
import { NotificationItem } from '@/types';

interface PageAlertBannerProps {
  page: string;
  onJumpToTarget?: (targetId: number | null, item: NotificationItem) => void;
}

export function PageAlertBanner({
  page,
  onJumpToTarget,
}: PageAlertBannerProps) {
  const [alerts, setAlerts] = useState<NotificationItem[]>([]);

  const loadAlerts = useCallback(async () => {
    try {
      const summary = await notificationService.getSummary(page);
      setAlerts(summary.items || []);
    } catch {
      // Silent background sync
    }
  }, [page]);

  useSyncData(loadAlerts, { intervalMs: 30_000 });

  if (alerts.length === 0) return null;

  const latest = alerts[0];

  const handleView = async () => {
    onJumpToTarget?.(latest.target_id ?? null, latest);
    setAlerts((prev) => prev.filter((a) => a.id !== latest.id));
    try {
      await notificationService.markRead(latest.id);
    } catch {
      // Ignore
    }
  };

  const handleDismissAll = async () => {
    setAlerts([]);
    try {
      await notificationService.markPageRead(page);
    } catch {
      // Ignore
    }
  };

  return (
    <View className="mb-4 flex-row flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c6ad78] bg-[#15382f] px-4 py-3 shadow-sm">
      <View className="min-w-[200px] flex-1">
        <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
          ✨ NEW ALERT ({alerts.length})
        </Text>
        <Text className="mt-0.5 text-xs font-bold text-white">
          {latest.title}
        </Text>
        {!!latest.message && (
          <Text numberOfLines={1} className="text-[11px] text-[#D2E0D7]">
            {latest.message}
          </Text>
        )}
      </View>

      <View className="flex-row items-center gap-2">
        <Pressable
          onPress={handleView}
          className="rounded-xl bg-[#c6ad78] px-3.5 py-2"
        >
          <Text className="text-xs font-extrabold text-[#15382f]">
            View →
          </Text>
        </Pressable>
        <Pressable
          onPress={handleDismissAll}
          className="rounded-xl border border-white/25 px-3 py-2"
        >
          <Text className="text-xs font-bold text-white">Dismiss</Text>
        </Pressable>
      </View>
    </View>
  );
}
