import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Polygon, Text as SvgText } from 'react-native-svg';
import { EnrichedPlot } from '@/types';
import { SERIF_STYLE } from '@/constants/theme';
import { formatArea, formatCurrency } from '@/utils/format';

type StatusFilter = 'all' | 'available' | 'reserved' | 'sold';

export interface InteractiveLayoutPlotsViewProps {
  layoutImageUrl?: string | null;
  plots: EnrichedPlot[];
  onSelectPlot: (plot: EnrichedPlot) => void;
  onExpandImage?: () => void;
  renderPlotActions?: (plot: EnrichedPlot) => React.ReactNode;
  emptyText?: string;
  eyebrow?: string;
  title?: string;
  showBoxesOnlyOnHover?: boolean;
  enablePanZoom?: boolean;
}

function getPlotColors(status: EnrichedPlot['status']) {
  if (status === 'available') {
    return {
      fill: 'rgba(29, 77, 64, 0.22)',
      hoverFill: 'rgba(29, 77, 64, 0.42)',
      stroke: '#1d4d40',
      textColor: '#102a23',
      cardCls: 'border-[#b7d1b2] bg-[#f4f8f2]',
      badgeBg: 'bg-[#d6e7d3]',
      badgeText: 'text-[#1d4d40]',
      label: 'AVAILABLE',
    };
  }
  if (status === 'reserved') {
    return {
      fill: 'rgba(217, 119, 6, 0.24)',
      hoverFill: 'rgba(217, 119, 6, 0.42)',
      stroke: '#b45309',
      textColor: '#78350f',
      cardCls: 'border-[#e2c28d] bg-[#fdf8ee]',
      badgeBg: 'bg-[#f2dab2]',
      badgeText: 'text-[#6d4512]',
      label: 'BOOKED',
    };
  }
  return {
    fill: 'rgba(100, 116, 139, 0.28)',
    hoverFill: 'rgba(100, 116, 139, 0.45)',
    stroke: '#475569',
    textColor: '#1e293b',
    cardCls: 'border-slate-300 bg-slate-50',
    badgeBg: 'bg-slate-200',
    badgeText: 'text-slate-700',
    label: status === 'blocked' ? 'BLOCKED' : 'SOLD',
  };
}

export function InteractiveLayoutPlotsView({
  layoutImageUrl,
  plots,
  onSelectPlot,
  onExpandImage,
  renderPlotActions,
  emptyText = 'No plots added to this land yet.',
  eyebrow,
  title = 'Layout Masterplan',
  showBoxesOnlyOnHover = false,
  enablePanZoom = true,
}: InteractiveLayoutPlotsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [hoveredPlotId, setHoveredPlotId] = useState<number | null>(null);
  const [leftBoxHeight, setLeftBoxHeight] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const plotsScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const plotOffsetsRef = useRef(new Map<number, number>());
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const dragOriginPanRef = useRef({ x: 0, y: 0 });
  const dragDistanceRef = useRef(0);
  const zoomRef = useRef(1);
  zoomRef.current = zoom;

  const setZoomLevel = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(4, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
    if (clamped === 1) {
      setPan({ x: 0, y: 0 });
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || !enablePanZoom) return;
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      setZoom((prev) => {
        const next = Math.max(1, Math.min(4, Number((prev + delta).toFixed(2))));
        if (next === 1) setPan({ x: 0, y: 0 });
        return next;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [enablePanZoom, layoutImageUrl]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !enablePanZoom) return;
    const onMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      dragDistanceRef.current = Math.max(
        dragDistanceRef.current,
        Math.hypot(dx, dy)
      );
      const maxPan = 260 * zoomRef.current;
      setPan({
        x: Math.max(-maxPan, Math.min(maxPan, dragOriginPanRef.current.x + dx)),
        y: Math.max(-maxPan, Math.min(maxPan, dragOriginPanRef.current.y + dy)),
      });
    };
    const onMouseUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [enablePanZoom]);

  const handleLayoutPlotHover = (plotId: number) => {
    setHoveredPlotId(plotId);
    const offset = plotOffsetsRef.current.get(plotId);
    if (offset !== undefined) {
      plotsScrollRef.current?.scrollTo({ y: offset, animated: true });
    }
  };

  const counts = useMemo(() => {
    const available = plots.filter((p) => p.status === 'available').length;
    const reserved = plots.filter((p) => p.status === 'reserved').length;
    const sold = plots.filter(
      (p) => p.status === 'sold' || p.status === 'blocked'
    ).length;
    return { total: plots.length, available, reserved, sold };
  }, [plots]);

  const filteredPlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plots.filter((p) => {
      if (statusFilter === 'available' && p.status !== 'available') return false;
      if (statusFilter === 'reserved' && p.status !== 'reserved') return false;
      if (
        statusFilter === 'sold' &&
        p.status !== 'sold' &&
        p.status !== 'blocked'
      ) {
        return false;
      }
      if (q && !p.plot_number.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [plots, search, statusFilter]);

  const hasClickablePolygons = useMemo(
    () =>
      plots.some(
        (p) =>
          (p.layout_polygon && p.layout_polygon.length >= 3) ||
          (p.layout_centroid && p.layout_centroid.length === 2)
      ),
    [plots]
  );

  return (
    <View className="flex-col gap-4 lg:flex-row lg:items-start">
      {/* LEFT: Layout Picture with Clickable Plot Buttons */}
      <View
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h > 0) setLeftBoxHeight(h);
        }}
        className="w-full rounded-2xl border border-[#dce3da] bg-white p-3.5 shadow-sm lg:w-[56%]"
      >
        <View className="mb-2.5 flex-row flex-wrap items-center justify-between gap-2">
          <View className="flex-1 pr-2">
            {eyebrow ? (
              <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#8c6d46]">
                {eyebrow}
              </Text>
            ) : null}
            <Text
              style={eyebrow ? SERIF_STYLE : undefined}
              className={
                eyebrow
                  ? 'text-lg font-semibold text-[#1d4d40]'
                  : 'text-sm font-bold text-[#1d4d40]'
              }
            >
              {title}
            </Text>
            <Text className="text-[11px] text-[#5C6B62]">
              {Platform.OS === 'web' && enablePanZoom && layoutImageUrl
                ? 'Scroll to zoom • Click & hold to move • Tap any plot for details'
                : hasClickablePolygons
                  ? 'Click any plot on the layout to open its details'
                  : 'Layout drawing preview'}
            </Text>
          </View>
          <View className="flex-row flex-wrap items-center gap-1.5">
            {Platform.OS === 'web' && enablePanZoom && layoutImageUrl && (
              <View className="flex-row items-center rounded-lg border border-[#dce3da] bg-[#f7f8f4]">
                <Pressable
                  onPress={() => setZoomLevel(zoom - 0.35)}
                  className="px-2 py-1"
                >
                  <Text className="text-xs font-bold text-[#1d4d40]">−</Text>
                </Pressable>
                <Text className="min-w-[40px] text-center text-[11px] font-bold text-[#1d4d40]">
                  {Math.round(zoom * 100)}%
                </Text>
                <Pressable
                  onPress={() => setZoomLevel(zoom + 0.35)}
                  className="px-2 py-1"
                >
                  <Text className="text-xs font-bold text-[#1d4d40]">+</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="border-l border-[#dce3da] px-2 py-1"
                >
                  <Text className="text-[11px] font-semibold text-[#5c6b62]">
                    Reset
                  </Text>
                </Pressable>
              </View>
            )}
            {layoutImageUrl && onExpandImage && (
              <Pressable
                onPress={onExpandImage}
                className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-2.5 py-1"
              >
                <Text className="text-[11px] font-bold text-[#1d4d40]">
                  Expand ↗
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        {layoutImageUrl ? (
          Platform.OS === 'web' ? (
            <div
              ref={viewportRef}
              onMouseDown={(e) => {
                if (!enablePanZoom) return;
                isDraggingRef.current = true;
                setIsDragging(true);
                dragDistanceRef.current = 0;
                dragStartRef.current = { x: e.clientX, y: e.clientY };
                dragOriginPanRef.current = { ...pan };
              }}
              style={{
                touchAction: enablePanZoom ? 'none' : 'auto',
                cursor: enablePanZoom ? (isDragging ? 'grabbing' : 'grab') : 'default',
              }}
              className="flex w-full select-none items-center justify-center overflow-hidden rounded-xl border border-[#dce3da] bg-[#eef2ea] p-2"
            >
              <div
                style={{
                  transformOrigin: 'center center',
                  transform: enablePanZoom
                    ? `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
                    : undefined,
                  transition: isDragging ? 'none' : 'transform 75ms ease-out',
                }}
                className="relative inline-block max-w-full overflow-hidden rounded"
              >
                <img
                  src={layoutImageUrl}
                  alt="Layout Masterplan"
                  className="block max-h-[540px] max-w-full object-contain select-none"
                  draggable={false}
                />
                {hasClickablePolygons && (
                  <Svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                    }}
                  >
                    {plots.map((p) => {
                      const colors = getPlotColors(p.status);
                      const isHovered = hoveredPlotId === p.id;
                      const poly = p.layout_polygon;
                      const centroid = p.layout_centroid;
                      if (poly && poly.length >= 3) {
                        const pts = poly
                          .map(([x, y]) => `${x},${y}`)
                          .join(' ');
                        const cx =
                          centroid && centroid.length === 2
                            ? centroid[0]
                            : poly.reduce((s, pt) => s + pt[0], 0) / poly.length;
                        const cy =
                          centroid && centroid.length === 2
                            ? centroid[1]
                            : poly.reduce((s, pt) => s + pt[1], 0) / poly.length;
                        const plotLabel = p.plot_number.replace(/^plot\s*/i, '');
                        const polyFill = showBoxesOnlyOnHover
                          ? isHovered
                            ? colors.fill
                            : 'transparent'
                          : isHovered
                            ? colors.hoverFill
                            : colors.fill;
                        const polyStroke = showBoxesOnlyOnHover
                          ? isHovered
                            ? colors.stroke
                            : 'none'
                          : colors.stroke;
                        const polyStrokeWidth = showBoxesOnlyOnHover
                          ? isHovered
                            ? 0.45
                            : 0
                          : isHovered
                            ? 0.55
                            : 0.3;
                        const fontSize = showBoxesOnlyOnHover
                          ? isHovered
                            ? '2.85'
                            : '2.35'
                          : '2.1';
                        return (
                          <React.Fragment key={p.id}>
                            <Polygon
                              points={pts}
                              fill={polyFill}
                              stroke={polyStroke}
                              strokeWidth={polyStrokeWidth}
                              onPress={() => {
                                if (dragDistanceRef.current > 5) return;
                                onSelectPlot(p);
                              }}
                              // @ts-ignore web pointer events
                              onClick={() => {
                                if (dragDistanceRef.current > 5) return;
                                onSelectPlot(p);
                              }}
                              onMouseEnter={() => handleLayoutPlotHover(p.id)}
                              onMouseLeave={() =>
                                setHoveredPlotId((cur) =>
                                  cur === p.id ? null : cur
                                )
                              }
                              style={{ cursor: 'pointer' } as any}
                            />
                            {showBoxesOnlyOnHover && (
                              <SvgText
                                x={cx}
                                y={cy}
                                fill="rgba(255,255,255,0.95)"
                                stroke="rgba(255,255,255,0.95)"
                                strokeWidth={0.55}
                                fontSize={fontSize}
                                fontWeight="bold"
                                textAnchor="middle"
                                alignmentBaseline="central"
                                // @ts-ignore web pointerEvents
                                pointerEvents="none"
                              >
                                {plotLabel}
                              </SvgText>
                            )}
                            <SvgText
                              x={cx}
                              y={cy}
                              fill={
                                showBoxesOnlyOnHover
                                  ? isHovered
                                    ? '#8c6d46'
                                    : colors.stroke
                                  : colors.textColor
                              }
                              fontSize={fontSize}
                              fontWeight="bold"
                              textAnchor="middle"
                              alignmentBaseline="central"
                              // @ts-ignore web pointerEvents
                              pointerEvents="none"
                            >
                              {plotLabel}
                            </SvgText>
                          </React.Fragment>
                        );
                      }
                      return null;
                    })}
                  </Svg>
                )}
              </div>
            </div>
          ) : (
            <View className="h-[320px] w-full overflow-hidden rounded-xl border border-[#dce3da] bg-[#eef2ea]">
              <Image
                source={{ uri: layoutImageUrl }}
                className="h-full w-full"
                resizeMode="contain"
              />
            </View>
          )
        ) : (
          <View className="h-[320px] w-full items-center justify-center rounded-xl border border-dashed border-[#dce3da] bg-[#f7f8f4]">
            <Text className="text-xs font-semibold text-[#5C6B62]">
              No layout picture uploaded yet
            </Text>
          </View>
        )}

        {/* Compact Status Legend */}
        <View className="mt-2.5 flex-row flex-wrap items-center gap-3">
          <View className="flex-row items-center gap-1.5">
            <View className="h-2.5 w-2.5 rounded-sm border border-[#1d4d40] bg-[#d6e7d3]" />
            <Text className="text-[11px] font-semibold text-[#5C6B62]">
              Available ({counts.available})
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <View className="h-2.5 w-2.5 rounded-sm border border-[#b45309] bg-[#f2dab2]" />
            <Text className="text-[11px] font-semibold text-[#5C6B62]">
              Booked ({counts.reserved})
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <View className="h-2.5 w-2.5 rounded-sm border border-slate-600 bg-slate-200" />
            <Text className="text-[11px] font-semibold text-[#5C6B62]">
              Sold ({counts.sold})
            </Text>
          </View>
        </View>
      </View>

      {/* RIGHT: Scrollable Plots List matching Left Layout Image Height */}
      <View
        style={
          Platform.OS === 'web' && leftBoxHeight > 0
            ? { height: leftBoxHeight, maxHeight: leftBoxHeight }
            : { maxHeight: 540 }
        }
        className="w-full flex-1 overflow-hidden rounded-2xl border border-[#dce3da] bg-white p-3.5 shadow-sm"
      >
        <View className="mb-2.5 gap-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-bold text-[#1d4d40]">
              Plots ({filteredPlots.length}/{counts.total})
            </Text>
            <Text className="text-[11px] text-[#5C6B62]">
              Click any plot for details
            </Text>
          </View>

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search plot #..."
            placeholderTextColor="#8B968E"
            className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-1.5 text-xs text-[#1d4d40]"
          />

          <View className="flex-row flex-wrap gap-1.5">
            {(
              [
                { key: 'all', label: `All (${counts.total})` },
                { key: 'available', label: `Available (${counts.available})` },
                { key: 'reserved', label: `Booked (${counts.reserved})` },
                { key: 'sold', label: `Sold (${counts.sold})` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setStatusFilter(tab.key)}
                  className={`rounded-full border px-2.5 py-1 ${
                    active
                      ? 'border-[#1d4d40] bg-[#1d4d40]'
                      : 'border-[#dce3da] bg-[#f7f8f4]'
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      active ? 'text-white' : 'text-[#52645c]'
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <ScrollView
          ref={plotsScrollRef}
          className="flex-1"
          showsVerticalScrollIndicator={true}
          contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
        >
          {filteredPlots.length === 0 ? (
            <View className="items-center justify-center rounded-xl border border-dashed border-[#dce3da] bg-[#f7f8f4] py-12">
              <Text className="text-xs font-semibold text-[#5C6B62]">
                {plots.length === 0 ? emptyText : 'No plots match this filter.'}
              </Text>
            </View>
          ) : (
            filteredPlots.map((p) => {
              const colors = getPlotColors(p.status);
              const totalUnits = p.total_fraction_units || 0;
              const availUnits = p.available_fraction_units || 0;
              const availArea =
                p.available_area_sqft !== undefined
                  ? Number(p.available_area_sqft)
                  : totalUnits > 0
                    ? (Number(p.area_sqft || 0) * availUnits) / totalUnits
                    : 0;
              const isHovered = hoveredPlotId === p.id;
              return (
                <Pressable
                  key={p.id}
                  onLayout={(e) =>
                    plotOffsetsRef.current.set(p.id, e.nativeEvent.layout.y)
                  }
                  onPress={() => onSelectPlot(p)}
                  // @ts-ignore web hover
                  onMouseEnter={() => setHoveredPlotId(p.id)}
                  onMouseLeave={() =>
                    setHoveredPlotId((cur) => (cur === p.id ? null : cur))
                  }
                  className={`rounded-xl border px-3.5 py-2.5 transition-colors ${colors.cardCls}`}
                  style={isHovered ? {
                    backgroundColor: 'rgba(128, 128, 0, 0.8)',
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: 3 },
                    shadowOpacity: 0.2,
                    shadowRadius: 6,
                    elevation: 5,
                  }
                : undefined}
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2">
                      <Text className={`text-sm font-extrabold text-[#1d4d40]
                        ${isHovered ? 'text-[#ffffff]' : ''
                        }`}>
                        {p.plot_number}
                      </Text>
                      {p.facing ? (
                        <Text className={`text-[11px] font-medium text-[#5C6B62]
                        ${isHovered ? 'text-[#ffffff]' : ''
                        }`}>
                          • {p.facing}
                        </Text>
                      ) : null}
                    </View>
                    <View className={`rounded-full px-2 py-0.5 ${colors.badgeBg}`}>
                      <Text className={`text-[10px] font-bold ${colors.badgeText}`}>
                        {colors.label}
                      </Text>
                    </View>
                  </View>

                  <View className="mt-1.5 flex-row flex-wrap items-center justify-between gap-2">
                    <Text className={`text-xs font-semibold text-[#2d4a3e]
                    ${isHovered ? 'text-[#ffffff]' : ''
                    }`}>
                      {formatArea(p.area_sqft)}
                      {p.status === 'available' && totalUnits > 0
                        ? ` • ${formatArea(availArea)} left`
                        : ''}
                    </Text>
                    <Text className={`text-xs font-extrabold text-[#1d4d40]
                    ${isHovered ? 'text-[#ffffff]' : ''
                    } `}>
                      {formatCurrency(p.total_price)}
                    </Text>
                  </View>

                  {renderPlotActions ? (
                    <View className="mt-2 flex-row flex-wrap gap-1.5 border-t border-black/10 pt-2">
                      {renderPlotActions(p)}
                    </View>
                  ) : null}
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </View>
    </View>
  );
}
