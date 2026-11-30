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
import { useRouter } from "expo-router";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MapPin,
  Plus,
  Trash2,
  X,
} from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { mapPinUrl, money } from "@/utils/format";
import { getPlotPhoto } from "@/services/plotImages";
import { Land, Plot } from "@/types";
import { Badge } from "@/components/common/Badge";
import { Button } from "@/components/common/Button";
import { Card } from "@/components/common/Card";
import { Input } from "@/components/common/Input";

export default function AdminLandsScreen() {
  const {
    state,
    toggleLandStatus,
    deleteLand,
    addQuickPlot,
    togglePlotBlock,
    deletePlot,
  } = useApp();
  const router = useRouter();

  const [expandedLandId, setExpandedLandId] = useState<string | null>(
    state.lands[0]?.id || null
  );
  const [viewLand, setViewLand] = useState<Land | null>(null);
  const [addPlotLand, setAddPlotLand] = useState<Land | null>(null);
  const [viewPlot, setViewPlot] = useState<Plot | null>(null);

  const [quickPlot, setQuickPlot] = useState({
    plot_number: "",
    area_sqft: "1200",
    total_price: "1800000",
  });

  const handleQuickAdd = () => {
    if (!addPlotLand || !quickPlot.plot_number.trim()) return;
    addQuickPlot(addPlotLand.id, {
      plot_number: quickPlot.plot_number.trim(),
      area_sqft: Number(quickPlot.area_sqft) || 1200,
      total_price: Number(quickPlot.total_price) || 1500000,
    });
    setQuickPlot({ plot_number: "", area_sqft: "1200", total_price: "1800000" });
    setAddPlotLand(null);
  };

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px]">
        <View className="mb-5 flex-row flex-wrap items-end justify-between gap-4">
          <View>
            <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
              INVENTORY
            </Text>
            <Text className="mt-1.5 font-serif text-4xl font-medium text-forest-ink">
              Lands &amp; Plots
            </Text>
            <Text className="mt-1 text-sm text-[#748278]">
              Manage land projects, verified documents, and plot availability.
            </Text>
          </View>
          <Button
            title="Create Land & Plots"
            icon={<Plus size={16} color="#18342e" />}
            onPress={() => router.push("/admin/create-land")}
          />
        </View>

        {state.lands.map((land) => {
          const landPlots = state.plots.filter((p) => p.landId === land.id);
          const isExpanded = expandedLandId === land.id;

          return (
            <Card key={land.id}>
              <View className="flex-row flex-wrap items-center justify-between gap-3">
                <View>
                  <View className="flex-row items-center gap-2.5">
                    <Text className="font-serif text-2xl font-medium text-forest-ink">
                      {land.name}
                    </Text>
                    <Badge label={land.status} />
                  </View>
                  <View className="mt-1 flex-row items-center gap-1.5">
                    <MapPin size={13} color="#849188" />
                    <Text className="text-xs text-[#849188]">
                      {land.address} · {landPlots.length} plots
                    </Text>
                  </View>
                </View>

                <View className="flex-row flex-wrap gap-2">
                  <Button
                    title="View Land"
                    variant="outline"
                    onPress={() => setViewLand(land)}
                  />
                  <Button
                    title="+ Add Plot"
                    variant="outline"
                    onPress={() => setAddPlotLand(land)}
                  />
                  <Button
                    title={land.status === "active" ? "Close" : "Activate"}
                    variant="outline"
                    onPress={() => toggleLandStatus(land.id)}
                  />
                  <Button
                    title="Delete"
                    variant="danger"
                    icon={<Trash2 size={13} color="#b42318" />}
                    onPress={() => deleteLand(land.id)}
                  />
                  <Button
                    title={isExpanded ? "Hide Plots" : "View Plots"}
                    variant="secondary"
                    icon={
                      isExpanded ? (
                        <ChevronUp size={14} color="#fff" />
                      ) : (
                        <ChevronDown size={14} color="#fff" />
                      )
                    }
                    onPress={() =>
                      setExpandedLandId(isExpanded ? null : land.id)
                    }
                  />
                </View>
              </View>

              {isExpanded && (
                <View className="mt-4 gap-2 border-t border-[#edf0eb] pt-4">
                  {landPlots.map((p) => (
                    <View
                      key={p.id}
                      className="flex-row flex-wrap items-center justify-between gap-2 rounded-lg border border-[#edf0eb] bg-[#fbfcfa] p-3"
                    >
                      <View>
                        <Text className="text-sm font-bold text-forest-ink">
                          Plot {p.number} ·{" "}
                          {p.area_sqft.toLocaleString("en-IN")} sq.ft
                        </Text>
                        <Text className="text-xs text-[#68776e]">
                          {money(p.total_price)} · {p.available_units} / 100
                          units available
                        </Text>
                      </View>
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Badge label={p.status} />
                        <Button
                          title="View"
                          variant="outline"
                          onPress={() => setViewPlot(p)}
                        />
                        <Button
                          title={p.status === "blocked" ? "Unblock" : "Block"}
                          variant="outline"
                          onPress={() => togglePlotBlock(p.id)}
                        />
                        <Button
                          title="Delete"
                          variant="danger"
                          onPress={() => deletePlot(p.id)}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          );
        })}

        {/* View Land Modal */}
        <Modal
          visible={!!viewLand}
          transparent
          animationType="fade"
          onRequestClose={() => setViewLand(null)}
        >
          <View className="flex-1 items-center justify-center bg-black/60 p-4">
            <View className="w-full max-w-[540px] rounded-2xl bg-white p-6">
              <View className="mb-3 flex-row items-center justify-between">
                <Text className="font-serif text-2xl text-forest-ink">
                  {viewLand?.name}
                </Text>
                <Pressable
                  onPress={() => setViewLand(null)}
                  className="h-8 w-8 items-center justify-center rounded-full bg-[#f1f4ef]"
                >
                  <X size={17} color="#18342e" />
                </Pressable>
              </View>
              <Text className="text-xs text-[#849188]">
                {viewLand?.address}
              </Text>
              <Text className="my-3 text-sm leading-5 text-forest-ink">
                {viewLand?.description}
              </Text>
              <View className="gap-2">
                {[
                  ["Ownership Record", viewLand?.docs.ownership.ref],
                  ["EC", viewLand?.docs.ec.ref],
                  ["NOC", viewLand?.docs.noc.ref],
                ].map(([lbl, ref]) => (
                  <View
                    key={String(lbl)}
                    className="flex-row items-center gap-2 rounded-lg bg-[#f5f7f2] p-2.5"
                  >
                    <CheckCircle2 size={15} color="#356947" />
                    <Text className="text-xs font-bold text-forest-ink">
                      {lbl}:
                    </Text>
                    <Text className="text-xs text-[#68776e]">{ref}</Text>
                  </View>
                ))}
              </View>
              {viewLand && (
                <Pressable
                  onPress={() =>
                    Linking.openURL(mapPinUrl(viewLand.lat, viewLand.lng))
                  }
                  className="mt-4 flex-row items-center gap-1.5"
                >
                  <Text className="text-xs font-bold text-[#456f4c]">
                    Open Land Pin in Google Maps
                  </Text>
                  <ExternalLink size={12} color="#456f4c" />
                </Pressable>
              )}
            </View>
          </View>
        </Modal>

        {/* Add Quick Plot Modal */}
        <Modal
          visible={!!addPlotLand}
          transparent
          animationType="fade"
          onRequestClose={() => setAddPlotLand(null)}
        >
          <View className="flex-1 items-center justify-center bg-black/60 p-4">
            <View className="w-full max-w-[460px] rounded-2xl bg-white p-6">
              <View className="mb-4 flex-row items-center justify-between">
                <Text className="font-serif text-xl text-forest-ink">
                  Add Plot to {addPlotLand?.name}
                </Text>
                <Pressable
                  onPress={() => setAddPlotLand(null)}
                  className="h-8 w-8 items-center justify-center rounded-full bg-[#f1f4ef]"
                >
                  <X size={17} color="#18342e" />
                </Pressable>
              </View>
              <View className="gap-3.5">
                <Input
                  label="Plot Number"
                  value={quickPlot.plot_number}
                  onChangeText={(plot_number) =>
                    setQuickPlot({ ...quickPlot, plot_number })
                  }
                  placeholder="e.g. F1"
                />
                <Input
                  label="Area (sq.ft)"
                  keyboardType="numeric"
                  value={quickPlot.area_sqft}
                  onChangeText={(area_sqft) =>
                    setQuickPlot({ ...quickPlot, area_sqft })
                  }
                />
                <Input
                  label="Total Price (₹)"
                  keyboardType="numeric"
                  value={quickPlot.total_price}
                  onChangeText={(total_price) =>
                    setQuickPlot({ ...quickPlot, total_price })
                  }
                />
                <Button title="Add Plot" onPress={handleQuickAdd} fullWidth />
              </View>
            </View>
          </View>
        </Modal>

        {/* View Plot Modal */}
        <Modal
          visible={!!viewPlot}
          transparent
          animationType="fade"
          onRequestClose={() => setViewPlot(null)}
        >
          <View className="flex-1 items-center justify-center bg-black/60 p-4">
            <View className="w-full max-w-[540px] rounded-2xl bg-white p-6">
              <View className="mb-3 flex-row items-center justify-between">
                <Text className="font-serif text-2xl text-forest-ink">
                  Plot {viewPlot?.number} Details
                </Text>
                <Pressable
                  onPress={() => setViewPlot(null)}
                  className="h-8 w-8 items-center justify-center rounded-full bg-[#f1f4ef]"
                >
                  <X size={17} color="#18342e" />
                </Pressable>
              </View>
              {viewPlot && (
                <>
                  <Image
                    source={getPlotPhoto(viewPlot.number)}
                    className="my-3 h-52 w-full rounded-xl"
                    resizeMode="cover"
                  />
                  <View className="flex-row justify-between py-2">
                    <Text className="text-xs text-[#849188]">
                      Area: {viewPlot.area_sqft.toLocaleString("en-IN")} sq.ft
                    </Text>
                    <Text className="text-xs font-bold text-forest-ink">
                      {money(viewPlot.total_price)}
                    </Text>
                  </View>
                  <Text className="text-xs text-[#849188]">
                    Available Units: {viewPlot.available_units} / 100 (
                    {viewPlot.status})
                  </Text>
                  <Pressable
                    onPress={() =>
                      Linking.openURL(mapPinUrl(viewPlot.lat, viewPlot.lng))
                    }
                    className="mt-4 flex-row items-center gap-1.5"
                  >
                    <Text className="text-xs font-bold text-[#456f4c]">
                      Open in Google Maps
                    </Text>
                    <ExternalLink size={12} color="#456f4c" />
                  </Pressable>
                </>
              )}
            </View>
          </View>
        </Modal>
      </View>
    </ScrollView>
  );
}
