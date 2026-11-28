import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import type {
  BasemapStyle,
  DetectedPlot,
  MapControlsHandle,
  MapViewportState,
  PlotOverlayState,
  SearchLocation,
} from '../types/map';
import { buildMapLibreHtml } from '../utils/nativeMapHtml';
import { toMapLibreImageCoords } from '../utils/overlayBounds';

const NativeWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;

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
    { basemap, initialViewport, searchMarker, plotOverlay, onViewportChange },
    ref
  ) => {
    const webViewRef = useRef<WebView>(null);
    const html = useMemo(
      () => buildMapLibreHtml(basemap, initialViewport, searchMarker, plotOverlay),
      []
    );
    const isFirstMarkerEffect = useRef(true);

    const sendCmd = (cmd: object) => {
      webViewRef.current?.injectJavaScript(
        `window.handleNativeCmd && window.handleNativeCmd(${JSON.stringify(cmd)}); true;`
      );
    };

    useImperativeHandle(ref, () => ({
      zoomIn: () => sendCmd({ type: 'zoomIn' }),
      zoomOut: () => sendCmd({ type: 'zoomOut' }),
      resetView: () => sendCmd({ type: 'resetView' }),
      focusBounds: (bounds) => sendCmd({ type: 'focusBounds', bounds }),
    }));

    useEffect(() => {
      sendCmd({ type: 'basemap', basemap });
    }, [basemap]);

    useEffect(() => {
      if (isFirstMarkerEffect.current) {
        isFirstMarkerEffect.current = false;
        return;
      }
      sendCmd({ type: 'setMarker', marker: searchMarker });
    }, [searchMarker]);

    useEffect(() => {
      const payload =
        plotOverlay && plotOverlay.locked && plotOverlay.bounds
          ? {
              uri: plotOverlay.uri,
              coords:
                plotOverlay.corners ?? toMapLibreImageCoords(plotOverlay.bounds),
              opacity: plotOverlay.opacity,
            }
          : null;
      sendCmd({ type: 'setOverlay', overlay: payload });
    }, [plotOverlay]);

    const handleMessage = (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg.type === 'viewport') {
          onViewportChange({ zoom: msg.zoom, center: msg.center });
        }
      } catch {
        // ignore malformed bridge message
      }
    };

    return (
      <View style={styles.container}>
        <NativeWebView
          ref={webViewRef}
          source={{ html }}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          allowFileAccess
          style={styles.webview}
        />
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  webview: { flex: 1 },
});
