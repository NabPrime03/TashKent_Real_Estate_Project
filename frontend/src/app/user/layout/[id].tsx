import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { EnrichedLayout } from '@/types';
import { propertyService } from '@/services/propertyService';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { PlotCard } from '@/components/plot/PlotCard';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function LayoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [layout, setLayout] = useState<EnrichedLayout | null>(null);
  const [search, setSearch] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const data = await propertyService.getEnrichedLayoutById(id);
        setLayout(data);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const filteredPlots = useMemo(() => {
    if (!layout) return [];
    const q = search.trim().toLowerCase();
    return layout.plots.filter((p) => {
      if (
        onlyAvailable &&
        ((p.status !== 'available' && p.status !== 'reserved') ||
          p.available_fraction_units <= 0)
      ) {
        return false;
      }
      if (!q) return true;
      return p.plot_number.toLowerCase().includes(q);
    });
  }, [layout, search, onlyAvailable]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-[#FCFBF7]">
        <ActivityIndicator size="large" color="#1B4332" />
      </View>
    );
  }

  if (!layout) {
    return (
      <View className="flex-1 items-center justify-center bg-[#FCFBF7] p-6">
        <Text className="text-base font-bold text-[#1B4332]">
          Layout not found
        </Text>
        <Pressable
          onPress={() => router.back()}
          className="mt-4 rounded-full border border-[#DFD8C8] bg-white px-4 py-2"
        >
          <Text className="text-xs font-bold text-[#1B4332]">← Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-[#FCFBF7]"
      contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
    >
      <View className="mx-auto w-full max-w-6xl">
        <Pressable
          onPress={() => router.back()}
          className="mb-4 self-start rounded-full border border-[#DFD8C8] bg-white px-4 py-2"
        >
          <Text className="text-xs font-bold text-[#1B4332]">
            ← Back to Layouts
          </Text>
        </Pressable>

        {/* Layout Summary Card */}
        <Card className="mb-6 p-6">
          <View className="flex-row flex-wrap items-start justify-between gap-3">
            <View className="flex-1">
              <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#8C6D46]">
                {layout.project_obj?.name || 'Verified Land Project'}
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-2xl font-bold text-[#1B4332] md:text-3xl"
              >
                {layout.name}
              </Text>
              <Text className="mt-1 text-xs text-[#6B7B70]">
                {layout.project_obj?.location || 'Address on file'}
              </Text>
            </View>

            <View className="flex-row items-center gap-2">
              <Badge
                label={`${layout.available_plots_count} / ${layout.plots.length} Available`}
                variant="success"
              />
            </View>
          </View>
        </Card>

        {/* Search & Filter */}
        <View className="mb-5 flex-col gap-3 sm:flex-row sm:items-center">
          <TextInput
            placeholder="Search plot number inside this layout..."
            placeholderTextColor="#8B968E"
            value={search}
            onChangeText={setSearch}
            className="flex-1 rounded-xl border border-[#DFD8C8] bg-white px-4 py-2.5 text-sm text-[#1B4332]"
          />
          <Pressable
            onPress={() => setOnlyAvailable((v) => !v)}
            className={`flex-row items-center justify-center rounded-xl border px-4 py-2.5 ${
              onlyAvailable
                ? 'border-[#1B4332] bg-[#1B4332]'
                : 'border-[#DFD8C8] bg-white'
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                onlyAvailable ? 'text-[#FCFBF7]' : 'text-[#1B4332]'
              }`}
            >
              {onlyAvailable ? '✓ Available Only' : 'Show All Plots'}
            </Text>
          </Pressable>
        </View>

        {/* Plots Grid */}
        {filteredPlots.length === 0 ? (
          <Card className="items-center p-10">
            <Text className="text-sm font-bold text-[#1B4332]">
              No plots match your filter
            </Text>
          </Card>
        ) : (
          <View className="-mx-2 flex-row flex-wrap">
            {filteredPlots.map((plot) => (
              <View key={plot.id} className="w-full px-2 md:w-1/2 lg:w-1/3">
                <PlotCard
                  plot={plot}
                  onPress={() => router.push(`/user/plot/${plot.id}`)}
                />
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
