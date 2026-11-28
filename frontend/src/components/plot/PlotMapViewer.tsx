import React from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Card } from '@/components/common/Card';

interface PlotMapViewerProps {
  latitude: string | number | null;
  longitude: string | number | null;
  addressLabel?: string;
}

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export function PlotMapViewer({
  latitude,
  longitude,
  addressLabel,
}: PlotMapViewerProps) {
  const hasCoords =
    latitude !== null &&
    longitude !== null &&
    String(latitude).trim() !== '' &&
    String(longitude).trim() !== '';

  const query = hasCoords
    ? `${latitude},${longitude}`
    : addressLabel?.trim() || 'Tashkent';

  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
    query
  )}&z=15&output=embed`;
  const externalUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    query
  )}`;

  return (
    <Card accent="copper" className="overflow-hidden p-0 pt-1">
      {/* Matching Header Bar */}
      <View className="flex-row flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DA] bg-white px-4 py-3">
        <View>
          <Text className="text-[9px] font-bold uppercase tracking-[1.4px] text-[#C9825B]">
            SITE LOCATION
          </Text>
          <Text
            style={SERIF_STYLE}
            className="text-lg font-semibold text-[#154F47]"
          >
            Google Maps Location
          </Text>
        </View>

        <Pressable
          onPress={() => {
            if (Platform.OS === 'web' && typeof window !== 'undefined') {
              window.open(externalUrl, '_blank', 'noopener,noreferrer');
            } else {
              Linking.openURL(externalUrl);
            }
          }}
          className="rounded border border-[#DED8CA] bg-[#FCFBF7] px-3 py-1"
        >
          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#154F47]">
            Open Maps ↗
          </Text>
        </Pressable>
      </View>

      {/* Map Embed — Exact same 310px height as 3D View */}
      <View className="w-full bg-[#F5F4EE]" style={{ height: 310 }}>
        {Platform.OS === 'web' ? (
          <iframe
            title="Plot Google Maps Location"
            src={embedUrl}
            style={{ width: '100%', height: 310, border: 'none' }}
            loading="lazy"
          />
        ) : (
          <WebView source={{ uri: embedUrl }} style={{ flex: 1 }} />
        )}
      </View>

      {/* Matching Footer Bar */}
      <View className="flex-row flex-wrap items-center justify-between gap-2 border-t border-[#EAE5DA] bg-white px-4 py-2.5">
        <Text
          className="flex-1 pr-2 text-xs font-semibold text-[#5C6B62]"
          numberOfLines={1}
        >
          {addressLabel || 'Plot Location'}
        </Text>
        {hasCoords ? (
          <Text className="text-xs font-bold text-[#154F47]">
            {latitude}, {longitude}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}
