import { CleanBlueprintOptions, CropRect, PixelBuffer } from './types';

/**
 * Decode an image URI into an RGBA pixel buffer (browser / React Native Web Canvas).
 */
export async function loadPixelsFromUri(uri: string, maxDim = 1000): Promise<PixelBuffer> {
  if (typeof document === 'undefined') {
    throw new Error('loadPixelsFromUri requires a browser Canvas environment.');
  }
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Could not create 2D canvas context'));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve({ width, height, data: ctx.getImageData(0, 0, width, height).data });
    };
    img.onerror = () => reject(new Error('Failed to load image URI'));
    img.src = uri;
  });
}

function pixelsToDataUrl(width: number, height: number, data: Uint8ClampedArray): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create 2D canvas context');
  const imgData = new ImageData(new Uint8ClampedArray(data), width, height);
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Crop a blueprint image to the plot layout region (`0..100%`) and return its PNG URI + exact cropRect.
 */
export async function cropLayoutImage(
  imageUri: string,
  cropRect: CropRect
): Promise<{ uri: string; width: number; height: number; appliedCropRect: CropRect }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load image for cropping'));
    el.src = imageUri;
  });

  const sx = Math.max(0, Math.round((cropRect.x / 100) * img.width));
  const sy = Math.max(0, Math.round((cropRect.y / 100) * img.height));
  const sw = Math.max(10, Math.min(img.width - sx, Math.round((cropRect.w / 100) * img.width)));
  const sh = Math.max(10, Math.min(img.height - sy, Math.round((cropRect.h / 100) * img.height)));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create 2D canvas context');
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  return {
    uri: canvas.toDataURL('image/png'),
    width: sw,
    height: sh,
    appliedCropRect: {
      x: Number(((sx / img.width) * 100).toFixed(3)),
      y: Number(((sy / img.height) * 100).toFixed(3)),
      w: Number(((sw / img.width) * 100).toFixed(3)),
      h: Number(((sh / img.height) * 100).toFixed(3)),
    },
  };
}

function thinForEndpoints(bin: Uint8Array, w: number, h: number, maxIters = 10): Uint8Array {
  const cur = new Uint8Array(bin);
  const toClear: number[] = [];
  for (let iter = 0; iter < maxIters; iter++) {
    let changed = false;
    for (let step = 0; step < 2; step++) {
      toClear.length = 0;
      for (let y = 1; y < h - 1; y++) {
        const r = y * w;
        for (let x = 1; x < w - 1; x++) {
          const p = r + x;
          if (!cur[p]) continue;
          const p2 = cur[p - w], p3 = cur[p - w + 1], p4 = cur[p + 1], p5 = cur[p + w + 1];
          const p6 = cur[p + w], p7 = cur[p + w - 1], p8 = cur[p - 1], p9 = cur[p - w - 1];
          const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (B < 2 || B > 6) continue;
          const A =
            (!p2 && p3 ? 1 : 0) + (!p3 && p4 ? 1 : 0) + (!p4 && p5 ? 1 : 0) + (!p5 && p6 ? 1 : 0) +
            (!p6 && p7 ? 1 : 0) + (!p7 && p8 ? 1 : 0) + (!p8 && p9 ? 1 : 0) + (!p9 && p2 ? 1 : 0);
          if (A !== 1) continue;
          if (step === 0) {
            if (p2 * p4 * p6 === 0 && p4 * p6 * p8 === 0) toClear.push(p);
          } else {
            if (p2 * p4 * p8 === 0 && p2 * p6 * p8 === 0) toClear.push(p);
          }
        }
      }
      if (toClear.length > 0) {
        changed = true;
        for (let i = 0; i < toClear.length; i++) cur[toClear[i]] = 0;
      }
    }
    if (!changed) break;
  }
  return cur;
}

/**
 * Connect collinear `dash-dot-dash` boundaries (`>= minDashPx`, default 9px, 2 passes).
 */
export function connectDashDotDash(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  passes = 2,
  minDashPx = 9
): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return rgba;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0);

  const total = w * h;
  const dOffsets = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
  const maxWalk = Math.ceil(minDashPx) + 2;

  for (let pass = 0; pass < passes; pass++) {
    const data = ctx.getImageData(0, 0, w, h).data;
    const bin = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      const idx = i * 4;
      if (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2] < 225) bin[i] = 1;
    }

    const skel = thinForEndpoints(bin, w, h);
    const segments: [number, number, number, number][] = [];

    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const p = y * w + x;
        if (!skel[p]) continue;
        let deg = 0;
        for (let k = 0; k < 8; k++) if (skel[p + dOffsets[k]]) deg++;
        if (deg !== 1) continue;

        let curX = x, curY = y, prevIdx = -1, curIdx = p;
        const tracePts: [number, number][] = [[x, y]];
        for (let step = 0; step < maxWalk; step++) {
          let nextIdx = -1;
          for (let k = 0; k < 8; k++) {
            const nb = curIdx + dOffsets[k];
            if (nb !== prevIdx && skel[nb]) { nextIdx = nb; break; }
          }
          if (nextIdx === -1) break;
          prevIdx = curIdx;
          curIdx = nextIdx;
          curX = curIdx % w;
          curY = (curIdx / w) | 0;
          tracePts.push([curX, curY]);
        }

        const vx = x - curX, vy = y - curY;
        const vLen = Math.hypot(vx, vy);
        if (vLen < minDashPx) continue;
        const ux = vx / vLen, uy = vy / vLen;

        let maxDev = 0;
        for (const [tx, ty] of tracePts) {
          const dev = Math.abs((tx - curX) * -uy + (ty - curY) * ux);
          if (dev > maxDev) maxDev = dev;
        }
        if (maxDev > 1.25) continue;

        for (let d = 3; d <= 22; d++) {
          let hitPt: [number, number] | null = null;
          for (let lat = -2; lat <= 2; lat++) {
            const tx = Math.round(x + ux * d - uy * lat);
            const ty = Math.round(y + uy * d + ux * lat);
            if (tx >= 0 && tx < w && ty >= 0 && ty < h && bin[ty * w + tx]) {
              hitPt = [tx, ty];
              break;
            }
          }
          if (hitPt) {
            segments.push([x, y, hitPt[0], hitPt[1]]);
            break;
          }
        }
      }
    }

    ctx.save();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1] of segments) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  return ctx.getImageData(0, 0, w, h).data;
}

/**
 * Remove isolated text/numbers, short 6px border spurs, and detached non-wall text clusters.
 */
export function removeTextAndSpurs(rgba: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(rgba);
  const total = w * h;
  const dOffsets = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];

  // 1. Two-threshold glyph removal (< 185)
  const glyphMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    if (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2] < 185) glyphMask[i] = 1;
  }
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const maxChar = Math.max(20, Math.round(Math.max(w, h) * 0.03));
  const maxWord = Math.max(46, Math.round(Math.max(w, h) * 0.08));

  for (let s = 0; s < total; s++) {
    if (!glyphMask[s] || visited[s]) continue;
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
        if (glyphMask[nb] && !visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
      }
    }
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const maxS = Math.max(bw, bh), minS = Math.min(bw, bh);
    const isDash = minS <= 4 && maxS >= 8 && maxS / Math.max(1, minS) >= 2.8;
    if (minS <= maxChar && maxS <= maxWord && !isDash) {
      for (let i = 0; i < tail; i++) {
        const idx = queue[i], gx = idx % w, gy = (idx / w) | 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = gx + dx, ny = gy + dy;
            if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
              const np = (ny * w + nx) * 4;
              const g = 0.299 * data[np] + 0.587 * data[np + 1] + 0.114 * data[np + 2];
              if (g >= 185 || (dx === 0 && dy === 0)) {
                data[np] = 255; data[np + 1] = 255; data[np + 2] = 255;
              }
            }
          }
        }
      }
    }
  }

  // 2. Post-connect 6px spur peel
  const bin = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    if (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2] < 215) bin[i] = 1;
  }
  const tips: number[] = [];
  for (let iter = 0; iter < 6; iter++) {
    tips.length = 0;
    for (let y = 1; y < h - 1; y++) {
      const r = y * w;
      for (let x = 1; x < w - 1; x++) {
        const p = r + x;
        if (!bin[p]) continue;
        let deg = 0;
        for (let k = 0; k < 8; k++) if (bin[p + dOffsets[k]]) deg++;
        if (deg <= 1) tips.push(p);
      }
    }
    if (tips.length === 0) break;
    for (const idx of tips) {
      bin[idx] = 0;
      const p = idx * 4;
      data[p] = 255; data[p + 1] = 255; data[p + 2] = 255;
    }
  }

  // 3. Straight-line wall subtraction (>= 18px)
  const minRun = 18;
  const wallMask = new Uint8Array(total);
  const dirs: [number, number][] = [[1, 0], [0, 1], [5, 1], [5, -1], [1, 5], [-1, 5]];
  for (const [dx, dy] of dirs) {
    const sx = dx === 0 ? 0 : dx / Math.max(Math.abs(dx), Math.abs(dy));
    const sy = dy === 0 ? 0 : dy / Math.max(Math.abs(dx), Math.abs(dy));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!bin[y * w + x]) continue;
        let len = 1;
        for (let s = 1; s < minRun; s++) {
          const nx = Math.round(x + sx * s), ny = Math.round(y + sy * s);
          if (nx < 0 || nx >= w || ny < 0 || ny >= h || !bin[ny * w + nx]) break;
          len++;
        }
        if (len >= minRun) {
          for (let s = 0; s < len; s++) {
            const nx = Math.round(x + sx * s), ny = Math.round(y + sy * s);
            wallMask[ny * w + nx] = 1;
          }
        }
      }
    }
  }

  const rem = new Uint8Array(total);
  for (let i = 0; i < total; i++) if (bin[i] && !wallMask[i]) rem[i] = 1;
  visited.fill(0);
  for (let s = 0; s < total; s++) {
    if (!rem[s] || visited[s]) continue;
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
        if (rem[nb] && !visited[nb]) { visited[nb] = 1; queue[tail++] = nb; }
      }
    }
    if (maxX - minX + 1 <= 32 && maxY - minY + 1 <= 32) {
      for (let i = 0; i < tail; i++) {
        const p = queue[i] * 4;
        data[p] = 255; data[p + 1] = 255; data[p + 2] = 255;
      }
    }
  }

  return data;
}

/**
 * 1-call blueprint cleaner: runs 2x Connect Dash-Dot-Dash (9px) + Remove Text & Spurs.
 */
export async function cleanLayoutBlueprint(
  imageUri: string,
  options: CleanBlueprintOptions = {}
): Promise<{ uri: string; width: number; height: number; data: Uint8ClampedArray }> {
  const { connectPasses = 2, minDashPx = 9, removeText = true, maxDim = 1000 } = options;
  const buf = await loadPixelsFromUri(imageUri, maxDim);
  let data = connectDashDotDash(buf.data, buf.width, buf.height, connectPasses, minDashPx);
  if (removeText) {
    data = removeTextAndSpurs(data, buf.width, buf.height);
  }
  return {
    uri: pixelsToDataUrl(buf.width, buf.height, data),
    width: buf.width,
    height: buf.height,
    data,
  };
}
