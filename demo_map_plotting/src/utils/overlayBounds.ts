import type { FeatureCollection, Polygon } from 'geojson';
import type {
  DetectedPlot,
  FourCorners,
  GeoBounds,
  NormPoint,
  PlotStatus,
} from '../types/map';

export const PLOT_STATUS_COLORS: Record<PlotStatus, string> = {
  available: '#16a34a',
  reserved: '#d97706',
  sold: '#dc2626',
};

/**
 * Computes the centered overlay box size in pixels inside a container of (cw, ch),
 * preserving the image aspect ratio. Shared between the floating aligner and map unprojection.
 */
export function computeOverlayBoxSize(
  cw: number,
  ch: number,
  widthFraction: number,
  aspect: number
): { boxW: number; boxH: number; left: number; top: number } {
  const maxW = cw * widthFraction;
  const maxH = ch * widthFraction;
  let boxW = maxW;
  let boxH = boxW * aspect;
  if (boxH > maxH) {
    boxH = maxH;
    boxW = boxH / aspect;
  }
  return {
    boxW,
    boxH,
    left: (cw - boxW) / 2,
    top: (ch - boxH) / 2,
  };
}

/**
 * Rotates a 2D screen point (px, py) around (cx, cy) by `deg` degrees clockwise.
 */
export function rotateScreenPoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  deg: number
): [number, number] {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

/**
 * Bilinearly maps a normalized [0..1, 0..1] point inside the layout image
 * into [lng, lat] using the 4 fixed corners [TL, TR, BR, BL].
 */
export function normPointToLngLat(
  pt: NormPoint,
  corners: FourCorners
): [number, number] {
  const [tl, tr, br, bl] = corners;
  const u = pt.x;
  const v = pt.y;
  const lng =
    (1 - u) * (1 - v) * tl[0] +
    u * (1 - v) * tr[0] +
    u * v * br[0] +
    (1 - u) * v * bl[0];
  const lat =
    (1 - u) * (1 - v) * tl[1] +
    u * (1 - v) * tr[1] +
    u * v * br[1] +
    (1 - u) * v * bl[1];
  return [lng, lat];
}

/**
 * Converts all detected plots from normalized image space into a GeoJSON FeatureCollection.
 */
export function plotsToGeoJson(
  plots: DetectedPlot[],
  corners: FourCorners
): FeatureCollection<Polygon, { id: string; plotNumber: string; status: PlotStatus; priceInr?: number }> {
  return {
    type: 'FeatureCollection',
    features: plots.map((plot) => {
      const ring = plot.points.map((pt) => normPointToLngLat(pt, corners));
      if (ring.length > 0) ring.push(ring[0]);
      return {
        type: 'Feature',
        properties: {
          id: plot.id,
          plotNumber: plot.plotNumber,
          status: plot.status,
          priceInr: plot.priceInr,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      };
    }),
  };
}

/**
 * MapLibre ImageSource requires 4 corners: [topLeft, topRight, bottomRight, bottomLeft] in [lng, lat].
 */
export function toMapLibreImageCoords(bounds: GeoBounds): FourCorners {
  return [
    [bounds.west, bounds.north],
    [bounds.east, bounds.north],
    [bounds.east, bounds.south],
    [bounds.west, bounds.south],
  ];
}

/**
 * Leaflet ImageOverlay requires [[south, west], [north, east]].
 */
export function toLeafletImageBounds(
  bounds: GeoBounds
): [[number, number], [number, number]] {
  return [
    [bounds.south, bounds.west],
    [bounds.north, bounds.east],
  ];
}
