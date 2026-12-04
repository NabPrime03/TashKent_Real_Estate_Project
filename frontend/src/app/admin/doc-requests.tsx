import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { AdminDocAccessLog } from '@/types';
import { adminService } from '@/services/adminService';
import { useSyncData } from '@/hooks/useSyncData';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { PageAlertBanner } from '@/components/common/PageAlertBanner';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function AdminDocRequestsScreen() {
  const [logs, setLogs] = useState<AdminDocAccessLog[]>([]);
  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'existing' | 'new'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [highlightedLogId, setHighlightedLogId] = useState<number | null>(null);
  const listRef = useRef<FlatList<AdminDocAccessLog>>(null);

  const loadLogs = useCallback(async () => {
    try {
      const data = await adminService.getDocAccessLogs();
      setLogs(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useSyncData(loadLogs, { intervalMs: 30_000 });

  const existingCount = logs.filter((l) => l.is_existing_buyer).length;
  const newCount = logs.length - existingCount;
  const q = search.trim().toLowerCase();
  const filtered = logs.filter((item) => {
    if (userFilter === 'existing' && !item.is_existing_buyer) return false;
    if (userFilter === 'new' && item.is_existing_buyer) return false;
    if (!q) return true;
    const hay =
      `${item.full_name} ${item.username} ${item.phone} ${item.email} ${item.project_name}`.toLowerCase();
    return hay.includes(q);
  });

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#15382f" />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{
            padding: 20,
            paddingBottom: 48,
            maxWidth: 1024,
            width: '100%',
            alignSelf: 'center',
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadLogs();
              }}
            />
          }
          ListHeaderComponent={
            <View className="mb-5">
              <Pressable
                onPress={() => router.back()}
                className="mb-4 self-start rounded-full border border-[#e7ebe4] bg-white px-4 py-2"
              >
                <Text className="text-xs font-bold text-[#15382f]">← Back</Text>
              </Pressable>

              <PageAlertBanner
                page="doc-requests"
                onJumpToTarget={(targetId) => {
                  if (!targetId) return;
                  const idx = filtered.findIndex((l) => l.id === targetId);
                  if (idx >= 0) {
                    listRef.current?.scrollToIndex({
                      index: idx,
                      animated: true,
                      viewPosition: 0.2,
                    });
                  }
                  setHighlightedLogId(targetId);
                  setTimeout(() => setHighlightedLogId(null), 1800);
                }}
              />

              <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#b69d68]">
                DOCUMENT ACCESS LOGS
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-3xl font-semibold text-[#15382f]"
              >
                Land Document Requests
              </Text>
              <Text className="mt-0.5 text-xs text-[#5C6B62]">
                {logs.length} total • {existingCount} Existing Buyers •{' '}
                {newCount} New Users
              </Text>

              <View className="mt-4 flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce3da] bg-white p-3">
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search by name, phone, email, or land..."
                  placeholderTextColor="#8B968E"
                  className="min-w-[200px] flex-1 rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-2 text-xs text-[#15382f]"
                />
                <View className="flex-row gap-1.5">
                  {(
                    [
                      { key: 'all', label: `All (${logs.length})` },
                      { key: 'existing', label: `Existing (${existingCount})` },
                      { key: 'new', label: `New Users (${newCount})` },
                    ] as const
                  ).map((f) => {
                    const active = userFilter === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        onPress={() => setUserFilter(f.key)}
                        className={`rounded-lg border px-3 py-1.5 ${
                          active
                            ? 'border-[#15382f] bg-[#15382f]'
                            : 'border-[#dce3da] bg-white'
                        }`}
                      >
                        <Text
                          className={`text-xs font-bold ${
                            active ? 'text-white' : 'text-[#15382f]'
                          }`}
                        >
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          }
          renderItem={({ item }) => (
            <Card
              className={
                highlightedLogId === item.id
                  ? 'mb-3 border-2 border-[#047857] bg-[#f0fdf4]'
                  : 'mb-3 border border-[#dce3da]'
              }
            >
              <View className="flex-row flex-wrap items-start justify-between gap-2">
                <View className="flex-1">
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Text className="text-base font-bold text-[#15382f]">
                      {item.full_name}
                    </Text>
                    <Text className="text-xs text-[#5C6B62]">
                      @{item.username}
                    </Text>
                    <Badge
                      label={
                        item.is_existing_buyer ? 'Existing Buyer' : 'New User'
                      }
                      variant={item.is_existing_buyer ? 'success' : 'warning'}
                    />
                  </View>
                  <Text className="mt-1 text-xs font-semibold text-[#2d6a4f]">
                    Land: {item.project_name}
                  </Text>
                  <Text className="mt-1 text-xs text-[#5C6B62]">
                    📞 {item.phone} • ✉️ {item.email}
                    {item.city ? ` • 📍 ${item.city}` : ''}
                  </Text>
                  {!!item.purpose && (
                    <Text className="mt-1 text-xs text-[#15382f]">
                      Note: {item.purpose}
                    </Text>
                  )}
                </View>
                <Text className="text-[11px] font-medium text-[#5C6B62]">
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </View>
            </Card>
          )}
          ListEmptyComponent={
            <View className="mt-12 items-center px-6">
              <Text className="text-base font-bold text-[#15382f]">
                No document requests yet
              </Text>
              <Text className="mt-1 text-center text-xs text-[#5C6B62]">
                Requests appear here when users submit their account details to
                inspect a land&apos;s legal documents.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
