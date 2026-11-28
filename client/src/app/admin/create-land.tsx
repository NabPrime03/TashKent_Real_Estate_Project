import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useApp } from "@/context/AppContext";
import { LandDocs } from "@/types";
import { Card } from "@/components/common/Card";
import { Input } from "@/components/common/Input";
import { Button } from "@/components/common/Button";
import { DocumentChecklist } from "@/components/admin/DocumentChecklist";

export default function CreateLandScreen() {
  const { createLand } = useApp();
  const router = useRouter();

  const [land, setLand] = useState({
    name: "",
    address: "",
    lat: "17.3400",
    lng: "76.8300",
    description: "",
  });

  const [docs, setDocs] = useState<LandDocs>({
    ownership: { ref: "", verified: false },
    ec: { ref: "", verified: false },
    noc: { ref: "", verified: false },
  });

  const [plots, setPlots] = useState([
    { number: "P1", length_ft: "40", width_ft: "30", price: "1800000" },
  ]);

  const allDocsVerified =
    docs.ownership.verified && docs.ec.verified && docs.noc.verified;

  const addPlotRow = () =>
    setPlots((prev) => [
      ...prev,
      {
        number: `P${prev.length + 1}`,
        length_ft: "40",
        width_ft: "30",
        price: "1800000",
      },
    ]);

  const updatePlotRow = (idx: number, key: string, val: string) =>
    setPlots((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [key]: val } : row))
    );

  const handlePublish = () => {
    if (!allDocsVerified || !land.name.trim() || !land.address.trim()) return;
    createLand({ land, docs, plots });
    router.replace("/admin/lands");
  };

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[850px]">
        <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
          NEW PROJECT
        </Text>
        <Text className="mt-1.5 font-serif text-4xl font-medium text-forest-ink">
          Create Land &amp; Plots
        </Text>
        <Text className="mt-1 mb-6 text-sm text-[#748278]">
          Complete all three steps. Lands can only be published after all legal
          documents are marked Verified.
        </Text>

        <Card className="gap-3.5">
          <Text className="font-serif text-xl text-forest-ink">
            Step 1 — Land Details &amp; Location
          </Text>
          <Input
            label="Land / Project Name"
            value={land.name}
            onChangeText={(name) => setLand({ ...land, name })}
            placeholder="e.g. Tashkent Emerald Meadows"
          />
          <Input
            label="Full Address"
            value={land.address}
            onChangeText={(address) => setLand({ ...land, address })}
            placeholder="Street, Locality, City"
          />
          <View className="flex-row flex-wrap gap-3">
            <Input
              label="Latitude (optional)"
              value={land.lat}
              onChangeText={(lat) => setLand({ ...land, lat })}
              className="min-w-[140px] flex-1"
            />
            <Input
              label="Longitude (optional)"
              value={land.lng}
              onChangeText={(lng) => setLand({ ...land, lng })}
              className="min-w-[140px] flex-1"
            />
          </View>
          <Input
            label="Description"
            value={land.description}
            onChangeText={(description) => setLand({ ...land, description })}
            multiline
            numberOfLines={3}
            placeholder="Describe the project highlights..."
          />
        </Card>

        <Card className="gap-3.5">
          <Text className="font-serif text-xl text-forest-ink">
            Step 2 — Legal Documents Verification Checklist
          </Text>
          <DocumentChecklist docs={docs} onChange={setDocs} />
          {!allDocsVerified && (
            <View className="rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3">
              <Text className="text-xs text-[#b42318]">
                All 3 legal documents must be marked Verified before publishing.
              </Text>
            </View>
          )}
        </Card>

        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="font-serif text-xl text-forest-ink">
                Step 3 — Flexible Plot Builder
              </Text>
              <Text className="text-xs text-[#8b988f]">
                Add any number of plots dynamically
              </Text>
            </View>
            <Button
              title="+ Add Another Plot"
              variant="outline"
              onPress={addPlotRow}
            />
          </View>

          {plots.map((row, idx) => {
            const area =
              (Number(row.length_ft) || 0) * (Number(row.width_ft) || 0);
            return (
              <View
                key={idx}
                className="flex-row flex-wrap items-end gap-2.5 rounded-lg border border-[#edf0eb] bg-[#fbfcfa] p-3"
              >
                <Input
                  label="Plot #"
                  value={row.number}
                  onChangeText={(v) => updatePlotRow(idx, "number", v)}
                  className="w-20"
                />
                <Input
                  label="Length (ft)"
                  keyboardType="numeric"
                  value={row.length_ft}
                  onChangeText={(v) => updatePlotRow(idx, "length_ft", v)}
                  className="w-24"
                />
                <Input
                  label="Width (ft)"
                  keyboardType="numeric"
                  value={row.width_ft}
                  onChangeText={(v) => updatePlotRow(idx, "width_ft", v)}
                  className="w-24"
                />
                <View className="rounded-lg bg-cream-sage px-3 py-2">
                  <Text className="text-[10px] text-[#5e7066]">Area</Text>
                  <Text className="text-xs font-bold text-forest">
                    {area.toLocaleString("en-IN")} sq.ft
                  </Text>
                </View>
                <Input
                  label="Price (₹)"
                  keyboardType="numeric"
                  value={row.price}
                  onChangeText={(v) => updatePlotRow(idx, "price", v)}
                  className="min-w-[120px] flex-1"
                />
                {plots.length > 1 && (
                  <Button
                    title="Remove"
                    variant="danger"
                    onPress={() =>
                      setPlots((prev) => prev.filter((_, i) => i !== idx))
                    }
                  />
                )}
              </View>
            );
          })}
        </Card>

        <View className="flex-row gap-3">
          <Button
            title="Publish Land & Plots"
            onPress={handlePublish}
            disabled={!allDocsVerified}
          />
          <Button
            title="Cancel"
            variant="outline"
            onPress={() => router.push("/admin/lands")}
          />
        </View>
      </View>
    </ScrollView>
  );
}
