import React from "react";
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  ExternalLink,
} from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { mapPinUrl, money, streetViewUrl } from "@/utils/format";
import { getPlotPanorama, getPlotPhoto } from "@/services/plotImages";
import { Badge } from "@/components/common/Badge";
import { Card } from "@/components/common/Card";
import { Button } from "@/components/common/Button";
import { OwnershipCalculator } from "@/components/plot/OwnershipCalculator";

export default function PlotDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { state } = useApp();

  const plot = state.plots.find((p) => p.id === id);
  const layout = state.layouts.find((l) => l.id === plot?.layoutId);
  const land = state.lands.find((l) => l.id === plot?.landId);

  if (!plot) {
    return (
      <ScrollView className="flex-1 bg-cream px-4 py-6">
        <Pressable
          onPress={() => router.push("/user")}
          className="mb-4 flex-row items-center gap-1.5"
        >
          <ArrowLeft size={16} color="#60776b" />
          <Text className="text-xs text-[#60776b]">Listed Layouts</Text>
        </Pressable>
        <Card>
          <Text className="text-sm text-forest-ink">Plot not found.</Text>
        </Card>
      </ScrollView>
    );
  }

  const docs = land?.docs || {
    ownership: { ref: "VERIFIED", verified: true },
    ec: { ref: "VERIFIED", verified: true },
    noc: { ref: "VERIFIED", verified: true },
  };

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px]">
        <Pressable
          onPress={() => router.push(`/user/layout/${plot.layoutId}`)}
          className="mb-4 flex-row items-center gap-1.5"
        >
          <ArrowLeft size={16} color="#60776b" />
          <Text className="text-xs text-[#60776b]">
            Back to {layout?.name || "Layout"}
          </Text>
        </Pressable>

        <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
          {layout?.name} · {land?.address || layout?.location}
        </Text>
        <Text className="mt-1.5 font-serif text-4xl font-medium text-forest-ink">
          Plot {plot.number}
        </Text>
        <Text className="mt-1 mb-6 text-sm text-[#748278]">
          Review the plot information, site visuals, and ownership share.
        </Text>

        <View className="flex-row flex-wrap items-start gap-5">
          {/* Left main panel */}
          <View className="min-w-[300px] flex-[1.6]">
            <Card>
              <View className="flex-row items-center justify-between border-b border-[#edf0eb] pb-5">
                <View>
                  <Badge label={plot.status} />
                  <Text className="mt-2 font-serif text-3xl font-medium text-forest-ink">
                    Plot {plot.number}
                  </Text>
                  <Text className="text-xs text-[#839087]">
                    Selected plot area and fractional share
                  </Text>
                </View>
                <View className="items-end">
                  <Text className="text-[10px] text-[#87938b]">
                    Total plot valuation
                  </Text>
                  <Text className="mt-1 font-serif text-2xl text-forest-ink">
                    {money(plot.total_price)}
                  </Text>
                </View>
              </View>

              <View className="flex-row flex-wrap justify-between gap-3 py-4">
                <View>
                  <Text className="text-[10px] text-[#87938b]">Total Area</Text>
                  <Text className="mt-1 text-sm font-bold text-forest-ink">
                    {plot.area_sqft.toLocaleString("en-IN")} sq.ft
                  </Text>
                </View>
                <View>
                  <Text className="text-[10px] text-[#87938b]">
                    Available Units
                  </Text>
                  <Text className="mt-1 text-sm font-bold text-forest-ink">
                    {plot.available_units} / 100 units
                  </Text>
                </View>
                <View>
                  <Text className="text-[10px] text-[#87938b]">Dimensions</Text>
                  <Text className="mt-1 text-sm font-bold text-forest-ink">
                    {plot.length_ft} ft × {plot.width_ft} ft
                  </Text>
                </View>
              </View>

              <OwnershipCalculator
                plot={plot}
                onProceed={(units) =>
                  router.push(
                    `/user/plot/checkout?plotId=${plot.id}&units=${units}`
                  )
                }
              />

              <View className="relative my-6 overflow-hidden rounded-2xl bg-[#e5e9df]">
                <Image
                  source={getPlotPhoto(plot.number)}
                  className="h-72 w-full"
                  resizeMode="cover"
                />
                <View className="absolute bottom-3.5 left-4 rounded-full bg-forest-mid/90 px-3 py-1.5">
                  <Text className="text-[10px] font-extrabold tracking-wider text-white">
                    ILLUSTRATIVE EMPTY-PLOT PHOTO · {plot.number}
                  </Text>
                </View>
              </View>

              <Text className="mb-3 font-serif text-xl font-medium text-forest-ink">
                Verified Legal Documents
              </Text>
              <View>
                {[
                  ["Ownership Record / Title Deed", docs.ownership.ref],
                  ["Encumbrance Certificate (EC)", docs.ec.ref],
                  ["No Objection Certificate (NOC)", docs.noc.ref],
                ].map(([label, ref]) => (
                  <View
                    key={label}
                    className="flex-row items-center justify-between border-b border-[#f0f2ee] py-2.5"
                  >
                    <View className="flex-row items-center gap-2">
                      <CheckCircle2 size={16} color="#73936e" />
                      <Text className="text-xs text-forest-ink">{label}</Text>
                    </View>
                    <Text className="text-[10px] text-[#9aa49d]">{ref}</Text>
                  </View>
                ))}
              </View>
            </Card>
          </View>

          {/* Right sidebar */}
          <View className="min-w-[260px] flex-1">
            <Card>
              <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
                SITE WALKTHROUGH
              </Text>
              <View className="relative my-3.5 h-36 overflow-hidden rounded-lg bg-[#dce6d9]">
                <Image
                  source={getPlotPanorama(plot.number)}
                  className="h-full w-full"
                  resizeMode="cover"
                />
                <View className="absolute bottom-3 left-3.5 rounded bg-forest-dark/80 px-2.5 py-1">
                  <Text className="text-xs font-bold text-white">
                    Explore plot {plot.number}
                  </Text>
                  <Text className="text-[10px] text-white/90">
                    Street View panorama
                  </Text>
                </View>
              </View>
              <Button
                title="Open 360° View in Google Maps ↗"
                fullWidth
                icon={<Compass size={16} color="#18342e" />}
                onPress={() => Linking.openURL(streetViewUrl(plot.lat, plot.lng))}
              />
              <Text className="mt-2.5 text-[11px] leading-4 text-[#849188]">
                Opens Google Maps Street View at this plot’s coordinates.
              </Text>
            </Card>

            <Card>
              <Text className="text-sm font-bold text-forest-ink">
                Location
              </Text>
              <Text className="mt-1 text-xs text-[#849188]">
                Lat: {plot.lat}, Lng: {plot.lng}
              </Text>
              <Pressable
                onPress={() => Linking.openURL(mapPinUrl(plot.lat, plot.lng))}
                className="mt-3 flex-row items-center gap-1.5"
              >
                <Text className="text-xs font-bold text-[#456f4c]">
                  Open map location
                </Text>
                <ExternalLink size={12} color="#456f4c" />
              </Pressable>
            </Card>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
