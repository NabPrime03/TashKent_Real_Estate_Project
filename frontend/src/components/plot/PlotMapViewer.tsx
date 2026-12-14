import React, { useMemo, useState } from 'react';
import { Linking, Modal, Platform, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Card } from '@/components/common/Card';

interface PlotMapViewerProps {
  latitude: string | number | null;
  longitude: string | number | null;
  addressLabel?: string;
  height?: number;
  eyebrow?: string;
  title?: string;
}

import { SERIF_STYLE } from '@/constants/theme';

function buildLeafletHtml(params: {
  lat: number | null;
  lng: number | null;
  query: string;
  label: string;
}): string {
  const { lat, lng, query, label } = params;
  const safeQuery = JSON.stringify(query).replace(/</g, '\\u003c');
  const safeLabel = JSON.stringify(label).replace(/</g, '\\u003c');
  const initialLat = lat ?? 41.2995;
  const initialLng = lng ?? 69.2401;
  const needsGeocode = lat === null || lng === null;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: system-ui, sans-serif; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const needsGeocode = ${needsGeocode ? 'true' : 'false'};
    const query = ${safeQuery};
    const label = ${safeLabel};
    const map = L.map('map').setView([${initialLat}, ${initialLng}], ${needsGeocode ? 11 : 15});
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);
    const popupEl = document.createElement('span');
    popupEl.textContent = label;
    const marker = L.marker([${initialLat}, ${initialLng}]).addTo(map).bindPopup(popupEl).openPopup();

    if (needsGeocode && query) {
      fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(query))
        .then(r => r.json())
        .then(res => {
          if (res && res[0]) {
            const lat = parseFloat(res[0].lat);
            const lon = parseFloat(res[0].lon);
            map.setView([lat, lon], 14);
            marker.setLatLng([lat, lon]).openPopup();
          }
        })
        .catch(() => {});
    }
  </script>
</body>
</html>`;
}

export function PlotMapViewer({
  latitude,
  longitude,
  addressLabel,
  height = 310,
  eyebrow = 'SITE LOCATION',
  title = 'Interactive Map',
}: PlotMapViewerProps) {
  const [maximised, setMaximised] = useState(false);

  const parsedLat =
    latitude !== null &&
    String(latitude).trim() !== '' &&
    !Number.isNaN(Number(latitude))
      ? Number(latitude)
      : null;
  const parsedLng =
    longitude !== null &&
    String(longitude).trim() !== '' &&
    !Number.isNaN(Number(longitude))
      ? Number(longitude)
      : null;

  const hasCoords = parsedLat !== null && parsedLng !== null;
  const query = hasCoords
    ? `${parsedLat},${parsedLng}`
    : addressLabel?.trim() || 'Tashkent';

  const externalUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    query
  )}`;

  const mapHtml = useMemo(
    () =>
      buildLeafletHtml({
        lat: parsedLat,
        lng: parsedLng,
        query,
        label: addressLabel || 'Site Location',
      }),
    [parsedLat, parsedLng, query, addressLabel]
  );

  const openGoogleMaps = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(externalUrl, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(externalUrl);
    }
  };

  return (
    <>
      <Card accent="copper" className="overflow-hidden p-0 pt-1">
        {/* Header Bar */}
        <View className="flex-row flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DA] bg-white px-4 py-3">
          <View>
            <Text className="text-[9px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
              {eyebrow}
            </Text>
            <Text
              style={SERIF_STYLE}
              className="text-lg font-semibold text-[#1d4d40]"
            >
              {title}
            </Text>
          </View>

          <View className="flex-row flex-wrap items-center gap-1.5">
            <Pressable
              onPress={() => setMaximised(true)}
              className="rounded border border-[#dce3da] bg-[#f7f8f4] px-3 py-1"
            >
              <Text className="text-[10px] font-bold uppercase tracking-wider text-[#1d4d40]">
                Maximise ⤢
              </Text>
            </Pressable>

            <Pressable
              onPress={openGoogleMaps}
              className="rounded border border-[#1d4d40] bg-[#1d4d40] px-3 py-1"
            >
              <Text className="text-[10px] font-bold uppercase tracking-wider text-white">
                Open in Google Maps ↗
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Interactive Leaflet Map */}
        <View className="w-full bg-[#F5F4EE]" style={{ height }}>
          {Platform.OS === 'web' ? (
            <iframe
              title="Interactive Site Map"
              srcDoc={mapHtml}
              style={{ width: '100%', height, border: 'none' }}
            />
          ) : (
            <WebView source={{ html: mapHtml }} style={{ flex: 1 }} />
          )}
        </View>

        {/* Footer Bar */}
        <View className="flex-row flex-wrap items-center justify-between gap-2 border-t border-[#EAE5DA] bg-white px-4 py-2.5">
          <Text
            className="flex-1 pr-2 text-xs font-semibold text-[#5C6B62]"
            numberOfLines={1}
          >
            📍 {addressLabel || 'Site Location'}
          </Text>
          {hasCoords ? (
            <Text className="text-xs font-bold text-[#1d4d40]">
              {parsedLat}, {parsedLng}
            </Text>
          ) : null}
        </View>
      </Card>

      {/* Maximised Fullscreen Map Modal */}
      <Modal
        visible={maximised}
        transparent
        animationType="fade"
        onRequestClose={() => setMaximised(false)}
      >
        <Pressable
          onPress={() => setMaximised(false)}
          className="flex-1 items-center justify-center bg-black/80 p-4 md:p-8"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-5xl overflow-hidden rounded-2xl bg-white"
          >
            <View className="flex-row flex-wrap items-center justify-between gap-2 border-b border-[#e8ece6] px-4 py-3">
              <Text className="text-sm font-bold text-[#1d4d40]">
                📍 {addressLabel || 'Site Location'}
              </Text>
              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={openGoogleMaps}
                  className="rounded-lg bg-[#1d4d40] px-3 py-1.5"
                >
                  <Text className="text-xs font-bold text-white">
                    Open in Google Maps ↗
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setMaximised(false)}
                  className="rounded-lg bg-[#f7f8f4] px-3 py-1.5"
                >
                  <Text className="text-xs font-bold text-[#1d4d40]">
                    Close ✕
                  </Text>
                </Pressable>
              </View>
            </View>
            <View className="w-full bg-[#F5F4EE]" style={{ height: 520 }}>
              {Platform.OS === 'web' ? (
                <iframe
                  title="Maximised Site Map"
                  srcDoc={mapHtml}
                  style={{ width: '100%', height: 520, border: 'none' }}
                />
              ) : (
                <WebView source={{ html: mapHtml }} style={{ flex: 1 }} />
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
