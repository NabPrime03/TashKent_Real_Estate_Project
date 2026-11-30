import React from "react";
import { Pressable, Text, View } from "react-native";
import { CheckSquare, Square } from "lucide-react-native";
import { LandDocs } from "@/types";
import { Input } from "@/components/common/Input";

interface DocumentChecklistProps {
  docs: LandDocs;
  onChange: (next: LandDocs) => void;
}

const ITEMS: Array<{ key: keyof LandDocs; label: string }> = [
  { key: "ownership", label: "Ownership Record / Title Deed" },
  { key: "ec", label: "Encumbrance Certificate (EC)" },
  { key: "noc", label: "No Objection Certificate (NOC)" },
];

export function DocumentChecklist({ docs, onChange }: DocumentChecklistProps) {
  return (
    <View className="gap-3.5">
      {ITEMS.map(({ key, label }) => {
        const item = docs[key];
        return (
          <View
            key={key}
            className="flex-row flex-wrap items-end gap-3 rounded-lg border border-[#edf0eb] bg-[#fbfcfa] p-3"
          >
            <Input
              label={`${label} Ref #`}
              value={item.ref}
              onChangeText={(ref) =>
                onChange({ ...docs, [key]: { ...item, ref } })
              }
              placeholder="Enter reference number"
              className="flex-1 min-w-[200px]"
            />
            <Pressable
              onPress={() =>
                onChange({
                  ...docs,
                  [key]: { ...item, verified: !item.verified },
                })
              }
              className="flex-row items-center gap-2 rounded-lg border border-[#dce3da] bg-white px-3 py-2.5"
            >
              {item.verified ? (
                <CheckSquare size={18} color="#356947" />
              ) : (
                <Square size={18} color="#8b9a90" />
              )}
              <Text className="text-xs font-semibold text-forest-ink">
                Verified
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
