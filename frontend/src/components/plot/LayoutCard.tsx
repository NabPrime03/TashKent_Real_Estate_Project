import React from 'react';
import { Image, Platform, Pressable, Text, View } from 'react-native';
import { EnrichedLayout } from '@/types';
import { Card } from '@/components/common/Card';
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
    <Pressable onPress={onPress} className="mb-4 active:opacity-90">
      <Card className="overflow-hidden p-0 hover:border-[#1B4332]">
        {/* Cover Image or Editorial Masterplan Graphic */}
        <View className="relative h-44 w-full bg-[#1B4332]">
          {layout.cover_image ? (
            <Image
              source={{ uri: layout.cover_image }}
              className="h-full w-full"
              resizeMode="cover"
            />
          ) : (
            <View className="flex-1 items-center justify-center bg-[#1B4332] px-5">
              {/* Subtle grid pattern */}
              <View className="mb-2 flex-row gap-1.5">
                <View className="h-6 w-8 rounded border border-[#D8C7A3]/40 bg-[#2D5A45]" />
                <View className="h-6 w-8 rounded border border-[#D8C7A3]/40 bg-[#2D5A45]" />
                <View className="h-6 w-8 rounded border border-[#D8C7A3]/40 bg-[#2D5A45]" />
              </View>
              <View className="h-1.5 w-28 rounded-full bg-[#D8C7A3]/40" />
              <View className="mt-2 flex-row gap-1.5">
                <View className="h-6 w-8 rounded border border-[#D8C7A3]/40 bg-[#2D5A45]" />
                <View className="h-6 w-8 rounded border border-[#D8C7A3]/40 bg-[#2D5A45]" />
                <View className="h-6 w-8 rounded border border-[#D8C7A3]/40 bg-[#2D5A45]" />
              </View>
              <Text className="mt-2.5 text-[10px] font-bold uppercase tracking-[2px] text-[#D8C7A3]">
                Masterplan Layout
              </Text>
            </View>
          )}

          {/* Top-right Verified Pill */}
          <View className="absolute top-3 right-3">
            <Badge
              label={layout.project_obj?.status || 'active'}
              variant="success"
            />
          </View>
        </View>

        {/* Body */}
        <View className="p-5">
          <Text className="text-[10px] font-bold uppercase tracking-[1.5px] text-[#C9825B]">
            {layout.project_obj?.name || 'Land Project'}
          </Text>
          <Text
            style={SERIF_STYLE}
            className="mt-1 text-2xl font-bold text-[#154F47]"
            numberOfLines={1}
          >
            {layout.name}
          </Text>
          <Text className="mt-1 text-xs text-[#5C6B62]" numberOfLines={2}>
            {address}
          </Text>

          <View className="mt-4 flex-row items-center justify-between border-t border-[#EFEAE0] pt-3">
            <View>
              <Text className="text-[10px] uppercase tracking-wider text-[#5C6B62]">
                Total Plots
              </Text>
              <Text className="mt-0.5 text-sm font-extrabold text-[#154F47]">
                {totalPlots} {totalPlots === 1 ? 'Plot' : 'Plots'}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[10px] uppercase tracking-wider text-[#5C6B62]">
                Available Now
              </Text>
              <Text className="mt-0.5 text-sm font-extrabold text-emerald-700">
                {availablePlots} Available
              </Text>
            </View>
          </View>

          <View className="mt-3 rounded-xl bg-[#FCFBF7] px-3 py-2">
            <Text className="text-center text-[11px] font-bold text-[#154F47]">
              Explore Plots in this Layout →
            </Text>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}
