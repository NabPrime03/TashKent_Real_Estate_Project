import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { DetectedPlot, PlotStatus } from '../types/map';
import {
  autoDetectPlotPolygons,
  detectPlotsInBox,
  isPlotOverlapping,
  magicWandPlotAt,
  ocrPlotNumbers,
} from '../utils/canvasLayoutVision';
import { logInfo } from '../utils/logger';
import { PLOT_STATUS_COLORS } from '../utils/overlayBounds';

type ToolMode = 'select' | 'box' | 'wand';

interface Props {
  layout: { uri: string; width: number; height: number; title: string };
  initialPlots?: DetectedPlot[];
  onBack: () => void;
  onProceedToMap: (plots: DetectedPlot[]) => void;
}

export function LayoutPlotsDetector({
  layout,
  initialPlots,
  onBack,
  onProceedToMap,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 });

  // Newly detected (unsaved) plots live at the top; confirmed plots are saved below
  const [draftPlots, setDraftPlots] = useState<DetectedPlot[]>([]);
  const [confirmedPlots, setConfirmedPlots] = useState<DetectedPlot[]>(
    () => (initialPlots ?? []).map((p) => ({ ...p, confirmed: true }))
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [threshold, setThreshold] = useState(185);
  const [detecting, setDetecting] = useState(!initialPlots);
  const [ocrProgress, setOcrProgress] = useState<string | null>(null);

  // Selection box drag state (normalized 0..1)
  const [dragBox, setDragBox] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);

  const runFullScan = (
    img: HTMLImageElement,
    thresh: number,
    existingConfirmed: DetectedPlot[]
  ) => {
    setDetecting(true);
    setTimeout(() => {
      const detected = autoDetectPlotPolygons(img, thresh).filter(
        (p) => !isPlotOverlapping(p, existingConfirmed)
      );
      setDraftPlots(detected);
      setDetecting(false);
    }, 20);
  };

  useEffect(() => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      if (!initialPlots) {
        runFullScan(img, threshold, confirmedPlots);
      }
    };
    img.src = layout.uri;
  }, [layout.uri]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const cw = el.clientWidth - 24;
      const ch = el.clientHeight - 24;
      if (cw <= 0 || ch <= 0) return;
      const aspect = layout.height / layout.width;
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
  }, [layout.width, layout.height]);

  const getNorm = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!imgRef.current || boxSize.w <= 0) return;
    const pt = getNorm(e);

    if (toolMode === 'box') {
      setDragBox({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (toolMode === 'wand') {
      const poly = magicWandPlotAt(imgRef.current, pt.x, pt.y, threshold);
      if (!poly) return;
      const newPlot: DetectedPlot = {
        id: `wand-${Date.now()}`,
        plotNumber: `P-${confirmedPlots.length + draftPlots.length + 1}`,
        status: 'available',
        confirmed: false,
        points: poly,
      };
      setDraftPlots((prev) => [newPlot, ...prev]);
      setSelectedId(newPlot.id);
      setToolMode('select');
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (toolMode !== 'box' || !dragBox) return;
    const pt = getNorm(e);
    setDragBox((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
  };

  const handleSvgPointerUp = () => {
    if (toolMode !== 'box' || !dragBox || !imgRef.current) return;
    const box = dragBox;
    setDragBox(null);
    setToolMode('select');

    const existing = [...confirmedPlots, ...draftPlots];
    const found = detectPlotsInBox(imgRef.current, box, threshold).filter(
      (p) => !isPlotOverlapping(p, existing)
    );
    if (found.length > 0) {
      setDraftPlots((prev) => [...found, ...prev]);
      setSelectedId(found[0].id);
    }
  };

  const updatePlot = (id: string, patch: Partial<DetectedPlot>) => {
    setDraftPlots((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
    setConfirmedPlots((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const confirmOne = (plot: DetectedPlot) => {
    logInfo('PlotsUI', `Confirmed plot ${plot.plotNumber || plot.id}`);
    setDraftPlots((prev) => prev.filter((p) => p.id !== plot.id));
    setConfirmedPlots((prev) => [{ ...plot, confirmed: true }, ...prev]);
  };

  const confirmAllDrafts = () => {
    if (draftPlots.length === 0) return;
    logInfo('PlotsUI', `Confirmed all ${draftPlots.length} draft plots`);
    const newlyConfirmed = draftPlots.map((p) => ({ ...p, confirmed: true }));
    setConfirmedPlots((prev) => [...newlyConfirmed, ...prev]);
    setDraftPlots([]);
  };

  const removePlot = (id: string) => {
    setDraftPlots((prev) => prev.filter((p) => p.id !== id));
    setConfirmedPlots((prev) => prev.filter((p) => p.id !== id));
    setCheckedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (selectedId === id) setSelectedId(null);
  };

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allPlots.length === 0) return;
    if (checkedIds.size === allPlots.length) {
      setCheckedIds(new Set());
    } else {
      setCheckedIds(new Set(allPlots.map((p) => p.id)));
    }
  };

  const deleteSelected = () => {
    if (checkedIds.size === 0) return;
    logInfo('PlotsUI', `Deleted ${checkedIds.size} selected plots`);
    setDraftPlots((prev) => prev.filter((p) => !checkedIds.has(p.id)));
    setConfirmedPlots((prev) => prev.filter((p) => !checkedIds.has(p.id)));
    if (selectedId && checkedIds.has(selectedId)) setSelectedId(null);
    setCheckedIds(new Set());
  };

  const confirmSelected = () => {
    if (checkedIds.size === 0) return;
    const toConfirm = draftPlots
      .filter((p) => checkedIds.has(p.id))
      .map((p) => ({ ...p, confirmed: true }));
    if (toConfirm.length === 0) return;
    logInfo('PlotsUI', `Confirmed ${toConfirm.length} selected plots`);
    setDraftPlots((prev) => prev.filter((p) => !checkedIds.has(p.id)));
    setConfirmedPlots((prev) => [...toConfirm, ...prev]);
    setCheckedIds(new Set());
  };

  const handleRunOcr = async () => {
    if (!imgRef.current) return;
    const targets = draftPlots.length > 0 ? draftPlots : confirmedPlots;
    if (targets.length === 0) return;

    setOcrProgress(`OCR 0/${targets.length}...`);
    const updated = await ocrPlotNumbers(imgRef.current, targets, (done, total) => {
      setOcrProgress(`OCR ${done}/${total}...`);
    });
    setOcrProgress(null);

    if (draftPlots.length > 0) {
      setDraftPlots(updated);
    } else {
      setConfirmedPlots(updated);
    }
  };

  const allPlots = [...draftPlots, ...confirmedPlots];

  const renderPlotRow = (plot: DetectedPlot, isDraft: boolean) => {
    const isSel = plot.id === selectedId;
    const isChecked = checkedIds.has(plot.id);
    return (
      <Pressable
        key={plot.id}
        onPress={() => setSelectedId(plot.id)}
        style={[
          styles.listItem,
          isDraft ? styles.listItemDraft : styles.listItemSaved,
          isSel && styles.listItemSelected,
        ]}
      >
        <View style={styles.listItemTop}>
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              toggleChecked(plot.id);
            }}
            style={[styles.checkbox, isChecked && styles.checkboxChecked]}
          >
            {isChecked && <Text style={styles.checkboxTick}>✓</Text>}
          </Pressable>
          <TextInput
            style={[
              styles.tagInput,
              plot.needsTag && !plot.plotNumber && styles.tagInputAlert,
            ]}
            value={plot.plotNumber}
            onChangeText={(t) =>
              updatePlot(plot.id, { plotNumber: t, needsTag: t.trim() === '' })
            }
            placeholder="Enter tag / Plot No."
            placeholderTextColor="#b45309"
          />
          <View
            style={[
              styles.stateBadge,
              isDraft ? styles.badgeUnsaved : styles.badgeSaved,
            ]}
          >
            <Text style={styles.stateBadgeText}>
              {isDraft ? 'Unsaved' : 'Saved'}
            </Text>
          </View>
        </View>

        {plot.needsTag && !plot.plotNumber && (
          <Text style={styles.needsTagText}>
            No number detected — please enter a tag
          </Text>
        )}

        <View style={styles.listItemBottom}>
          <View style={styles.statusRow}>
            {(['available', 'reserved', 'sold'] as PlotStatus[]).map((st) => (
              <Pressable
                key={st}
                onPress={() => updatePlot(plot.id, { status: st })}
                style={[
                  styles.statusChip,
                  plot.status === st && {
                    backgroundColor: PLOT_STATUS_COLORS[st],
                    borderColor: PLOT_STATUS_COLORS[st],
                  },
                ]}
              >
                <Text
                  style={[
                    styles.statusChipText,
                    plot.status === st && { color: '#ffffff' },
                  ]}
                >
                  {st[0].toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.itemActions}>
            {isDraft && (
              <Pressable
                style={styles.confirmOneBtn}
                onPress={() => confirmOne(plot)}
              >
                <Text style={styles.confirmOneText}>✓ Save</Text>
              </Pressable>
            )}
            <Pressable
              style={styles.delItemBtn}
              onPress={() => removePlot(plot.id)}
            >
              <Text style={styles.delItemText}>✕</Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnText}>← Trim</Text>
        </Pressable>

        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            Step 2: Plots in {layout.title}
          </Text>
          <Text style={styles.subtitle}>
            {detecting
              ? 'Scanning layout...'
              : `${confirmedPlots.length} saved • ${draftPlots.length} unsaved`}
          </Text>
        </View>

        <View style={styles.actions}>
          <View style={styles.threshGroup}>
            <Text style={styles.threshLabel}>Border {threshold}</Text>
            <Pressable
              style={styles.miniBtn}
              onPress={() => {
                const next = Math.max(90, threshold - 15);
                setThreshold(next);
                if (imgRef.current) runFullScan(imgRef.current, next, confirmedPlots);
              }}
            >
              <Text style={styles.miniBtnText}>−</Text>
            </Pressable>
            <Pressable
              style={styles.miniBtn}
              onPress={() => {
                const next = Math.min(235, threshold + 15);
                setThreshold(next);
                if (imgRef.current) runFullScan(imgRef.current, next, confirmedPlots);
              }}
            >
              <Text style={styles.miniBtnText}>+</Text>
            </Pressable>
          </View>

          <Pressable
            style={[styles.toolBtn, toolMode === 'box' && styles.toolBtnActive]}
            onPress={() => setToolMode((m) => (m === 'box' ? 'select' : 'box'))}
          >
            <Text
              style={[
                styles.toolBtnText,
                toolMode === 'box' && styles.toolBtnTextActive,
              ]}
            >
              {toolMode === 'box' ? 'Drag Box...' : '+ Detect in Box'}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.toolBtn, toolMode === 'wand' && styles.toolBtnActive]}
            onPress={() => setToolMode((m) => (m === 'wand' ? 'select' : 'wand'))}
          >
            <Text
              style={[
                styles.toolBtnText,
                toolMode === 'wand' && styles.toolBtnTextActive,
              ]}
            >
              {toolMode === 'wand' ? 'Click Plot...' : '+ Magic Wand'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.ocrBtn}
            onPress={handleRunOcr}
            disabled={ocrProgress !== null}
          >
            <Text style={styles.ocrBtnText}>
              {ocrProgress ?? 'Read Numbers (OCR)'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.applyBtn}
            onPress={() =>
              onProceedToMap([
                ...confirmedPlots,
                ...draftPlots.map((p) => ({ ...p, confirmed: true })),
              ])
            }
          >
            <Text style={styles.applyBtnText}>Overlay on Map →</Text>
          </Pressable>
        </View>
      </View>

      {/* Main Split: Layout Canvas (left) + Detected Plots List (right) */}
      <View style={styles.splitBody}>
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
                }}
              >
                <img
                  src={layout.uri}
                  alt={layout.title}
                  draggable={false}
                  style={{ width: boxSize.w, height: boxSize.h, display: 'block' }}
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
                    cursor: toolMode === 'select' ? 'pointer' : 'crosshair',
                    touchAction: 'none',
                  }}
                >
                  {allPlots.map((plot) => {
                    const isSel = plot.id === selectedId;
                    const isDraft = !plot.confirmed;
                    const pts = plot.points
                      .map((p) => `${p.x * boxSize.w},${p.y * boxSize.h}`)
                      .join(' ');
                    const fillColor = isDraft
                      ? '#f59e0b'
                      : PLOT_STATUS_COLORS[plot.status];
                    return (
                      <polygon
                        key={plot.id}
                        points={pts}
                        fill={fillColor}
                        fillOpacity={isSel ? 0.65 : isDraft ? 0.32 : 0.35}
                        stroke={
                          isSel ? '#0ea5e9' : isDraft ? '#d97706' : '#ffffff'
                        }
                        strokeWidth={isSel ? 3 : isDraft ? 1.5 : 1}
                        strokeDasharray={isDraft && !isSel ? '4 2' : undefined}
                        onClick={(e) => {
                          if (toolMode !== 'select') return;
                          e.stopPropagation();
                          setSelectedId(plot.id);
                        }}
                      />
                    );
                  })}

                  {dragBox && (
                    <rect
                      x={Math.min(dragBox.x1, dragBox.x2) * boxSize.w}
                      y={Math.min(dragBox.y1, dragBox.y2) * boxSize.h}
                      width={Math.abs(dragBox.x2 - dragBox.x1) * boxSize.w}
                      height={Math.abs(dragBox.y2 - dragBox.y1) * boxSize.h}
                      fill="rgba(14, 165, 233, 0.16)"
                      stroke="#0ea5e9"
                      strokeWidth={2}
                      strokeDasharray="6 3"
                    />
                  )}
                </svg>
              </div>
            )}
          </div>
        </View>

        {/* Right-Side Plots List */}
        <View style={styles.sidebar}>
          <View style={styles.sidebarHeader}>
            <Text style={styles.sidebarTitle}>
              Plots ({allPlots.length})
            </Text>
            {draftPlots.length > 0 && (
              <Pressable
                style={styles.confirmAllBtn}
                onPress={confirmAllDrafts}
              >
                <Text style={styles.confirmAllText}>
                  ✓ Confirm All ({draftPlots.length})
                </Text>
              </Pressable>
            )}
          </View>

          {allPlots.length > 0 && (
            <View style={styles.bulkBar}>
              <Pressable style={styles.selectAllBtn} onPress={toggleSelectAll}>
                <Text style={styles.selectAllText}>
                  {checkedIds.size === allPlots.length
                    ? 'Deselect All'
                    : 'Select All'}
                </Text>
              </Pressable>

              {checkedIds.size > 0 && (
                <View style={styles.bulkActions}>
                  {draftPlots.some((p) => checkedIds.has(p.id)) && (
                    <Pressable
                      style={styles.bulkSaveBtn}
                      onPress={confirmSelected}
                    >
                      <Text style={styles.bulkSaveText}>Save Sel</Text>
                    </Pressable>
                  )}
                  <Pressable
                    style={styles.bulkDeleteBtn}
                    onPress={deleteSelected}
                  >
                    <Text style={styles.bulkDeleteText}>
                      Delete ({checkedIds.size})
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}

          <ScrollView contentContainerStyle={styles.listContent}>
            {draftPlots.length > 0 && (
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionUnsavedTitle}>
                  Newly Detected — Unsaved ({draftPlots.length})
                </Text>
              </View>
            )}
            {draftPlots.map((p) => renderPlotRow(p, true))}

            {confirmedPlots.length > 0 && (
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionSavedTitle}>
                  Confirmed & Saved ({confirmedPlots.length})
                </Text>
              </View>
            )}
            {confirmedPlots.map((p) => renderPlotRow(p, false))}

            {allPlots.length === 0 && !detecting && (
              <Text style={styles.emptyListText}>
                No plots detected yet. Adjust Border (+) or use + Detect in Box.
              </Text>
            )}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0f172a' },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  backBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  backBtnText: { fontSize: 12, fontWeight: '700', color: '#0f172a' },
  titleWrap: { flex: 1, minWidth: 160 },
  title: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 12, color: '#475569', marginTop: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  threshGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  threshLabel: { fontSize: 11, fontWeight: '700', color: '#475569', marginRight: 2 },
  miniBtn: {
    width: 24,
    height: 24,
    borderRadius: 5,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtnText: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  toolBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  toolBtnActive: { backgroundColor: '#0ea5e9', borderColor: '#0284c7' },
  toolBtnText: { fontSize: 12, fontWeight: '700', color: '#0f172a' },
  toolBtnTextActive: { color: '#ffffff' },
  ocrBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#4338ca',
  },
  ocrBtnText: { fontSize: 12, fontWeight: '700', color: '#ffffff' },
  applyBtn: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#16a34a',
  },
  applyBtnText: { fontSize: 12, fontWeight: '800', color: '#ffffff' },
  splitBody: { flex: 1, flexDirection: 'row' },
  canvasWrap: { flex: 1, position: 'relative' },
  sidebar: {
    width: 320,
    backgroundColor: '#ffffff',
    borderLeftWidth: 1,
    borderLeftColor: '#e2e8f0',
  },
  sidebarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  sidebarTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  confirmAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
    backgroundColor: '#16a34a',
  },
  confirmAllText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  bulkBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  selectAllBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  selectAllText: { fontSize: 11, fontWeight: '700', color: '#0f172a' },
  bulkActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bulkSaveBtn: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#16a34a',
  },
  bulkSaveText: { fontSize: 11, fontWeight: '800', color: '#ffffff' },
  bulkDeleteBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#dc2626',
  },
  bulkDeleteText: { fontSize: 11, fontWeight: '800', color: '#ffffff' },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  checkboxTick: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 14,
  },
  listContent: { padding: 10, gap: 8 },
  sectionHeader: { paddingTop: 4, paddingBottom: 2 },
  sectionUnsavedTitle: { fontSize: 11, fontWeight: '800', color: '#b45309', textTransform: 'uppercase' },
  sectionSavedTitle: { fontSize: 11, fontWeight: '800', color: '#15803d', textTransform: 'uppercase' },
  listItem: {
    borderRadius: 10,
    padding: 9,
    borderWidth: 1.5,
    gap: 6,
  },
  listItemDraft: {
    backgroundColor: '#fffbeb',
    borderColor: '#f59e0b',
  },
  listItemSaved: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
  },
  listItemSelected: {
    borderColor: '#0ea5e9',
    borderWidth: 2,
  },
  listItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tagInput: {
    flex: 1,
    height: 30,
    backgroundColor: '#ffffff',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 8,
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  tagInputAlert: {
    borderColor: '#f59e0b',
    backgroundColor: '#fef3c7',
  },
  stateBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeUnsaved: { backgroundColor: '#f59e0b' },
  badgeSaved: { backgroundColor: '#16a34a' },
  stateBadgeText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  needsTagText: { fontSize: 10, fontWeight: '700', color: '#b45309' },
  listItemBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  statusRow: { flexDirection: 'row', gap: 4 },
  statusChip: {
    width: 24,
    height: 22,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusChipText: { fontSize: 10, fontWeight: '800', color: '#334155' },
  itemActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  confirmOneBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#16a34a',
  },
  confirmOneText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  delItemBtn: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#fee2e2',
  },
  delItemText: { color: '#dc2626', fontSize: 11, fontWeight: '800' },
  emptyListText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    paddingVertical: 24,
  },
});
