import React, { useMemo, useRef, useState } from 'react';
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
import { formatArea, formatCurrency } from '@/utils/format';

type StatusFilter = 'all' | 'available' | 'reserved' | 'sold';

export interface InteractiveLayoutPlotsViewProps {
  layoutImageUrl?: string | null;
  plots: EnrichedPlot[];
  onSelectPlot: (plot: EnrichedPlot) => void;
  onExpandImage?: () => void;
  renderPlotActions?: (plot: EnrichedPlot) => React.ReactNode;
  emptyText?: string;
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
}: InteractiveLayoutPlotsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [hoveredPlotId, setHoveredPlotId] = useState<number | null>(null);
  const [leftBoxHeight, setLeftBoxHeight] = useState<number>(0);
  const plotsScrollRef = useRef<ScrollView>(null);
  const plotOffsetsRef = useRef(new Map<number, number>());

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
          <View className="flex-1">
            <Text className="text-sm font-bold text-[#1d4d40]">
              Layout Masterplan
            </Text>
            <Text className="text-[11px] text-[#5C6B62]">
              {hasClickablePolygons
                ? 'Click any plot on the layout to open its details'
                : 'Layout drawing preview'}
            </Text>
          </View>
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

        {layoutImageUrl ? (
          Platform.OS === 'web' ? (
            <div className="flex w-full items-center justify-center overflow-hidden rounded-xl border border-[#dce3da] bg-[#eef2ea] p-2">
              <div className="relative inline-block max-w-full overflow-hidden rounded">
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
                        return (
                          <React.Fragment key={p.id}>
                            <Polygon
                              points={pts}
                              fill={isHovered ? colors.hoverFill : colors.fill}
                              stroke={colors.stroke}
                              strokeWidth={isHovered ? 0.55 : 0.3}
                              onPress={() => onSelectPlot(p)}
                              // @ts-ignore web pointer events
                              onClick={() => onSelectPlot(p)}
                              onMouseEnter={() => handleLayoutPlotHover(p.id)}
                              onMouseLeave={() =>
                                setHoveredPlotId((cur) =>
                                  cur === p.id ? null : cur
                                )
                              }
                              style={{ cursor: 'pointer' } as any}
                            />
                            <SvgText
                              x={cx}
                              y={cy}
                              fill={colors.textColor}
                              fontSize="2.1"
                              fontWeight="bold"
                              textAnchor="middle"
                              alignmentBaseline="central"
                              // @ts-ignore web pointerEvents
                              pointerEvents="none"
                            >
                              {p.plot_number.replace(/^plot\s*/i, '')}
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
