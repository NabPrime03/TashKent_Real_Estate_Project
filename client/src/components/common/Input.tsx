import React from "react";
import { Text, TextInput, TextInputProps, View } from "react-native";

interface InputProps extends TextInputProps {
  label?: string;
  className?: string;
}

export function Input({ label, className = "", ...rest }: InputProps) {
  return (
    <View className={`gap-1.5 ${className}`}>
      {label && (
        <Text className="text-xs font-semibold text-[#294a39]">{label}</Text>
      )}
      <TextInput
        placeholderTextColor="#8b9a90"
        className="w-full rounded-lg border border-[#dce3da] bg-[#fbfcfa] px-3.5 py-2.5 text-sm text-forest-ink"
        {...rest}
      />
    </View>
  );
}
