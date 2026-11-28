export type AppTab = 'map' | 'plot';
export type MapEngine = 'maplibre' | 'leaflet';
export type BasemapStyle = 'street' | 'satellite';
export type PlotStatus = 'available' | 'reserved' | 'sold';

export interface NormPoint {
  x: number; // 0..1
  y: number; // 0..1
}

export interface DetectedPlot {
  id: string;
  plotNumber: string;
  status: PlotStatus;
  priceInr?: number;
  points: NormPoint[]; // normalized to the trimmed layout image [0..1]
  confirmed?: boolean;
  needsTag?: boolean;
}

export interface MapViewportState {
  zoom: number;
  center: [number, number]; // [lng, lat]
}

export interface SearchLocation {
  label: string;
  lat: number;
  lng: number;
}

export interface GeoBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export type FourCorners = [
  [number, number],
  [number, number],
  [number, number],
  [number, number],
];

export interface MapControlsHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetView: () => void;
  focusBounds?: (bounds: GeoBounds) => void;
  captureCenterOverlay?: (
    widthFraction: number,
    aspect: number,
    rotationDeg: number
  ) => { bounds: GeoBounds; corners: FourCorners } | null;
}

export interface UploadedPlot {
  id: string;
  title: string;
  uri: string;
  width?: number;
  height?: number;
  uploadedAt: string;
  plots?: DetectedPlot[];
}

export interface PlotOverlayState {
  plotId: string;
  title: string;
  uri: string;
  width?: number;
  height?: number;
  opacity: number; // 0 to 1
  screenScale: number; // fraction of map container while aligning
  rotationDeg: number; // clockwise degrees
  locked: boolean;
  bounds?: GeoBounds; // unrotated bounds (used for focus & Leaflet svgOverlay)
  corners?: FourCorners; // rotated [TL, TR, BR, BL] in [lng, lat] for MapLibre
  plots?: DetectedPlot[];
}
