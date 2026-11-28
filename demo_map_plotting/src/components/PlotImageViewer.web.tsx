import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { MapControlsHandle } from '../types/map';

interface Props {
  uri: string;
  width?: number;
  height?: number;
  onZoomChange?: (zoom: number) => void;
}

export const PlotImageViewer = forwardRef<MapControlsHandle, Props>(
  ({ uri, width, height, onZoomChange }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<L.Map | null>(null);
    const boundsRef = useRef<L.LatLngBoundsExpression>([
      [0, 0],
      [height || 1000, width || 1000],
    ]);
    const onZoomChangeRef = useRef(onZoomChange);
    onZoomChangeRef.current = onZoomChange;

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        mapRef.current?.zoomIn();
      },
      zoomOut: () => {
        mapRef.current?.zoomOut();
      },
      resetView: () => {
        mapRef.current?.fitBounds(boundsRef.current, { padding: [20, 20] });
      },
    }));

    useEffect(() => {
      if (!containerRef.current) return;

      let cancelled = false;
      let map: L.Map | null = null;

      const initWithSize = (imgW: number, imgH: number) => {
        if (cancelled || !containerRef.current) return;
        const bounds: L.LatLngBoundsExpression = [
          [0, 0],
          [imgH, imgW],
        ];
        boundsRef.current = bounds;

        map = L.map(containerRef.current, {
          crs: L.CRS.Simple,
          zoomControl: false,
          minZoom: -4,
          maxZoom: 4,
          zoomSnap: 0.25,
          zoomDelta: 0.5,
          attributionControl: false,
        });

        L.imageOverlay(uri, bounds).addTo(map);
        map.fitBounds(bounds, { padding: [20, 20] });

        const emitZoom = () => {
          if (map) {
            onZoomChangeRef.current?.(Number(map.getZoom().toFixed(2)));
          }
        };
        map.on('zoomend', emitZoom);
        emitZoom();

        mapRef.current = map;
      };

      if (width && height) {
        initWithSize(width, height);
      } else {
        const img = new window.Image();
        img.onload = () => initWithSize(img.naturalWidth || 1000, img.naturalHeight || 1000);
        img.onerror = () => initWithSize(1000, 1000);
        img.src = uri;
      }

      return () => {
        cancelled = true;
        map?.remove();
        mapRef.current = null;
      };
    }, [uri, width, height]);

    return (
      <View style={styles.container}>
        <div
          ref={containerRef}
          style={{ width: '100%', height: '100%', background: '#0f172a' }}
        />
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#0f172a',
  },
});
