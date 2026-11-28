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

export default function UserLayoutsScreen() {
  const [layouts, setLayouts] = useState<EnrichedLayout[]>([]);
  const [search, setSearch] = useState('');
  const [onlyWithAvailable, setOnlyWithAvailable] = useState(false);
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

  const filteredLayouts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return layouts.filter((l) => {
      if (onlyWithAvailable && l.available_plots_count <= 0) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        (l.project_obj?.name || '').toLowerCase().includes(q) ||
        (l.project_obj?.location || '').toLowerCase().includes(q)
      );
    });
  }, [layouts, search, onlyWithAvailable]);

  return (
    <ScrollView
      className="flex-1 bg-[#FCFBF7]"
      contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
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
      <View className="mx-auto w-full max-w-6xl">
        {/* Hero Banner */}
        <View className="mb-7">
          <View className="rounded-xl bg-[#154F47] p-7 pb-12">
            <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#EFB38E]">
              01 · LISTED PLOTS & NEIGHBOURHOODS
            </Text>
            <Text
              style={SERIF_STYLE}
              className="mt-2 text-3xl font-semibold text-[#FCFBF7] md:text-4xl"
            >
              Verified Land &{' '}
              <Text className="italic text-[#EFB38E]">Plotted Living</Text>
            </Text>
            <Text className="mt-2 max-w-2xl text-xs leading-5 text-[#D2E0D7]">
              Every listed land has verified Ownership Record, EC & NOC. Inspect
              in 3D, view Google Maps location, and claim full or fractional
              ownership.
            </Text>
          </View>

          {/* Overlapping Editorial Facts Strip */}
          <View className="mx-3 -mt-6 flex-row flex-wrap rounded-xl border border-[#E2DCD0] bg-white">
            {[
              { title: 'DOCS VERIFIED', sub: 'Ownership, EC & NOC' },
              { title: '3D VIEWER', sub: 'Interactive WebGL' },
              { title: 'GOOGLE MAPS', sub: 'Exact Site Pin' },
              { title: '3-YR LOCK-IN', sub: 'Protected Covenant' },
            ].map((item, idx) => (
              <View
                key={item.title}
                className={`min-w-[140px] flex-1 px-4 py-3 ${
                  idx < 3 ? 'border-b border-[#EAE5DA] sm:border-b-0 sm:border-r' : ''
                }`}
              >
                <Text className="text-[9px] font-bold uppercase tracking-[1.4px] text-[#C9825B]">
                  {item.title}
                </Text>
                <Text className="mt-0.5 text-xs font-semibold text-[#154F47]">
                  {item.sub}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Search & Filter Bar */}
        <View className="mb-6 flex-col gap-3 sm:flex-row sm:items-center">
          <TextInput
            placeholder="Search by layout name, land project, or address..."
            placeholderTextColor="#8B968E"
            value={search}
            onChangeText={setSearch}
            className="flex-1 rounded-lg border border-[#DED8CA] bg-white px-4 py-2.5 text-sm text-[#154F47]"
          />
          <Pressable
            onPress={() => setOnlyWithAvailable((v) => !v)}
            className={`flex-row items-center justify-center rounded-lg border px-4 py-2.5 ${
              onlyWithAvailable
                ? 'border-[#154F47] bg-[#154F47]'
                : 'border-[#DED8CA] bg-white'
            }`}
          >
            <Text
              className={`text-[11px] font-bold uppercase tracking-wider ${
                onlyWithAvailable ? 'text-[#FCFBF7]' : 'text-[#154F47]'
              }`}
            >
              {onlyWithAvailable ? '✓ Available Only' : 'Show All Layouts'}
            </Text>
          </Pressable>
        </View>

        {/* Content */}
        {loading ? (
          <View className="py-20 items-center justify-center">
            <ActivityIndicator size="large" color="#047857" />
          </View>
        ) : error ? (
          <View className="rounded-2xl border border-rose-200 bg-white p-6">
            <Text className="text-center text-sm font-medium text-rose-700">
              {error}
            </Text>
          </View>
        ) : filteredLayouts.length === 0 ? (
          <View className="items-center rounded-2xl border border-slate-200 bg-white p-12">
            <Text className="text-base font-bold text-slate-700">
              No matching layouts found
            </Text>
            <Text className="mt-1 text-center text-xs text-slate-500">
              Try clearing your search or toggling &ldquo;Available Only&rdquo;.
            </Text>
          </View>
        ) : (
          <View className="-mx-2 flex-row flex-wrap">
            {filteredLayouts.map((item) => (
              <View key={item.id} className="w-full px-2 md:w-1/2 lg:w-1/3">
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
