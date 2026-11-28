import React, { useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import {
  ArrowDown,
  LayoutGrid,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
} from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { LayoutCard } from "@/components/plot/LayoutCard";
import { Card } from "@/components/common/Card";
import { Button } from "@/components/common/Button";

export default function ExploreLayoutsScreen() {
  const { state } = useApp();
  const router = useRouter();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [listY, setListY] = useState(0);
  const [search, setSearch] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(true);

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
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.land?.name || "").toLowerCase().includes(q) ||
          (item.land?.address || item.location || "").toLowerCase().includes(q)
        );
      });
  }, [state.layouts, state.lands, state.plots, search, onlyAvailable]);

  const handleExploreMore = () => {
    setOnlyAvailable(false);
    scrollRef.current?.scrollTo({ y: Math.max(0, listY - 12), animated: true });
  };

  return (
    <ScrollView ref={scrollRef} className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px]">
        {/* Hero section with 4 feature cards inside */}
        <View className="mb-5 rounded-2xl bg-forest p-7">
          <View className="flex-row flex-wrap items-end justify-between gap-4">
            <View className="min-w-[260px] flex-1">
              <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
                BUYER MARKETPLACE
              </Text>
              <Text className="mt-2 font-serif text-4xl font-medium text-white">
                Explore Layouts
              </Text>
              <Text className="mt-2 max-w-[580px] text-xs leading-5 text-[#c4d0c9]">
                Browse verified land projects, explore interactive plot maps,
                and reserve 1%–100% ownership with transparent legal records.
              </Text>
            </View>
            <Button
              title="Explore More"
              onPress={handleExploreMore}
              icon={<ArrowDown size={15} color="#18342e" />}
            />
          </View>

          <View className="mt-6 flex-row flex-wrap gap-3">
            {[
              {
                icon: <ShieldCheck size={17} color="#d6c18d" />,
                title: "DOCS VERIFIED",
                sub: "Title, EC & NOC checked",
              },
              {
                icon: <LayoutGrid size={17} color="#d6c18d" />,
                title: "VISUAL PLOT MAP",
                sub: "Interactive layout selection",
              },
              {
                icon: <MapPin size={17} color="#d6c18d" />,
                title: "GOOGLE MAPS",
                sub: "Pinned project coordinates",
              },
              {
                icon: <Lock size={17} color="#d6c18d" />,
                title: "TRUSTED AGREEMENT",
                sub: "Protected ownership covenant",
              },
            ].map((f) => (
              <View
                key={f.title}
                className="min-w-[160px] flex-1 rounded-xl border border-white/15 bg-white/10 p-3.5"
              >
                {f.icon}
                <Text className="mt-2 text-[11px] font-bold tracking-wider text-gold-pale">
                  {f.title}
                </Text>
                <Text className="mt-0.5 text-[11px] text-[#c4d0c9]">
                  {f.sub}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View onLayout={(e) => setListY(e.nativeEvent.layout.y)}>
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
            <View className="flex-row flex-wrap gap-4">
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
      </View>
    </ScrollView>
  );
}
