import React, { useEffect, useMemo, useRef } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { ExternalLink, MapPin } from 'lucide-react-native';
import { PublicExploreProject } from '@/types';
import { formatCurrency } from '@/utils/format';

interface ExploreLandsMapProps {
  projects: PublicExploreProject[];
  selectedLand: PublicExploreProject | null;
  onSelectLand: (id: number) => void;
  onInspectLand: (land: PublicExploreProject) => void;
}

function buildMultiLandLeafletHtml(
  markers: Array<{
    id: number;
    name: string;
    location: string;
    lat: number;
    lng: number;
    plotsText: string;
    priceText: string;
  }>,
  selectedId: number | null,
  parentOrigin = ''
): string {
  const safeMarkers = JSON.stringify(markers).replace(/</g, '\\u003c');
  const safeSelected = JSON.stringify(selectedId).replace(/</g, '\\u003c');
  const safeParentOrigin = JSON.stringify(parentOrigin).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: system-ui, -apple-system, sans-serif; }
    .tk-pin {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 5px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(13, 31, 26, 0.25);
      border: 2px solid #ffffff;
      background: #ffffff;
      color: #1d4d40;
      cursor: pointer;
    }
    .tk-pin.active {
      background: #1d4d40;
      color: #ffffff;
      border-color: #c6ad78;
      transform: scale(1.06);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const PARENT_ORIGIN = ${safeParentOrigin};
    const markersData = ${safeMarkers};
    let activeId = ${safeSelected};

    const defaultCenter = markersData.length
      ? [markersData[0].lat, markersData[0].lng]
      : [12.9716, 77.5946];

    const map = L.map('map', { zoomControl: true }).setView(defaultCenter, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const markerRefs = {};

    function notifyParent(id) {
      const msg = JSON.stringify({ type: 'select_land', id: id });
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(msg);
      } else if (window.parent && window.parent !== window) {
        window.parent.postMessage(msg, PARENT_ORIGIN || '*');
      }
    }

    function escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function createPinIcon(item, isActive) {
      return L.divIcon({
        className: '',
        html: '<div class="tk-pin ' + (isActive ? 'active' : '') + '">📍 ' + escapeHtml(item.name) + '</div>',
        iconSize: [120, 28],
        iconAnchor: [60, 14]
      });
    }

    const bounds = [];
    markersData.forEach((item) => {
      bounds.push([item.lat, item.lng]);
      const m = L.marker([item.lat, item.lng], {
        icon: createPinIcon(item, item.id === activeId)
      }).addTo(map);
      m.bindPopup('<strong>' + escapeHtml(item.name) + '</strong><br/>' + escapeHtml(item.plotsText) + ' • ' + escapeHtml(item.priceText));
      m.on('click', () => {
        activeId = item.id;
        Object.keys(markerRefs).forEach((k) => {
          const entry = markerRefs[k];
          entry.marker.setIcon(createPinIcon(entry.item, entry.item.id === activeId));
        });
        notifyParent(item.id);
      });
      markerRefs[item.id] = { marker: m, item: item };
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 14 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    }

    window.addEventListener('message', (ev) => {
      if (ev.source !== window.parent) return;
      if (PARENT_ORIGIN && ev.origin !== PARENT_ORIGIN) return;
      try {
        const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (data && data.type === 'focus_land' && markerRefs[data.id]) {
          activeId = data.id;
          const target = markerRefs[data.id];
          Object.keys(markerRefs).forEach((k) => {
            const entry = markerRefs[k];
            entry.marker.setIcon(createPinIcon(entry.item, entry.item.id === activeId));
          });
          map.flyTo([target.item.lat, target.item.lng], 14, { duration: 0.6 });
          target.marker.openPopup();
        }
      } catch (_) {}
    });
  </script>
</body>
</html>`;
}

/**
 * Interactive OpenStreetMap (Leaflet) showing all active verified land locations.
 */
export function ExploreLandsMap({
  projects,
  selectedLand,
  onSelectLand,
  onInspectLand,
}: ExploreLandsMapProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const NativeWebView = WebView as any;

  const mappedMarkers = useMemo(() => {
    return projects
      .map((p) => {
        const lat = p.latitude !== null ? Number(p.latitude) : NaN;
        const lng = p.longitude !== null ? Number(p.longitude) : NaN;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        return {
          id: p.id,
          name: p.name,
          location: p.location || 'Verified Location',
          lat,
          lng,
          plotsText: `${p.available_plots}/${p.total_plots} Plots`,
          priceText: p.min_share_price
            ? `From ${formatCurrency(p.min_share_price)}`
            : 'View Plots',
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [projects]);

  const unmappedCount = projects.length - mappedMarkers.length;

  const parentOrigin =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? window.location.origin
      : '';

  const mapHtml = useMemo(
    () =>
      buildMultiLandLeafletHtml(
        mappedMarkers,
        selectedLand?.id ?? null,
        parentOrigin
      ),
    [mappedMarkers, parentOrigin]
  );

  // Sync card selection -> map pan
  useEffect(() => {
    if (Platform.OS !== 'web' || !selectedLand) return;
    const targetOrigin =
      typeof window !== 'undefined' ? window.location.origin : '*';
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ type: 'focus_land', id: selectedLand.id }),
      targetOrigin
    );
  }, [selectedLand?.id]);

  // Listen for pin clicks inside iframe on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handler = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      if (ev.origin !== window.location.origin) return;
      try {
        const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (data?.type === 'select_land' && typeof data.id === 'number') {
          onSelectLand(data.id);
        }
      } catch {}
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onSelectLand]);

  const openGoogleMaps = (land: PublicExploreProject) => {
    const q =
      land.latitude && land.longitude
        ? `${land.latitude},${land.longitude}`
        : land.location || land.name;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      q
    )}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    Linking.openURL(url).catch(() => {});
  };

  return (
    <View className="w-full overflow-hidden rounded-3xl border border-[#dce3da] bg-white lg:w-[440px]">
      {/* Map Header */}
      <View className="flex-row items-center justify-between border-b border-[#e2e7df] px-5 py-3.5">
        <View>
          <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#8C6D46]">
            INTERACTIVE MAP
          </Text>
          <Text className="text-sm font-bold text-[#1d4d40]">
            Verified Land Locations
          </Text>
        </View>
        <View className="rounded-full bg-[#eaf0e8] px-2.5 py-1">
          <Text className="text-[11px] font-bold text-[#1d4d40]">
            {mappedMarkers.length} Pinned
            {unmappedCount > 0 ? ` • ${unmappedCount} Pending Pin` : ''}
          </Text>
        </View>
      </View>

      {/* Real Leaflet Map */}
      <View style={{ height: 340, width: '100%' }} className="bg-[#eef3eb]">
        {Platform.OS === 'web' ? (
          <iframe
            ref={iframeRef}
            title="Verified Land Locations Map"
            srcDoc={mapHtml}
            style={{ width: '100%', height: '100%', border: 0 }}
          />
        ) : (
          <NativeWebView
            source={{ html: mapHtml }}
            style={{ flex: 1 }}
            onMessage={(event: any) => {
              try {
                const data = JSON.parse(event?.nativeEvent?.data || '{}');
                if (data?.type === 'select_land' && typeof data.id === 'number') {
                  onSelectLand(data.id);
                }
              } catch {}
            }}
          />
        )}
      </View>

      {/* Selected Land Footer Card */}
      {selectedLand && (
        <View className="gap-2.5 border-t border-[#e2e7df] bg-[#f7f8f4] p-4">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <Text className="text-xs font-bold text-[#1d4d40]">
                {selectedLand.name}
              </Text>
              <View className="mt-0.5 flex-row items-center gap-1">
                <MapPin size={11} color="#8C6D46" />
                <Text numberOfLines={1} className="flex-1 text-[11px] text-[#5C6B62]">
                  {selectedLand.location || 'Location pending coordinates'}
                </Text>
              </View>
              <Text className="mt-1 text-[11px] font-bold text-[#047857]">
                {selectedLand.available_plots}/{selectedLand.total_plots} Plots Open
                {selectedLand.min_share_price > 0
                  ? ` • 10% From ${formatCurrency(selectedLand.min_share_price)}`
                  : ''}
              </Text>
            </View>
          </View>

          <View className="flex-row gap-2">
            <Pressable
              onPress={() => openGoogleMaps(selectedLand)}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-[#dce3da] bg-white py-2"
            >
              <ExternalLink size={12} color="#1d4d40" />
              <Text className="text-xs font-bold text-[#1d4d40]">
                Google Maps
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onInspectLand(selectedLand)}
              className="flex-1 items-center rounded-xl bg-[#1d4d40] py-2"
            >
              <Text className="text-xs font-bold text-white">Inspect →</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
