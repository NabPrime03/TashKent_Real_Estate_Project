import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import {
  decodePlusCode,
  encodePlusCode,
  PlaceSuggestion,
  reverseGeocode,
  searchIndianPlaces,
} from '@/utils/plusCode';

interface LocationPickerFieldProps {
  location: string;
  latitude: string;
  longitude: string;
  onChangeLocation: (value: string) => void;
  onChangeLatitude: (value: string) => void;
  onChangeLongitude: (value: string) => void;
}

type MapEngine = 'leaflet' | 'maplibre';
type MapLayer = 'street' | 'satellite' | 'hybrid';

import { SERIF_STYLE } from '@/constants/theme';

const DEFAULT_LAT = 12.9716;
const DEFAULT_LNG = 77.5946;

function buildLeafletHtml(
  lat: number,
  lng: number,
  initialLayer: MapLayer,
  parentOrigin = ''
): string {
  const safeParentOrigin = JSON.stringify(parentOrigin).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; }</style>
</head>
<body>
  <div id="map"></div>
  <script>
    const PARENT_ORIGIN = ${safeParentOrigin};
    const map = L.map('map').setView([${lat}, ${lng}], 14);
    const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    });
    const satLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: '&copy; Esri'
    });
    const roadsOverlay = L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19
    });
    const labelsOverlay = L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19
    });

    function applyLayer(name) {
      [streetLayer, satLayer, roadsOverlay, labelsOverlay].forEach(function (l) {
        if (map.hasLayer(l)) map.removeLayer(l);
      });
      if (name === 'satellite') {
        satLayer.addTo(map);
      } else if (name === 'hybrid') {
        satLayer.addTo(map);
        roadsOverlay.addTo(map);
        labelsOverlay.addTo(map);
      } else {
        streetLayer.addTo(map);
      }
    }

    applyLayer('${initialLayer}');

    const marker = L.marker([${lat}, ${lng}], { draggable: true }).addTo(map);
    setTimeout(function () { map.invalidateSize(); }, 180);

    function emitPin(pos, isFinal) {
      const payload = JSON.stringify({ type: 'pin', lat: pos.lat, lng: pos.lng, final: Boolean(isFinal) });
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(payload);
      } else if (window.parent) {
        window.parent.postMessage(payload, PARENT_ORIGIN || '*');
      }
    }

    map.on('click', function (e) {
      marker.setLatLng(e.latlng);
      emitPin(e.latlng, true);
    });

    marker.on('drag', function () {
      emitPin(marker.getLatLng(), false);
    });

    marker.on('dragend', function () {
      emitPin(marker.getLatLng(), true);
    });

    window.addEventListener('message', function (ev) {
      if (ev.source !== window.parent) return;
      if (PARENT_ORIGIN && ev.origin !== PARENT_ORIGIN) return;
      try {
        const msg = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (msg && msg.type === 'setView' && Number.isFinite(msg.lat) && Number.isFinite(msg.lng)) {
          marker.setLatLng([msg.lat, msg.lng]);
          map.setView([msg.lat, msg.lng], 15);
        } else if (msg && msg.type === 'setLayer' && msg.layer) {
          applyLayer(msg.layer);
        }
      } catch {}
    });
  </script>
</body>
</html>`;
}

function buildMapLibreHtml(
  lat: number,
  lng: number,
  initialLayer: MapLayer,
  parentOrigin = ''
): string {
  const safeParentOrigin = JSON.stringify(parentOrigin).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" />
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <style>html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; }</style>
</head>
<body>
  <div id="map"></div>
  <script>
    const PARENT_ORIGIN = ${safeParentOrigin};
    const map = new maplibregl.Map({
      container: 'map',
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256
          },
          sat: {
            type: 'raster',
            tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
            tileSize: 256
          },
          roads: {
            type: 'raster',
            tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'],
            tileSize: 256
          },
          labels: {
            type: 'raster',
            tiles: ['https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
            tileSize: 256
          }
        },
        layers: [
          { id: 'osm', type: 'raster', source: 'osm', layout: { visibility: '${initialLayer}' === 'street' ? 'visible' : 'none' } },
          { id: 'sat', type: 'raster', source: 'sat', layout: { visibility: '${initialLayer}' !== 'street' ? 'visible' : 'none' } },
          { id: 'roads', type: 'raster', source: 'roads', layout: { visibility: '${initialLayer}' === 'hybrid' ? 'visible' : 'none' } },
          { id: 'labels', type: 'raster', source: 'labels', layout: { visibility: '${initialLayer}' === 'hybrid' ? 'visible' : 'none' } }
        ]
      },
      center: [${lng}, ${lat}],
      zoom: 14
    });

    function applyLayer(name) {
      if (!map.getStyle()) return;
      map.setLayoutProperty('osm', 'visibility', name === 'street' ? 'visible' : 'none');
      map.setLayoutProperty('sat', 'visibility', name !== 'street' ? 'visible' : 'none');
      map.setLayoutProperty('roads', 'visibility', name === 'hybrid' ? 'visible' : 'none');
      map.setLayoutProperty('labels', 'visibility', name === 'hybrid' ? 'visible' : 'none');
    }

    map.addControl(new maplibregl.NavigationControl());
    const marker = new maplibregl.Marker({ draggable: true, color: '#1d4d40' })
      .setLngLat([${lng}, ${lat}])
      .addTo(map);

    function emitPin(pos, isFinal) {
      const payload = JSON.stringify({ type: 'pin', lat: pos.lat, lng: pos.lng, final: Boolean(isFinal) });
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(payload);
      } else if (window.parent) {
        window.parent.postMessage(payload, PARENT_ORIGIN || '*');
      }
    }

    map.on('click', function (e) {
      marker.setLngLat(e.lngLat);
      emitPin(e.lngLat, true);
    });

    marker.on('drag', function () {
      emitPin(marker.getLngLat(), false);
    });

    marker.on('dragend', function () {
      emitPin(marker.getLngLat(), true);
    });

    window.addEventListener('message', function (ev) {
      if (ev.source !== window.parent) return;
      if (PARENT_ORIGIN && ev.origin !== PARENT_ORIGIN) return;
      try {
        const msg = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (msg && msg.type === 'setView' && Number.isFinite(msg.lat) && Number.isFinite(msg.lng)) {
          marker.setLngLat([msg.lng, msg.lat]);
          map.flyTo({ center: [msg.lng, msg.lat], zoom: 15 });
        } else if (msg && msg.type === 'setLayer' && msg.layer) {
          applyLayer(msg.layer);
        }
      } catch {}
    });
  </script>
</body>
</html>`;
}

/**
 * India-scoped address autocomplete (Photon), Lat/Long & Plus Code sync,
 * and a dual-engine (Leaflet / MapLibre) interactive map pinpoint modal.
 */
export function LocationPickerField({
  location,
  latitude,
  longitude,
  onChangeLocation,
  onChangeLatitude,
  onChangeLongitude,
}: LocationPickerFieldProps) {
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searchingAddr, setSearchingAddr] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);

  const [coordMode, setCoordMode] = useState<'latlng' | 'plus'>('latlng');
  const [plusCode, setPlusCode] = useState('');

  // Full Map Modal state
  const [mapOpen, setMapOpen] = useState(false);
  const [mapEngine, setMapEngine] = useState<MapEngine>('leaflet');
  const [mapLayer, setMapLayer] = useState<MapLayer>('street');
  const [mapSearchMode, setMapSearchMode] = useState<'addr' | 'latlng' | 'plus'>('addr');
  const [mapSearchQuery, setMapSearchQuery] = useState('');
  const [mapSuggestions, setMapSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showMapDropdown, setShowMapDropdown] = useState(false);
  const [searchingMap, setSearchingMap] = useState(false);
  const [pendingLat, setPendingLat] = useState<number>(DEFAULT_LAT);
  const [pendingLng, setPendingLng] = useState<number>(DEFAULT_LNG);
  const [pendingAddr, setPendingAddr] = useState<string>('');
  const [initialMapCoords, setInitialMapCoords] = useState({
    lat: DEFAULT_LAT,
    lng: DEFAULT_LNG,
  });

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const webviewRef = useRef<any>(null);
  const NativeWebView = WebView as any;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mapDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinGeocodeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    if (Number.isFinite(latNum) && Number.isFinite(lngNum)) {
      setPlusCode(encodePlusCode(latNum, lngNum));
    }
  }, [latitude, longitude]);

  const handleAddressTextChange = (val: string) => {
    onChangeLocation(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (val.trim().length < 2) {
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setSearchingAddr(true);
      try {
        const res = await searchIndianPlaces(val, 5);
        setSuggestions(res);
        setShowDropdown(res.length > 0);
      } finally {
        setSearchingAddr(false);
      }
    }, 300);
  };

  const handleSelectSuggestion = (item: PlaceSuggestion) => {
    const latNum = Number(parseFloat(item.lat).toFixed(6));
    const lngNum = Number(parseFloat(item.lon).toFixed(6));
    onChangeLocation(item.display_name);
    onChangeLatitude(String(latNum));
    onChangeLongitude(String(lngNum));
    setPlusCode(encodePlusCode(latNum, lngNum));
    setShowDropdown(false);
    setSuggestions([]);
  };

  const handlePlusCodeChange = (val: string) => {
    setPlusCode(val);
    const decoded = decodePlusCode(val);
    if (decoded) {
      onChangeLatitude(String(decoded.lat));
      onChangeLongitude(String(decoded.lng));
    }
  };

  const openMapModal = (mode?: 'addr' | 'latlng' | 'plus') => {
    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    const startLat = Number.isFinite(latNum) ? latNum : DEFAULT_LAT;
    const startLng = Number.isFinite(lngNum) ? lngNum : DEFAULT_LNG;
    setInitialMapCoords({ lat: startLat, lng: startLng });
    setPendingLat(startLat);
    setPendingLng(startLng);
    setPendingAddr(location.trim() || `${startLat.toFixed(5)}, ${startLng.toFixed(5)}`);
    if (mode) setMapSearchMode(mode);
    setMapOpen(true);
  };

  const switchMapEngine = (engine: MapEngine) => {
    setInitialMapCoords({ lat: pendingLat, lng: pendingLng });
    setMapEngine(engine);
  };

  const switchMapLayer = (layer: MapLayer) => {
    setMapLayer(layer);
    const msg = JSON.stringify({ type: 'setLayer', layer });
    if (Platform.OS === 'web') {
      const targetOrigin =
        typeof window !== 'undefined' ? window.location.origin : '*';
      iframeRef.current?.contentWindow?.postMessage(msg, targetOrigin);
    } else {
      webviewRef.current?.postMessage(msg);
    }
  };

  const pushMapView = (lat: number, lng: number) => {
    const msg = JSON.stringify({ type: 'setView', lat, lng });
    if (Platform.OS === 'web') {
      const targetOrigin =
        typeof window !== 'undefined' ? window.location.origin : '*';
      iframeRef.current?.contentWindow?.postMessage(msg, targetOrigin);
    } else {
      webviewRef.current?.postMessage(msg);
    }
  };

  const handleMapPinMessage = async (rawData: string) => {
    try {
      const parsed = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
      if (parsed?.type === 'pin' && Number.isFinite(parsed.lat) && Number.isFinite(parsed.lng)) {
        const lat = Number(parsed.lat.toFixed(6));
        const lng = Number(parsed.lng.toFixed(6));
        setPendingLat(lat);
        setPendingLng(lng);

        if (pinGeocodeRef.current) clearTimeout(pinGeocodeRef.current);
        const resolvePlace = async () => {
          const addr = await reverseGeocode(lat, lng);
          setPendingAddr(addr);
          setMapSearchQuery(addr);
        };

        if (parsed.final) {
          setPendingAddr('Looking up place...');
          await resolvePlace();
        } else {
          setPendingAddr(`${lat}, ${lng} (resolving place...)`);
          pinGeocodeRef.current = setTimeout(resolvePlace, 450);
        }
      }
    } catch {
      // ignore unrelated messages
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || !mapOpen) return;
    const listener = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      if (ev.origin !== window.location.origin) return;
      if (typeof ev.data === 'string') {
        handleMapPinMessage(ev.data);
      }
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [mapOpen]);

  const handleMapSearchInputChange = (val: string) => {
    setMapSearchQuery(val);
    if (mapDebounceRef.current) clearTimeout(mapDebounceRef.current);

    if (mapSearchMode !== 'addr' || val.trim().length < 2) {
      setMapSuggestions([]);
      setShowMapDropdown(false);
      return;
    }

    mapDebounceRef.current = setTimeout(async () => {
      try {
        const res = await searchIndianPlaces(val, 5);
        setMapSuggestions(res);
        setShowMapDropdown(res.length > 0);
      } catch {
        setMapSuggestions([]);
        setShowMapDropdown(false);
      }
    }, 300);
  };

  const handleSelectMapSuggestion = (item: PlaceSuggestion) => {
    const lat = Number(parseFloat(item.lat).toFixed(6));
    const lng = Number(parseFloat(item.lon).toFixed(6));
    setPendingLat(lat);
    setPendingLng(lng);
    setPendingAddr(item.display_name);
    setMapSearchQuery(item.display_name);
    setShowMapDropdown(false);
    setMapSuggestions([]);
    pushMapView(lat, lng);
  };

  const handleMapSearch = async () => {
    const q = mapSearchQuery.trim();
    if (!q) return;
    setShowMapDropdown(false);

    if (mapSearchMode === 'latlng') {
      const parts = q.split(',').map((s) => parseFloat(s.trim()));
      if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
        const [lat, lng] = parts;
        setPendingLat(lat);
        setPendingLng(lng);
        pushMapView(lat, lng);
        const addr = await reverseGeocode(lat, lng);
        setPendingAddr(addr);
      }
      return;
    }

    if (mapSearchMode === 'plus') {
      const decoded = decodePlusCode(q);
      if (decoded) {
        setPendingLat(decoded.lat);
        setPendingLng(decoded.lng);
        pushMapView(decoded.lat, decoded.lng);
        const addr = await reverseGeocode(decoded.lat, decoded.lng);
        setPendingAddr(addr);
      }
      return;
    }

    setSearchingMap(true);
    try {
      const results = await searchIndianPlaces(q, 1);
      if (results.length > 0) {
        const lat = Number(parseFloat(results[0].lat).toFixed(6));
        const lng = Number(parseFloat(results[0].lon).toFixed(6));
        setPendingLat(lat);
        setPendingLng(lng);
        setPendingAddr(results[0].display_name);
        pushMapView(lat, lng);
      }
    } finally {
      setSearchingMap(false);
    }
  };

  const confirmMapPin = () => {
    onChangeLocation(pendingAddr || `${pendingLat}, ${pendingLng}`);
    onChangeLatitude(String(pendingLat));
    onChangeLongitude(String(pendingLng));
    setPlusCode(encodePlusCode(pendingLat, pendingLng));
    setMapOpen(false);
  };

  const parentOrigin =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? window.location.origin
      : '';

  const mapHtml = useMemo(
    () =>
      mapEngine === 'maplibre'
        ? buildMapLibreHtml(
            initialMapCoords.lat,
            initialMapCoords.lng,
            mapLayer,
            parentOrigin
          )
        : buildLeafletHtml(
            initialMapCoords.lat,
            initialMapCoords.lng,
            mapLayer,
            parentOrigin
          ),
    [initialMapCoords, mapEngine, parentOrigin]
  );

  const hasCoords =
    Number.isFinite(parseFloat(latitude)) && Number.isFinite(parseFloat(longitude));

  return (
    <View className="mb-3.5">
      {/* Address Input + Open Map Icon Button */}
      <View className="mb-1.5 flex-row items-center justify-between">
        <Text className="text-xs font-medium uppercase tracking-[1.2px] text-black">
          Land Address
        </Text>
        {searchingAddr && (
          <Text className="text-xs font-normal text-[#2d6a4f]">
            Searching Indian places...
          </Text>
        )}
      </View>

      <View className="flex-row items-center gap-2.5">
        <TextInput
          placeholder="Search Indian address, city, or locality..."
          placeholderTextColor="#8B968E"
          value={location}
          onChangeText={handleAddressTextChange}
          className="flex-1 rounded-xl border border-[#dce3da] bg-white px-4 py-3 text-sm font-bold text-black"
        />
        <Pressable
          onPress={() => openMapModal('addr')}
          className="rounded-xl bg-[#1d4d40] px-4 py-3"
        >
          <Text className="text-sm font-semibold text-white">📍 Open Map</Text>
        </Pressable>
      </View>

      {/* Autocomplete Recommendations */}
      {showDropdown && suggestions.length > 0 && (
        <View className="mt-2 overflow-hidden rounded-xl border border-[#dce3da] bg-white">
          {suggestions.map((item, idx) => {
            const sLat = Number(parseFloat(item.lat).toFixed(6));
            const sLng = Number(parseFloat(item.lon).toFixed(6));
            const sPlus = encodePlusCode(sLat, sLng);
            return (
              <Pressable
                key={`${item.lat}-${item.lon}-${idx}`}
                onPress={() => handleSelectSuggestion(item)}
                className={`px-4 py-3 ${
                  idx > 0 ? 'border-t border-[#f0ece1]' : ''
                }`}
              >
                <Text
                  numberOfLines={1}
                  className="text-sm font-bold text-[#1d4d40]"
                >
                  📍 {item.display_name}
                </Text>
                <Text className="mt-0.5 font-mono text-xs text-[#5C6B62]">
                  {sLat}, {sLng} • Plus Code: {sPlus}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Coordinate Mode Switcher: Lat/Long vs Plus Code */}
      <View className="mt-3.5 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] p-3.5">
        <View className="mb-2.5 flex-row flex-wrap items-center justify-between gap-2">
          <Text className="text-xs font-medium uppercase tracking-[1.2px] text-black">
            Location Coordinates
          </Text>
          <View className="flex-row rounded-lg border border-[#dce3da] bg-white p-0.5">
            <Pressable
              onPress={() => setCoordMode('latlng')}
              className={`rounded-md px-3 py-1.5 ${
                coordMode === 'latlng' ? 'bg-[#1d4d40]' : 'bg-transparent'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  coordMode === 'latlng' ? 'text-white' : 'text-black'
                }`}
              >
                Lat / Long
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setCoordMode('plus')}
              className={`rounded-md px-3 py-1.5 ${
                coordMode === 'plus' ? 'bg-[#1d4d40]' : 'bg-transparent'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  coordMode === 'plus' ? 'text-white' : 'text-black'
                }`}
              >
                Plus Code
              </Text>
            </Pressable>
          </View>
        </View>

        {coordMode === 'latlng' ? (
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Text className="mb-1 text-xs font-medium uppercase text-black">
                Latitude
              </Text>
              <TextInput
                placeholder="e.g. 12.9716"
                placeholderTextColor="#8B968E"
                keyboardType="numeric"
                value={latitude}
                onChangeText={onChangeLatitude}
                className="rounded-lg border border-[#dce3da] bg-white px-3.5 py-2.5 text-sm font-bold text-black"
              />
            </View>
            <View className="flex-1">
              <Text className="mb-1 text-xs font-medium uppercase text-black">
                Longitude
              </Text>
              <TextInput
                placeholder="e.g. 77.5946"
                placeholderTextColor="#8B968E"
                keyboardType="numeric"
                value={longitude}
                onChangeText={onChangeLongitude}
                className="rounded-lg border border-[#dce3da] bg-white px-3.5 py-2.5 text-sm font-bold text-black"
              />
            </View>
          </View>
        ) : (
          <View className="flex-row items-center gap-2.5">
            <TextInput
              placeholder="e.g. 7J4VXHCH+JR"
              placeholderTextColor="#8B968E"
              autoCapitalize="characters"
              value={plusCode}
              onChangeText={handlePlusCodeChange}
              className="flex-1 rounded-lg border border-[#dce3da] bg-white px-3.5 py-2.5 text-sm font-bold text-black"
            />
            <Pressable
              onPress={() => openMapModal('plus')}
              className="rounded-lg border border-[#dce3da] bg-white px-3.5 py-2.5"
            >
              <Text className="text-xs font-semibold text-black">
                📍 Pin on Map
              </Text>
            </Pressable>
          </View>
        )}

        <Text className="mt-2.5 font-mono text-xs font-normal text-black">
          {hasCoords
            ? `✓ Coordinates: ${latitude}, ${longitude}${
                plusCode ? ` • Plus Code: ${plusCode}` : ''
              }`
            : 'Select a recommended address, enter Lat/Long or Plus Code, or tap 📍 Open Map.'}
        </Text>
      </View>

      {/* Full Interactive Map Modal (Leaflet + MapLibre, Street/Satellite/Hybrid) */}
      <Modal
        visible={mapOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMapOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/60 p-3 sm:p-5">
          <View className="h-[88%] max-h-[780px] w-full max-w-5xl overflow-hidden rounded-2xl border border-[#dce3da] bg-white">
            <View className="flex-row flex-wrap items-center justify-between gap-3 bg-[#1d4d40] px-6 py-4">
              <View className="flex-row items-center gap-3.5">
                <View className="h-11 w-11 items-center justify-center rounded-xl border border-[#c6ad78]/40 bg-white/10">
                  <Text className="text-xl">📍</Text>
                </View>
                <View>
                  <Text className="text-xs font-bold uppercase tracking-[2px] text-[#c6ad78]">
                    LAND LOCATION MAP
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="text-2xl font-semibold leading-tight text-white"
                  >
                    Search &amp; Pinpoint Land Location
                  </Text>
                </View>
              </View>

              <View className="flex-row flex-wrap items-center gap-2.5">
                {/* View Layer Switcher: Street / Satellite / Hybrid */}
                <View className="flex-row rounded-xl bg-white/10 p-1">
                  {(
                    [
                      { key: 'street', label: '🗺️ Street' },
                      { key: 'satellite', label: '🛰️ Satellite' },
                      { key: 'hybrid', label: '⊞ Hybrid' },
                    ] as const
                  ).map((v) => (
                    <Pressable
                      key={v.key}
                      onPress={() => switchMapLayer(v.key)}
                      className={`rounded-lg px-3 py-1.5 ${
                        mapLayer === v.key ? 'bg-white' : 'bg-transparent'
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          mapLayer === v.key ? 'text-[#1d4d40]' : 'text-white'
                        }`}
                      >
                        {v.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <View className="flex-row rounded-xl bg-white/10 p-1">
                  <Pressable
                    onPress={() => switchMapEngine('leaflet')}
                    className={`rounded-lg px-3 py-1.5 ${
                      mapEngine === 'leaflet' ? 'bg-[#c6ad78]' : 'bg-transparent'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        mapEngine === 'leaflet' ? 'text-[#1d4d40]' : 'text-white'
                      }`}
                    >
                      Leaflet
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => switchMapEngine('maplibre')}
                    className={`rounded-lg px-3 py-1.5 ${
                      mapEngine === 'maplibre' ? 'bg-[#c6ad78]' : 'bg-transparent'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        mapEngine === 'maplibre' ? 'text-[#1d4d40]' : 'text-white'
                      }`}
                    >
                      MapLibre
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => setMapOpen(false)}
                  className="rounded-xl bg-white/15 px-3.5 py-2"
                >
                  <Text className="text-xs font-bold text-white">✕ Close</Text>
                </Pressable>
              </View>
            </View>

            {/* Search Bar Inside Modal */}
            <View className="gap-2 border-b border-[#e7ebe4] bg-[#f7f8f4] p-4">
              <View className="flex-row flex-wrap items-center gap-2.5">
                <View className="flex-row rounded-xl border border-[#dce3da] bg-white p-1">
                  {(
                    [
                      { key: 'addr', label: 'Place' },
                      { key: 'latlng', label: 'Lat / Long' },
                      { key: 'plus', label: 'Plus Code' },
                    ] as const
                  ).map((m) => (
                    <Pressable
                      key={m.key}
                      onPress={() => setMapSearchMode(m.key)}
                      className={`rounded-lg px-3 py-1.5 ${
                        mapSearchMode === m.key
                          ? 'bg-[#1d4d40]'
                          : 'bg-transparent'
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          mapSearchMode === m.key
                            ? 'text-white'
                            : 'text-[#5c6b62]'
                        }`}
                      >
                        {m.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <TextInput
                  value={mapSearchQuery}
                  onChangeText={handleMapSearchInputChange}
                  placeholder={
                    mapSearchMode === 'latlng'
                      ? 'Enter Lat, Long (e.g. 12.9716, 77.5946)'
                      : mapSearchMode === 'plus'
                        ? 'Enter Plus Code (e.g. 7J4VXHCH+JR)'
                        : 'Search Indian place, city, or pincode...'
                  }
                  placeholderTextColor="#8B968E"
                  className="min-w-[200px] flex-1 rounded-xl border border-[#dce3da] bg-white px-4 py-2.5 text-sm font-bold text-black"
                />
                <Pressable
                  onPress={handleMapSearch}
                  className="rounded-xl bg-[#1d4d40] px-5 py-2.5"
                >
                  {searchingMap ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text className="text-sm font-bold text-white">🔍 Search</Text>
                  )}
                </Pressable>
              </View>

              {showMapDropdown && mapSuggestions.length > 0 && (
                <View className="overflow-hidden rounded-xl border border-[#dce3da] bg-white">
                  {mapSuggestions.map((item, idx) => {
                    const sLat = Number(parseFloat(item.lat).toFixed(5));
                    const sLng = Number(parseFloat(item.lon).toFixed(5));
                    const sPlus = encodePlusCode(sLat, sLng);
                    return (
                      <Pressable
                        key={`${item.lat}-${item.lon}-${idx}`}
                        onPress={() => handleSelectMapSuggestion(item)}
                        className={`px-3.5 py-2.5 ${
                          idx > 0 ? 'border-t border-[#f0ece1]' : ''
                        }`}
                      >
                        <Text
                          numberOfLines={1}
                          className="text-xs font-bold text-[#1d4d40]"
                        >
                          📍 {item.display_name}
                        </Text>
                        <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                          {sLat}, {sLng} • Plus Code: {sPlus}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Map Canvas */}
            <View className="min-h-[380px] w-full flex-1 bg-[#eef2ea]">
              {Platform.OS === 'web' ? (
                <iframe
                  key={mapEngine}
                  ref={iframeRef}
                  srcDoc={mapHtml}
                  title="Pinpoint Land Map"
                  style={{ width: '100%', height: '100%', border: 'none' }}
                />
              ) : (
                <NativeWebView
                  key={mapEngine}
                  ref={webviewRef}
                  source={{ html: mapHtml }}
                  onMessage={(e: any) => handleMapPinMessage(e.nativeEvent.data)}
                  style={{ flex: 1 }}
                  javaScriptEnabled
                />
              )}
            </View>

            {/* Footer Confirm */}
            <View className="flex-row flex-wrap items-center justify-between gap-3 border-t border-[#e7ebe4] bg-[#f7f8f4] px-6 py-4">
              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-sm font-bold text-[#1d4d40]"
                >
                  {pendingAddr || 'Click on the map to pinpoint location'}
                </Text>
                <Text className="mt-0.5 font-mono text-xs text-[#5C6B62]">
                  {pendingLat}, {pendingLng} • Plus Code:{' '}
                  {encodePlusCode(pendingLat, pendingLng)}
                </Text>
              </View>
              <Pressable
                onPress={confirmMapPin}
                className="rounded-xl bg-[#1d4d40] px-5 py-3"
              >
                <Text className="text-sm font-bold text-white">
                  ✓ Confirm Pin Location
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
