import React, { useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ArrowRight, LayoutGrid, MapPin, ShieldCheck } from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { LayoutCard } from "@/components/plot/LayoutCard";
import { ExploreStepPlayer } from "@/components/plot/ExploreStepPlayer";
import { Card } from "@/components/common/Card";

export default function ExploreScreen() {
  const { state } = useApp();
  const router = useRouter();

  const featured = useMemo(() => {
    return state.layouts
      .map((lay) => {
        const land = state.lands.find((l) => l.id === lay.landId);
        const plots = state.plots.filter((p) => p.layoutId === lay.id);
        const availableCount = plots.filter(
          (p) => p.status !== "blocked" && p.available_units > 0
        ).length;
        return { ...lay, land, totalPlots: plots.length, availableCount };
      })
      .sort((a, b) => b.availableCount - a.availableCount)
      .slice(0, 2);
  }, [state.layouts, state.lands, state.plots]);

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px] gap-6">
        {/* Hero Section with Design 2 Step Player */}
        <View className="gap-6 rounded-2xl bg-forest p-6">
          <View className="max-w-[680px] gap-2.5">
            <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
              EXPLORE TASHKENT
            </Text>
            <Text className="font-serif text-3xl font-medium text-white sm:text-4xl">
              Own verified plots, from 1% to 100%.
            </Text>
            <Text className="text-xs leading-5 text-[#c4d0c9]">
              Every project passes Title, EC &amp; NOC checks before listing.
              Explore corridors or jump straight into available layouts.
            </Text>
            <View className="mt-2 flex-row flex-wrap gap-2.5">
              <Pressable
                onPress={() => router.push("/user/layouts")}
                className="flex-row items-center gap-1.5 rounded-lg bg-gold px-4 py-2.5"
              >
                <Text className="text-xs font-bold text-forest">
                  Browse All Layouts
                </Text>
                <ArrowRight size={14} color="#15382f" />
              </Pressable>
              <Pressable
                onPress={() => router.push("/terms")}
                className="rounded-lg border border-white/25 px-4 py-2.5"
              >
                <Text className="text-xs font-semibold text-white">
                  View Legal Covenant
                </Text>
              </Pressable>
            </View>
          </View>

          <ExploreStepPlayer
            layoutCount={state.layouts.length}
            plotCount={state.plots.length}
          />
        </View>

        {/* Featured Projects by Corridor */}
        <View className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="font-serif text-2xl font-medium text-forest-ink">
              Featured Projects
            </Text>
            <Pressable onPress={() => router.push("/user/layouts")}>
              <Text className="text-xs font-bold text-forest underline">
                See all ({state.layouts.length}) →
              </Text>
            </Pressable>
          </View>

          {featured.length === 0 ? (
            <Card className="items-center py-8">
              <Text className="text-sm text-[#849188]">
                No layouts available yet.
              </Text>
            </Card>
          ) : (
            <View className="flex-row flex-wrap gap-4">
              {featured.map((item) => (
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

        {/* 3-Card Verification Strip */}
        <View className="flex-row flex-wrap gap-3 pb-4">
          {[
            {
              icon: <ShieldCheck size={17} color="#173b31" />,
              title: "1. Verified Legal Docs",
              sub: "Ownership, EC & NOC ref numbers checked by admin.",
            },
            {
              icon: <LayoutGrid size={17} color="#173b31" />,
              title: "2. Interactive 3D & Maps",
              sub: "Inspect plot boundaries & 360° street view before reserving.",
            },
            {
              icon: <MapPin size={17} color="#173b31" />,
              title: "3. Flexible Payment",
              sub: "Reserve 1%–100% shares via Full Settlement or EMI.",
            },
          ].map((f) => (
            <View
              key={f.title}
              className="min-w-[220px] flex-1 rounded-xl bg-cream-sage p-4"
            >
              {f.icon}
              <Text className="mt-2 text-xs font-bold text-forest-mid">
                {f.title}
              </Text>
              <Text className="mt-1 text-xs leading-4 text-[#5e7066]">
                {f.sub}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
