import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type {
  BasemapStyle,
  DetectedPlot,
  MapControlsHandle,
  MapViewportState,
  PlotOverlayState,
  SearchLocation,
} from '../types/map';
import {
  computeOverlayBoxSize,
  PLOT_STATUS_COLORS,
  plotsToGeoJson,
  rotateScreenPoint,
  toMapLibreImageCoords,
} from '../utils/overlayBounds';

if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
}

const INDIA_BOUNDS: [[number, number], [number, number]] = [
  [68.1, 6.5],
  [97.4, 35.7],
];

interface Props {
  basemap: BasemapStyle;
  initialViewport: MapViewportState | null;
  searchMarker: SearchLocation | null;
  plotOverlay: PlotOverlayState | null;
  onSelectPlot?: (plot: DetectedPlot) => void;
  onViewportChange: (viewport: MapViewportState) => void;
}

export const MapLibreView = forwardRef<MapControlsHandle, Props>(
  (
    {
      basemap,
      initialViewport,
      searchMarker,
      plotOverlay,
      onSelectPlot,
      onViewportChange,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<maplibregl.Map | null>(null);
    const markerRef = useRef<maplibregl.Marker | null>(null);
    const overlayUrlRef = useRef<string | null>(null);
    const plotOverlayRef = useRef<PlotOverlayState | null>(plotOverlay);
    plotOverlayRef.current = plotOverlay;
    const onSelectPlotRef = useRef(onSelectPlot);
    onSelectPlotRef.current = onSelectPlot;

    const prevMarkerKeyRef = useRef<string | null>(
      searchMarker ? `${searchMarker.lat},${searchMarker.lng}` : null
    );
    const onViewportChangeRef = useRef(onViewportChange);
    onViewportChangeRef.current = onViewportChange;

    const syncOverlay = (map: maplibregl.Map, overlay: PlotOverlayState | null) => {
      if (!map.isStyleLoaded()) return;

      if (!overlay || !overlay.locked || !overlay.bounds) {
        if (map.getLayer('overlay-plots-outline')) map.removeLayer('overlay-plots-outline');
        if (map.getLayer('overlay-plots-fill')) map.removeLayer('overlay-plots-fill');
        if (map.getSource('overlay-plots')) map.removeSource('overlay-plots');
        if (map.getLayer('plot-overlay-layer')) map.removeLayer('plot-overlay-layer');
        if (map.getSource('plot-overlay')) map.removeSource('plot-overlay');
        overlayUrlRef.current = null;
        return;
      }

      const coords = overlay.corners ?? toMapLibreImageCoords(overlay.bounds);
      const existingSource = map.getSource('plot-overlay') as
        | maplibregl.ImageSource
        | undefined;

      if (existingSource && overlayUrlRef.current === overlay.uri) {
        existingSource.setCoordinates(coords);
        if (map.getLayer('plot-overlay-layer')) {
          map.setPaintProperty(
            'plot-overlay-layer',
            'raster-opacity',
            overlay.opacity
          );
        }
      } else {
        if (map.getLayer('plot-overlay-layer')) map.removeLayer('plot-overlay-layer');
        if (map.getSource('plot-overlay')) map.removeSource('plot-overlay');

        map.addSource('plot-overlay', {
          type: 'image',
          url: overlay.uri,
          coordinates: coords,
        });
        map.addLayer({
          id: 'plot-overlay-layer',
          type: 'raster',
          source: 'plot-overlay',
          paint: {
            'raster-opacity': overlay.opacity,
            'raster-fade-duration': 0,
          },
        });
        overlayUrlRef.current = overlay.uri;
      }

      // Sync clickable plot polygons on top of the fixed layout
      if (overlay.plots && overlay.plots.length > 0) {
        const fc = plotsToGeoJson(overlay.plots, coords);
        const plotSrc = map.getSource('overlay-plots') as
          | maplibregl.GeoJSONSource
          | undefined;
        if (plotSrc) {
          plotSrc.setData(fc);
        } else {
          map.addSource('overlay-plots', { type: 'geojson', data: fc });
          map.addLayer({
            id: 'overlay-plots-fill',
            type: 'fill',
            source: 'overlay-plots',
            paint: {
              'fill-color': [
                'match',
                ['get', 'status'],
                'available',
                PLOT_STATUS_COLORS.available,
                'reserved',
                PLOT_STATUS_COLORS.reserved,
                'sold',
                PLOT_STATUS_COLORS.sold,
                '#16a34a',
              ],
              'fill-opacity': 0.28,
            },
          });
          map.addLayer({
            id: 'overlay-plots-outline',
            type: 'line',
            source: 'overlay-plots',
            paint: {
              'line-color': '#ffffff',
              'line-width': 1.2,
            },
          });

          map.on('click', 'overlay-plots-fill', (e: maplibregl.MapLayerMouseEvent) => {
            const id = e.features?.[0]?.properties?.id;
            const matched = plotOverlayRef.current?.plots?.find((p) => p.id === id);
            if (matched) onSelectPlotRef.current?.(matched);
          });
          map.on('mouseenter', 'overlay-plots-fill', () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', 'overlay-plots-fill', () => {
            map.getCanvas().style.cursor = '';
          });
        }
      }
    };

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        mapRef.current?.zoomIn({ duration: 250 });
      },
      zoomOut: () => {
        mapRef.current?.zoomOut({ duration: 250 });
      },
      resetView: () => {
        mapRef.current?.fitBounds(INDIA_BOUNDS, { padding: 24, duration: 500 });
      },
      focusBounds: (b) => {
        mapRef.current?.fitBounds(
          [
            [b.west, b.south],
            [b.east, b.north],
          ],
          { padding: 48, duration: 500 }
        );
      },
      captureCenterOverlay: (widthFraction, aspect, rotationDeg) => {
        const map = mapRef.current;
        if (!map) return null;
        const container = map.getContainer();
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        const { boxW, boxH, left, top } = computeOverlayBoxSize(
          cw,
          ch,
          widthFraction,
          aspect
        );
        const nw = map.unproject([left, top]);
        const se = map.unproject([left + boxW, top + boxH]);
        const cx = cw / 2;
        const cy = ch / 2;
        const pTL = map.unproject(rotateScreenPoint(left, top, cx, cy, rotationDeg));
        const pTR = map.unproject(rotateScreenPoint(left + boxW, top, cx, cy, rotationDeg));
        const pBR = map.unproject(
          rotateScreenPoint(left + boxW, top + boxH, cx, cy, rotationDeg)
        );
        const pBL = map.unproject(rotateScreenPoint(left, top + boxH, cx, cy, rotationDeg));
        return {
          bounds: {
            west: nw.lng,
            north: nw.lat,
            east: se.lng,
            south: se.lat,
          },
          corners: [
            [pTL.lng, pTL.lat],
            [pTR.lng, pTR.lat],
            [pBR.lng, pBR.lat],
            [pBL.lng, pBL.lat],
          ],
        };
      },
    }));

    useEffect(() => {
      if (!containerRef.current) return;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '© OpenStreetMap contributors',
            },
            esri: {
              type: 'raster',
              tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
              ],
              tileSize: 256,
              attribution: 'Tiles © Esri',
            },
          },
          layers: [
            {
              id: 'osm-layer',
              type: 'raster',
              source: 'osm',
              layout: { visibility: basemap === 'street' ? 'visible' : 'none' },
            },
            {
              id: 'esri-layer',
              type: 'raster',
              source: 'esri',
              layout: { visibility: basemap === 'satellite' ? 'visible' : 'none' },
            },
          ],
        },
        ...(initialViewport
          ? { center: initialViewport.center, zoom: initialViewport.zoom }
          : { bounds: INDIA_BOUNDS, fitBoundsOptions: { padding: 24 } }),
        maxZoom: 20,
        minZoom: 3,
      });

      map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

      if (searchMarker) {
        markerRef.current = new maplibregl.Marker({ color: '#dc2626' })
          .setLngLat([searchMarker.lng, searchMarker.lat])
          .setPopup(new maplibregl.Popup({ offset: 25 }).setText(searchMarker.label))
          .addTo(map);
      }

      const emitViewport = () => {
        const c = map.getCenter();
        onViewportChangeRef.current({
          zoom: Number(map.getZoom().toFixed(2)),
          center: [Number(c.lng.toFixed(5)), Number(c.lat.toFixed(5))],
        });
      };

      map.on('load', () => {
        if (plotOverlayRef.current) {
          syncOverlay(map, plotOverlayRef.current);
        }
        emitViewport();
      });
      map.on('zoomend', emitViewport);
      map.on('moveend', emitViewport);

      mapRef.current = map;

      return () => {
        markerRef.current?.remove();
        markerRef.current = null;
        overlayUrlRef.current = null;
        map.remove();
        mapRef.current = null;
      };
    }, []);

    useEffect(() => {
      const map = mapRef.current;
      if (!map || !map.isStyleLoaded()) return;
      if (map.getLayer('osm-layer') && map.getLayer('esri-layer')) {
        map.setLayoutProperty(
          'osm-layer',
          'visibility',
          basemap === 'street' ? 'visible' : 'none'
        );
        map.setLayoutProperty(
          'esri-layer',
          'visibility',
          basemap === 'satellite' ? 'visible' : 'none'
        );
      }
    }, [basemap]);

    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;

      markerRef.current?.remove();
      markerRef.current = null;

      if (!searchMarker) {
        prevMarkerKeyRef.current = null;
        return;
      }

      markerRef.current = new maplibregl.Marker({ color: '#dc2626' })
        .setLngLat([searchMarker.lng, searchMarker.lat])
        .setPopup(new maplibregl.Popup({ offset: 25 }).setText(searchMarker.label))
        .addTo(map);

      const nextKey = `${searchMarker.lat},${searchMarker.lng}`;
      if (prevMarkerKeyRef.current !== nextKey) {
        prevMarkerKeyRef.current = nextKey;
        map.flyTo({
          center: [searchMarker.lng, searchMarker.lat],
          zoom: 16,
          duration: 700,
        });
      }
    }, [searchMarker]);

    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;
      syncOverlay(map, plotOverlay);
    }, [plotOverlay]);

    return (
      <View style={styles.container}>
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});
