export interface CropRect {
  x: number; // 0..100 (%)
  y: number; // 0..100 (%)
  w: number; // 0..100 (%)
  h: number; // 0..100 (%)
}

export interface PixelBuffer {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface DetectedPlot {
  id: number;
  label: string;
  polygon: [number, number][]; // Normalized [[x%, y%], ...] in 0..100
  centroid: [number, number]; // Normalized [x%, y%] in 0..100
  areaPx: number;
}

export interface DetectionResult {
  plots: DetectedPlot[];
  tiltDeg: number;
  runtimeMs: number;
  imageSize: { width: number; height: number };
}

export interface CleanBlueprintOptions {
  connectPasses?: number; // Default: 2
  minDashPx?: number; // Default: 9
  removeText?: boolean; // Default: true
  maxDim?: number; // Default: 1000
}

export interface DetectPlotsOptions {
  removeText?: boolean; // Default: true
  dashSealPx?: number; // Default: 5
  maxDim?: number; // Default: 1000
  sortMode?: 'col' | 'row' | 'bottom_up'; // Default: 'col' (Column-by-Column)
}
