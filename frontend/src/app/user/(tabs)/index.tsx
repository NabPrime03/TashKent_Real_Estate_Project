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
import { EnrichedPlot } from '@/types';
import { propertyService } from '@/services/propertyService';
import { PlotCard } from '@/components/plot/PlotCard';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function UserPlotsScreen() {
  const [plots, setPlots] = useState<EnrichedPlot[]>([]);
  const [search, setSearch] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPlots = useCallback(async (query?: string) => {
    try {
      const data = await propertyService.getEnrichedPlots(query);
      setError(null);
      setPlots(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load listed plots.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    propertyService
      .getEnrichedPlots()
      .then((data) => {
        if (active) {
          setError(null);
          setPlots(data);
        }
      })
      .catch((err: any) => {
        if (active) {
          setError(err?.message || 'Failed to load listed plots.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredPlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plots.filter((p) => {
      if (onlyAvailable && p.available_fraction_units <= 0) return false;
      if (!q) return true;
      return (
        p.plot_number.toLowerCase().includes(q) ||
        (p.layout_obj?.name || '').toLowerCase().includes(q) ||
        (p.project_obj?.name || '').toLowerCase().includes(q) ||
        (p.project_obj?.location || '').toLowerCase().includes(q)
      );
    });
  }, [plots, search, onlyAvailable]);

  return (
    <ScrollView
      className="flex-1 bg-[#FCFBF7]"
      contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadPlots();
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
            placeholder="Search by land name, address, layout, or plot number..."
            placeholderTextColor="#8B968E"
            value={search}
            onChangeText={setSearch}
            className="flex-1 rounded-lg border border-[#DED8CA] bg-white px-4 py-2.5 text-sm text-[#154F47]"
          />
          <Pressable
            onPress={() => setOnlyAvailable((v) => !v)}
            className={`flex-row items-center justify-center rounded-lg border px-4 py-2.5 ${
              onlyAvailable
                ? 'border-[#154F47] bg-[#154F47]'
                : 'border-[#DED8CA] bg-white'
            }`}
          >
            <Text
              className={`text-[11px] font-bold uppercase tracking-wider ${
                onlyAvailable ? 'text-[#FCFBF7]' : 'text-[#154F47]'
              }`}
            >
              {onlyAvailable ? '✓ Available Only' : 'Show All Plots'}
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
        ) : filteredPlots.length === 0 ? (
          <View className="rounded-2xl border border-slate-200 bg-white p-12 items-center">
            <Text className="text-base font-bold text-slate-700">
              No matching plots found
            </Text>
            <Text className="mt-1 text-center text-xs text-slate-500">
              Try clearing your search or toggling &ldquo;Available Only&rdquo;.
            </Text>
          </View>
        ) : (
          <View className="-mx-2 flex-row flex-wrap">
            {filteredPlots.map((item) => (
              <View key={item.id} className="w-full px-2 md:w-1/2 lg:w-1/3">
                <PlotCard
                  plot={item}
                  onPress={() => router.push(`/user/plot/${item.id}`)}
                />
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
