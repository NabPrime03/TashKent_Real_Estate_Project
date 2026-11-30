import React from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import {
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
} from '@/utils/format';
import { Card } from '@/components/common/Card';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: 'Georgia, "Times New Roman", serif' } as any)
    : undefined;

interface OwnershipCalculatorProps {
  totalAreaSqft: string | number;
  totalPrice: string | number;
  totalUnits: number;
  availableUnits: number;
  selectedUnits: number;
  onChangeUnits: (units: number) => void;
}

const PRESET_PERCENTS = [10, 25, 50, 100];

export function OwnershipCalculator({
  totalAreaSqft,
  totalPrice,
  totalUnits,
  availableUnits,
  selectedUnits,
  onChangeUnits,
}: OwnershipCalculatorProps) {
  const safeTotal = Math.max(totalUnits, 1);
  const safeAvail = Math.max(availableUnits, 1);
  const clamped = Math.max(1, Math.min(safeAvail, selectedUnits));

  const sharePct = calculateSharePercentage(clamped, safeTotal);
  const ownedArea = calculateOwnedArea(totalAreaSqft, clamped, safeTotal);
  const sharePrice = (Number(totalPrice) / safeTotal) * clamped;

  const setByPercent = (pct: number) => {
    const units = Math.max(1, Math.round((pct / 100) * safeTotal));
    onChangeUnits(Math.min(safeAvail, units));
  };

  return (
    <Card className="p-5">
      <Text className="text-[11px] font-bold uppercase tracking-[1.5px] text-[#8C6D46]">
        OWNERSHIP SHARE CALCULATOR
      </Text>
      <Text
        style={SERIF_STYLE}
        className="mt-1 text-lg font-bold text-[#15382f]"
      >
        Claim Full or Fractional Ownership
      </Text>
      <Text className="mt-0.5 text-xs text-[#6B7B70]">
        Max available: {calculateSharePercentage(availableUnits, safeTotal).toFixed(0)}%
      </Text>

      {/* Preset buttons */}
      <View className="mt-4 flex-row gap-2">
        {PRESET_PERCENTS.map((pct) => {
          const targetUnits = Math.round((pct / 100) * safeTotal);
          const disabled = targetUnits > availableUnits;
          const active = Math.round(sharePct) === pct;
          return (
            <Pressable
              key={pct}
              disabled={disabled}
              onPress={() => setByPercent(pct)}
              className={`flex-1 rounded-xl border py-2.5 ${
                active
                  ? 'border-[#15382f] bg-[#15382f]'
                  : 'border-[#DFD8C8] bg-[#f7f8f4]'
              } ${disabled ? 'opacity-40' : ''}`}
            >
              <Text
                className={`text-center text-xs font-bold ${
                  active ? 'text-[#f7f8f4]' : 'text-[#15382f]'
                }`}
              >
                {pct}%
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Stepper */}
      <View className="mt-3 flex-row items-center justify-between rounded-xl border border-[#DFD8C8] bg-[#f7f8f4] px-3 py-2">
        <Pressable
          onPress={() => onChangeUnits(Math.max(1, clamped - 5))}
          className="rounded-lg border border-[#DFD8C8] bg-white px-3.5 py-1.5"
        >
          <Text className="text-xs font-bold text-[#15382f]">-5%</Text>
        </Pressable>

        <View className="flex-row items-center">
          <TextInput
            keyboardType="numeric"
            value={String(clamped)}
            onChangeText={(txt) => {
              const n = parseInt(txt.replace(/[^0-9]/g, ''), 10);
              if (!Number.isNaN(n)) {
                onChangeUnits(Math.max(1, Math.min(safeAvail, n)));
              }
            }}
            className="w-14 text-center text-base font-extrabold text-[#15382f]"
          />
          <Text className="text-xs font-semibold text-[#6B7B70]">
            / {safeTotal} units ({sharePct.toFixed(0)}%)
          </Text>
        </View>

        <Pressable
          onPress={() => onChangeUnits(Math.min(safeAvail, clamped + 5))}
          className="rounded-lg border border-[#DFD8C8] bg-white px-3.5 py-1.5"
        >
          <Text className="text-xs font-bold text-[#15382f]">+5%</Text>
        </Pressable>
      </View>

      {/* Computed Owned Area & Price */}
      <View className="mt-4 flex-row justify-between rounded-2xl bg-[#F5F4EE] p-4">
        <View>
          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#6B7B70]">
            Your Owned Area
          </Text>
          <Text className="mt-0.5 text-lg font-extrabold text-[#15382f]">
            {formatArea(ownedArea)}
          </Text>
        </View>
        <View className="items-end">
          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#6B7B70]">
            Payable Amount
          </Text>
          <Text className="mt-0.5 text-lg font-extrabold text-[#15382f]">
            {formatCurrency(sharePrice)}
          </Text>
        </View>
      </View>
    </Card>
  );
}
