import React from "react";
import { Pressable, Text, View } from "react-native";
import { Plot } from "@/types";

interface PlotMapViewerProps {
  plots: Plot[];
  onSelectPlot: (plot: Plot) => void;
}

export function PlotMapViewer({ plots, onSelectPlot }: PlotMapViewerProps) {
  return (
    <View className="rounded-xl border border-[#e8ece6] bg-white p-5">
      <View className="mb-4 flex-row items-center justify-between">
        <View>
          <Text className="text-sm font-bold text-forest-ink">
            Interactive plot map
          </Text>
          <Text className="mt-0.5 text-xs text-[#8b988f]">
            Select a plot number to view details
          </Text>
        </View>
        <View className="rounded bg-[#f1f4ef] px-2.5 py-1.5">
          <Text className="text-[9px] font-bold tracking-wider text-[#6e8070]">
            ILLUSTRATIVE MAP
          </Text>
        </View>
      </View>

      <View className="relative overflow-hidden rounded-lg border border-[#d8e2d2] bg-[#e7eddf] p-4 py-7">
        {/* Internal roads */}
        <View className="absolute left-0 right-0 top-1/2 h-4 -translate-y-2 bg-[#faf9f1]" />
        <View className="absolute bottom-0 top-0 left-1/2 w-4 -translate-x-2 bg-[#faf9f1]" />

        <Text className="absolute right-3 top-2 text-[10px] font-bold text-[#6d826d]">
          N ↑
        </Text>

        <View className="flex-row flex-wrap justify-between gap-2">
          {plots.map((p) => {
            const isReserved = p.status === "reserved";
            const isSold =
              p.status === "sold" ||
              p.status === "transferred" ||
              p.status === "blocked";

            const bgCls = isReserved
              ? "bg-[#f0d5a7] border-[#c7a66e]"
              : isSold
              ? "bg-[#d0d5d0] border-[#aab3aa]"
              : "bg-[#cfe0c7] border-[#8ba98b]";

            const textCls = isReserved
              ? "text-[#78562a]"
              : isSold
              ? "text-[#66716a]"
              : "text-[#2d573b]";

            return (
              <Pressable
                key={p.id}
                onPress={() => onSelectPlot(p)}
                className={`w-[23%] min-w-[68px] items-center justify-center rounded border py-4 active:opacity-80 ${bgCls}`}
              >
                <Text className={`text-sm font-bold ${textCls}`}>
                  {p.number}
                </Text>
                <Text
                  className={`mt-0.5 text-[8px] font-semibold uppercase tracking-wider ${textCls}`}
                >
                  {p.status}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text className="mt-4 text-center text-[9px] font-semibold tracking-widest text-[#839080]">
          MAIN ACCESS ROAD
        </Text>
      </View>

      <View className="mt-4 flex-row flex-wrap items-center gap-4">
        <View className="flex-row items-center gap-1.5">
          <View className="h-2.5 w-2.5 rounded-full bg-[#91b58b]" />
          <Text className="text-[11px] text-[#738078]">Available</Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <View className="h-2.5 w-2.5 rounded-full bg-[#d8ae6f]" />
          <Text className="text-[11px] text-[#738078]">Reserved</Text>
        </View>
        <View className="flex-row items-center gap-1.5">
          <View className="h-2.5 w-2.5 rounded-full bg-[#9ca6a0]" />
          <Text className="text-[11px] text-[#738078]">Sold</Text>
        </View>
        <Text className="ml-auto text-[11px] text-[#738078]">
          Tap any plot to explore
        </Text>
      </View>
    </View>
  );
}
