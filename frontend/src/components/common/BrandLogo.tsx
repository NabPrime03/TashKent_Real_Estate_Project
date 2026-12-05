import React from 'react';
import { Text, View } from 'react-native';
import { SERIF_STYLE } from '@/constants/theme';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  subtitle?: string;
}

export function BrandLogo({
  variant = 'light',
  subtitle = 'PLOTTED LIVING & REGISTRY',
}: BrandLogoProps) {
  const isDark = variant === 'dark';

  return (
    <View className="flex-row items-center gap-2.5">
      <View
        className={`h-9 w-9 items-center justify-center rounded-[2px] ${
          isDark ? 'bg-white/10' : 'bg-[#1d4d40]'
        }`}
      >
        <View className="items-center justify-center gap-[2px]">
          <View
            className={`h-2.5 w-2.5 rotate-45 border-[1.5px] ${
              isDark ? 'border-[#c6ad78]' : 'border-[#f7f8f4]'
            }`}
          />
          <View
            className={`h-[1.5px] w-3.5 ${
              isDark ? 'bg-[#c6ad78]/85' : 'bg-[#f7f8f4]/85'
            }`}
          />
          <View
            className={`h-[1.5px] w-3.5 ${
              isDark ? 'bg-[#c6ad78]/70' : 'bg-[#f7f8f4]/70'
            }`}
          />
        </View>
      </View>
      <View>
        <Text
          style={SERIF_STYLE}
          className={`text-[22px] font-semibold leading-6 tracking-tight ${
            isDark ? 'text-white' : 'text-[#1d4d40]'
          }`}
        >
          MabRealities
        </Text>
        <Text
          className={`text-[9px] font-bold uppercase tracking-[1.5px] ${
            isDark ? 'text-[#c6ad78]' : 'text-[#b69d68]'
          }`}
        >
          {subtitle}
        </Text>
      </View>
    </View>
  );
}
