import React from "react";
import { Text, View } from "react-native";

interface BadgeProps {
  label: string;
  variant?: string;
}

const STYLES: Record<string, { bg: string; text: string }> = {
  available: { bg: "bg-[#edf3ea]", text: "text-[#55764e]" },
  active: { bg: "bg-[#e8f2e7]", text: "text-[#356947]" },
  confirmed: { bg: "bg-[#e8f2e7]", text: "text-[#356947]" },
  paid: { bg: "bg-[#e8f2e7]", text: "text-[#50764f]" },
  reserved: { bg: "bg-[#fff1dc]", text: "text-[#a47732]" },
  booked: { bg: "bg-[#f8efdf]", text: "text-[#9a7139]" },
  payment_pending: { bg: "bg-[#fff1dc]", text: "text-[#a47732]" },
  pending: { bg: "bg-[#fff1dc]", text: "text-[#a47732]" },
  sold: { bg: "bg-[#edf0ed]", text: "text-[#7b8580]" },
  transferred: { bg: "bg-[#edf0ed]", text: "text-[#52645c]" },
  draft: { bg: "bg-[#edf0ed]", text: "text-[#52645c]" },
  cancelled: { bg: "bg-[#fdecec]", text: "text-[#b42318]" },
  blocked: { bg: "bg-[#fdecec]", text: "text-[#b42318]" },
  closed: { bg: "bg-[#fdecec]", text: "text-[#b42318]" },
  failed: { bg: "bg-[#fdecec]", text: "text-[#b42318]" },
};

export function Badge({ label, variant }: BadgeProps) {
  const key = (variant || label).toLowerCase().replace(/\s+/g, "_");
  const st = STYLES[key] || { bg: "bg-[#edf3ea]", text: "text-[#55764e]" };
  return (
    <View className={`self-start rounded-full px-2.5 py-1 ${st.bg}`}>
      <Text
        className={`text-[10px] font-bold uppercase tracking-wider ${st.text}`}
      >
        {label.replace(/_/g, " ")}
      </Text>
    </View>
  );
}
