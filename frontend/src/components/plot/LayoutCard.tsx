import React, { useState } from 'react';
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
  expandablePeek?: boolean;
  onPlotPress?: (plotId: number) => void;
}

export function LayoutCard({
  layout,
  onPress,
  expandablePeek = false,
  onPlotPress,
}: LayoutCardProps) {
  const [peekOpen, setPeekOpen] = useState(false);
  const totalPlots = layout.plots.length;
  const availablePlots = layout.available_plots_count;
  const totalTourViews = layout.plots.reduce(
    (sum, pl) => sum + (pl.tour_photos?.length || 0),
    0
  );
  const address =
    layout.project_obj?.location || 'Verified Plotted Development';
  const coverUri = layout.layout_image || layout.cover_image || null;

  return (
    <Pressable
      onPress={onPress}
      className="mb-4 overflow-hidden rounded-2xl border border-[#dce3da] bg-white shadow-sm active:opacity-90"
    >
      {/* Card A: Clean Masterplan / Cover Image with zero text clutter */}
      <View className="relative h-52 bg-[#dce6d7]">
        {coverUri ? (
          <Image
            source={{ uri: coverUri }}
            className="h-full w-full"
            resizeMode="cover"
          />
        ) : (
          <View className="flex-1 items-center justify-center">
            <Text className="text-xs font-semibold text-[#5c6b62]">
              Masterplan Preview
            </Text>
          </View>
        )}
        <View className="absolute top-3 right-3">
          <Badge
            label={layout.project_obj?.status || 'active'}
            variant="success"
          />
        </View>
      </View>

      {/* Structured White Body */}
      <View className="p-4">
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-1">
            <View className="flex-row flex-wrap items-center gap-1.5">
              <Text className="text-[10px] font-extrabold uppercase tracking-[1.6px] text-[#b69d68]">
                {(layout.project_obj?.name || 'LAND PROJECT').toUpperCase()}
              </Text>
              <Text className="text-xs text-[#829187]" numberOfLines={1}>
                • 📍 {address}
              </Text>
            </View>
            <Text
              style={SERIF_STYLE}
              className="mt-0.5 text-2xl font-semibold text-[#15382f]"
              numberOfLines={1}
            >
              {layout.name}
            </Text>
          </View>

          {totalTourViews > 0 && (
            <View className="rounded-full bg-[#c6ad78] px-2.5 py-1">
              <Text className="text-[10px] font-bold text-[#15382f]">
                360° Tour
              </Text>
            </View>
          )}
        </View>

        <View className="mt-3 flex-row flex-wrap items-center justify-between gap-2 border-t border-[#edf0eb] pt-3">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-xs text-[#5c6b62]">
              <Text className="font-bold text-[#15382f]">{totalPlots}</Text> Plots
            </Text>
            <Text className="text-xs text-[#829187]">•</Text>
            <Text className="text-xs font-bold text-[#2d6a4f]">
              {availablePlots} Available
            </Text>
            <View className="rounded bg-[#eaf0e8] px-2 py-0.5">
              <Text className="text-[10px] font-bold text-[#2d6a4f]">
                Docs ✓
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-2">
            {expandablePeek && layout.plots.length > 0 && (
              <Pressable
                onPress={(e: any) => {
                  e?.stopPropagation?.();
                  setPeekOpen((prev) => !prev);
                }}
                className={`rounded-xl border px-3 py-1.5 ${
                  peekOpen
                    ? 'border-[#15382f] bg-[#eaf0e8]'
                    : 'border-[#dce3da] bg-[#f7f8f4]'
                }`}
              >
                <Text className="text-xs font-bold text-[#15382f]">
                  {peekOpen ? 'Hide Plots ▴' : 'Peek Plots ▾'}
                </Text>
              </Pressable>
            )}
            <View className="rounded-xl bg-[#15382f] px-3.5 py-1.5">
              <Text className="text-xs font-bold text-white">
                Explore Layout →
              </Text>
            </View>
          </View>
        </View>
      </View>

      {expandablePeek && peekOpen && (
        <View className="border-t border-[#edf0eb] bg-[#f7f8f4] px-4 py-3">
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-[#5c6b62]">
              Plot Preview ({layout.plots.length})
            </Text>
            <Text className="text-[11px] font-semibold text-[#2d6a4f]">
              Tap a plot to inspect
            </Text>
          </View>
          <View className="gap-1.5">
            {layout.plots.slice(0, 6).map((plot) => {
              const has360 = (plot.tour_photos?.length || 0) > 0;
              const isAvail = plot.status === 'available';
              return (
                <Pressable
                  key={plot.id}
                  onPress={(e: any) => {
                    e?.stopPropagation?.();
                    if (onPlotPress) {
                      onPlotPress(plot.id);
                    } else {
                      onPress();
                    }
                  }}
                  className="flex-row items-center justify-between rounded-xl border border-[#dce3da] bg-white px-3 py-2 active:opacity-80"
                >
                  <View className="flex-row items-center gap-2">
                    <Text className="text-xs font-bold text-[#15382f]">
                      {plot.plot_number}
                    </Text>
                    {plot.area_sqft ? (
                      <Text className="text-[11px] text-[#5c6b62]">
                        • {plot.area_sqft} sq.ft
                      </Text>
                    ) : null}
                  </View>
                  <View className="flex-row items-center gap-1.5">
                    {has360 && (
                      <View className="rounded-full bg-[#c6ad78]/30 px-2 py-0.5">
                        <Text className="text-[10px] font-bold text-[#15382f]">
                          360° ({plot.tour_photos?.length})
                        </Text>
                      </View>
                    )}
                    <View
                      className={`rounded-full px-2 py-0.5 ${
                        isAvail ? 'bg-[#eaf0e8]' : 'bg-slate-100'
                      }`}
                    >
                      <Text
                        className={`text-[10px] font-bold capitalize ${
                          isAvail ? 'text-[#2d6a4f]' : 'text-slate-600'
                        }`}
                      >
                        {plot.status}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
            {layout.plots.length > 6 && (
              <Text className="pt-1 text-center text-[11px] font-semibold text-[#5c6b62]">
                +{layout.plots.length - 6} more plots inside layout →
              </Text>
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
}
