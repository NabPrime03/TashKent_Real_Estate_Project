import React, { useState } from "react";
import {
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Compass,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  X,
} from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { mapPinUrl, money, streetViewUrl } from "@/utils/format";
import { getPlotPanorama, getPlotPhoto } from "@/services/plotImages";
import { Badge } from "@/components/common/Badge";
import { Card } from "@/components/common/Card";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { OwnershipCalculator } from "@/components/plot/OwnershipCalculator";

export default function PlotDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { state, currentUser, requestVisit } = useApp();
  const [visitModalOpen, setVisitModalOpen] = useState(false);
  const [preferredDate, setPreferredDate] = useState("");
  const [visitNote, setVisitNote] = useState("");

  const plot = state.plots.find((p) => p.id === id);
  const layout = state.layouts.find((l) => l.id === plot?.layoutId);
  const land = state.lands.find((l) => l.id === plot?.landId);
  const primaryAdmin = state.users.find((u) => u.role === "admin");

  const visitAlreadyRequested =
    !!plot &&
    (state.notifications || []).some(
      (n) =>
        n.type === "visit_request" &&
        n.userId === currentUser?.id &&
        (n.plotId === plot.id || n.plotNumber === plot.number)
    );

  if (!plot) {
    return (
      <ScrollView className="flex-1 bg-cream px-4 py-6">
        <Pressable
          onPress={() => router.push("/user")}
          className="mb-4 flex-row items-center gap-1.5"
        >
          <ArrowLeft size={16} color="#60776b" />
          <Text className="text-xs text-[#60776b]">Explore Layouts</Text>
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

  const ratePerSqft = Math.round(
    plot.total_price / Math.max(1, plot.area_sqft)
  );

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

        {/* Band 1: Unified Plot Showcase (Header + Full-Width Photo + Key Specs) */}
        <Card className="overflow-hidden p-0">
          <View className="flex-row flex-wrap items-center justify-between gap-4 p-6 pb-4">
            <View>
              <View className="flex-row items-center gap-2.5">
                <Badge label={plot.status} />
                <Text className="text-[10px] font-bold tracking-[2px] text-gold-muted">
                  {(layout?.name || "").toUpperCase()} ·{" "}
                  {(land?.address || layout?.location || "").toUpperCase()}
                </Text>
              </View>
              <Text className="mt-2 font-serif text-4xl font-medium text-forest-ink">
                Plot {plot.number}
              </Text>
            </View>
            <View className="items-end">
              <Text className="text-[11px] text-[#87938b]">
                Total Plot Valuation
              </Text>
              <Text className="mt-0.5 font-serif text-3xl text-forest">
                {money(plot.total_price)}
              </Text>
            </View>
          </View>

          <View className="relative mx-6 h-80 overflow-hidden rounded-xl bg-[#e5e9df]">
            <Image
              source={getPlotPhoto(plot.number)}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
            />
            <View className="absolute bottom-3.5 left-3.5 rounded-full bg-forest-mid/90 px-3.5 py-1.5">
              <Text className="text-[10px] font-extrabold tracking-wider text-white">
                ILLUSTRATIVE EMPTY-PLOT PHOTO · {plot.number}
              </Text>
            </View>
          </View>

          <View className="mt-4 flex-row flex-wrap justify-between gap-4 border-t border-[#edf0eb] bg-[#fbfcfa] px-6 py-4">
            <View className="min-w-[120px]">
              <Text className="text-[10px] font-semibold uppercase tracking-wider text-[#87938b]">
                Total Area
              </Text>
              <Text className="mt-1 text-sm font-bold text-forest-ink">
                {plot.area_sqft.toLocaleString("en-IN")} sq.ft
              </Text>
            </View>
            <View className="min-w-[120px]">
              <Text className="text-[10px] font-semibold uppercase tracking-wider text-[#87938b]">
                Dimensions
              </Text>
              <Text className="mt-1 text-sm font-bold text-forest-ink">
                {plot.length_ft} ft × {plot.width_ft} ft
              </Text>
            </View>
            <View className="min-w-[120px]">
              <Text className="text-[10px] font-semibold uppercase tracking-wider text-[#87938b]">
                Rate per sq.ft
              </Text>
              <Text className="mt-1 text-sm font-bold text-forest-ink">
                {money(ratePerSqft)} / sq.ft
              </Text>
            </View>
            <View className="min-w-[120px]">
              <Text className="text-[10px] font-semibold uppercase tracking-wider text-[#87938b]">
                Available Units
              </Text>
              <Text className="mt-1 text-sm font-bold text-forest">
                {plot.available_units} / 100 units
              </Text>
            </View>
          </View>
        </Card>

        {/* Band 2: Ownership Calculator + Unified Site Walkthrough & Location */}
        <View className="flex-row flex-wrap items-stretch gap-4">
          <Card className="min-w-[300px] flex-[1.35] justify-between">
            <OwnershipCalculator
              plot={plot}
              onProceed={(units) =>
                router.push(
                  `/user/plot/checkout?plotId=${plot.id}&units=${units}`
                )
              }
            />
          </Card>

          <Card className="min-w-[280px] flex-1 justify-between">
            <View>
              <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
                SITE WALKTHROUGH &amp; LOCATION
              </Text>
              <View className="relative my-3.5 h-44 overflow-hidden rounded-xl bg-[#dce6d9]">
                <Image
                  source={getPlotPanorama(plot.number)}
                  style={{ width: "100%", height: "100%" }}
                  resizeMode="cover"
                />
                <View className="absolute bottom-3 left-3 rounded bg-forest-dark/80 px-2.5 py-1">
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
                onPress={() =>
                  Linking.openURL(streetViewUrl(plot.lat, plot.lng))
                }
              />
            </View>

            <View className="mt-4 flex-row flex-wrap items-center justify-between gap-2 border-t border-[#edf0eb] pt-3.5">
              <View>
                <Text className="text-xs font-bold text-forest-ink">
                  Pinned Coordinates
                </Text>
                <Text className="text-[11px] text-[#849188]">
                  Lat: {plot.lat}, Lng: {plot.lng}
                </Text>
              </View>
              <Pressable
                onPress={() => Linking.openURL(mapPinUrl(plot.lat, plot.lng))}
                className="flex-row items-center gap-1.5 rounded-lg border border-[#dce3da] bg-[#f7f8f5] px-3 py-2"
              >
                <Text className="text-xs font-bold text-[#456f4c]">
                  Open Maps
                </Text>
                <ExternalLink size={12} color="#456f4c" />
              </Pressable>
            </View>
          </Card>
        </View>

        {/* Band 3: Verified Legal Documents + Site Visit & Admin Contact */}
        <View className="flex-row flex-wrap items-stretch gap-4">
          <Card className="min-w-[300px] flex-[1.35]">
            <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
              LEGAL TRANSPARENCY
            </Text>
            <Text className="mt-1 mb-3 font-serif text-2xl font-medium text-forest-ink">
              Verified Legal Documents
            </Text>
            <View className="gap-1">
              {[
                ["Ownership Record / Title Deed", docs.ownership.ref],
                ["Encumbrance Certificate (EC)", docs.ec.ref],
                ["No Objection Certificate (NOC)", docs.noc.ref],
              ].map(([label, ref]) => (
                <View
                  key={label}
                  className="flex-row items-center justify-between border-b border-[#f0f2ee] py-3"
                >
                  <View className="flex-row items-center gap-2.5">
                    <CheckCircle2 size={17} color="#356947" />
                    <Text className="text-xs font-medium text-forest-ink">
                      {label}
                    </Text>
                  </View>
                  <View className="rounded bg-[#f5f7f2] px-2.5 py-1">
                    <Text className="text-[11px] font-semibold text-[#52645c]">
                      {ref}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </Card>

          <Card className="min-w-[280px] flex-1 justify-between">
            <View>
              <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
                INTERESTED IN THIS PLOT?
              </Text>
              <Text className="mt-1 font-serif text-2xl font-medium text-forest-ink">
                Visit &amp; Admin Contact
              </Text>
              <Text className="mt-1 mb-4 text-xs leading-5 text-[#849188]">
                Request an on-site visit or contact our team directly.
              </Text>
              <Button
                title={
                  visitAlreadyRequested
                    ? "Visit Requested ✓"
                    : "Request Site Visit"
                }
                variant="secondary"
                fullWidth
                disabled={visitAlreadyRequested}
                icon={<Calendar size={15} color="#fff" />}
                onPress={() => setVisitModalOpen(true)}
              />
            </View>

            {primaryAdmin && (
              <View className="mt-4 gap-2 border-t border-[#edf0eb] pt-3.5">
                <Text className="text-xs font-bold text-forest-ink">
                  {primaryAdmin.first_name} {primaryAdmin.last_name} (Admin)
                </Text>
                <Pressable
                  onPress={() => Linking.openURL(`tel:${primaryAdmin.phone}`)}
                  className="flex-row items-center gap-2"
                >
                  <Phone size={13} color="#456f4c" />
                  <Text className="text-xs text-[#52645c]">
                    {primaryAdmin.phone}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    Linking.openURL(`mailto:${primaryAdmin.email}`)
                  }
                  className="flex-row items-center gap-2"
                >
                  <Mail size={13} color="#456f4c" />
                  <Text className="text-xs text-[#52645c]">
                    {primaryAdmin.email}
                  </Text>
                </Pressable>
                {!!primaryAdmin.address && (
                  <View className="flex-row items-start gap-2">
                    <MapPin size={13} color="#456f4c" />
                    <Text className="flex-1 text-xs text-[#52645c]">
                      {primaryAdmin.address}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </Card>
        </View>
      </View>

      {/* Request Site Visit Modal */}
      <Modal
        visible={visitModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setVisitModalOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/60 p-4">
          <View className="w-full max-w-[460px] rounded-2xl bg-white p-6">
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="font-serif text-2xl text-forest-ink">
                Request Site Visit — Plot {plot.number}
              </Text>
              <Pressable
                onPress={() => setVisitModalOpen(false)}
                className="h-8 w-8 items-center justify-center rounded-full bg-[#f1f4ef]"
              >
                <X size={17} color="#18342e" />
              </Pressable>
            </View>
            <Text className="mb-4 text-xs text-[#849188]">
              Send an inquiry to Admin for {land?.name} · Plot {plot.number}.
            </Text>
            <View className="gap-3.5">
              <Input
                label="Preferred Visit Date (optional)"
                value={preferredDate}
                onChangeText={setPreferredDate}
                placeholder="e.g. 2026-12-05"
              />
              <Input
                label="Message / Note (optional)"
                value={visitNote}
                onChangeText={setVisitNote}
                multiline
                numberOfLines={3}
                placeholder="Any specific questions or preferred time..."
              />
              <Button
                title="Send Visit Request to Admin"
                fullWidth
                onPress={() => {
                  requestVisit({
                    plotId: plot.id,
                    preferredDate: preferredDate.trim(),
                    note: visitNote,
                  });
                  setPreferredDate("");
                  setVisitNote("");
                  setVisitModalOpen(false);
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}
