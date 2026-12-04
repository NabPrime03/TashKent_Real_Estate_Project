import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { EnrichedLayout } from '@/types';
import { propertyService } from '@/services/propertyService';
import { formatCurrency } from '@/utils/format';
import { LayoutCard } from '@/components/plot/LayoutCard';
import { ExploreStepPlayer } from '@/components/plot/ExploreStepPlayer';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

function StatIcon({ kind }: { kind: 'pin' | 'grid' | 'compass' | 'shield' | 'card' }) {
  if (Platform.OS !== 'web') {
    const fallback = {
      pin: '📍',
      grid: '▦',
      compass: '◎',
      shield: '✓',
      card: '◈',
    };
    return <Text className="text-sm font-bold text-[#c6ad78]">{fallback[kind]}</Text>;
  }

  if (kind === 'pin') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    );
  }
  if (kind === 'grid') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
      </svg>
    );
  }
  if (kind === 'compass') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
        <circle cx="12" cy="12" r="10" />
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
      </svg>
    );
  }
  if (kind === 'card') {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

export default function UserExploreScreen() {
  const [layouts, setLayouts] = useState<EnrichedLayout[]>([]);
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

  const totalLands = useMemo(() => {
    const ids = new Set(
      layouts.map((l) => l.project_obj?.id ?? l.project)
    );
    return ids.size;
  }, [layouts]);

  const totalPlots = useMemo(
    () => layouts.reduce((acc, l) => acc + (l.plots?.length || 0), 0),
    [layouts]
  );

  const availablePlots = useMemo(
    () => layouts.reduce((acc, l) => acc + (l.available_plots_count || 0), 0),
    [layouts]
  );

  const minSharePrice = useMemo(() => {
    const prices = layouts
      .flatMap((l) => l.plots || [])
      .map((pl) => {
        const total = Number(pl.total_price || 0);
        const units = Number(pl.total_fraction_units || 100);
        return total > 0 && units > 0 ? total / units : 0;
      })
      .filter((p) => p > 0);
    return prices.length > 0 ? Math.min(...prices) : 0;
  }, [layouts]);

  const featuredLayouts = useMemo(
    () =>
      [...layouts]
        .sort((a, b) => b.available_plots_count - a.available_plots_count)
        .slice(0, 2),
    [layouts]
  );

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
      <View className="mx-auto w-full max-w-[1180px] gap-6 pb-10">
        {/* 1C-3 Compact Emerald Hero + Auto-Playing Tutorial Player */}
        <View className="gap-5 rounded-2xl bg-[#15382f] p-5 sm:p-6">
          <View className="flex-col justify-between gap-4 md:flex-row md:items-end">
            <View className="max-w-[600px] gap-1.5">
              <Text className="text-[10px] font-bold tracking-[2.2px] text-[#b69d68]">
                EXPLORE MABREALITIES
              </Text>
              <Text
                style={SERIF_STYLE}
                className="text-3xl font-medium text-white sm:text-4xl"
              >
                Own verified plots, from 1% to 100%.
              </Text>
              <Text className="text-xs leading-5 text-[#c4d0c9]">
                Every project passes Title, EC &amp; NOC checks before listing.
                Explore corridors or jump straight into top featured layouts.
              </Text>
            </View>

            <View className="flex-row flex-wrap gap-2">
              <Pressable
                onPress={() => router.push('/user/layouts' as any)}
                className="rounded-lg bg-[#c6ad78] px-4 py-2.5"
              >
                <Text className="text-xs font-bold text-[#15382f]">
                  Browse All Layouts →
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/terms')}
                className="rounded-lg border border-white/25 px-4 py-2.5"
              >
                <Text className="text-xs font-semibold text-white">
                  Legal Covenant
                </Text>
              </Pressable>
            </View>
          </View>

          <ExploreStepPlayer
            layoutCount={layouts.length}
            plotCount={totalPlots}
          />
        </View>

        {/* 1C-3 Icon Stats Ribbon (5 Cards) */}
        <View className="flex-row flex-wrap gap-3">
          {[
            {
              value: String(totalLands),
              label: 'Verified Lands',
              icon: 'pin' as const,
            },
            {
              value: String(totalPlots),
              label: 'Active Plots',
              icon: 'grid' as const,
            },
            {
              value: '100%',
              label: 'Docs Verified',
              icon: 'shield' as const,
              accent: true,
            },
            {
              value: '1%',
              label: 'Min Ownership',
              icon: 'compass' as const,
            },
            {
              value: '3 Yrs',
              label: 'Digital Covenant',
              icon: 'card' as const,
            },
          ].map((stat) => (
            <View
              key={stat.label}
              className="min-w-[175px] flex-1 flex-row items-center gap-3 rounded-xl border border-[#dce3da] bg-white p-3.5"
            >
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-[#eaf0e8] text-[#15382f]">
                <StatIcon kind={stat.icon} />
              </View>
              <View>
                <Text
                  className={`text-base font-bold ${
                    stat.accent ? 'text-[#2d6a4f]' : 'text-[#15382f]'
                  }`}
                >
                  {stat.value}
                </Text>
                <Text className="text-xs text-[#5c6b62]">{stat.label}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Top Featured Layouts (Card A, top 2) */}
        <View className="gap-3">
          <View className="flex-row flex-wrap items-end justify-between gap-2">
            <View>
              <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#b69d68]">
                CURATED HIGHLIGHTS
              </Text>
              <Text
                style={SERIF_STYLE}
                className="text-3xl font-semibold text-[#18342e]"
              >
                Top Featured Layouts
              </Text>
              <Text className="mt-0.5 text-xs text-[#5c6b62]">
                Hand-picked verified developments ready for 360° inspection &amp; reservation
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/user/layouts' as any)}
              className="rounded-full border border-[#dce3da] bg-white px-3.5 py-1.5"
            >
              <Text className="text-xs font-bold text-[#15382f]">
                View all layouts ({layouts.length}) →
              </Text>
            </Pressable>
          </View>

          {loading ? (
            <View className="items-center justify-center py-12">
              <ActivityIndicator size="large" color="#15382f" />
            </View>
          ) : error ? (
            <View className="rounded-xl border border-rose-200 bg-white p-6">
              <Text className="text-center text-sm font-medium text-rose-700">
                {error}
              </Text>
            </View>
          ) : featuredLayouts.length === 0 ? (
            <View className="items-center rounded-xl border border-[#e8ece6] bg-white p-8">
              <Text className="text-sm text-[#849188]">
                No layouts available yet.
              </Text>
            </View>
          ) : (
            <View className="-mx-2 flex-row flex-wrap">
              {featuredLayouts.map((item) => (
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

        {/* Upgraded 3-Card Trust Strip with Icons */}
        <View className="flex-row flex-wrap gap-3.5">
          {[
            {
              title: 'Verified Legal Docs',
              sub: 'Title Deed, EC & NOC ref numbers checked by admin before listing.',
              icon: 'shield' as const,
            },
            {
              title: '360° Tours & Maps',
              sub: 'Walk through plot spots in 360° & inspect Google Maps pins before reserving.',
              icon: 'compass' as const,
            },
            {
              title: 'Flexible 1%–100% Shares',
              sub: 'Reserve fractional or full ownership via Full Settlement or EMI.',
              icon: 'card' as const,
            },
          ].map((item) => (
            <View
              key={item.title}
              className="min-w-[240px] flex-1 flex-row items-start gap-3.5 rounded-2xl border border-[#dce3da] bg-white p-4 shadow-sm"
            >
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#15382f] text-[#c6ad78]">
                <StatIcon kind={item.icon} />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-[#15382f]">
                  {item.title}
                </Text>
                <Text className="mt-1 text-xs leading-4 text-[#5c6b62]">
                  {item.sub}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* MabRealities Brand Footer */}
        <View className="mt-2 gap-5 rounded-2xl bg-[#15382f] p-6">
          <View className="flex-col justify-between gap-6 border-b border-white/15 pb-5 md:flex-row">
            <View className="max-w-sm gap-2">
              <View className="flex-row items-center gap-2.5">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#c6ad78]">
                  <Text className="text-xs font-extrabold text-[#15382f]">TK</Text>
                </View>
                <View>
                  <Text className="text-sm font-bold text-white">
                    MabRealities Real Estate
                  </Text>
                  <Text className="text-[10px] uppercase tracking-widest text-white/65">
                    Land &amp; Plot Registry
                  </Text>
                </View>
              </View>
              <Text className="text-xs leading-5 text-[#c4d0c9]">
                Transparent fractional and full plot ownership with verified
                title deeds, 360° site tours, and digital covenant records.
              </Text>
            </View>

            <View className="flex-row flex-wrap gap-8">
              <View className="gap-1.5">
                <Text className="text-[10px] font-bold uppercase tracking-wider text-[#b69d68]">
                  Explore
                </Text>
                <Pressable onPress={() => router.push('/user/layouts' as any)}>
                  <Text className="text-xs text-white/80">All Layouts</Text>
                </Pressable>
                <Pressable onPress={() => router.push('/user/bookings' as any)}>
                  <Text className="text-xs text-white/80">My Bookings</Text>
                </Pressable>
                <Pressable onPress={() => router.push('/user/account' as any)}>
                  <Text className="text-xs text-white/80">My Account</Text>
                </Pressable>
              </View>
              <View className="gap-1.5">
                <Text className="text-[10px] font-bold uppercase tracking-wider text-[#b69d68]">
                  Trust &amp; Legal
                </Text>
                <Pressable onPress={() => router.push('/terms')}>
                  <Text className="text-xs text-white/80">3-Year Covenant</Text>
                </Pressable>
                <Text className="text-xs text-white/80">Title, EC &amp; NOC</Text>
                <Text className="text-xs text-white/80">Buyer Protection</Text>
              </View>
            </View>
          </View>

          <View className="flex-row flex-wrap items-center justify-between gap-3">
            <Text className="text-[11px] text-white/65">
              © 2026 MabRealities Land &amp; Plot Registry. All rights reserved.
            </Text>
            <View className="flex-row flex-wrap gap-3">
              <Text className="text-[11px] text-white/65">✓ Registry Ready</Text>
              <Text className="text-[11px] text-white/65">✓ Verified Docs</Text>
              <Text className="text-[11px] text-white/65">✓ Secure Payments</Text>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
