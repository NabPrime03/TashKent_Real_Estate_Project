import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, TextInput, View } from 'react-native';
import Svg, { G, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import {
  assignPlotNumber,
  cleanLayoutBlueprint,
  CropRect,
  cropLayoutImage,
  deletePlotAndRenumber,
  DetectedPlot,
  detectLayoutPlots,
  detectPlotInBox,
  sortPlotsInRegion,
  sortPlotsPreset,
  swapPlotNumbers,
} from '../../../../layout_plot_engine';

type ToolMode = 'none' | 'drag_detect' | 'remove' | 'number' | 'swap' | 'area_sort';
type SortMode = 'col' | 'row' | 'bottom_up';

interface LayoutPlotDetectorPanelProps {
  layoutImageUrl: string | null;
  autoRunOnMount?: boolean;
  onPlotsDetected: (plots: DetectedPlot[]) => void;
}

export const LayoutPlotDetectorPanel: React.FC<LayoutPlotDetectorPanelProps> = ({
  layoutImageUrl,
  autoRunOnMount = true,
  onPlotsDetected,
}) => {
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [workingUri, setWorkingUri] = useState<string | null>(layoutImageUrl);
  const [cleanedUri, setCleanedUri] = useState<string | null>(null);
  const [plots, setPlots] = useState<DetectedPlot[]>([]);
  const [tiltDeg, setTiltDeg] = useState<number>(0);

  const [tool, setTool] = useState<ToolMode>('none');
  const [nextNum, setNextNum] = useState(1);
  const [swapSourceId, setSwapSourceId] = useState<number | null>(null);
  const [areaSortMode, setAreaSortMode] = useState<SortMode>('col');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  // Cropper state
  const [showCropper, setShowCropper] = useState(false);
  const [cropRect, setCropRect] = useState<CropRect>({ x: 4, y: 4, w: 56, h: 92 });
  const cropDragRef = useRef<{ x: number; y: number } | null>(null);
  const cropWrapRef = useRef<HTMLDivElement | null>(null);

  // Blueprint drag box state (for Drag Box to Detect & Drag Area to Sort)
  const [dragBox, setDragBox] = useState<CropRect | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const hasAutoRunRef = useRef(false);

  const commitPlots = (next: DetectedPlot[]) => {
    setPlots(next);
    onPlotsDetected(next);
  };

  const runDetectionPipeline = async (sourceUri: string) => {
    if (Platform.OS !== 'web' || !sourceUri) return;
    setDetecting(true);
    setError(null);
    try {
      const cleaned = await cleanLayoutBlueprint(sourceUri, {
        connectPasses: 2,
        minDashPx: 9,
        removeText: true,
      });
      setCleanedUri(cleaned.uri);
      const res = await detectLayoutPlots(cleaned.uri, {
        removeText: true,
        dashSealPx: 5,
        sortMode: 'col',
      });
      setTiltDeg(res.tiltDeg);
      commitPlots(res.plots);
      setSelectedId(res.plots[0]?.id ?? null);
    } catch (err: any) {
      setError(err?.message || 'Could not detect plots from this layout image.');
    } finally {
      setDetecting(false);
    }
  };

  useEffect(() => {
    setWorkingUri(layoutImageUrl);
    setCleanedUri(null);
    hasAutoRunRef.current = false;
  }, [layoutImageUrl]);

  useEffect(() => {
    if (autoRunOnMount && layoutImageUrl && !hasAutoRunRef.current && Platform.OS === 'web') {
      hasAutoRunRef.current = true;
      runDetectionPipeline(layoutImageUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutImageUrl, autoRunOnMount]);

  if (Platform.OS !== 'web') {
    return (
      <View className="rounded-xl border border-[#dce3da] bg-[#f7f8f4] p-4">
        <Text className="text-xs text-[#5C6B62]">
          Interactive layout plot auto-detection is available on the web admin portal.
        </Text>
      </View>
    );
  }

  if (!layoutImageUrl) {
    return (
      <View className="rounded-xl border border-dashed border-[#dce3da] bg-[#f7f8f4] p-5">
        <Text className="text-xs font-semibold text-[#5C6B62]">
          Upload a layout image in Step 1 to auto-detect plots here.
        </Text>
      </View>
    );
  }

  const getRelPct = (el: HTMLDivElement | null, clientX: number, clientY: number) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return {
      x: Number(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)).toFixed(2)),
      y: Number(Math.max(0, Math.min(100, ((clientY - r.top) / r.height) * 100)).toFixed(2)),
    };
  };

  const handleApplyCrop = async () => {
    if (!layoutImageUrl) return;
    setDetecting(true);
    try {
      const cropped = await cropLayoutImage(layoutImageUrl, cropRect);
      setWorkingUri(cropped.uri);
      setShowCropper(false);
      await runDetectionPipeline(cropped.uri);
    } catch (err: any) {
      setError(err?.message || 'Crop failed.');
      setDetecting(false);
    }
  };

  const handlePlotPress = (plotId: number) => {
    if (tool === 'remove') {
      const next = deletePlotAndRenumber(plots, plotId);
      commitPlots(next);
      if (selectedId === plotId) setSelectedId(null);
      return;
    }
    if (tool === 'number') {
      const next = assignPlotNumber(plots, plotId, nextNum);
      commitPlots(next);
      setSelectedId(nextNum);
      setNextNum((n) => n + 1);
      return;
    }
    if (tool === 'swap') {
      if (swapSourceId === null) {
        setSwapSourceId(plotId);
        setSelectedId(plotId);
      } else if (swapSourceId === plotId) {
        setSwapSourceId(null);
      } else {
        const next = swapPlotNumbers(plots, swapSourceId, plotId);
        commitPlots(next);
        setSwapSourceId(null);
        setSelectedId(plotId);
      }
      return;
    }
    setSelectedId(plotId);
  };

  const handleBoxComplete = async (box: CropRect) => {
    if (box.w < 1.5 || box.h < 1.5) return;
    if (tool === 'area_sort') {
      const next = sortPlotsInRegion(plots, box, areaSortMode);
      commitPlots(next);
      return;
    }
    if (tool === 'drag_detect') {
      const scanUri = cleanedUri || workingUri;
      if (!scanUri) return;
      setDetecting(true);
      try {
        const found = await detectPlotInBox(scanUri, box, tiltDeg, {
          removeText: true,
          dashSealPx: 5,
        });
        if (found.length > 0) {
          let nextId = plots.length + 1;
          const added = found.map((p) => {
            const id = nextId++;
            return { ...p, id, label: `Plot ${id}` };
          });
          commitPlots([...plots, ...added]);
        }
      } catch (err: any) {
        setError(err?.message || 'Could not detect plot inside box.');
      } finally {
        setDetecting(false);
      }
    }
  };

  const toggleTool = (target: ToolMode) => {
    setTool((prev) => (prev === target ? 'none' : target));
    if (target !== 'swap') setSwapSourceId(null);
    if (target === 'number') setNextNum(1);
  };

  const activeDisplayUri = workingUri || layoutImageUrl;

  return (
    <View className="space-y-3">
      {/* Top Action Strip */}
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="flex-row flex-wrap items-center gap-1.5">
          <Pressable
            onPress={() => runDetectionPipeline(activeDisplayUri)}
            disabled={detecting}
            className="rounded-lg bg-[#1d4d40] px-3 py-1.5"
          >
            <Text className="text-xs font-bold text-white">
              {detecting ? 'Detecting...' : '✨ Re-Detect Plots'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setShowCropper((s) => !s)}
            className="rounded-lg border border-[#1d4d40] bg-[#eaf0e8] px-3 py-1.5"
          >
            <Text className="text-xs font-bold text-[#1d4d40]">
              {showCropper ? 'Close Crop' : '✂️ Crop Layout'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => toggleTool('drag_detect')}
            className={`rounded-lg border px-2.5 py-1.5 ${
              tool === 'drag_detect' ? 'border-[#b45309] bg-[#b45309]' : 'border-[#dce3da] bg-[#f7f8f4]'
            }`}
          >
            <Text className={`text-xs font-bold ${tool === 'drag_detect' ? 'text-white' : 'text-[#1d4d40]'}`}>
              ⬜ Drag Box to Detect
            </Text>
          </Pressable>
          <Pressable
            onPress={() => toggleTool('remove')}
            className={`rounded-lg border px-2.5 py-1.5 ${
              tool === 'remove' ? 'border-rose-600 bg-rose-600' : 'border-[#dce3da] bg-[#f7f8f4]'
            }`}
          >
            <Text className={`text-xs font-bold ${tool === 'remove' ? 'text-white' : 'text-[#1d4d40]'}`}>
              🗑️ Delete Plot
            </Text>
          </Pressable>
        </View>

        <View className="rounded-full bg-[#eaf0e8] px-3 py-1">
          <Text className="text-xs font-extrabold text-[#1d4d40]">
            {plots.length} Plots Detected
          </Text>
        </View>
      </View>

      {/* Numbering & Sorting Bar */}
      <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] px-3 py-2">
        <View className="flex-row flex-wrap items-center gap-1.5">
          <Pressable
            onPress={() => toggleTool('number')}
            className={`rounded-lg border px-2.5 py-1 ${
              tool === 'number' ? 'border-[#1d4d40] bg-[#1d4d40]' : 'border-[#dce3da] bg-white'
            }`}
          >
            <Text className={`text-[11px] font-bold ${tool === 'number' ? 'text-white' : 'text-[#1d4d40]'}`}>
              🔢 Click-to-Number
            </Text>
          </Pressable>
          {tool === 'number' && (
            <View className="flex-row items-center gap-1 rounded-lg border border-[#dce3da] bg-white px-2 py-0.5">
              <Text className="text-[11px] font-bold text-[#5C6B62]">Next #:</Text>
              <TextInput
                value={String(nextNum)}
                keyboardType="numeric"
                onChangeText={(v) => setNextNum(Math.max(1, Number(v.replace(/[^0-9]/g, '')) || 1))}
                className="w-10 text-[11px] font-extrabold text-[#1d4d40] outline-none"
              />
            </View>
          )}
          <Pressable
            onPress={() => toggleTool('swap')}
            className={`rounded-lg border px-2.5 py-1 ${
              tool === 'swap' ? 'border-[#b45309] bg-[#b45309]' : 'border-[#dce3da] bg-white'
            }`}
          >
            <Text className={`text-[11px] font-bold ${tool === 'swap' ? 'text-white' : 'text-[#1d4d40]'}`}>
              {tool === 'swap'
                ? swapSourceId
                  ? `🔁 Tap 2nd Plot (Swap #${swapSourceId})`
                  : '🔁 Tap 1st Plot'
                : '🔁 Swap Two'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => toggleTool('area_sort')}
            className={`rounded-lg border px-2.5 py-1 ${
              tool === 'area_sort' ? 'border-[#1d4d40] bg-[#1d4d40]' : 'border-[#dce3da] bg-white'
            }`}
          >
            <Text className={`text-[11px] font-bold ${tool === 'area_sort' ? 'text-white' : 'text-[#1d4d40]'}`}>
              📐 Drag Area to Sort
            </Text>
          </Pressable>
          {tool === 'area_sort' && (
            <View className="flex-row gap-1">
              {(['col', 'row', 'bottom_up'] as SortMode[]).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setAreaSortMode(m)}
                  className={`rounded border px-2 py-0.5 ${
                    areaSortMode === m ? 'border-[#1d4d40] bg-[#eaf0e8]' : 'border-[#dce3da] bg-white'
                  }`}
                >
                  <Text className="text-[10px] font-bold text-[#1d4d40]">
                    {m === 'col' ? 'Col' : m === 'row' ? 'Row' : 'Bottom↑'}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View className="flex-row items-center gap-1">
          <Text className="text-[11px] font-bold text-[#5C6B62]">Sort All:</Text>
          {(['col', 'row', 'bottom_up'] as SortMode[]).map((m) => (
            <Pressable
              key={m}
              onPress={() => commitPlots(sortPlotsPreset(plots, m))}
              className="rounded-lg border border-[#dce3da] bg-white px-2 py-1"
            >
              <Text className="text-[10px] font-bold text-[#1d4d40]">
                {m === 'col' ? 'Col-Wise' : m === 'row' ? 'Row-Wise' : 'Bottom↑'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {error && (
        <View className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
          <Text className="text-xs font-semibold text-rose-700">{error}</Text>
        </View>
      )}

      {/* Optional Cropper Box */}
      {showCropper && (
        <View className="space-y-2 rounded-xl border border-[#e2c28d] bg-[#fdf8ee] p-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-bold text-[#1d4d40]">
              Drag a rectangle over just the plot diagram (exclude tables/title blocks)
            </Text>
            <Pressable onPress={handleApplyCrop} className="rounded-lg bg-[#1d4d40] px-3 py-1.5">
              <Text className="text-xs font-bold text-white">Crop &amp; Detect</Text>
            </Pressable>
          </View>
          <div
            ref={cropWrapRef}
            onMouseDown={(e) => {
              const pt = getRelPct(cropWrapRef.current, e.clientX, e.clientY);
              if (!pt) return;
              cropDragRef.current = pt;
              setCropRect({ x: pt.x, y: pt.y, w: 1, h: 1 });
            }}
            onMouseMove={(e) => {
              if (!cropDragRef.current) return;
              const pt = getRelPct(cropWrapRef.current, e.clientX, e.clientY);
              if (!pt) return;
              setCropRect({
                x: Math.min(cropDragRef.current.x, pt.x),
                y: Math.min(cropDragRef.current.y, pt.y),
                w: Math.max(2, Math.abs(pt.x - cropDragRef.current.x)),
                h: Math.max(2, Math.abs(pt.y - cropDragRef.current.y)),
              });
            }}
            onMouseUp={() => {
              cropDragRef.current = null;
            }}
            style={{
              position: 'relative',
              width: 'fit-content',
              marginLeft: 'auto',
              marginRight: 'auto',
              cursor: 'crosshair',
              userSelect: 'none',
            }}
          >
            <img
              src={layoutImageUrl}
              alt="Crop blueprint"
              style={{ maxHeight: 360, maxWidth: '100%', display: 'block', pointerEvents: 'none' }}
            />
            <Svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
              <Rect
                x={cropRect.x}
                y={cropRect.y}
                width={cropRect.w}
                height={cropRect.h}
                fill="rgba(198,173,120,0.22)"
                stroke="#b45309"
                strokeWidth="0.6"
                strokeDasharray="1.5 1"
              />
            </Svg>
          </div>
        </View>
      )}

      {/* Interactive Blueprint + SVG Polygons */}
      <View className="relative overflow-hidden rounded-xl border border-[#dce3da] bg-[#f7f8f4] p-2">
        {detecting && (
          <View className="mb-2 flex-row items-center gap-2 rounded-lg bg-[#eaf0e8] px-3 py-1.5">
            <ActivityIndicator size="small" color="#1d4d40" />
            <Text className="text-xs font-bold text-[#1d4d40]">
              Running layout cleanup &amp; plot detection...
            </Text>
          </View>
        )}

        <div
          ref={wrapRef}
          onMouseDown={(e) => {
            if (tool !== 'drag_detect' && tool !== 'area_sort') return;
            const pt = getRelPct(wrapRef.current, e.clientX, e.clientY);
            if (!pt) return;
            dragStartRef.current = pt;
            setDragBox({ x: pt.x, y: pt.y, w: 0, h: 0 });
          }}
          onMouseMove={(e) => {
            if (!dragStartRef.current) return;
            const pt = getRelPct(wrapRef.current, e.clientX, e.clientY);
            if (!pt) return;
            setDragBox({
              x: Math.min(dragStartRef.current.x, pt.x),
              y: Math.min(dragStartRef.current.y, pt.y),
              w: Math.abs(pt.x - dragStartRef.current.x),
              h: Math.abs(pt.y - dragStartRef.current.y),
            });
          }}
          onMouseUp={() => {
            if (dragStartRef.current && dragBox) {
              const completed = dragBox;
              dragStartRef.current = null;
              setDragBox(null);
              handleBoxComplete(completed);
            }
          }}
          style={{
            position: 'relative',
            width: 'fit-content',
            marginLeft: 'auto',
            marginRight: 'auto',
            cursor: tool === 'drag_detect' || tool === 'area_sort' ? 'crosshair' : 'default',
            userSelect: 'none',
          }}
        >
          <img
            src={activeDisplayUri}
            alt="Detected layout"
            style={{ maxHeight: 460, maxWidth: '100%', display: 'block', pointerEvents: 'none' }}
          />
          <Svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
          >
            {plots.map((p) => {
              const isSel = p.id === selectedId || p.id === swapSourceId;
              const isRemove = tool === 'remove';
              const pts = p.polygon.map(([x, y]) => `${x},${y}`).join(' ');
              return (
                <G key={p.id} onPress={() => handlePlotPress(p.id)}>
                  <Polygon
                    points={pts}
                    fill={
                      isRemove
                        ? 'rgba(225,29,72,0.22)'
                        : isSel
                          ? 'rgba(198,173,120,0.52)'
                          : 'rgba(45,106,79,0.28)'
                    }
                    stroke={isRemove ? '#be123c' : isSel ? '#b45309' : '#1d4d40'}
                    strokeWidth={isSel ? 0.55 : 0.3}
                  />
                  <SvgText
                    x={p.centroid[0]}
                    y={p.centroid[1]}
                    fill={isRemove ? '#881337' : '#1d4d40'}
                    fontSize="1.65"
                    fontWeight="bold"
                    textAnchor="middle"
                    alignmentBaseline="middle"
                  >
                    {p.id}
                  </SvgText>
                </G>
              );
            })}
            {dragBox && (
              <Rect
                x={dragBox.x}
                y={dragBox.y}
                width={dragBox.w}
                height={dragBox.h}
                fill="rgba(180,83,9,0.2)"
                stroke="#b45309"
                strokeWidth="0.45"
                strokeDasharray="1.2 0.8"
              />
            )}
          </Svg>
        </div>
      </View>
    </View>
  );
};
