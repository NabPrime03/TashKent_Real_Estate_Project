import React, { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, CheckSquare, Search, Square } from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { money } from "@/utils/format";
import { Badge } from "@/components/common/Badge";
import { Card } from "@/components/common/Card";
import { Button } from "@/components/common/Button";
import { PlotMapViewer } from "@/components/plot/PlotMapViewer";

export default function LayoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { state } = useApp();
  const [search, setSearch] = useState("");
  const [availOnly, setAvailOnly] = useState(false);

  const layout = state.layouts.find((l) => l.id === id);
  const land = state.lands.find((l) => l.id === layout?.landId);
  const allPlots = state.plots.filter((p) => p.layoutId === id);
  const availableCount = allPlots.filter(
    (p) => p.status !== "blocked" && p.available_units > 0
  ).length;

  const filteredPlots = allPlots.filter((p) => {
    if (availOnly && (p.status === "blocked" || p.available_units <= 0))
      return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.number.toLowerCase().includes(q);
  });

  const startingPrice = allPlots.length
    ? Math.min(...allPlots.map((p) => Number(p.total_price) || 0))
    : 0;

  if (!layout) {
    return (
      <ScrollView className="flex-1 bg-cream px-4 py-6">
        <Pressable
          onPress={() => router.push("/user")}
          className="mb-4 flex-row items-center gap-1.5"
        >
          <ArrowLeft size={16} color="#60776b" />
          <Text className="text-xs text-[#60776b]">All layouts</Text>
        </Pressable>
        <Card>
          <Text className="text-sm text-forest-ink">Layout not found.</Text>
        </Card>
      </ScrollView>
    );
  }

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px]">
        <Pressable
          onPress={() => router.push("/user")}
          className="mb-4 flex-row items-center gap-1.5"
        >
          <ArrowLeft size={16} color="#60776b" />
          <Text className="text-xs text-[#60776b]">All layouts</Text>
        </Pressable>

        <View className="mb-5 flex-row flex-wrap items-end justify-between gap-3">
          <View className="flex-1 min-w-[240px]">
            <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
              {(land?.address || layout.location).toUpperCase()}
            </Text>
            <Text className="mt-1.5 font-serif text-4xl font-medium text-forest-ink">
              {layout.name}
            </Text>
            <Text className="mt-1 text-sm text-[#748278]">
              {layout.description}
            </Text>
          </View>
          <Badge label={`${availableCount} / ${allPlots.length} Available`} variant="paid" />
        </View>

        <Card className="flex-row flex-wrap items-center justify-between gap-3 p-4">
          <View className="min-w-[200px] flex-1 flex-row items-center gap-2 rounded-lg border border-[#dce3da] bg-[#f7f8f5] px-3 py-2">
            <Search size={16} color="#68776e" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search by plot number (e.g. A1, B3)..."
              placeholderTextColor="#8b9a90"
              className="flex-1 text-xs text-forest-ink"
            />
          </View>
          <Pressable
            onPress={() => setAvailOnly((v) => !v)}
            className="flex-row items-center gap-2 px-2 py-1"
          >
            {availOnly ? (
              <CheckSquare size={18} color="#173b31" />
            ) : (
              <Square size={18} color="#8b9a90" />
            )}
            <Text className="text-xs font-semibold text-[#294a39]">
              Available Only
            </Text>
          </Pressable>
        </Card>

        <View className="flex-row flex-wrap items-start gap-5">
          <View className="min-w-[300px] flex-[1.6]">
            <PlotMapViewer
              plots={filteredPlots}
              onSelectPlot={(p) => router.push(`/user/plot/${p.id}`)}
            />
          </View>

          <View className="min-w-[260px] flex-1">
            <Card>
              <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
                LAYOUT SNAPSHOT
              </Text>
              <Text className="mt-3 font-serif text-4xl text-forest-ink">
                {allPlots.length}
              </Text>
              <Text className="mb-4 text-xs text-[#849188]">Total plots</Text>

              <View className="flex-row justify-between border-t border-[#edf0ec] py-3">
                <Text className="text-xs text-[#7d8b82]">Available plots</Text>
                <Text className="text-xs font-bold text-[#294a39]">
                  {availableCount}
                </Text>
              </View>
              <View className="flex-row justify-between border-t border-[#edf0ec] py-3">
                <Text className="text-xs text-[#7d8b82]">Starting price</Text>
                <Text className="text-xs font-bold text-[#294a39]">
                  {money(startingPrice)}
                </Text>
              </View>
              <View className="flex-row justify-between border-t border-[#edf0ec] py-3">
                <Text className="text-xs text-[#7d8b82]">Location</Text>
                <Text className="text-xs font-bold text-[#294a39]">
                  {land?.address || layout.location}
                </Text>
              </View>
            </Card>

            <Card>
              <Text className="text-sm font-bold text-forest-ink">
                Plot status guide
              </Text>
              <Text className="mt-1.5 mb-4 text-xs leading-5 text-[#849188]">
                Choose an available plot to review its area, value, verified
                documents, and sample site view.
              </Text>
              <Button
                title="View available plot"
                fullWidth
                onPress={() => {
                  const p = allPlots.find(
                    (x) => x.status !== "blocked" && x.available_units > 0
                  );
                  if (p) router.push(`/user/plot/${p.id}`);
                }}
              />
            </Card>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
