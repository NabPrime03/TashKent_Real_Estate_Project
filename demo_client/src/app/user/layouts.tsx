import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Search } from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { LayoutCard } from "@/components/plot/LayoutCard";
import { Card } from "@/components/common/Card";

export default function LayoutsCatalogScreen() {
  const { state } = useApp();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [selectedZone, setSelectedZone] = useState("All");

  const zones = useMemo(() => {
    const set = new Set<string>();
    state.layouts.forEach((lay) => {
      if (lay.location) set.add(lay.location);
    });
    return ["All", ...Array.from(set)];
  }, [state.layouts]);

  const enriched = useMemo(() => {
    return state.layouts
      .map((lay) => {
        const land = state.lands.find((l) => l.id === lay.landId);
        const plots = state.plots.filter((p) => p.layoutId === lay.id);
        const availableCount = plots.filter(
          (p) => p.status !== "blocked" && p.available_units > 0
        ).length;
        return { ...lay, land, totalPlots: plots.length, availableCount };
      })
      .filter((item) => {
        if (onlyAvailable && item.availableCount === 0) return false;
        if (selectedZone !== "All" && item.location !== selectedZone) {
          return false;
        }
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.land?.name || "").toLowerCase().includes(q) ||
          (item.land?.address || item.location || "").toLowerCase().includes(q)
        );
      });
  }, [state.layouts, state.lands, state.plots, search, onlyAvailable, selectedZone]);

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px] gap-4">
        {/* Header */}
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <View>
            <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
              LAYOUT CATALOG
            </Text>
            <Text className="mt-1 font-serif text-3xl font-medium text-forest-ink">
              All Verified Layouts
            </Text>
          </View>
          <Pressable onPress={() => router.push("/user")}>
            <Text className="text-xs font-semibold text-[#52645c] underline">
              ← Back to Explore
            </Text>
          </Pressable>
        </View>

        {/* Corridor / Location Pills */}
        {zones.length > 1 && (
          <View className="flex-row flex-wrap gap-2">
            {zones.map((z) => {
              const active = selectedZone === z;
              return (
                <Pressable
                  key={z}
                  onPress={() => setSelectedZone(z)}
                  className={`rounded-full border px-3.5 py-1.5 ${
                    active
                      ? "border-forest bg-forest"
                      : "border-[#dce3da] bg-white"
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      active ? "text-white" : "text-[#52645c]"
                    }`}
                  >
                    {z}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Search + Availability Filter */}
        <Card className="flex-row flex-wrap items-center justify-between gap-3 p-4">
          <View className="min-w-[220px] flex-1 flex-row items-center gap-2 rounded-lg border border-[#dce3da] bg-[#f7f8f5] px-3 py-2">
            <Search size={16} color="#68776e" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search by layout name, land project, or address..."
              placeholderTextColor="#8b9a90"
              className="flex-1 text-xs text-forest-ink"
            />
          </View>
          <View className="flex-row gap-2">
            <Pressable
              onPress={() => setOnlyAvailable(true)}
              className={`rounded-lg border px-3 py-2 ${
                onlyAvailable
                  ? "border-forest bg-forest"
                  : "border-[#dce3da] bg-white"
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  onlyAvailable ? "text-white" : "text-forest-ink"
                }`}
              >
                With Available Plots
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setOnlyAvailable(false)}
              className={`rounded-lg border px-3 py-2 ${
                !onlyAvailable
                  ? "border-forest bg-forest"
                  : "border-[#dce3da] bg-white"
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  !onlyAvailable ? "text-white" : "text-forest-ink"
                }`}
              >
                Show All Layouts
              </Text>
            </Pressable>
          </View>
        </Card>

        {enriched.length === 0 ? (
          <Card className="items-center py-8">
            <Text className="text-sm text-[#849188]">
              No layouts match your current filter.
            </Text>
          </Card>
        ) : (
          <View className="flex-row flex-wrap gap-4 pb-6">
            {enriched.map((item) => (
              <View key={item.id} className="min-w-[300px] flex-1">
                <LayoutCard
                  layout={item}
                  land={item.land}
                  totalPlots={item.totalPlots}
                  availableCount={item.availableCount}
                  onPress={() => router.push(`/user/layout/${item.id}`)}
                />
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
