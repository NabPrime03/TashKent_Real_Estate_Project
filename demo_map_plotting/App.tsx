import React, { useRef, useState } from 'react';
import {
  Image,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LayoutPlotsDetector } from './src/components/LayoutPlotsDetector';
import { LeafletView } from './src/components/LeafletView';
import { MapLibreView } from './src/components/MapLibreView';
import { OverlayControlsBar } from './src/components/OverlayControlsBar';
import { PlaceSearchBar } from './src/components/PlaceSearchBar';
import { PlotsGalleryView } from './src/components/PlotsGalleryView';
import { PlotTrimEditor } from './src/components/PlotTrimEditor';
import { SlidingPillSwitch } from './src/components/SlidingPillSwitch';
import type {
  AppTab,
  BasemapStyle,
  DetectedPlot,
  MapControlsHandle,
  MapEngine,
  MapViewportState,
  PlotOverlayState,
  SearchLocation,
  UploadedPlot,
} from './src/types/map';
import {
  computeOverlayBoxSize,
  PLOT_STATUS_COLORS,
} from './src/utils/overlayBounds';
import { logInfo } from './src/utils/logger';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('map');
  const [engine, setEngine] = useState<MapEngine>('maplibre');
  const [basemap, setBasemap] = useState<BasemapStyle>('street');
  const [viewport, setViewport] = useState<MapViewportState | null>(null);
  const [searchMarker, setSearchMarker] = useState<SearchLocation | null>(null);
  const [uploadedPlots, setUploadedPlots] = useState<UploadedPlot[]>([]);
  const [trimmingPlot, setTrimmingPlot] = useState<UploadedPlot | null>(null);
  const [detectingLayout, setDetectingLayout] = useState<{
    sourcePlot: UploadedPlot;
    uri: string;
    width: number;
    height: number;
  } | null>(null);
  const [plotOverlay, setPlotOverlay] = useState<PlotOverlayState | null>(null);
  const [selectedMapPlot, setSelectedMapPlot] = useState<DetectedPlot | null>(null);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });

  const mapRef = useRef<MapControlsHandle>(null);

  const startOverlayOnMap = (
    plot: UploadedPlot,
    detectedPlots: DetectedPlot[]
  ) => {
    setTrimmingPlot(null);
    setDetectingLayout(null);
    setSelectedMapPlot(null);
    setPlotOverlay({
      plotId: plot.id,
      title: plot.title,
      uri: plot.uri,
      width: plot.width,
      height: plot.height,
      opacity: 0.65,
      screenScale: 0.55,
      rotationDeg: 0,
      locked: false,
      plots: detectedPlots,
    });
    setActiveTab('map');
  };

  const handleFixOverlayOnMap = () => {
    if (!plotOverlay) return;
    const aspect =
      plotOverlay.width && plotOverlay.height
        ? plotOverlay.height / plotOverlay.width
        : 1;
    const captured = mapRef.current?.captureCenterOverlay?.(
      plotOverlay.screenScale,
      aspect,
      plotOverlay.rotationDeg
    );
    if (!captured) return;

    logInfo('MapOverlay', `Fixed layout "${plotOverlay.title}" with ${plotOverlay.plots?.length ?? 0} plots`, captured);
    setPlotOverlay({
      ...plotOverlay,
      locked: true,
      bounds: captured.bounds,
      corners: captured.corners,
    });
  };

  const floatingBox =
    plotOverlay && !plotOverlay.locked && mapSize.width > 0 && mapSize.height > 0
      ? computeOverlayBoxSize(
          mapSize.width,
          mapSize.height,
          plotOverlay.screenScale,
          plotOverlay.width && plotOverlay.height
            ? plotOverlay.height / plotOverlay.width
            : 1
        )
      : null;

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="dark" />

      {/* Top Header with Center Map / Plot Switch */}
      <View style={styles.topBar}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>Map Demo (India)</Text>
        </View>

        <View style={styles.headerCenter}>
          <SlidingPillSwitch<AppTab>
            options={[
              { value: 'map', label: 'Map' },
              { value: 'plot', label: 'Layouts' },
            ]}
            value={activeTab}
            onChange={setActiveTab}
            width={176}
            height={38}
          />
        </View>

        <View style={styles.headerRight}>
          {activeTab === 'map' ? (
            <View style={styles.switchesRow}>
              <SlidingPillSwitch<MapEngine>
                options={[
                  { value: 'maplibre', label: 'MapLibre' },
                  { value: 'leaflet', label: 'Leaflet' },
                ]}
                value={engine}
                onChange={setEngine}
                width={186}
                height={36}
              />

              <SlidingPillSwitch<BasemapStyle>
                options={[
                  { value: 'street', label: 'Street' },
                  { value: 'satellite', label: 'Satellite' },
                ]}
                value={basemap}
                onChange={setBasemap}
                width={162}
                height={36}
              />
            </View>
          ) : (
            <Text style={styles.plotCountText}>
              {uploadedPlots.length} {uploadedPlots.length === 1 ? 'Layout' : 'Layouts'}
            </Text>
          )}
        </View>
      </View>

      {activeTab === 'map' ? (
        <View
          style={styles.mapContainer}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setMapSize({ width, height });
          }}
        >
          {engine === 'maplibre' ? (
            <MapLibreView
              ref={mapRef}
              basemap={basemap}
              initialViewport={viewport}
              searchMarker={searchMarker}
              plotOverlay={plotOverlay}
              onSelectPlot={setSelectedMapPlot}
              onViewportChange={setViewport}
            />
          ) : (
            <LeafletView
              ref={mapRef}
              basemap={basemap}
              initialViewport={viewport}
              searchMarker={searchMarker}
              plotOverlay={plotOverlay}
              onSelectPlot={setSelectedMapPlot}
              onViewportChange={setViewport}
            />
          )}

          {/* Centered Floating Plot Aligner (pointerEvents="none" so map pans/zooms freely underneath) */}
          {plotOverlay && !plotOverlay.locked && floatingBox && (
            <View pointerEvents="none" style={styles.floatingOverlayLayer}>
              <Image
                source={{ uri: plotOverlay.uri }}
                style={{
                  width: floatingBox.boxW,
                  height: floatingBox.boxH,
                  opacity: plotOverlay.opacity,
                  borderWidth: 2,
                  borderColor: '#0f172a',
                  borderStyle: 'dashed',
                  transform: [{ rotate: `${plotOverlay.rotationDeg}deg` }],
                }}
                resizeMode="stretch"
              />
            </View>
          )}

          <PlaceSearchBar
            activeMarker={searchMarker}
            viewportCenter={viewport?.center ?? null}
            onSelectLocation={setSearchMarker}
            onClearMarker={() => setSearchMarker(null)}
          />

          {viewport && (
            <View style={styles.telemetryPill}>
              <Text style={styles.telemetryText}>
                {engine === 'maplibre' ? 'MapLibre GL' : 'Leaflet'} • Zoom:{' '}
                {viewport.zoom} • {viewport.center[1]}, {viewport.center[0]}
              </Text>
            </View>
          )}

          <View style={styles.zoomControls}>
            <Pressable
              style={styles.controlBtn}
              onPress={() => mapRef.current?.zoomIn()}
            >
              <Text style={styles.controlText}>+</Text>
            </Pressable>
            <View style={styles.controlDivider} />
            <Pressable
              style={styles.controlBtn}
              onPress={() => mapRef.current?.zoomOut()}
            >
              <Text style={styles.controlText}>−</Text>
            </Pressable>
            <View style={styles.controlDivider} />
            <Pressable
              style={[styles.controlBtn, styles.resetBtn]}
              onPress={() => mapRef.current?.resetView()}
            >
              <Text style={styles.resetBtnText}>India</Text>
            </Pressable>
          </View>

          {plotOverlay && (
            <OverlayControlsBar
              overlay={plotOverlay}
              onChange={setPlotOverlay}
              onFixOnMap={handleFixOverlayOnMap}
              onUnlock={() => {
                setSelectedMapPlot(null);
                setPlotOverlay({
                  ...plotOverlay,
                  locked: false,
                  bounds: undefined,
                  corners: undefined,
                });
              }}
              onFocusOverlay={() => {
                if (plotOverlay.bounds) {
                  mapRef.current?.focusBounds?.(plotOverlay.bounds);
                }
              }}
              onRemove={() => {
                setSelectedMapPlot(null);
                setPlotOverlay(null);
              }}
            />
          )}

          {selectedMapPlot && (
            <View style={styles.plotDetailCard}>
              <View style={styles.plotDetailHeader}>
                <View style={styles.plotDetailTitleRow}>
                  <Text style={styles.plotDetailTitle}>
                    {selectedMapPlot.plotNumber}
                  </Text>
                  <View
                    style={[
                      styles.plotStatusBadge,
                      {
                        backgroundColor:
                          PLOT_STATUS_COLORS[selectedMapPlot.status],
                      },
                    ]}
                  >
                    <Text style={styles.plotStatusText}>
                      {selectedMapPlot.status}
                    </Text>
                  </View>
                </View>
                <Pressable onPress={() => setSelectedMapPlot(null)}>
                  <Text style={styles.plotCloseText}>✕</Text>
                </Pressable>
              </View>
              <Text style={styles.plotDetailSub}>
                Layout: {plotOverlay?.title} • Plot ID: {selectedMapPlot.id}
              </Text>
            </View>
          )}
        </View>
      ) : detectingLayout ? (
        <LayoutPlotsDetector
          layout={{
            uri: detectingLayout.uri,
            width: detectingLayout.width,
            height: detectingLayout.height,
            title: detectingLayout.sourcePlot.title,
          }}
          initialPlots={detectingLayout.sourcePlot.plots}
          onBack={() => {
            setTrimmingPlot(detectingLayout.sourcePlot);
            setDetectingLayout(null);
          }}
          onProceedToMap={(plots) => {
            const updatedSource = {
              ...detectingLayout.sourcePlot,
              uri: detectingLayout.uri,
              width: detectingLayout.width,
              height: detectingLayout.height,
              plots,
            };
            setUploadedPlots((prev) =>
              prev.map((p) => (p.id === updatedSource.id ? updatedSource : p))
            );
            startOverlayOnMap(updatedSource, plots);
          }}
        />
      ) : trimmingPlot ? (
        <PlotTrimEditor
          plot={trimmingPlot}
          onCancel={() => setTrimmingPlot(null)}
          onSkipTrim={(p) =>
            setDetectingLayout({
              sourcePlot: p,
              uri: p.uri,
              width: p.width || 1000,
              height: p.height || 1000,
            })
          }
          onApplyTrim={({ uri, width, height }) =>
            setDetectingLayout({
              sourcePlot: trimmingPlot,
              uri,
              width,
              height,
            })
          }
        />
      ) : (
        <PlotsGalleryView
          plots={uploadedPlots}
          onAddPlot={(plot) => setUploadedPlots((prev) => [plot, ...prev])}
          onRemovePlot={(id) => {
            setUploadedPlots((prev) => prev.filter((p) => p.id !== id));
            if (plotOverlay?.plotId === id) setPlotOverlay(null);
          }}
          onOverlayOnMap={(plot) => setTrimmingPlot(plot)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topBar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    minWidth: 140,
  },
  headerCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRight: {
    flex: 1,
    minWidth: 160,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  switchesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  plotCountText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  floatingOverlayLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  telemetryPill: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  telemetryText: {
    color: '#f8fafc',
    fontSize: 11,
    fontWeight: '600',
  },
  zoomControls: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
    overflow: 'hidden',
  },
  controlBtn: {
    width: 42,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#0f172a',
    lineHeight: 22,
  },
  controlDivider: {
    height: 1,
    backgroundColor: '#e2e8f0',
  },
  resetBtn: {
    backgroundColor: '#f8fafc',
  },
  resetBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
  },
  plotDetailCard: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    width: 260,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 6,
  },
  plotDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  plotDetailTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  plotDetailTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  plotStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  plotStatusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ffffff',
    textTransform: 'capitalize',
  },
  plotCloseText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748b',
  },
  plotDetailSub: {
    fontSize: 11,
    color: '#475569',
    marginTop: 6,
  },
});
