import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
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
import { useSyncData } from '@/hooks/useSyncData';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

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
      className="flex-1 bg-[#f7f8f4] px-4 py-6"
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
      <View className="mx-auto w-full max-w-[1180px] gap-5 pb-8">
        {/* Emerald Header Banner + Unified Filter Bar */}
        <View className="gap-4 rounded-2xl bg-[#15382f] p-5">
          <View className="flex-row flex-wrap items-end justify-between gap-3">
            <View>
              <Text className="text-[10px] font-bold tracking-[2.2px] text-[#c6ad78]">
                VERIFIED LAYOUT CATALOG
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-0.5 text-3xl font-medium text-white"
              >
                All Verified Layouts
              </Text>
              <Text className="mt-0.5 text-xs text-[#c4d0c9]">
                {layouts.length} Layout(s) • Title, EC &amp; NOC Checked • Click
                &ldquo;Peek Plots&rdquo; to preview plots inline
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/user')}
              className="rounded-full border border-white/25 px-3.5 py-1.5"
            >
              <Text className="text-xs font-semibold text-white">
                ← Back to Explore
              </Text>
            </Pressable>
          </View>

          <View className="flex-row flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-white/10 p-3">
            <TextInput
              placeholder="Search land, layout, or corridor..."
              placeholderTextColor="rgba(255,255,255,0.6)"
              value={search}
              onChangeText={setSearch}
              className="min-w-[200px] flex-1 rounded-lg border border-white/20 bg-white/15 px-3 py-2 text-xs text-white"
            />
            <Pressable
              onPress={() => setOnlyWithAvailable((prev) => !prev)}
              className={`rounded-lg px-3 py-2 ${
                onlyWithAvailable ? 'bg-[#c6ad78]' : 'bg-white/10'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  onlyWithAvailable ? 'text-[#15382f]' : 'text-white'
                }`}
              >
                Available Only
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setOnlyWith360((prev) => !prev)}
              className={`rounded-lg px-3 py-2 ${
                onlyWith360 ? 'bg-[#c6ad78]' : 'bg-white/10'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  onlyWith360 ? 'text-[#15382f]' : 'text-white'
                }`}
              >
                360° Tour Ready
              </Text>
            </Pressable>
          </View>

          {/* Corridor / Location Pills */}
          {zones.length > 1 && (
            <View className="flex-row flex-wrap gap-1.5">
              {zones.map((z) => {
                const active = selectedZone === z;
                return (
                  <Pressable
                    key={z}
                    onPress={() => setSelectedZone(z)}
                    className={`rounded-full border px-3 py-1 ${
                      active
                        ? 'border-[#c6ad78] bg-[#c6ad78]'
                        : 'border-white/20 bg-white/10'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-semibold ${
                        active ? 'text-[#15382f]' : 'text-white/85'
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
            <ActivityIndicator size="large" color="#15382f" />
          </View>
        ) : error ? (
          <View className="rounded-xl border border-rose-200 bg-white p-6">
            <Text className="text-center text-sm font-medium text-rose-700">
              {error}
            </Text>
          </View>
        ) : filteredLayouts.length === 0 ? (
          <View className="items-center rounded-xl border border-[#e8ece6] bg-white p-10">
            <Text className="text-sm text-[#849188]">
              No layouts match your current filter.
            </Text>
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
                className="w-full px-2 md:w-1/2"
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
