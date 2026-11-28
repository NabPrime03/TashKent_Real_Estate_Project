import React from "react";
import { Image, Pressable, Text, View } from "react-native";
import { LayoutGrid, MapPin } from "lucide-react-native";
import { Land, Layout } from "@/types";
import { getPlotPhoto } from "@/services/plotImages";
import { Badge } from "@/components/common/Badge";

interface LayoutCardProps {
  layout: Layout;
  land?: Land;
  totalPlots: number;
  availableCount: number;
  onPress: () => void;
}

export function LayoutCard({
  layout,
  land,
  totalPlots,
  availableCount,
  onPress,
}: LayoutCardProps) {
  return (
    <Pressable
      onPress={onPress}
      className="overflow-hidden rounded-xl border border-cream-border bg-white active:opacity-90"
    >
      <View className="relative h-44 bg-[#dce6d7] p-5 justify-between">
        <Image
          source={getPlotPhoto(layout.coverPlotNumber)}
          className="absolute inset-0 h-full w-full opacity-35"
          resizeMode="cover"
        />
        <View className="flex-row items-center justify-between">
          <Text className="text-[10px] font-bold tracking-[2px] text-[#35543e]">
            {(land?.name || "LAND PROJECT").toUpperCase()}
          </Text>
          <Badge label={land?.status || "active"} />
        </View>
        <View className="self-start rounded bg-white px-2.5 py-1.5">
          <Text className="text-[11px] font-bold text-[#375c48]">
            {availableCount} available now
          </Text>
        </View>
      </View>

      <View className="p-5">
        <View className="flex-row items-center gap-1.5">
          <MapPin size={13} color="#829187" />
          <Text className="text-xs text-[#829187]">
            {land?.address || layout.location}
          </Text>
        </View>
        <Text className="mt-2 mb-4 font-serif text-2xl font-medium text-[#18372f]">
          {layout.name}
        </Text>
        <View className="flex-row items-center justify-between border-b border-[#edf0eb] pb-3.5">
          <View className="flex-row items-center gap-1.5">
            <LayoutGrid size={14} color="#718077" />
            <Text className="text-xs text-[#718077]">
              Total Plots: {totalPlots}
            </Text>
          </View>
          <Text className="text-xs font-bold text-[#315843]">
            Available Now: {availableCount}
          </Text>
        </View>
        <View className="mt-3.5 flex-row items-center justify-between">
          <Text className="text-xs font-bold text-[#315843]">
            Explore plots
          </Text>
          <Text className="text-xs font-bold text-[#315843]">↗</Text>
        </View>
      </View>
    </Pressable>
  );
}
