import type { DetectedPlot, NormPoint } from '../types/map';
import { logInfo } from './logger';

function perpendicularDist(p: NormPoint, a: NormPoint, b: NormPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function simplifyPolygon(pts: NormPoint[], epsilon: number): NormPoint[] {
  if (pts.length <= 4) return pts;
  let maxDist = 0;
  let index = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpendicularDist(pts[i], pts[0], pts[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = simplifyPolygon(pts.slice(0, index + 1), epsilon);
    const right = simplifyPolygon(pts.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0], pts[end]];
}

/**
 * Moore-Neighbor contour tracing with Jacob's stopping criterion.
 */
function traceMaskBoundary(
  mask: Uint8Array,
  w: number,
  h: number,
  startX: number,
  startY: number
): NormPoint[] {
  // 8-connected clockwise neighbors starting from West (-1, 0)
  const dx = [-1, -1, 0, 1, 1, 1, 0, -1];
  const dy = [0, -1, -1, -1, 0, 1, 1, 1];

  const boundary: NormPoint[] = [];
  let cx = startX;
  let cy = startY;
  let dir = 0; // entered from West
  let initialDir = -1;
  const maxSteps = w * h * 2;
  let steps = 0;

  while (steps < maxSteps) {
    boundary.push({ x: (cx + 0.5) / w, y: (cy + 0.5) / h });
    let found = false;
    const startDir = (dir + 5) % 8;
    for (let i = 0; i < 8; i++) {
      const nd = (startDir + i) % 8;
      const nx = cx + dx[nd];
      const ny = cy + dy[nd];
      if (nx >= 0 && nx < w && ny >= 0 && ny < h && mask[ny * w + nx] === 1) {
        if (initialDir === -1) {
          initialDir = nd;
        } else if (
          steps > 2 &&
          cx === startX &&
          cy === startY &&
          nd === initialDir
        ) {
          return boundary;
        }
        cx = nx;
        cy = ny;
        dir = nd;
        found = true;
        break;
      }
    }
    if (!found) break;
    steps++;
  }

  return boundary;
}

function convexHullNorm(pixels: number[], w: number, h: number): NormPoint[] {
  const pts: NormPoint[] = pixels.map((p) => {
    const x = p % w;
    const y = (p - x) / w;
    return { x: (x + 0.5) / w, y: (y + 0.5) / h };
  });
  pts.sort((a, b) => (a.x !== b.x ? a.x - b.x : a.y - b.y));
  const cross = (o: NormPoint, a: NormPoint, b: NormPoint) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const lower: NormPoint[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: NormPoint[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/**
 * Auto-detects the outer boundary of the largest layout region in an image
 * by flood-filling the edge background color and tracing the main foreground contour.
 */
export function autoDetectOuterOutline(img: HTMLImageElement): NormPoint[] {
  const maxDim = 480;
  const iw = img.naturalWidth || 800;
  const ih = img.naturalHeight || 800;
  const scale = Math.min(1, maxDim / Math.max(iw, ih));
  const w = Math.max(20, Math.round(iw * scale));
  const h = Math.max(20, Math.round(ih * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  // Sample corners to estimate background color
  const samples = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const idx of samples) {
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
  }
  bgR /= samples.length;
  bgG /= samples.length;
  bgB /= samples.length;

  const isBgColor = (pos: number) => {
    const i = pos * 4;
    if (data[i + 3] < 64) return true;
    const dr = data[i] - bgR;
    const dg = data[i + 1] - bgG;
    const db = data[i + 2] - bgB;
    return dr * dr + dg * dg + db * db < 42 * 42;
  };

  // Flood-fill background from all 4 edges
  const visitedBg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const pushIfBg = (x: number, y: number) => {
    const pos = y * w + x;
    if (!visitedBg[pos] && isBgColor(pos)) {
      visitedBg[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const x = pos % w;
    const y = (pos - x) / w;
    if (x > 0) pushIfBg(x - 1, y);
    if (x < w - 1) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y < h - 1) pushIfBg(x, y + 1);
  }

  // Find largest foreground connected component (ignores legend/title/compass)
  const compVisited = new Uint8Array(w * h);
  let bestCount = 0;
  let bestPixels: number[] = [];

  for (let p = 0; p < w * h; p++) {
    if (visitedBg[p] || compVisited[p]) continue;
    let qh = 0;
    let qt = 0;
    compVisited[p] = 1;
    queue[qt++] = p;
    const pixels: number[] = [];

    while (qh < qt) {
      const cur = queue[qh++];
      pixels.push(cur);
      const x = cur % w;
      const y = (cur - x) / w;
      const neighbors = [
        x > 0 ? cur - 1 : -1,
        x < w - 1 ? cur + 1 : -1,
        y > 0 ? cur - w : -1,
        y < h - 1 ? cur + w : -1,
      ];
      for (const n of neighbors) {
        if (n >= 0 && !visitedBg[n] && !compVisited[n]) {
          compVisited[n] = 1;
          queue[qt++] = n;
        }
      }
    }

    if (pixels.length > bestCount) {
      bestCount = pixels.length;
      bestPixels = pixels;
    }
  }

  if (bestPixels.length < 50) {
    return [
      { x: 0.05, y: 0.05 },
      { x: 0.95, y: 0.05 },
      { x: 0.95, y: 0.95 },
      { x: 0.05, y: 0.95 },
    ];
  }

  const fgMask = new Uint8Array(w * h);
  let startPos = bestPixels[0];
  for (const p of bestPixels) {
    fgMask[p] = 1;
    if (p < startPos) startPos = p; // top-most, left-most pixel
  }

  const startX = startPos % w;
  const startY = (startPos - startX) / w;
  const raw = traceMaskBoundary(fgMask, w, h, startX, startY);
  const simplified = simplifyPolygon(raw, 0.008);

  const spanX =
    Math.max(...simplified.map((p) => p.x)) - Math.min(...simplified.map((p) => p.x));
  const spanY =
    Math.max(...simplified.map((p) => p.y)) - Math.min(...simplified.map((p) => p.y));
  logInfo('AutoTrim', `working=${w}x${h}, fgPixels=${bestCount}, rawPts=${raw.length}, simplifiedPts=${simplified.length}, span=(${spanX.toFixed(2)}, ${spanY.toFixed(2)})`);
  if (simplified.length >= 4 && spanX > 0.15 && spanY > 0.15) {
    return simplified;
  }
  const hull = simplifyPolygon(convexHullNorm(bestPixels, w, h), 0.008);
  logInfo('AutoTrim', `Using convex hull fallback pts=${hull.length}`);
  return hull;
}

/**
 * Clips and crops an image to the given normalized polygon, making the outside transparent.
 */
export function clipImageToPolygon(
  img: HTMLImageElement,
  points: NormPoint[]
): { uri: string; width: number; height: number } | null {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  if (!iw || !ih || points.length < 3) return null;

  const pxPts = points.map((p) => ({ x: p.x * iw, y: p.y * ih }));
  const minX = Math.max(0, Math.floor(Math.min(...pxPts.map((p) => p.x))));
  const minY = Math.max(0, Math.floor(Math.min(...pxPts.map((p) => p.y))));
  const maxX = Math.min(iw, Math.ceil(Math.max(...pxPts.map((p) => p.x))));
  const maxY = Math.min(ih, Math.ceil(Math.max(...pxPts.map((p) => p.y))));
  const cropW = Math.max(1, maxX - minX);
  const cropH = Math.max(1, maxY - minY);

  const canvas = document.createElement('canvas');
  canvas.width = cropW;
  canvas.height = cropH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.beginPath();
  pxPts.forEach((p, i) => {
    const cx = p.x - minX;
    const cy = p.y - minY;
    if (i === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  });
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(img, -minX, -minY, iw, ih);

  return {
    uri: canvas.toDataURL('image/png'),
    width: cropW,
    height: cropH,
  };
}

function buildPlotWallMaskFromCanvas(
  canvas: HTMLCanvasElement,
  borderThreshold: number
): { wall: Uint8Array; w: number; h: number } {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  const wall = new Uint8Array(w * h);
  if (!ctx) return { wall, w, h };

  const { data } = ctx.getImageData(0, 0, w, h);

  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (data[i + 3] < 128) {
      wall[p] = 1;
      continue;
    }
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    if (lum < borderThreshold) {
      wall[p] = 1;
    }
  }
  return { wall, w, h };
}

function buildPlotWallMask(
  img: HTMLImageElement,
  borderThreshold: number
): { wall: Uint8Array; w: number; h: number } {
  const maxDim = 1600;
  const iw = img.naturalWidth || 1200;
  const ih = img.naturalHeight || 1200;
  const scale = Math.min(1, maxDim / Math.max(iw, ih));
  const w = Math.max(20, Math.round(iw * scale));
  const h = Math.max(20, Math.round(ih * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.drawImage(img, 0, 0, w, h);
  return buildPlotWallMaskFromCanvas(canvas, borderThreshold);
}

function extractRegionsFromWallMask(
  wall: Uint8Array,
  w: number,
  h: number,
  minArea: number,
  maxArea: number
): { cx: number; cy: number; points: NormPoint[] }[] {
  const totalPixels = w * h;
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  const rawRegions: { cx: number; cy: number; points: NormPoint[] }[] = [];

  for (let p = 0; p < totalPixels; p++) {
    if (wall[p] || visited[p]) continue;
    let qh = 0;
    let qt = 0;
    visited[p] = 1;
    queue[qt++] = p;

    let touchesEdge = false;
    let sumX = 0;
    let sumY = 0;
    const pixels: number[] = [];

    while (qh < qt) {
      const cur = queue[qh++];
      pixels.push(cur);
      const x = cur % w;
      const y = (cur - x) / w;
      sumX += x;
      sumY += y;
      if (x === 0 || x === w - 1 || y === 0 || y === h - 1) touchesEdge = true;

      if (x > 0 && !wall[cur - 1] && !visited[cur - 1]) {
        visited[cur - 1] = 1;
        queue[qt++] = cur - 1;
      }
      if (x < w - 1 && !wall[cur + 1] && !visited[cur + 1]) {
        visited[cur + 1] = 1;
        queue[qt++] = cur + 1;
      }
      if (y > 0 && !wall[cur - w] && !visited[cur - w]) {
        visited[cur - w] = 1;
        queue[qt++] = cur - w;
      }
      if (y < h - 1 && !wall[cur + w] && !visited[cur + w]) {
        visited[cur + w] = 1;
        queue[qt++] = cur + w;
      }
    }

    if (touchesEdge || pixels.length < minArea || pixels.length > maxArea) {
      continue;
    }

    const mask = new Uint8Array(totalPixels);
    let startPos = pixels[0];
    for (const px of pixels) {
      mask[px] = 1;
      if (px < startPos) startPos = px;
    }

    const sx = startPos % w;
    const sy = (startPos - sx) / w;
    const boundary = traceMaskBoundary(mask, w, h, sx, sy);
    const simplified = simplifyPolygon(boundary, 0.004);
    if (simplified.length >= 3) {
      rawRegions.push({
        cx: sumX / pixels.length / w,
        cy: sumY / pixels.length / h,
        points: simplified,
      });
    }
  }

  rawRegions.sort((a, b) => {
    const rowDiff = Math.round(a.cy * 25) - Math.round(b.cy * 25);
    return rowDiff !== 0 ? rowDiff : a.cx - b.cx;
  });

  return rawRegions;
}

/**
 * Auto-detects all enclosed plot boxes inside a trimmed layout image.
 */
export function autoDetectPlotPolygons(
  img: HTMLImageElement,
  borderThreshold = 185
): DetectedPlot[] {
  const { wall, w, h } = buildPlotWallMask(img, borderThreshold);
  const totalPixels = w * h;
  const minArea = Math.max(40, Math.round(totalPixels * 0.0004));
  const maxArea = Math.round(totalPixels * 0.05);
  const regions = extractRegionsFromWallMask(wall, w, h, minArea, maxArea);
  logInfo('PlotDetect', `Full scan ${w}x${h}, threshold=${borderThreshold}, detected=${regions.length}`);

  const stamp = Date.now();
  return regions.map((r, idx) => ({
    id: `plot-${stamp}-${idx}`,
    plotNumber: `P-${idx + 1}`,
    status: 'available',
    points: r.points,
    confirmed: false,
  }));
}

/**
 * Detects plots inside a user-dragged selection box at 100% native image resolution.
 */
export function detectPlotsInBox(
  img: HTMLImageElement,
  box: { x1: number; y1: number; x2: number; y2: number },
  borderThreshold = 185
): DetectedPlot[] {
  const iw = img.naturalWidth || 1000;
  const ih = img.naturalHeight || 1000;
  const minX = Math.max(0, Math.floor(Math.min(box.x1, box.x2) * iw));
  const minY = Math.max(0, Math.floor(Math.min(box.y1, box.y2) * ih));
  const maxX = Math.min(iw, Math.ceil(Math.max(box.x1, box.x2) * iw));
  const maxY = Math.min(ih, Math.ceil(Math.max(box.y1, box.y2) * ih));
  const cw = maxX - minX;
  const ch = maxY - minY;
  if (cw < 16 || ch < 16) return [];

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(img, minX, minY, cw, ch, 0, 0, cw, ch);

  const { wall } = buildPlotWallMaskFromCanvas(canvas, borderThreshold);
  const totalPixels = cw * ch;
  const minArea = Math.max(30, Math.round(totalPixels * 0.003));
  const maxArea = Math.round(totalPixels * 0.65);
  const regions = extractRegionsFromWallMask(wall, cw, ch, minArea, maxArea);
  logInfo('DetectInBox', `Crop ${cw}x${ch}, threshold=${borderThreshold}, detected=${regions.length}`);

  const stamp = Date.now();
  return regions.map((r, idx) => ({
    id: `box-${stamp}-${idx}`,
    plotNumber: `P-${idx + 1}`,
    status: 'available',
    confirmed: false,
    points: r.points.map((p) => ({
      x: (minX + p.x * cw) / iw,
      y: (minY + p.y * ch) / ih,
    })),
  }));
}

/**
 * Checks if a candidate plot overlaps significantly with any existing plot.
 */
export function isPlotOverlapping(
  candidate: DetectedPlot,
  existing: DetectedPlot[]
): boolean {
  const cx =
    candidate.points.reduce((s, p) => s + p.x, 0) / candidate.points.length;
  const cy =
    candidate.points.reduce((s, p) => s + p.y, 0) / candidate.points.length;

  return existing.some((ex) => {
    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    for (const p of ex.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return cx >= minX && cx <= maxX && cy >= minY && cy <= maxY;
  });
}

/**
 * Runs client-side Tesseract OCR on each plot box to read printed plot numbers.
 * Plots with no readable number are marked `needsTag: true`.
 */
export async function ocrPlotNumbers(
  img: HTMLImageElement,
  plots: DetectedPlot[],
  onProgress?: (done: number, total: number) => void
): Promise<DetectedPlot[]> {
  if (plots.length === 0) return plots;

  const { createWorker, PSM } = await import('tesseract.js');
  const worker = await createWorker('eng');
  await worker.setParameters({
    tessedit_char_whitelist: '0123456789*',
    tessedit_pageseg_mode: PSM.SINGLE_WORD,
  });

  const iw = img.naturalWidth || 1000;
  const ih = img.naturalHeight || 1000;
  const results: DetectedPlot[] = [];

  try {
    for (let i = 0; i < plots.length; i++) {
      const plot = plots[i];
      const xs = plot.points.map((p) => p.x * iw);
      const ys = plot.points.map((p) => p.y * ih);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      const bw = maxX - minX;
      const bh = maxY - minY;

      // Inset 10% to avoid border lines interfering with OCR
      const insetX = bw * 0.1;
      const insetY = bh * 0.1;
      const sx = Math.max(0, Math.floor(minX + insetX));
      const sy = Math.max(0, Math.floor(minY + insetY));
      const sw = Math.max(4, Math.floor(bw - insetX * 2));
      const sh = Math.max(4, Math.floor(bh - insetY * 2));

      const scale = 4.5;
      const pad = 20;
      const drawW = Math.round(sw * scale);
      const drawH = Math.round(sh * scale);

      const canvas = document.createElement('canvas');
      canvas.width = drawW + pad * 2;
      canvas.height = drawH + pad * 2;
      const ctx = canvas.getContext('2d');

      let recognized = '';
      let confidence = 0;
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, sw, sh, pad, pad, drawW, drawH);

        // Smooth contrast-stretched grayscale (preserves anti-aliased strokes)
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        let minLum = 255;
        let maxLum = 0;
        for (let p = 0; p < d.length; p += 4) {
          const lum = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
          if (lum < minLum) minLum = lum;
          if (lum > maxLum) maxLum = lum;
        }
        const range = Math.max(30, maxLum - minLum);
        for (let p = 0; p < d.length; p += 4) {
          const lum = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
          let norm = ((lum - minLum) / range) * 255;
          // Gentle contrast boost while keeping gray anti-aliasing
          norm = norm < 110 ? norm * 0.5 : Math.min(255, norm * 1.15);
          const v = Math.max(0, Math.min(255, Math.round(norm)));
          d[p] = v;
          d[p + 1] = v;
          d[p + 2] = v;
          d[p + 3] = 255;
        }
        ctx.putImageData(imgData, 0, 0);

        const { data } = await worker.recognize(canvas);
        recognized = data.text.replace(/[^0-9*]/g, '').trim();
        confidence = Math.round(data.confidence ?? 0);
      }

      if (recognized.length > 0 && recognized.length <= 8 && confidence >= 35) {
        logInfo('OCR', `Plot ${i + 1}/${plots.length}: "${recognized}" (conf=${confidence}%)`);
        results.push({
          ...plot,
          plotNumber: recognized,
          needsTag: false,
        });
      } else {
        logInfo('OCR', `Plot ${i + 1}/${plots.length}: Needs Tag (raw="${recognized}", conf=${confidence}%)`);
        results.push({
          ...plot,
          plotNumber: '',
          needsTag: true,
        });
      }
      onProgress?.(i + 1, plots.length);
    }
  } finally {
    await worker.terminate();
  }

  return results;
}

/**
 * 1-Click Magic Wand: flood-fills the enclosed plot under (normX, normY).
 */
export function magicWandPlotAt(
  img: HTMLImageElement,
  normX: number,
  normY: number,
  borderThreshold = 175
): NormPoint[] | null {
  const { wall, w, h } = buildPlotWallMask(img, borderThreshold);
  const sx = Math.min(w - 1, Math.max(0, Math.floor(normX * w)));
  const sy = Math.min(h - 1, Math.max(0, Math.floor(normY * h)));
  const start = sy * w + sx;
  if (wall[start]) return null;

  const totalPixels = w * h;
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let qh = 0;
  let qt = 0;
  visited[start] = 1;
  queue[qt++] = start;
  const pixels: number[] = [];

  while (qh < qt) {
    const cur = queue[qh++];
    pixels.push(cur);
    if (pixels.length > totalPixels * 0.12) return null; // hit open background/road
    const x = cur % w;
    const y = (cur - x) / w;
    if (x > 0 && !wall[cur - 1] && !visited[cur - 1]) {
      visited[cur - 1] = 1;
      queue[qt++] = cur - 1;
    }
    if (x < w - 1 && !wall[cur + 1] && !visited[cur + 1]) {
      visited[cur + 1] = 1;
      queue[qt++] = cur + 1;
    }
    if (y > 0 && !wall[cur - w] && !visited[cur - w]) {
      visited[cur - w] = 1;
      queue[qt++] = cur - w;
    }
    if (y < h - 1 && !wall[cur + w] && !visited[cur + w]) {
      visited[cur + w] = 1;
      queue[qt++] = cur + w;
    }
  }

  if (pixels.length < 20) return null;
  const mask = new Uint8Array(totalPixels);
  let topLeft = pixels[0];
  for (const px of pixels) {
    mask[px] = 1;
    if (px < topLeft) topLeft = px;
  }
  const tx = topLeft % w;
  const ty = (topLeft - tx) / w;
  const boundary = traceMaskBoundary(mask, w, h, tx, ty);
  const simplified = simplifyPolygon(boundary, 0.004);
  return simplified.length >= 3 ? simplified : boundary;
}
