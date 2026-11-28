# Map & Layout Overlay Feature Documentation

## Overview

The **Map & Layout Overlay** system enables users to search Indian locations, switch between two open-source mapping engines, and take an uploaded site/development plan image through a multi-stage preparation pipeline—trimming margins, extracting individual plot boundaries, tagging plot numbers, and geo-referencing the rotated layout onto the live map.

---

## 1. Mapping Engines & Architecture

The map module is built on a cross-platform adapter pattern (`*.web.tsx` for browser via `react-native-web`, `*.native.tsx` for iOS/Android via `react-native-webview` with a `postMessage` command bridge) and supports two free, API-key-free map engines:

| Engine | Web Implementation | Rendering & Behavior |
|---|---|---|
| **MapLibre GL** | `maplibre-gl` (with static worker served from `/public/maplibre-gl-worker.mjs`) | WebGL GPU-accelerated rendering, continuous fractional zoom, native 4-corner rotated `image` sources, and GPU GeoJSON `fill`/`line` layers. |
| **Leaflet** | `leaflet` | DOM/SVG/Canvas rendering, stepped zoom levels, `L.imageOverlay` (unrotated) and `L.svgOverlay` (rotated SVG `<image>`), and `L.geoJSON` vector layers. |

### Basemaps
Both engines share the same free raster tile sources and support live toggling without losing map position:
- **Street**: OpenStreetMap (`tile.openstreetmap.org`)
- **Satellite**: Esri World Imagery (`server.arcgisonline.com`)

### State Continuity
Switching between **MapLibre ↔ Leaflet**, **Street ↔ Satellite**, or **Map ↔ Layouts** tabs preserves:
- Current viewport (`zoom` and `center` `[lng, lat]`)
- Active search pinpoint marker
- Active layout overlay (including align-mode settings or fixed geographic bounds/corners)

---

## 2. Map Capabilities

### Navigation & Telemetry
- **Programmatic Controls**: `zoomIn()`, `zoomOut()`, and `resetView()` (fits India's geographic bounds `[68.1, 6.5]` to `[97.4, 35.7]`), plus `focusBounds()` to frame a fixed layout.
- **Live Telemetry**: Reads `map.getZoom()` and `map.getCenter()` on `zoomend` and `moveend` events, alongside a metric scale bar.

### India-Scoped Search & Pinpoint Markers
The search bar (`PlaceSearchBar`) supports three input types and automatically flies the map (`map.flyTo`) to the resolved location with a persistent pinpoint marker:
1. **Place / Address Autocomplete**: Debounced (`350ms`) queries to **Photon** (`photon.komoot.io/api`), scoped to India's bounding box and biased toward the current map center. Supports states, districts, cities, towns, localities, and major roads.
2. **DMS & Decimal Coordinates**: Direct parsing of Degrees-Minutes-Seconds (e.g., `13°16'00.2"N 77°40'21.3"E`) and decimal `lat, lng` pairs.
3. **Google Plus Codes**: Full and shortened Open Location Codes decoded via `open-location-code` (e.g., `7M8F+M2P Lakshmipura, Karnataka`, where the locality is geocoded first as a reference point for `recoverNearest()`).

### Interactive Plot Overlays on the Map
Once a layout is fixed onto the map, any plots associated with that layout are projected from normalized image coordinates `[0..1, 0..1]` onto the map's 4 rotated `[lng, lat]` corners via bilinear interpolation (`plotsToGeoJson`) and rendered as clickable GeoJSON polygons. Selecting a plot opens an on-map detail card displaying its Plot Number, Status, Layout Name, and Plot ID.

---

## 3. Pre-Map Layout Processing Pipeline

Before a layout image is placed onto the map, it passes through four structured stages:

```
Upload & Inspect ──▶ Stage 1: Outline Trim ──▶ Stage 2: Plot Detection & Tagging ──▶ Stage 3: Map Alignment & Fixing
```

### Upload & Interactive Inspection
- Images are selected via `expo-image-picker` and stored in the Layouts gallery.
- Selecting any layout opens an inline full-screen viewer powered by Leaflet's `L.CRS.Simple` and `L.imageOverlay`, allowing scroll/pinch zoom and drag-to-pan inspection.

### Stage 1: Automatic Outline Trimming (`PlotTrimEditor`)
Brochure images typically contain surrounding margins, titles, legends, and compasses that should not appear on the map.
1. **Edge Background Flood-Fill (`autoDetectOuterOutline`)**: Samples corner pixels to estimate the background color, flood-fills inward from all four image edges, and identifies the largest connected foreground component (ignoring disconnected legends, titles, and compass icons).
2. **Contour Extraction & Simplification**: Traces the outer perimeter using Moore-Neighbor boundary tracing (with Jacob's stopping criterion and a convex-hull fallback) and simplifies it via Douglas-Peucker into draggable corner vertices.
3. **Manual Adjustment**: Users can drag any vertex, click an edge to insert a point, remove points, or re-run auto-detection.
4. **Transparent Clipping (`clipImageToPolygon`)**: Clips the full-resolution image to the final polygon on an offscreen `<canvas>`, rendering everything outside transparent and cropping tightly to the bounding box.

### Stage 2: Plot Detection, Review & Tagging (`LayoutPlotsDetector`)
1. **Full-Image Scan (`autoDetectPlotPolygons`)**: Builds a binary wall mask (transparent pixels or pixels darker than `borderThreshold`) at up to `1600px` resolution and runs BFS flood-fill to extract enclosed plot-sized polygons sorted top-to-bottom, left-to-right.
2. **Region Box Scan (`detectPlotsInBox`)**: Users can drag a selection rectangle over a specific block of plots to scan that region at **100% native image resolution** without downscaling.
3. **Single-Click Magic Wand (`magicWandPlotAt`)**: Clicking inside an individual missed plot runs a localized flood-fill from that pixel to extract its polygon.
4. **Two-Tier Confirmation & Deduplication**:
   - Newly detected plots appear at the top of the right-side panel as **Unsaved** (amber highlight, dashed amber outline on the canvas).
   - Confirming individual plots or **Confirm All** moves them to **Saved**; subsequent scans at different `Border` thresholds refresh only **Unsaved** drafts and skip candidates overlapping already-saved plots (`isPlotOverlapping`).
   - Bulk checkboxes (**Select All / Deselect All**, **Save Sel**, **Delete (N)**) allow fast cleanup, and clicking any list row highlights its polygon on the layout.
5. **Client-Side Number Detection (`ocrPlotNumbers`)**: Uses `tesseract.js` in the browser (zero server RAM) with a digits-only whitelist (`0123456789*`), `4.5×` upscaling, contrast-stretched grayscale, and a `20px` white border. Crops that fail confidence/digit checks are flagged **`Needs Tag`** for manual entry.

### Stage 3: Map Alignment & Geo-Referencing
1. **Align Mode**: The trimmed layout floats centered over the map with `pointerEvents="none"`, allowing the user to search, pan, and zoom the map underneath while adjusting **Size**, **Opacity**, and **Rotation (`5°` steps)**.
2. **Fix Layout on Map**: Calls `map.unproject()` (MapLibre) or `map.containerPointToLatLng()` (Leaflet) on the 4 rotated screen corners (`rotateScreenPoint`) to lock the layout and all its detected plot polygons onto exact geographic coordinates.

---

## 4. Known Limitations

- **Plot Boundary Detection Is Not Yet Fully Reliable**:
  - Auto-detection relies on pixel brightness thresholding and closed dark borders. On low-resolution or heavily compressed images (such as WhatsApp-forwarded brochures), thin 1px borders between plots can blur or break, causing the flood-fill to leak across adjacent plots and miss them.
  - Conversely, dark trees, shadows, or labels inside plots/amenities can be misidentified as borders or false-positive regions, requiring manual `Border` threshold tuning, `Detect in Box`, `Magic Wand`, or bulk deletion.
- **Plot Number Detection (OCR) Is Not Yet Reliable**:
  - Client-side `tesseract.js` struggles with very small (~7–12 px tall) JPEG-compressed digits inside dense layout boxes, frequently returning low-confidence or incorrect readings and falling back to `Needs Tag`. Manual tagging/verification in the right-side list is currently required for accurate plot numbering.
