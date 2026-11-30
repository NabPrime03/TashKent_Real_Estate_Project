import React from 'react';
import { Image, Platform, Pressable, Text, View } from 'react-native';
import { EnrichedLayout } from '@/types';
import { Badge } from '@/components/common/Badge';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

interface LayoutCardProps {
  layout: EnrichedLayout;
  onPress: () => void;
}

export function LayoutCard({ layout, onPress }: LayoutCardProps) {
  const totalPlots = layout.plots.length;
  const availablePlots = layout.available_plots_count;
  const address =
    layout.project_obj?.location || 'Verified Plotted Development';

  return (
    <Pressable
      onPress={onPress}
      className="mb-4 overflow-hidden rounded-xl border border-[#e7ebe4] bg-white active:opacity-90"
    >
      <View className="relative h-44 justify-between bg-[#dce6d7] p-5">
        {layout.cover_image ? (
          <Image
            source={{ uri: layout.cover_image }}
            className="absolute inset-0 h-full w-full opacity-40"
            resizeMode="cover"
          />
        ) : null}
        <View className="flex-row items-center justify-between">
          <Text className="text-[10px] font-bold tracking-[2px] text-[#35543e]">
            {(layout.project_obj?.name || 'LAND PROJECT').toUpperCase()}
          </Text>
          <Badge
            label={layout.project_obj?.status || 'active'}
            variant="success"
          />
        </View>
        <View className="self-start rounded bg-white px-2.5 py-1.5">
          <Text className="text-[11px] font-bold text-[#375c48]">
            {availablePlots} available now
          </Text>
        </View>
      </View>

      <View className="p-5">
        <Text className="text-xs text-[#829187]" numberOfLines={1}>
          📍 {address}
        </Text>
        <Text
          style={SERIF_STYLE}
          className="mt-2 mb-4 text-2xl font-medium text-[#18372f]"
          numberOfLines={1}
        >
          {layout.name}
        </Text>
        <View className="flex-row items-center justify-between border-b border-[#edf0eb] pb-3.5">
          <Text className="text-xs text-[#718077]">
            Total Plots: {totalPlots}
          </Text>
          <Text className="text-xs font-bold text-[#315843]">
            Available Now: {availablePlots}
          </Text>
        </View>
        <View className="mt-3.5 flex-row items-center justify-between">
          <Text className="text-xs font-bold text-[#315843]">Explore plots</Text>
          <Text className="text-xs font-bold text-[#315843]">↗</Text>
        </View>
      </View>
    </Pressable>
  );
}
