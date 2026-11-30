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
import { LayoutCard } from '@/components/plot/LayoutCard';
import { ExploreStepPlayer } from '@/components/plot/ExploreStepPlayer';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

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

  const totalPlots = useMemo(
    () => layouts.reduce((acc, l) => acc + (l.plots?.length || 0), 0),
    [layouts]
  );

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
      <View className="mx-auto w-full max-w-[1180px] gap-6 pb-8">
        {/* Hero Banner + Stacked Design 2 Step Player */}
        <View className="gap-6 rounded-2xl bg-[#15382f] p-6">
          <View className="max-w-[680px] gap-2.5">
            <Text className="text-[10px] font-bold tracking-[2.2px] text-[#b69d68]">
              EXPLORE TASHKENT
            </Text>
            <Text
              style={SERIF_STYLE}
              className="text-3xl font-medium text-white sm:text-4xl"
            >
              Own verified plots, from 1% to 100%.
            </Text>
            <Text className="text-xs leading-5 text-[#c4d0c9]">
              Every project passes Title, EC &amp; NOC checks before listing.
              Explore corridors or jump straight into available layouts.
            </Text>
            <View className="mt-2 flex-row flex-wrap gap-2.5">
              <Pressable
                onPress={() => router.push('/user/layouts' as any)}
                className="flex-row items-center gap-1.5 rounded-lg bg-[#c6ad78] px-4 py-2.5"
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
                  View Legal Covenant
                </Text>
              </Pressable>
            </View>
          </View>

          <ExploreStepPlayer
            layoutCount={layouts.length}
            plotCount={totalPlots}
          />
        </View>

        {/* Featured Projects */}
        <View className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text
              style={SERIF_STYLE}
              className="text-2xl font-medium text-[#18342e]"
            >
              Featured Projects
            </Text>
            <Pressable onPress={() => router.push('/user/layouts' as any)}>
              <Text className="text-xs font-bold text-[#15382f] underline">
                See all ({layouts.length}) →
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

        {/* 3-Card Verification Strip (Sage Cards matching client) */}
        <View className="flex-row flex-wrap gap-3">
          {[
            {
              title: '1. Verified Legal Docs',
              sub: 'Ownership, EC & NOC ref numbers checked by admin.',
            },
            {
              title: '2. Interactive 3D & Maps',
              sub: 'Inspect plot boundaries & Google Maps pin before reserving.',
            },
            {
              title: '3. Flexible Payment',
              sub: 'Reserve 1%–100% shares via Full Settlement or EMI.',
            },
          ].map((item) => (
            <View
              key={item.title}
              className="min-w-[220px] flex-1 rounded-xl bg-[#eaf0e8] p-4"
            >
              <Text className="text-xs font-bold text-[#173b31]">
                {item.title}
              </Text>
              <Text className="mt-1 text-xs leading-4 text-[#5e7066]">
                {item.sub}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
