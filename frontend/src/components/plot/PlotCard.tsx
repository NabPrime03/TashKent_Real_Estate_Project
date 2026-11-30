import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { EnrichedPlot } from '@/types';
import {
  calculateSharePercentage,
  formatArea,
  formatCurrency,
} from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

interface PlotCardProps {
  plot: EnrichedPlot;
  onPress: () => void;
}

export function PlotCard({ plot, onPress }: PlotCardProps) {
  const availablePct = calculateSharePercentage(
    plot.available_fraction_units,
    plot.total_fraction_units
  );

  return (
    <Pressable onPress={onPress} className="mb-4 active:opacity-90">
      <Card
        accent={availablePct > 0 ? 'copper' : 'none'}
        className="p-5 pt-6 hover:border-[#15382f]"
      >
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-2">
            <Text className="text-[10px] font-bold uppercase tracking-[1.5px] text-[#b69d68]">
              {plot.project_obj?.name || 'Verified Land'}
            </Text>
            <Text
              style={SERIF_STYLE}
              className="mt-1 text-2xl font-semibold text-[#15382f]"
            >
              Plot #{plot.plot_number}
            </Text>
            <Text className="mt-0.5 text-xs text-[#5C6B62]" numberOfLines={1}>
              {plot.project_obj?.location ||
                plot.layout_obj?.name ||
                'Location on file'}
            </Text>
          </View>
          <Badge label={plot.status} variant={getStatusVariant(plot.status)} />
        </View>

        {/* Availability Progress Bar */}
        <View className="mt-4">
          <View className="mb-1.5 flex-row justify-between">
            <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#5C6B62]">
              Available Ownership
            </Text>
            <Text className="text-[11px] font-extrabold text-[#15382f]">
              {availablePct.toFixed(0)}%
            </Text>
          </View>
          <View className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE4]">
            <View
              style={{ width: `${Math.min(100, Math.max(0, availablePct))}%` }}
              className="h-full rounded-full bg-[#15382f]"
            />
          </View>
        </View>

        <View className="mt-4 flex-row justify-between border-t border-[#EAE5DA] pt-3">
          <View>
            <Text className="text-[9px] font-bold uppercase tracking-[1.2px] text-[#6E7F7A]">
              Plot Area
            </Text>
            <Text className="mt-0.5 text-xs font-bold text-[#15382f]">
              {formatArea(plot.area_sqft)}
            </Text>
          </View>
          <View className="items-end">
            <Text className="text-[9px] font-bold uppercase tracking-[1.2px] text-[#6E7F7A]">
              Total Valuation
            </Text>
            <Text
              style={SERIF_STYLE}
              className="mt-0.5 text-lg font-bold text-[#15382f]"
            >
              {formatCurrency(plot.total_price)}
            </Text>
          </View>
        </View>

        <View className="mt-3.5 rounded-lg bg-[#15382f] px-3 py-2.5">
          <Text className="text-center text-[10px] font-bold uppercase tracking-[1.3px] text-[#f7f8f4]">
            Inspect 3D View, Map & Claim Share ↗
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}
