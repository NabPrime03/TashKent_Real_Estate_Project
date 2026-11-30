import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function UserLayoutsCatalogScreen() {
  const [layouts, setLayouts] = useState<EnrichedLayout[]>([]);
  const [search, setSearch] = useState('');
  const [onlyWithAvailable, setOnlyWithAvailable] = useState(true);
  const [selectedZone, setSelectedZone] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    let active = true;
    propertyService
      .getEnrichedLayouts()
      .then((data) => {
        if (active) {
          setError(null);
          setLayouts(data);
        }
      })
      .catch((err: any) => {
        if (active) {
          setError(err?.message || 'Failed to load land layouts.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
  }, [layouts, search, onlyWithAvailable, selectedZone]);

  return (
    <ScrollView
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
      <View className="mx-auto w-full max-w-[1180px] gap-4 pb-8">
        {/* Header */}
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <View>
            <Text className="text-[10px] font-bold tracking-[2.2px] text-[#b69d68]">
              LAYOUT CATALOG
            </Text>
            <Text
              style={SERIF_STYLE}
              className="mt-1 text-3xl font-medium text-[#18342e]"
            >
              All Verified Layouts
            </Text>
          </View>
          <Pressable onPress={() => router.push('/user')}>
            <Text className="text-xs font-semibold text-[#52645c] underline">
              ← Back to Explore
            </Text>
          </Pressable>
        </View>

        {/* Corridor / Location Pills */}
        {zones.length > 1 && (
          <View className="flex-row flex-wrap gap-2">
            {zones.map((z) => {
              const active = selectedZone === z;
              return (
                <Pressable
                  key={z}
                  onPress={() => setSelectedZone(z)}
                  className={`rounded-full border px-3.5 py-1.5 ${
                    active
                      ? 'border-[#15382f] bg-[#15382f]'
                      : 'border-[#dce3da] bg-white'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      active ? 'text-white' : 'text-[#52645c]'
                    }`}
                  >
                    {z}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Search & Filter Bar */}
        <View className="flex-row flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e8ece6] bg-white p-4">
          <TextInput
            placeholder="Search by layout name, land project, or address..."
            placeholderTextColor="#8b9a90"
            value={search}
            onChangeText={setSearch}
            className="min-w-[220px] flex-1 rounded-lg border border-[#dce3da] bg-[#f7f8f5] px-3 py-2 text-xs text-[#18342e]"
          />
          <View className="flex-row gap-2">
            <Pressable
              onPress={() => setOnlyWithAvailable(true)}
              className={`rounded-lg border px-3 py-2 ${
                onlyWithAvailable
                  ? 'border-[#15382f] bg-[#15382f]'
                  : 'border-[#dce3da] bg-white'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  onlyWithAvailable ? 'text-white' : 'text-[#18342e]'
                }`}
              >
                With Available Plots
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setOnlyWithAvailable(false)}
              className={`rounded-lg border px-3 py-2 ${
                !onlyWithAvailable
                  ? 'border-[#15382f] bg-[#15382f]'
                  : 'border-[#dce3da] bg-white'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  !onlyWithAvailable ? 'text-white' : 'text-[#18342e]'
                }`}
              >
                Show All Layouts
              </Text>
            </Pressable>
          </View>
        </View>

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
          <View className="-mx-2 flex-row flex-wrap">
            {filteredLayouts.map((item) => (
              <View key={item.id} className="w-full px-2 md:w-1/2">
                <LayoutCard
                  layout={item}
                  onPress={() =>
                    router.push({
                      pathname: '/user/layout/[id]',
                      params: { id: String(item.id) },
                    })
                  }
                />
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
