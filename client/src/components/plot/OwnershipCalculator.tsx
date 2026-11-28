import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { ArrowRight } from "lucide-react-native";
import { Plot } from "@/types";
import { money } from "@/utils/format";
import { Button } from "@/components/common/Button";

interface OwnershipCalculatorProps {
  plot: Plot;
  onProceed: (units: number) => void;
}

export function OwnershipCalculator({
  plot,
  onProceed,
}: OwnershipCalculatorProps) {
  const maxUnits = Math.max(0, Number(plot.available_units || 0));
  const [units, setUnits] = useState<number>(() =>
    maxUnits > 0 ? Math.min(25, maxUnits) : 0
  );

  const clampedUnits =
    maxUnits === 0 ? 0 : Math.max(1, Math.min(maxUnits, Number(units) || 1));
  const ownedArea = Math.round((plot.area_sqft * clampedUnits) / 100);
  const payableAmount = Math.round((plot.total_price * clampedUnits) / 100);
  const canCheckout = plot.status !== "blocked" && maxUnits > 0;

  if (!canCheckout) {
    return (
      <View className="mt-4">
        <Text className="text-sm text-[#849188]">
          This plot is currently {plot.status} with 0 available units.
        </Text>
      </View>
    );
  }

  return (
    <View className="mt-4 gap-4">
      <Text className="font-serif text-xl font-medium text-forest-ink">
        Ownership Share Calculator
      </Text>

      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <View className="flex-row flex-wrap gap-2">
          {[10, 25, 50, 100].map((pct) => {
            const disabled = pct > maxUnits;
            const active = clampedUnits === pct;
            return (
              <Pressable
                key={pct}
                disabled={disabled}
                onPress={() => setUnits(pct)}
                className={`rounded-lg border px-3 py-2 ${
                  active
                    ? "border-forest bg-forest"
                    : "border-[#dce3da] bg-white"
                } ${disabled ? "opacity-40" : ""}`}
              >
                <Text
                  className={`text-xs font-bold ${
                    active ? "text-white" : "text-forest-ink"
                  }`}
                >
                  {pct}%
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => setUnits(Math.max(1, clampedUnits - 5))}
            className="rounded-lg border border-[#dce3da] bg-white px-3 py-2"
          >
            <Text className="text-xs font-bold text-forest-ink">-5%</Text>
          </Pressable>
          <TextInput
            keyboardType="numeric"
            value={String(clampedUnits)}
            onChangeText={(t) => setUnits(Number(t) || 1)}
            className="w-16 rounded-lg border border-[#dce3da] bg-white py-1.5 text-center text-sm font-bold text-forest-ink"
          />
          <Pressable
            onPress={() => setUnits(Math.min(maxUnits, clampedUnits + 5))}
            className="rounded-lg border border-[#dce3da] bg-white px-3 py-2"
          >
            <Text className="text-xs font-bold text-forest-ink">+5%</Text>
          </Pressable>
        </View>
      </View>

      <View className="flex-row flex-wrap justify-between gap-3 border-y border-[#edf0eb] py-4">
        <View>
          <Text className="text-[11px] text-[#87938b]">Claimed Share</Text>
          <Text className="mt-1 text-sm font-bold text-forest-ink">
            {clampedUnits}% ({clampedUnits} units)
          </Text>
        </View>
        <View>
          <Text className="text-[11px] text-[#87938b]">Your Owned Area</Text>
          <Text className="mt-1 text-sm font-bold text-forest-ink">
            {ownedArea.toLocaleString("en-IN")} sq.ft
          </Text>
        </View>
        <View>
          <Text className="text-[11px] text-[#87938b]">Payable Amount</Text>
          <Text className="mt-1 text-sm font-bold text-forest-ink">
            {money(payableAmount)}
          </Text>
        </View>
      </View>

      <Button
        title="Proceed to Payment"
        onPress={() => onProceed(clampedUnits)}
        icon={<ArrowRight size={16} color="#18342e" />}
      />
    </View>
  );
}
