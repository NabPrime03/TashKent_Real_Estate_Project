import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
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
  toLeafletImageBounds,
  toMapLibreImageCoords,
} from '../utils/overlayBounds';

const INDIA_BOUNDS: L.LatLngBoundsExpression = [
  [6.5, 68.1],
  [35.7, 97.4],
];

const PIN_ICON = L.divIcon({
  className: 'custom-pin-marker',
  html: `<svg width="30" height="40" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 0C6.716 0 0 6.716 0 15c0 10.5 15 25 15 25s15-14.5 15-25C30 6.716 23.284 0 15 0z" fill="#dc2626" stroke="#ffffff" stroke-width="2"/>
    <circle cx="15" cy="15" r="5" fill="#ffffff"/>
  </svg>`,
  iconSize: [30, 40],
  iconAnchor: [15, 40],
  popupAnchor: [0, -36],
});

interface Props {
  basemap: BasemapStyle;
  initialViewport: MapViewportState | null;
  searchMarker: SearchLocation | null;
  plotOverlay: PlotOverlayState | null;
  onSelectPlot?: (plot: DetectedPlot) => void;
  onViewportChange: (viewport: MapViewportState) => void;
}

export const LeafletView = forwardRef<MapControlsHandle, Props>(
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
    const mapRef = useRef<L.Map | null>(null);
    const streetLayerRef = useRef<L.TileLayer | null>(null);
    const satelliteLayerRef = useRef<L.TileLayer | null>(null);
    const markerRef = useRef<L.Marker | null>(null);
    const overlayLayerRef = useRef<L.ImageOverlay | L.SVGOverlay | null>(null);
    const plotsGeoJsonRef = useRef<L.GeoJSON | null>(null);
    const overlayKeyRef = useRef<string | null>(null);
    const prevMarkerKeyRef = useRef<string | null>(
      searchMarker ? `${searchMarker.lat},${searchMarker.lng}` : null
    );
    const onSelectPlotRef = useRef(onSelectPlot);
    onSelectPlotRef.current = onSelectPlot;
    const onViewportChangeRef = useRef(onViewportChange);
    onViewportChangeRef.current = onViewportChange;

    const syncOverlay = (map: L.Map, overlay: PlotOverlayState | null) => {
      if (!overlay || !overlay.locked || !overlay.bounds) {
        plotsGeoJsonRef.current?.remove();
        plotsGeoJsonRef.current = null;
        overlayLayerRef.current?.remove();
        overlayLayerRef.current = null;
        overlayKeyRef.current = null;
        return;
      }

      const bounds = toLeafletImageBounds(overlay.bounds);
      const nextKey = `${overlay.uri}|${overlay.rotationDeg}`;
      if (overlayLayerRef.current && overlayKeyRef.current === nextKey) {
        overlayLayerRef.current.setBounds(L.latLngBounds(bounds));
        overlayLayerRef.current.setOpacity(overlay.opacity);
      } else {
        overlayLayerRef.current?.remove();
        if (overlay.rotationDeg === 0) {
          overlayLayerRef.current = L.imageOverlay(overlay.uri, bounds, {
            opacity: overlay.opacity,
            interactive: false,
          }).addTo(map);
        } else {
          const aspect =
            overlay.width && overlay.height ? overlay.height / overlay.width : 1;
          const vbW = 1000;
          const vbH = 1000 * aspect;
          const svgNS = 'http://www.w3.org/2000/svg';
          const svg = document.createElementNS(svgNS, 'svg');
          svg.setAttribute('xmlns', svgNS);
          svg.setAttribute('viewBox', `0 0 ${vbW} ${vbH}`);
          svg.setAttribute('preserveAspectRatio', 'none');
          svg.style.overflow = 'visible';

          const img = document.createElementNS(svgNS, 'image');
          img.setAttribute('href', overlay.uri);
          img.setAttribute('x', '0');
          img.setAttribute('y', '0');
          img.setAttribute('width', String(vbW));
          img.setAttribute('height', String(vbH));
          img.setAttribute('preserveAspectRatio', 'none');
          img.setAttribute(
            'transform',
            `rotate(${overlay.rotationDeg} ${vbW / 2} ${vbH / 2})`
          );
          svg.appendChild(img);

          overlayLayerRef.current = L.svgOverlay(svg, bounds, {
            opacity: overlay.opacity,
            interactive: false,
          }).addTo(map);
        }
        overlayKeyRef.current = nextKey;
      }

      plotsGeoJsonRef.current?.remove();
      plotsGeoJsonRef.current = null;
      if (overlay.plots && overlay.plots.length > 0) {
        const coords = overlay.corners ?? toMapLibreImageCoords(overlay.bounds);
        const fc = plotsToGeoJson(overlay.plots, coords);
        plotsGeoJsonRef.current = L.geoJSON(fc, {
          style: (f) => {
            const st = (f?.properties?.status ?? 'available') as keyof typeof PLOT_STATUS_COLORS;
            return {
              color: '#ffffff',
              weight: 1.2,
              fillColor: PLOT_STATUS_COLORS[st] ?? '#16a34a',
              fillOpacity: 0.3,
            };
          },
          onEachFeature: (feature, layer) => {
            layer.on('click', () => {
              const id = feature.properties?.id;
              const matched = overlay.plots?.find((p) => p.id === id);
              if (matched) onSelectPlotRef.current?.(matched);
            });
          },
        }).addTo(map);
      }
    };

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        mapRef.current?.zoomIn();
      },
      zoomOut: () => {
        mapRef.current?.zoomOut();
      },
      resetView: () => {
        mapRef.current?.fitBounds(INDIA_BOUNDS, { padding: [24, 24] });
      },
      focusBounds: (b) => {
        mapRef.current?.fitBounds(
          [
            [b.south, b.west],
            [b.north, b.east],
          ],
          { padding: [48, 48] }
        );
      },
      captureCenterOverlay: (widthFraction, aspect, rotationDeg) => {
        const map = mapRef.current;
        if (!map) return null;
        const size = map.getSize();
        const cw = size.x;
        const ch = size.y;
        const { boxW, boxH, left, top } = computeOverlayBoxSize(
          cw,
          ch,
          widthFraction,
          aspect
        );
        const nw = map.containerPointToLatLng([left, top]);
        const se = map.containerPointToLatLng([left + boxW, top + boxH]);
        const cx = cw / 2;
        const cy = ch / 2;
        const pTL = map.containerPointToLatLng(
          rotateScreenPoint(left, top, cx, cy, rotationDeg)
        );
        const pTR = map.containerPointToLatLng(
          rotateScreenPoint(left + boxW, top, cx, cy, rotationDeg)
        );
        const pBR = map.containerPointToLatLng(
          rotateScreenPoint(left + boxW, top + boxH, cx, cy, rotationDeg)
        );
        const pBL = map.containerPointToLatLng(
          rotateScreenPoint(left, top + boxH, cx, cy, rotationDeg)
        );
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

      const map = L.map(containerRef.current, {
        zoomControl: false,
        maxZoom: 20,
        minZoom: 3,
      });

      const streetLayer = L.tileLayer(
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
          attribution: '© OpenStreetMap contributors',
          maxZoom: 20,
        }
      );

      const satelliteLayer = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles © Esri',
          maxZoom: 20,
        }
      );

      if (basemap === 'street') {
        streetLayer.addTo(map);
      } else {
        satelliteLayer.addTo(map);
      }

      L.control.scale({ imperial: false }).addTo(map);
      if (initialViewport) {
        map.setView(
          [initialViewport.center[1], initialViewport.center[0]],
          initialViewport.zoom
        );
      } else {
        map.fitBounds(INDIA_BOUNDS, { padding: [24, 24] });
      }

      if (searchMarker) {
        markerRef.current = L.marker([searchMarker.lat, searchMarker.lng], {
          icon: PIN_ICON,
        })
          .bindPopup(searchMarker.label)
          .addTo(map);
      }

      if (plotOverlay) {
        syncOverlay(map, plotOverlay);
      }

      const emitViewport = () => {
        const c = map.getCenter();
        onViewportChangeRef.current({
          zoom: Number(map.getZoom().toFixed(2)),
          center: [Number(c.lng.toFixed(5)), Number(c.lat.toFixed(5))],
        });
      };

      map.on('zoomend moveend', emitViewport);
      emitViewport();

      mapRef.current = map;
      streetLayerRef.current = streetLayer;
      satelliteLayerRef.current = satelliteLayer;

      return () => {
        markerRef.current?.remove();
        markerRef.current = null;
        plotsGeoJsonRef.current?.remove();
        plotsGeoJsonRef.current = null;
        overlayLayerRef.current?.remove();
        overlayLayerRef.current = null;
        overlayKeyRef.current = null;
        map.remove();
        mapRef.current = null;
      };
    }, []);

    useEffect(() => {
      const map = mapRef.current;
      const street = streetLayerRef.current;
      const sat = satelliteLayerRef.current;
      if (!map || !street || !sat) return;

      if (basemap === 'street') {
        if (map.hasLayer(sat)) map.removeLayer(sat);
        if (!map.hasLayer(street)) street.addTo(map);
      } else {
        if (map.hasLayer(street)) map.removeLayer(street);
        if (!map.hasLayer(sat)) sat.addTo(map);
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

      markerRef.current = L.marker([searchMarker.lat, searchMarker.lng], {
        icon: PIN_ICON,
      })
        .bindPopup(searchMarker.label)
        .addTo(map);

      const nextKey = `${searchMarker.lat},${searchMarker.lng}`;
      if (prevMarkerKeyRef.current !== nextKey) {
        prevMarkerKeyRef.current = nextKey;
        map.flyTo([searchMarker.lat, searchMarker.lng], 16, { duration: 0.7 });
      }
    }, [searchMarker]);

    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;
      syncOverlay(map, plotOverlay);
    }, [plotOverlay]);

    return (
      <View style={styles.container}>
        <style>{`.custom-pin-marker { background: transparent; border: none; }`}</style>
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
