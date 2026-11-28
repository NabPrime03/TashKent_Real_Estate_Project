import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NormPoint, UploadedPlot } from '../types/map';
import {
  autoDetectOuterOutline,
  clipImageToPolygon,
} from '../utils/canvasLayoutVision';

interface Props {
  plot: UploadedPlot;
  onCancel: () => void;
  onSkipTrim: (plot: UploadedPlot) => void;
  onApplyTrim: (trimmed: { uri: string; width: number; height: number }) => void;
}

export function PlotTrimEditor({
  plot,
  onCancel,
  onSkipTrim,
  onApplyTrim,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 });
  const [natSize, setNatSize] = useState({
    w: plot.width || 1000,
    h: plot.height || 1000,
  });
  const [points, setPoints] = useState<NormPoint[]>([]);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [detecting, setDetecting] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runAutoDetect = (img: HTMLImageElement) => {
    setDetecting(true);
    setTimeout(() => {
      const detected = autoDetectOuterOutline(img);
      setPoints(detected);
      setSelectedIdx(null);
      setDetecting(false);
    }, 20);
  };

  useEffect(() => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      if (img.naturalWidth && img.naturalHeight) {
        setNatSize({ w: img.naturalWidth, h: img.naturalHeight });
      }
      runAutoDetect(img);
    };
    img.onerror = () => {
      setDetecting(false);
      setError('Could not load image.');
    };
    img.src = plot.uri;
  }, [plot.uri]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const cw = el.clientWidth - 32;
      const ch = el.clientHeight - 32;
      if (cw <= 0 || ch <= 0) return;
      const aspect = natSize.h / natSize.w;
      let w = cw;
      let h = w * aspect;
      if (h > ch) {
        h = ch;
        w = h / aspect;
      }
      setBoxSize({ w: Math.round(w), h: Math.round(h) });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [natSize.w, natSize.h]);

  const getNormFromEvent = (e: React.PointerEvent<SVGSVGElement>): NormPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (boxSize.w <= 0 || boxSize.h <= 0) return;
    const pt = getNormFromEvent(e);

    // Check if user grabbed an existing vertex
    const hitRadius = 14 / Math.max(1, boxSize.w);
    const hitIdx = points.findIndex(
      (p) => Math.hypot(p.x - pt.x, p.y - pt.y) < hitRadius
    );
    if (hitIdx !== -1) {
      setDraggingIdx(hitIdx);
      setSelectedIdx(hitIdx);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // If polygon has >=3 points, insert onto nearest edge if close, else append
    if (points.length >= 3) {
      let bestEdgeIdx = -1;
      let bestDist = 18 / Math.max(1, boxSize.w);
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lenSq = dx * dx + dy * dy;
        const t =
          lenSq === 0
            ? 0
            : Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq));
        const d = Math.hypot(pt.x - (a.x + t * dx), pt.y - (a.y + t * dy));
        if (d < bestDist) {
          bestDist = d;
          bestEdgeIdx = i + 1;
        }
      }
      if (bestEdgeIdx !== -1) {
        const next = [...points];
        next.splice(bestEdgeIdx, 0, pt);
        setPoints(next);
        setSelectedIdx(bestEdgeIdx);
        setDraggingIdx(bestEdgeIdx);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    setPoints((prev) => {
      const next = [...prev, pt];
      setSelectedIdx(next.length - 1);
      return next;
    });
    setError(null);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIdx === null) return;
    const pt = getNormFromEvent(e);
    setPoints((prev) => prev.map((p, i) => (i === draggingIdx ? pt : p)));
  };

  const handleSvgPointerUp = () => {
    setDraggingIdx(null);
  };

  const handleApply = () => {
    if (points.length < 3) {
      setError('Select at least 3 corners around the layout outline.');
      return;
    }
    if (!imgRef.current) {
      setError('Image is still loading.');
      return;
    }
    const clipped = clipImageToPolygon(imgRef.current, points);
    if (!clipped) {
      setError('Could not clip layout image.');
      return;
    }
    onApplyTrim(clipped);
  };

  const polyPointsStr = points
    .map((p) => `${p.x * boxSize.w},${p.y * boxSize.h}`)
    .join(' ');

  return (
    <View style={styles.root}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={onCancel}>
          <Text style={styles.backBtnText}>← Cancel</Text>
        </Pressable>

        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            Step 1: Trim Layout Outline ({plot.title})
          </Text>
          <Text style={styles.subtitle}>
            {detecting
              ? 'Auto-detecting outline...'
              : `${points.length} pts • Drag corners to adjust, click edge to add`}
          </Text>
        </View>

        <View style={styles.actions}>
          {imgRef.current && (
            <Pressable
              style={styles.toolBtn}
              onPress={() => imgRef.current && runAutoDetect(imgRef.current)}
            >
              <Text style={styles.toolBtnText}>Re-Auto</Text>
            </Pressable>
          )}
          {selectedIdx !== null && points.length > 3 && (
            <Pressable
              style={styles.delPtBtn}
              onPress={() => {
                setPoints((prev) => prev.filter((_, i) => i !== selectedIdx));
                setSelectedIdx(null);
              }}
            >
              <Text style={styles.delPtBtnText}>Remove Pt</Text>
            </Pressable>
          )}
          <Pressable
            style={styles.toolBtn}
            onPress={() => setPoints((prev) => prev.slice(0, -1))}
            disabled={points.length === 0}
          >
            <Text style={styles.toolBtnText}>Undo</Text>
          </Pressable>
          <Pressable
            style={styles.toolBtn}
            onPress={() => {
              setPoints([]);
              setSelectedIdx(null);
            }}
            disabled={points.length === 0}
          >
            <Text style={styles.toolBtnText}>Clear</Text>
          </Pressable>
          <Pressable style={styles.skipBtn} onPress={() => onSkipTrim(plot)}>
            <Text style={styles.skipBtnText}>Skip Trim</Text>
          </Pressable>
          <Pressable
            style={[
              styles.applyBtn,
              points.length < 3 && styles.applyBtnDisabled,
            ]}
            onPress={handleApply}
          >
            <Text style={styles.applyBtnText}>Next: Detect Plots →</Text>
          </Pressable>
        </View>
      </View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* Interactive Image + Polygon Canvas */}
      <View style={styles.canvasWrap}>
        <div
          ref={containerRef}
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {boxSize.w > 0 && boxSize.h > 0 && (
            <div
              style={{
                position: 'relative',
                width: boxSize.w,
                height: boxSize.h,
                boxShadow: '0 8px 30px rgba(0,0,0,0.45)',
                background: '#ffffff',
              }}
            >
              <img
                src={plot.uri}
                alt={plot.title}
                draggable={false}
                style={{
                  width: boxSize.w,
                  height: boxSize.h,
                  display: 'block',
                  userSelect: 'none',
                }}
              />
              <svg
                width={boxSize.w}
                height={boxSize.h}
                onPointerDown={handleSvgPointerDown}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  cursor: draggingIdx !== null ? 'grabbing' : 'crosshair',
                  touchAction: 'none',
                }}
              >
                {points.length >= 3 && (
                  <path
                    d={`M 0 0 H ${boxSize.w} V ${boxSize.h} H 0 Z M ${points
                      .map((p) => `${p.x * boxSize.w} ${p.y * boxSize.h}`)
                      .join(' L ')} Z`}
                    fill="rgba(15, 23, 42, 0.58)"
                    fillRule="evenodd"
                  />
                )}
                {points.length >= 2 && (
                  <polygon
                    points={polyPointsStr}
                    fill="rgba(22, 163, 74, 0.1)"
                    stroke="#16a34a"
                    strokeWidth={2.5}
                  />
                )}
                {points.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={p.x * boxSize.w}
                    cy={p.y * boxSize.h}
                    r={selectedIdx === idx ? 7.5 : 6}
                    fill={selectedIdx === idx ? '#f59e0b' : '#16a34a'}
                    stroke="#ffffff"
                    strokeWidth={2}
                    style={{ cursor: 'grab' }}
                  />
                ))}
              </svg>
            </div>
          )}
        </div>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10,
  },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  titleWrap: {
    flex: 1,
    minWidth: 180,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 12,
    color: '#475569',
    marginTop: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  toolBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  toolBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  delPtBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#fee2e2',
  },
  delPtBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#dc2626',
  },
  skipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#334155',
  },
  skipBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  applyBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#16a34a',
  },
  applyBtnDisabled: {
    backgroundColor: '#94a3b8',
  },
  applyBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  errorText: {
    backgroundColor: '#fee2e2',
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  canvasWrap: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
});
