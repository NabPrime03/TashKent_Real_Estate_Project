import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import type { UploadedPlot } from '../types/map';

const NativeWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;

interface Props {
  plot: UploadedPlot;
  onCancel: () => void;
  onSkipTrim: (plot: UploadedPlot) => void;
  onApplyTrim: (trimmed: { uri: string; width: number; height: number }) => void;
}

export function PlotTrimEditor({
  plot,
  onCancel,
  onSkipTrim,
  onApplyTrim,
}: Props) {
  const webViewRef = useRef<WebView>(null);
  const [pointCount, setPointCount] = useState(0);

  const html = useMemo(() => {
    const safeUri = JSON.stringify(plot.uri);
    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #0f172a; display: flex; align-items: center; justify-content: center; }
    #wrap { position: relative; max-width: 96%; max-height: 96%; }
    img { display: block; max-width: 100%; max-height: 92vh; user-select: none; }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="wrap">
    <img id="img" src=${safeUri} />
    <svg id="svg"></svg>
  </div>
  <script>
    const img = document.getElementById('img');
    const svg = document.getElementById('svg');
    let pts = [];
    function post(p) { window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(p)); }
    function draw() {
      const r = img.getBoundingClientRect();
      svg.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
      let html = '';
      if (pts.length >= 3) {
        const d = 'M 0 0 H ' + r.width + ' V ' + r.height + ' H 0 Z M ' + pts.map(p => (p.x * r.width) + ' ' + (p.y * r.height)).join(' L ') + ' Z';
        html += '<path d="' + d + '" fill="rgba(15,23,42,0.55)" fill-rule="evenodd" />';
      }
      if (pts.length >= 2) {
        html += '<polygon points="' + pts.map(p => (p.x * r.width) + ',' + (p.y * r.height)).join(' ') + '" fill="rgba(22,163,74,0.14)" stroke="#16a34a" stroke-width="2.5" />';
      }
      pts.forEach((p, i) => {
        html += '<circle cx="' + (p.x * r.width) + '" cy="' + (p.y * r.height) + '" r="6" fill="' + (i === 0 ? '#dc2626' : '#16a34a') + '" stroke="#fff" stroke-width="2" />';
      });
      svg.innerHTML = html;
      post({ type: 'count', count: pts.length });
    }
    svg.addEventListener('click', (e) => {
      const r = svg.getBoundingClientRect();
      pts.push({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
      draw();
    });
    window.trimCmd = function(cmd) {
      if (cmd === 'undo') { pts.pop(); draw(); }
      else if (cmd === 'clear') { pts = []; draw(); }
      else if (cmd === 'apply' && pts.length >= 3) {
        const iw = img.naturalWidth, ih = img.naturalHeight;
        const px = pts.map(p => ({ x: p.x * iw, y: p.y * ih }));
        const minX = Math.max(0, Math.floor(Math.min(...px.map(p => p.x))));
        const minY = Math.max(0, Math.floor(Math.min(...px.map(p => p.y))));
        const maxX = Math.min(iw, Math.ceil(Math.max(...px.map(p => p.x))));
        const maxY = Math.min(ih, Math.ceil(Math.max(...px.map(p => p.y))));
        const cw = Math.max(1, maxX - minX), ch = Math.max(1, maxY - minY);
        const c = document.createElement('canvas'); c.width = cw; c.height = ch;
        const ctx = c.getContext('2d');
        ctx.beginPath();
        px.forEach((p, i) => i === 0 ? ctx.moveTo(p.x - minX, p.y - minY) : ctx.lineTo(p.x - minX, p.y - minY));
        ctx.closePath(); ctx.clip(); ctx.drawImage(img, -minX, -minY, iw, ih);
        post({ type: 'trimmed', uri: c.toDataURL('image/png'), width: cw, height: ch });
      }
    };
  </script>
</body>
</html>`;
  }, [plot.uri]);

  const send = (cmd: string) => {
    webViewRef.current?.injectJavaScript(`window.trimCmd && window.trimCmd('${cmd}'); true;`);
  };

  const handleMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'count') setPointCount(msg.count);
      else if (msg.type === 'trimmed') onApplyTrim({ uri: msg.uri, width: msg.width, height: msg.height });
    } catch {
      // ignore
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <Pressable style={styles.backBtn} onPress={onCancel}>
          <Text style={styles.backBtnText}>← Cancel</Text>
        </Pressable>
        <Text style={styles.subtitle}>{pointCount} pts</Text>
        <View style={styles.actions}>
          <Pressable style={styles.toolBtn} onPress={() => send('undo')}>
            <Text style={styles.toolBtnText}>Undo</Text>
          </Pressable>
          <Pressable style={styles.toolBtn} onPress={() => send('clear')}>
            <Text style={styles.toolBtnText}>Clear</Text>
          </Pressable>
          <Pressable style={styles.skipBtn} onPress={() => onSkipTrim(plot)}>
            <Text style={styles.skipBtnText}>Skip</Text>
          </Pressable>
          <Pressable
            style={[styles.applyBtn, pointCount < 3 && styles.applyBtnDisabled]}
            onPress={() => send('apply')}
          >
            <Text style={styles.applyBtnText}>Trim & Overlay</Text>
          </Pressable>
        </View>
      </View>
      <NativeWebView
        ref={webViewRef}
        source={{ html }}
        onMessage={handleMessage}
        javaScriptEnabled
        allowFileAccess
        style={{ flex: 1, backgroundColor: '#0f172a' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0f172a' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, backgroundColor: '#fff', gap: 8 },
  backBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#f1f5f9' },
  backBtnText: { fontSize: 12, fontWeight: '700', color: '#0f172a' },
  subtitle: { fontSize: 12, color: '#475569', fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 6 },
  toolBtn: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8, backgroundColor: '#f1f5f9' },
  toolBtnText: { fontSize: 12, fontWeight: '700', color: '#0f172a' },
  skipBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#334155' },
  skipBtnText: { fontSize: 12, fontWeight: '700', color: '#fff' },
  applyBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#16a34a' },
  applyBtnDisabled: { backgroundColor: '#94a3b8' },
  applyBtnText: { fontSize: 12, fontWeight: '800', color: '#fff' },
});
