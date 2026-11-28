import React, { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import type { MapControlsHandle } from '../types/map';

const NativeWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;

interface Props {
  uri: string;
  width?: number;
  height?: number;
  onZoomChange?: (zoom: number) => void;
}

export const PlotImageViewer = forwardRef<MapControlsHandle, Props>(
  ({ uri, width, height, onZoomChange }, ref) => {
    const webViewRef = useRef<WebView>(null);

    const html = useMemo(() => {
      const safeUri = JSON.stringify(uri);
      const w = width || 1000;
      const h = height || 1000;
      return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #viewer { margin: 0; padding: 0; width: 100%; height: 100%; background: #0f172a; }
  </style>
</head>
<body>
  <div id="viewer"></div>
  <script>
    const bounds = [[0, 0], [${h}, ${w}]];
    const map = L.map('viewer', {
      crs: L.CRS.Simple,
      zoomControl: false,
      minZoom: -4,
      maxZoom: 4,
      zoomSnap: 0.25,
      attributionControl: false
    });
    L.imageOverlay(${safeUri}, bounds).addTo(map);
    map.fitBounds(bounds, { padding: [20, 20] });
    function emitZoom() {
      window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ zoom: Number(map.getZoom().toFixed(2)) }));
    }
    map.on('zoomend', emitZoom);
    emitZoom();
    window.handleViewerCmd = function(cmd) {
      if (cmd === 'zoomIn') map.zoomIn();
      else if (cmd === 'zoomOut') map.zoomOut();
      else if (cmd === 'resetView') map.fitBounds(bounds, { padding: [20, 20] });
    };
  </script>
</body>
</html>`;
    }, [uri, width, height]);

    const sendCmd = (cmd: string) => {
      webViewRef.current?.injectJavaScript(
        `window.handleViewerCmd && window.handleViewerCmd(${JSON.stringify(cmd)}); true;`
      );
    };

    useImperativeHandle(ref, () => ({
      zoomIn: () => sendCmd('zoomIn'),
      zoomOut: () => sendCmd('zoomOut'),
      resetView: () => sendCmd('resetView'),
    }));

    const handleMessage = (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (typeof msg.zoom === 'number') {
          onZoomChange?.(msg.zoom);
        }
      } catch {
        // ignore
      }
    };

    return (
      <View style={styles.container}>
        <NativeWebView
          ref={webViewRef}
          source={{ html }}
          onMessage={handleMessage}
          javaScriptEnabled
          allowFileAccess
          style={styles.webview}
        />
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  webview: { flex: 1, backgroundColor: '#0f172a' },
});
