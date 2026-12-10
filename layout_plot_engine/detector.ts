import { loadPixelsFromUri } from './preprocess';
import { CropRect, DetectedPlot, DetectionResult, DetectPlotsOptions, PixelBuffer } from './types';

function morphCloseRect(src: Uint8Array, width: number, height: number, rx: number, ry: number): Uint8Array {
  const total = width * height;
  const tmp = new Uint8Array(total);
  const dil = new Uint8Array(total);
  const eroTmp = new Uint8Array(total);
  const out = new Uint8Array(total);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let v = 0;
      for (let k = Math.max(0, x - rx); k <= Math.min(width - 1, x + rx); k++) {
        if (src[row + k]) { v = 1; break; }
      }
      tmp[row + x] = v;
    }
  }
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - ry), y1 = Math.min(height - 1, y + ry);
    for (let x = 0; x < width; x++) {
      let v = 0;
      for (let k = y0; k <= y1; k++) {
        if (tmp[k * width + x]) { v = 1; break; }
      }
      dil[y * width + x] = v;
    }
  }
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let v = 1;
      for (let k = Math.max(0, x - rx); k <= Math.min(width - 1, x + rx); k++) {
        if (!dil[row + k]) { v = 0; break; }
      }
      eroTmp[row + x] = v;
    }
  }
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - ry), y1 = Math.min(height - 1, y + ry);
    for (let x = 0; x < width; x++) {
      let v = 1;
      for (let k = y0; k <= y1; k++) {
        if (!eroTmp[k * width + x]) { v = 0; break; }
      }
      out[y * width + x] = v;
    }
  }
  return out;
}

function convexHull(points: [number, number][]): [number, number][] {
  if (points.length <= 3) return points;
  const pts = points.slice().sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function pcaAngle(pts: [number, number][], cx: number, cy: number): { angle: number; aniso: number } {
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) {
    const dx = x - cx, dy = y - cy;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  return {
    angle: 0.5 * Math.atan2(2 * sxy, sxx - syy),
    aniso: Math.hypot(sxx - syy, 2 * sxy) / Math.max(1, sxx + syy),
  };
}

function rectAtAngle(hull: [number, number][], angle: number): [number, number][] {
  const ux = Math.cos(angle), uy = Math.sin(angle), vx = -uy, vy = ux;
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const [px, py] of hull) {
    const u = px * ux + py * uy, v = px * vx + py * vy;
    if (u < minU) minU = u; if (u > maxU) maxU = u;
    if (v < minV) minV = v; if (v > maxV) maxV = v;
  }
  return [
    [minU * ux + minV * vx, minU * uy + minV * vy],
    [maxU * ux + minV * vx, maxU * uy + minV * vy],
    [maxU * ux + maxV * vx, maxU * uy + maxV * vy],
    [minU * ux + maxV * vx, minU * uy + maxV * vy],
  ];
}

function stripSmallGlyphs(rawLine: Uint8Array, w: number, h: number): Uint8Array {
  const total = w * h;
  const out = new Uint8Array(rawLine);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const maxChar = Math.max(20, Math.round(Math.max(w, h) * 0.03));
  const maxWord = Math.max(46, Math.round(Math.max(w, h) * 0.08));
  const dOffsets = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];

  for (let s = 0; s < total; s++) {
    if (!out[s] || visited[s]) continue;
    let head = 0, tail = 0, minX = w, maxX = 0, minY = h, maxY = 0;
    queue[tail++] = s;
    visited[s] = 1;
    while (head < tail) {
      const c = queue[head++], cx = c % w, cy = (c / w) | 0;
      if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
      for (let k = 0; k < 8; k++) {
        const nb = c + dOffsets[k];
        if (nb < 0 || nb >= total || Math.abs((nb % w) - cx) > 1) continue;
        if (out[nb] && !visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
      }
    }
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const maxS = Math.max(bw, bh), minS = Math.min(bw, bh);
    const isDash = minS <= 4 && maxS >= 8 && maxS / Math.max(1, minS) >= 2.8;
    if (minS <= maxChar && maxS <= maxWord && !isDash) {
      for (let i = 0; i < tail; i++) out[queue[i]] = 0;
    }
  }
  return out;
}

function detectFromPixelsInternal(
  w: number,
  h: number,
  rgba: Uint8ClampedArray,
  options: DetectPlotsOptions,
  isLocalBox: boolean,
  forcedTiltDeg: number | null,
  customSeal: number | null
): DetectionResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const total = w * h;
  const removeText = options.removeText ?? true;
  const baseSeal = options.dashSealPx ?? 5;

  let lines: Uint8Array = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    if (0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2] < 232) lines[i] = 1;
  }

  if (removeText) {
    lines = stripSmallGlyphs(lines, w, h);
  }

  const effSeal = customSeal !== null ? customSeal : isLocalBox ? Math.max(baseSeal, 9) : baseSeal;
  if (effSeal > 0) {
    const cV = morphCloseRect(lines, w, h, 2, effSeal);
    const cH = morphCloseRect(lines, w, h, effSeal, 2);
    for (let i = 0; i < total; i++) if (cV[i] || cH[i]) lines[i] = 1;
  }

  const closed = new Uint8Array(total);
  for (let y = 1; y < h - 1; y++) {
    const r = y * w;
    for (let x = 1; x < w - 1; x++) {
      const p = r + x;
      if (
        lines[p] || lines[p - 1] || lines[p + 1] ||
        lines[p - w] || lines[p + w] ||
        lines[p - w - 1] || lines[p - w + 1] || lines[p + w - 1] || lines[p + w + 1]
      ) {
        closed[p] = 1;
      }
    }
  }

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const minArea = isLocalBox ? total * 0.03 : total * 0.0002;
  const maxArea = isLocalBox ? total * 0.92 : total * 0.14;

  interface RawCandidate {
    hull: [number, number][];
    angle: number;
    aniso: number;
    area: number;
    cent: [number, number];
  }
  const raw: RawCandidate[] = [];

  for (let s = 0; s < total; s++) {
    if (closed[s] || visited[s]) continue;
    let head = 0, tail = 0, minX = w, maxX = 0, minY = h, maxY = 0, sumX = 0, sumY = 0;
    const bPts: [number, number][] = [];
    queue[tail++] = s;
    visited[s] = 1;
    while (head < tail) {
      const c = queue[head++], cx = c % w, cy = (c / w) | 0;
      sumX += cx; sumY += cy;
      if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
      if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
      let isB = false;
      const nbs = [c - 1, c + 1, c - w, c + w];
      for (let n = 0; n < 4; n++) {
        const nb = nbs[n];
        if (nb < 0 || nb >= total) { isB = true; continue; }
        if (closed[nb]) isB = true;
        else if (!visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
      }
      if (isB) bPts.push([cx, cy]);
    }
    if (tail < minArea || tail > maxArea) continue;
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    if (!isLocalBox && (bw > w * 0.7 || bh > h * 0.6)) continue;
    if (isLocalBox && (minX <= 1 || minY <= 1 || maxX >= w - 2 || maxY >= h - 2)) continue;
    if (Math.max(bw, bh) / Math.max(1, Math.min(bw, bh)) > 4.5) continue;
    if (tail / Math.max(1, bw * bh) < 0.35) continue;

    const centX = sumX / tail, centY = sumY / tail;
    const hull = convexHull(bPts);
    const pca = pcaAngle(bPts, centX, centY);
    raw.push({
      hull,
      angle: pca.angle,
      aniso: pca.aniso,
      area: tail,
      cent: [Number(((centX / w) * 100).toFixed(2)), Number(((centY / h) * 100).toFixed(2))],
    });
  }

  const sortMode = options.sortMode ?? 'col';
  if (sortMode === 'row') {
    raw.sort((a, b) => {
      const rd = Math.round(a.cent[1] / 3) - Math.round(b.cent[1] / 3);
      return rd !== 0 ? rd : a.cent[0] - b.cent[0];
    });
  } else if (sortMode === 'bottom_up') {
    raw.sort((a, b) => {
      const rd = Math.round(b.cent[1] / 3) - Math.round(a.cent[1] / 3);
      return rd !== 0 ? rd : a.cent[0] - b.cent[0];
    });
  } else {
    // Default: Column-by-Column (Left column top-to-bottom first, then right blocks)
    raw.sort((a, b) => {
      const cd = Math.round(a.cent[0] / 14) - Math.round(b.cent[0] / 14);
      return cd !== 0 ? cd : a.cent[1] - b.cent[1];
    });
  }

  const areas = raw.map((r) => r.area).sort((a, b) => a - b);
  const median = areas[Math.floor(areas.length / 2)] || 0;
  const filtered = isLocalBox
    ? raw
    : raw.filter((r) => median <= 0 || (r.area / median >= 0.28 && r.area / median <= 3.2));

  const normMod90 = (a: number) => {
    let deg = (((a * 180) / Math.PI) % 90 + 90) % 90;
    if (deg > 45) deg -= 90;
    return deg;
  };
  const oriented = filtered.filter((r) => r.aniso > 0.14);
  const src = oriented.length >= 3 ? oriented : filtered;
  const degs = src.map((r) => normMod90(r.angle)).sort((a, b) => a - b);
  const computedDeg = degs[Math.floor(degs.length / 2)] || 0;
  const domDeg =
    isLocalBox && forcedTiltDeg !== null && !Number.isNaN(forcedTiltDeg) ? forcedTiltDeg : computedDeg;
  const domRad = (domDeg * Math.PI) / 180;

  const plots: DetectedPlot[] = filtered.map((r, i) => {
    const corners = rectAtAngle(r.hull, domRad);
    return {
      id: i + 1,
      label: `Plot ${i + 1}`,
      polygon: corners.map(([px, py]) => [
        Number(((px / w) * 100).toFixed(2)),
        Number(((py / h) * 100).toFixed(2)),
      ]),
      centroid: r.cent,
      areaPx: r.area,
    };
  });

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    plots,
    tiltDeg: Number(domDeg.toFixed(1)),
    runtimeMs: Math.round(t1 - t0),
    imageSize: { width: w, height: h },
  };
}

/**
 * Detect all plots from either an image URI or a decoded `PixelBuffer`.
 */
export async function detectLayoutPlots(
  source: string | PixelBuffer,
  options: DetectPlotsOptions = {}
): Promise<DetectionResult> {
  const buf = typeof source === 'string' ? await loadPixelsFromUri(source, options.maxDim ?? 1000) : source;
  return detectFromPixelsInternal(buf.width, buf.height, buf.data, options, false, null, null);
}

/**
 * Detect missed plot(s) inside a user-dragged rectangle (`0..100%`), with automatic 18px fallback seal.
 */
export async function detectPlotInBox(
  imageUri: string,
  boxPct: CropRect,
  existingTiltDeg: number | null = null,
  options: DetectPlotsOptions = {}
): Promise<DetectedPlot[]> {
  const buf = await loadPixelsFromUri(imageUri, options.maxDim ?? 1000);
  const pad = 6;
  const sx = Math.max(0, Math.floor((boxPct.x / 100) * buf.width) - pad);
  const sy = Math.max(0, Math.floor((boxPct.y / 100) * buf.height) - pad);
  const ex = Math.min(buf.width, Math.ceil(((boxPct.x + boxPct.w) / 100) * buf.width) + pad);
  const ey = Math.min(buf.height, Math.ceil(((boxPct.y + boxPct.h) / 100) * buf.height) + pad);
  const sw = Math.max(8, ex - sx);
  const sh = Math.max(8, ey - sy);

  const subData = new Uint8ClampedArray(sw * sh * 4);
  for (let y = 0; y < sh; y++) {
    const srcStart = ((sy + y) * buf.width + sx) * 4;
    subData.set(buf.data.subarray(srcStart, srcStart + sw * 4), y * sw * 4);
  }

  let res = detectFromPixelsInternal(sw, sh, subData, options, true, existingTiltDeg, null);
  if (res.plots.length === 0) {
    res = detectFromPixelsInternal(sw, sh, subData, options, true, existingTiltDeg, 18);
  }

  const subXPct = (sx / buf.width) * 100;
  const subYPct = (sy / buf.height) * 100;
  const subWPct = (sw / buf.width) * 100;
  const subHPct = (sh / buf.height) * 100;

  return res.plots.map((p) => ({
    ...p,
    polygon: p.polygon.map(([px, py]) => [
      Number((subXPct + (px / 100) * subWPct).toFixed(2)),
      Number((subYPct + (py / 100) * subHPct).toFixed(2)),
    ]),
    centroid: [
      Number((subXPct + (p.centroid[0] / 100) * subWPct).toFixed(2)),
      Number((subYPct + (p.centroid[1] / 100) * subHPct).toFixed(2)),
    ],
  }));
}

/** Renumber plots sequentially (`1..N`, updating default `Plot N` labels). */
export function renumberPlots(plots: DetectedPlot[]): DetectedPlot[] {
  return plots.map((p, idx) => {
    const newId = idx + 1;
    const label = /^Plot \d+$/.test(p.label) ? `Plot ${newId}` : p.label;
    return { ...p, id: newId, label };
  });
}

/** Delete a plot by ID and renumber remaining plots sequentially. */
export function deletePlotAndRenumber(plots: DetectedPlot[], plotId: number): DetectedPlot[] {
  return renumberPlots(plots.filter((p) => p.id !== plotId));
}

/** Sort plots using a preset order (`row`, `col`, or `bottom_up`) and renumber `1..N`. */
export function sortPlotsPreset(
  plots: DetectedPlot[],
  mode: 'row' | 'col' | 'bottom_up'
): DetectedPlot[] {
  const list = plots.slice();
  if (mode === 'row') {
    list.sort((a, b) => {
      const rd = Math.round(a.centroid[1] / 3) - Math.round(b.centroid[1] / 3);
      return rd !== 0 ? rd : a.centroid[0] - b.centroid[0];
    });
  } else if (mode === 'col') {
    list.sort((a, b) => {
      const cd = Math.round(a.centroid[0] / 14) - Math.round(b.centroid[0] / 14);
      return cd !== 0 ? cd : a.centroid[1] - b.centroid[1];
    });
  } else if (mode === 'bottom_up') {
    list.sort((a, b) => {
      const rd = Math.round(b.centroid[1] / 3) - Math.round(a.centroid[1] / 3);
      return rd !== 0 ? rd : a.centroid[0] - b.centroid[0];
    });
  }
  return renumberPlots(list);
}

/** Sort only plots inside `boxPct` (`0..100%`) in-place, reusing their existing sorted ID pool. */
export function sortPlotsInRegion(
  plots: DetectedPlot[],
  boxPct: CropRect,
  mode: 'row' | 'col' | 'bottom_up' = 'col'
): DetectedPlot[] {
  const inside = plots.filter((p) => {
    const [cx, cy] = p.centroid;
    return cx >= boxPct.x && cx <= boxPct.x + boxPct.w && cy >= boxPct.y && cy <= boxPct.y + boxPct.h;
  });
  if (inside.length < 2) return plots;

  const idPool = inside.map((p) => p.id).sort((a, b) => a - b);
  const sorted = inside.slice();
  if (mode === 'row') {
    sorted.sort((a, b) => {
      const rd = Math.round(a.centroid[1] / 3) - Math.round(b.centroid[1] / 3);
      return rd !== 0 ? rd : a.centroid[0] - b.centroid[0];
    });
  } else if (mode === 'col') {
    sorted.sort((a, b) => {
      const cd = Math.round(a.centroid[0] / 14) - Math.round(b.centroid[0] / 14);
      return cd !== 0 ? cd : a.centroid[1] - b.centroid[1];
    });
  } else if (mode === 'bottom_up') {
    sorted.sort((a, b) => {
      const rd = Math.round(b.centroid[1] / 3) - Math.round(a.centroid[1] / 3);
      return rd !== 0 ? rd : a.centroid[0] - b.centroid[0];
    });
  }

  const renumbered = new Map<DetectedPlot, DetectedPlot>();
  sorted.forEach((p, idx) => {
    const newId = idPool[idx];
    renumbered.set(p, {
      ...p,
      id: newId,
      label: /^Plot \d+$/.test(p.label) ? `Plot ${newId}` : p.label,
    });
  });

  return plots.map((p) => renumbered.get(p) ?? p).sort((a, b) => a.id - b.id);
}

/** Swap the numbers/labels of two plots by ID. */
export function swapPlotNumbers(plots: DetectedPlot[], idA: number, idB: number): DetectedPlot[] {
  if (idA === idB) return plots;
  return plots
    .map((p) => {
      if (p.id === idA) {
        return { ...p, id: idB, label: /^Plot \d+$/.test(p.label) ? `Plot ${idB}` : p.label };
      }
      if (p.id === idB) {
        return { ...p, id: idA, label: /^Plot \d+$/.test(p.label) ? `Plot ${idA}` : p.label };
      }
      return p;
    })
    .sort((a, b) => a.id - b.id);
}

/** Assign a specific number to a plot (swapping if another plot already has that number). */
export function assignPlotNumber(plots: DetectedPlot[], currentId: number, newId: number): DetectedPlot[] {
  if (newId < 1 || currentId === newId) return plots;
  return swapPlotNumbers(plots, currentId, newId);
}

/**
 * Map detected plots from cropped coordinates back onto the original uncropped blueprint (`0..100%`).
 */
export function mapPlotsToOriginalImage(
  plots: DetectedPlot[],
  appliedCropRect: CropRect
): DetectedPlot[] {
  const mapPt = ([px, py]: [number, number]): [number, number] => [
    Number((appliedCropRect.x + (px / 100) * appliedCropRect.w).toFixed(2)),
    Number((appliedCropRect.y + (py / 100) * appliedCropRect.h).toFixed(2)),
  ];
  return plots.map((p) => ({
    ...p,
    polygon: p.polygon.map(mapPt),
    centroid: mapPt(p.centroid),
  }));
}
