import type {
  BasemapStyle,
  MapViewportState,
  PlotOverlayState,
  SearchLocation,
} from '../types/map';
import {
  toLeafletImageBounds,
  toMapLibreImageCoords,
} from './overlayBounds';

export function buildMapLibreHtml(
  initialBasemap: BasemapStyle,
  initialViewport: MapViewportState | null,
  initialMarker: SearchLocation | null,
  initialOverlay: PlotOverlayState | null
): string {
  const viewConfig = initialViewport
    ? `center: [${initialViewport.center[0]}, ${initialViewport.center[1]}], zoom: ${initialViewport.zoom},`
    : `bounds: INDIA_BOUNDS, fitBoundsOptions: { padding: 24 },`;

  const initOverlayPayload =
    initialOverlay && initialOverlay.locked && initialOverlay.bounds
      ? {
          uri: initialOverlay.uri,
          coords: initialOverlay.corners ?? toMapLibreImageCoords(initialOverlay.bounds),
          opacity: initialOverlay.opacity,
        }
      : null;

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link href="https://unpkg.com/maplibre-gl@5.3.0/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/maplibre-gl@5.3.0/dist/maplibre-gl.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const INDIA_BOUNDS = [[68.1, 6.5], [97.4, 35.7]];
    const INITIAL_MARKER = ${JSON.stringify(initialMarker)};
    let pendingOverlay = ${JSON.stringify(initOverlayPayload)};
    let currentOverlayUrl = null;

    const map = new maplibregl.Map({
      container: 'map',
      style: {
        version: 8,
        sources: {
          osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256 },
          esri: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256 }
        },
        layers: [
          { id: 'osm-layer', type: 'raster', source: 'osm', layout: { visibility: '${initialBasemap}' === 'street' ? 'visible' : 'none' } },
          { id: 'esri-layer', type: 'raster', source: 'esri', layout: { visibility: '${initialBasemap}' === 'satellite' ? 'visible' : 'none' } }
        ]
      },
      ${viewConfig}
      maxZoom: 20,
      minZoom: 3
    });

    function syncOverlay(ov) {
      pendingOverlay = ov;
      if (!map.isStyleLoaded()) return;
      if (!ov) {
        if (map.getLayer('plot-overlay-layer')) map.removeLayer('plot-overlay-layer');
        if (map.getSource('plot-overlay')) map.removeSource('plot-overlay');
        currentOverlayUrl = null;
        return;
      }
      const src = map.getSource('plot-overlay');
      if (src && currentOverlayUrl === ov.uri) {
        src.setCoordinates(ov.coords);
        if (map.getLayer('plot-overlay-layer')) {
          map.setPaintProperty('plot-overlay-layer', 'raster-opacity', ov.opacity);
        }
        return;
      }
      if (map.getLayer('plot-overlay-layer')) map.removeLayer('plot-overlay-layer');
      if (map.getSource('plot-overlay')) map.removeSource('plot-overlay');
      map.addSource('plot-overlay', { type: 'image', url: ov.uri, coordinates: ov.coords });
      map.addLayer({ id: 'plot-overlay-layer', type: 'raster', source: 'plot-overlay', paint: { 'raster-opacity': ov.opacity, 'raster-fade-duration': 0 } });
      currentOverlayUrl = ov.uri;
    }

    let activeMarker = null;
    function applyMarker(loc, shouldFly) {
      if (activeMarker) { activeMarker.remove(); activeMarker = null; }
      if (!loc) return;
      activeMarker = new maplibregl.Marker({ color: '#dc2626' })
        .setLngLat([loc.lng, loc.lat])
        .setPopup(new maplibregl.Popup({ offset: 25 }).setText(loc.label))
        .addTo(map);
      if (shouldFly) {
        map.flyTo({ center: [loc.lng, loc.lat], zoom: 16, duration: 700 });
      }
    }
    if (INITIAL_MARKER) applyMarker(INITIAL_MARKER, false);

    function post(payload) {
      window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(payload));
    }

    function emitViewport() {
      const c = map.getCenter();
      post({ type: 'viewport', zoom: Number(map.getZoom().toFixed(2)), center: [Number(c.lng.toFixed(5)), Number(c.lat.toFixed(5))] });
    }

    map.on('load', () => {
      if (pendingOverlay) syncOverlay(pendingOverlay);
      emitViewport();
    });
    map.on('zoomend', emitViewport);
    map.on('moveend', emitViewport);

    window.handleNativeCmd = function(cmd) {
      if (cmd.type === 'zoomIn') map.zoomIn({ duration: 250 });
      else if (cmd.type === 'zoomOut') map.zoomOut({ duration: 250 });
      else if (cmd.type === 'resetView') map.fitBounds(INDIA_BOUNDS, { padding: 24, duration: 500 });
      else if (cmd.type === 'focusBounds') map.fitBounds([[cmd.bounds.west, cmd.bounds.south], [cmd.bounds.east, cmd.bounds.north]], { padding: 48, duration: 500 });
      else if (cmd.type === 'setMarker') applyMarker(cmd.marker, true);
      else if (cmd.type === 'setOverlay') syncOverlay(cmd.overlay);
      else if (cmd.type === 'basemap' && map.isStyleLoaded()) {
        map.setLayoutProperty('osm-layer', 'visibility', cmd.basemap === 'street' ? 'visible' : 'none');
        map.setLayoutProperty('esri-layer', 'visibility', cmd.basemap === 'satellite' ? 'visible' : 'none');
      }
    };
  </script>
</body>
</html>`;
}

export function buildLeafletHtml(
  initialBasemap: BasemapStyle,
  initialViewport: MapViewportState | null,
  initialMarker: SearchLocation | null,
  initialOverlay: PlotOverlayState | null
): string {
  const initViewJs = initialViewport
    ? `map.setView([${initialViewport.center[1]}, ${initialViewport.center[0]}], ${initialViewport.zoom});`
    : `map.fitBounds(INDIA_BOUNDS, { padding: [24, 24] });`;

  const initOverlayPayload =
    initialOverlay && initialOverlay.locked && initialOverlay.bounds
      ? {
          uri: initialOverlay.uri,
          bounds: toLeafletImageBounds(initialOverlay.bounds),
          opacity: initialOverlay.opacity,
        }
      : null;

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; }
    .custom-pin-marker { background: transparent; border: none; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const INDIA_BOUNDS = [[6.5, 68.1], [35.7, 97.4]];
    const INITIAL_MARKER = ${JSON.stringify(initialMarker)};
    const INITIAL_OVERLAY = ${JSON.stringify(initOverlayPayload)};

    const map = L.map('map', { zoomControl: false, maxZoom: 20, minZoom: 3 });
    ${initViewJs}
    const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 20 });
    const esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20 });
    ('${initialBasemap}' === 'street' ? osm : esri).addTo(map);

    let overlayLayer = null;
    let currentOverlayUrl = null;
    function syncOverlay(ov) {
      if (!ov) {
        if (overlayLayer) { overlayLayer.remove(); overlayLayer = null; }
        currentOverlayUrl = null;
        return;
      }
      if (overlayLayer && currentOverlayUrl === ov.uri) {
        overlayLayer.setBounds(ov.bounds);
        overlayLayer.setOpacity(ov.opacity);
        return;
      }
      if (overlayLayer) overlayLayer.remove();
      overlayLayer = L.imageOverlay(ov.uri, ov.bounds, { opacity: ov.opacity, interactive: false }).addTo(map);
      currentOverlayUrl = ov.uri;
    }
    if (INITIAL_OVERLAY) syncOverlay(INITIAL_OVERLAY);

    const pinIcon = L.divIcon({
      className: 'custom-pin-marker',
      html: '<svg width="30" height="40" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg"><path d="M15 0C6.716 0 0 6.716 0 15c0 10.5 15 25 15 25s15-14.5 15-25C30 6.716 23.284 0 15 0z" fill="#dc2626" stroke="#ffffff" stroke-width="2"/><circle cx="15" cy="15" r="5" fill="#ffffff"/></svg>',
      iconSize: [30, 40],
      iconAnchor: [15, 40],
      popupAnchor: [0, -36]
    });

    let activeMarker = null;
    function applyMarker(loc, shouldFly) {
      if (activeMarker) { activeMarker.remove(); activeMarker = null; }
      if (!loc) return;
      activeMarker = L.marker([loc.lat, loc.lng], { icon: pinIcon }).bindPopup(loc.label).addTo(map);
      if (shouldFly) {
        map.flyTo([loc.lat, loc.lng], 16, { duration: 0.7 });
      }
    }
    if (INITIAL_MARKER) applyMarker(INITIAL_MARKER, false);

    function post(payload) {
      window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(payload));
    }
    function emitViewport() {
      const c = map.getCenter();
      post({ type: 'viewport', zoom: Number(map.getZoom().toFixed(2)), center: [Number(c.lng.toFixed(5)), Number(c.lat.toFixed(5))] });
    }

    map.on('zoomend moveend', emitViewport);
    emitViewport();

    window.handleNativeCmd = function(cmd) {
      if (cmd.type === 'zoomIn') map.zoomIn();
      else if (cmd.type === 'zoomOut') map.zoomOut();
      else if (cmd.type === 'resetView') map.fitBounds(INDIA_BOUNDS, { padding: [24, 24] });
      else if (cmd.type === 'focusBounds') map.fitBounds([[cmd.bounds.south, cmd.bounds.west], [cmd.bounds.north, cmd.bounds.east]], { padding: [48, 48] });
      else if (cmd.type === 'setMarker') applyMarker(cmd.marker, true);
      else if (cmd.type === 'setOverlay') syncOverlay(cmd.overlay);
      else if (cmd.type === 'basemap') {
        if (cmd.basemap === 'street') { map.removeLayer(esri); osm.addTo(map); }
        else { map.removeLayer(osm); esri.addTo(map); }
      }
    };
  </script>
</body>
</html>`;
}
