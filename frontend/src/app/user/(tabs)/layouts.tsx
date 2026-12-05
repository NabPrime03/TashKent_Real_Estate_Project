import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { EnrichedLayout } from '@/types';
import { propertyService } from '@/services/propertyService';
import { LayoutCard } from '@/components/plot/LayoutCard';
import { PageAlertBanner } from '@/components/common/PageAlertBanner';
import { SERIF_STYLE } from '@/constants/theme';
import { useSyncData } from '@/hooks/useSyncData';

export default function UserLayoutsCatalogScreen() {
  const [layouts, setLayouts] = useState<EnrichedLayout[]>([]);
  const [search, setSearch] = useState('');
  const [onlyWithAvailable, setOnlyWithAvailable] = useState(true);
  const [onlyWith360, setOnlyWith360] = useState(false);
  const [selectedZone, setSelectedZone] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightedLayoutId, setHighlightedLayoutId] = useState<number | null>(
    null
  );
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const gridYRef = useRef(0);
  const cardPositionsRef = useRef<Record<number, number>>({});

  const loadLayouts = useCallback(async () => {
    try {
      const data = await propertyService.getEnrichedLayouts();
      setError(null);
      setLayouts(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load land layouts.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useSyncData(loadLayouts, { intervalMs: 30_000 });

  const zones = useMemo(() => {
    const set = new Set<string>();
    layouts.forEach((l) => {
      const loc = l.project_obj?.location?.trim();
      if (loc) set.add(loc);
    });
    return ['All', ...Array.from(set)];
  }, [layouts]);

  const filteredLayouts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return layouts.filter((l) => {
      if (onlyWithAvailable && l.available_plots_count <= 0) return false;
      if (
        onlyWith360 &&
        !l.plots.some((p) => (p.tour_photos?.length || 0) > 0)
      ) {
        return false;
      }
      if (
        selectedZone !== 'All' &&
        (l.project_obj?.location || '').trim() !== selectedZone
      ) {
        return false;
      }
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        (l.project_obj?.name || '').toLowerCase().includes(q) ||
        (l.project_obj?.location || '').toLowerCase().includes(q)
      );
    });
  }, [layouts, search, onlyWithAvailable, onlyWith360, selectedZone]);

  return (
    <ScrollView
      ref={scrollRef}
      className="flex-1 bg-[#f7f8f4] px-4 sm:px-6 lg:px-8"
      contentContainerStyle={{
        paddingTop: 24,
        paddingBottom: 48,
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadLayouts();
          }}
        />
      }
    >
      <View className="mx-auto w-full max-w-[1440px] gap-5">
        {/* Header + Filter Bar (matching My Bookings editorial style) */}
        <View className="gap-4">
          <View>
            <Text className="text-xs font-bold uppercase tracking-[2px] text-[#b69d68]">
              VERIFIED LAYOUT CATALOG
            </Text>
            <Text
              style={SERIF_STYLE}
              className="mt-1 text-4xl font-semibold text-[#1d4d40]"
            >
              All Verified Layouts
            </Text>
            <Text className="mt-1 text-sm text-[#5C6B62]">
              {layouts.length} Layout(s) • Title, EC &amp; NOC Checked • Click
              &ldquo;Peek Plots&rdquo; to preview plots inline
            </Text>
          </View>

          <View className="gap-3 rounded-2xl border border-[#dce3da] bg-white p-3.5">
            <View className="flex-col gap-2 md:flex-row md:items-center">
              <TextInput
                placeholder="Search land, layout, or corridor..."
                placeholderTextColor="#8B968E"
                value={search}
                onChangeText={setSearch}
                className="w-full rounded-xl border border-[#dce3da] bg-[#f7f8f4] px-3.5 py-2 text-xs text-[#1d4d40] md:flex-1"
              />
              <View className="flex-row flex-wrap items-center gap-2">
                <Pressable
                  onPress={() => setOnlyWithAvailable((prev) => !prev)}
                  className={`rounded-lg px-3.5 py-2 active:opacity-85 ${
                    onlyWithAvailable
                      ? 'bg-[#1d4d40]'
                      : 'border border-[#dce3da] bg-[#f7f8f4] hover:bg-[#eaf0e8]'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      onlyWithAvailable ? 'text-white' : 'text-[#1d4d40]'
                    }`}
                  >
                    Available Only
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setOnlyWith360((prev) => !prev)}
                  className={`rounded-lg px-3.5 py-2 active:opacity-85 ${
                    onlyWith360
                      ? 'bg-[#1d4d40]'
                      : 'border border-[#dce3da] bg-[#f7f8f4] hover:bg-[#eaf0e8]'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      onlyWith360 ? 'text-white' : 'text-[#1d4d40]'
                    }`}
                  >
                    360° Tour Ready
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Corridor / Location Pills */}
            {zones.length > 1 && (
              <View className="flex-row flex-wrap gap-1.5 border-t border-[#e7ebe4] pt-2.5">
                {zones.map((z) => {
                  const active = selectedZone === z;
                  return (
                    <Pressable
                      key={z}
                      onPress={() => setSelectedZone(z)}
                      className={`rounded-full border px-3 py-1 active:opacity-85 ${
                        active
                          ? 'border-[#1d4d40] bg-[#1d4d40]'
                          : 'border-[#dce3da] bg-[#f7f8f4] hover:bg-[#eaf0e8]'
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-semibold ${
                          active ? 'text-white' : 'text-[#5C6B62]'
                        }`}
                      >
                        {z}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        {/* Alert Banner */}
        <PageAlertBanner
          page="layouts"
          onJumpToTarget={(targetId) => {
            if (!targetId) return;
            const match = filteredLayouts.find(
              (l) =>
                l.id === targetId ||
                l.project === targetId ||
                l.project_obj?.id === targetId
            );
            if (!match) return;
            const relY = cardPositionsRef.current[match.id];
            if (relY !== undefined) {
              scrollRef.current?.scrollTo({
                y: Math.max(0, gridYRef.current + relY - 16),
                animated: true,
              });
            }
            setHighlightedLayoutId(match.id);
            setTimeout(() => setHighlightedLayoutId(null), 1800);
          }}
        />

        {/* Content */}
        {loading ? (
          <View className="items-center justify-center py-20">
            <ActivityIndicator size="large" color="#1d4d40" />
          </View>
        ) : error ? (
          <View className="rounded-xl border border-rose-200 bg-white p-6">
            <Text className="text-center text-sm font-medium text-rose-700">
              {error}
            </Text>
          </View>
        ) : filteredLayouts.length === 0 ? (
          <View className="items-center rounded-2xl border border-[#dce3da] bg-white p-10">
            <Text
              style={SERIF_STYLE}
              className="text-xl font-semibold text-[#1d4d40]"
            >
              No matching layouts
            </Text>
            <Text className="mt-1 text-center text-xs text-[#5C6B62]">
              No layouts match your current search or filter selection.
            </Text>
            {(search.trim() !== '' ||
              onlyWithAvailable ||
              onlyWith360 ||
              selectedZone !== 'All') && (
              <Pressable
                onPress={() => {
                  setSearch('');
                  setOnlyWithAvailable(false);
                  setOnlyWith360(false);
                  setSelectedZone('All');
                }}
                className="mt-4 rounded-full bg-[#1d4d40] px-5 py-2 hover:opacity-95 active:opacity-85"
              >
                <Text className="text-xs font-bold text-white">
                  Reset Filters
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View
            onLayout={(e) => {
              gridYRef.current = e.nativeEvent.layout.y;
            }}
            className="-mx-2 flex-row flex-wrap items-start"
          >
            {filteredLayouts.map((item) => (
              <View
                key={item.id}
                onLayout={(e) => {
                  cardPositionsRef.current[item.id] = e.nativeEvent.layout.y;
                }}
                className="w-full px-2 md:w-1/2 xl:w-1/3"
              >
                <View
                  className={
                    highlightedLayoutId === item.id
                      ? 'rounded-2xl border-2 border-[#047857] bg-[#f0fdf4] p-0.5'
                      : ''
                  }
                >
                  <LayoutCard
                    layout={item}
                    expandablePeek
                    onPress={() =>
                      router.push({
                        pathname: '/user/layout/[id]',
                        params: { id: String(item.id) },
                      })
                    }
                    onPlotPress={(plotId) =>
                      router.push({
                        pathname: '/user/plot/[id]',
                        params: { id: String(plotId) },
                      })
                    }
                  />
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
