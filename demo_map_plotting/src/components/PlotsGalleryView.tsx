import React, { useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { PlotImageViewer } from './PlotImageViewer';
import type { MapControlsHandle, UploadedPlot } from '../types/map';

interface Props {
  plots: UploadedPlot[];
  onAddPlot: (plot: UploadedPlot) => void;
  onRemovePlot: (id: string) => void;
  onOverlayOnMap: (plot: UploadedPlot) => void;
}

export function PlotsGalleryView({
  plots,
  onAddPlot,
  onRemovePlot,
  onOverlayOnMap,
}: Props) {
  const [titleInput, setTitleInput] = useState('');
  const [activePlot, setActivePlot] = useState<UploadedPlot | null>(null);
  const [viewerZoom, setViewerZoom] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const viewerRef = useRef<MapControlsHandle>(null);

  const handleUpload = async () => {
    setErrorMsg(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErrorMsg('Permission to access photos/files was denied.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });

    if (result.canceled || !result.assets?.[0]) {
      return;
    }

    const asset = result.assets[0];
    const fallbackName =
      asset.fileName?.replace(/\.[^/.]+$/, '') || `Layout ${plots.length + 1}`;
    const finalTitle = titleInput.trim() || fallbackName;

    onAddPlot({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: finalTitle,
      uri: asset.uri,
      width: asset.width,
      height: asset.height,
      uploadedAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
    setTitleInput('');
  };

  if (activePlot) {
    return (
      <View style={styles.viewerRoot}>
        {/* Inline Top Bar */}
        <View style={styles.viewerBar}>
          <Pressable
            style={styles.backBtn}
            onPress={() => setActivePlot(null)}
          >
            <Text style={styles.backBtnText}>← All Layouts</Text>
          </Pressable>

          <View style={styles.viewerTitleWrap}>
            <Text style={styles.viewerTitle} numberOfLines={1}>
              {activePlot.title}
            </Text>
            {activePlot.width && activePlot.height && (
              <Text style={styles.viewerMeta}>
                {activePlot.width} × {activePlot.height} px
              </Text>
            )}
          </View>

          <View style={styles.viewerActions}>
            <Pressable
              style={styles.overlayBtn}
              onPress={() => onOverlayOnMap(activePlot)}
            >
              <Text style={styles.overlayBtnText}>Overlay on Map</Text>
            </Pressable>
            <Pressable
              style={styles.deleteBtn}
              onPress={() => {
                onRemovePlot(activePlot.id);
                setActivePlot(null);
              }}
            >
              <Text style={styles.deleteBtnText}>Delete</Text>
            </Pressable>
          </View>
        </View>

        {/* Full-Screen Interactive Plot Canvas */}
        <View style={styles.viewerCanvas}>
          <PlotImageViewer
            ref={viewerRef}
            uri={activePlot.uri}
            width={activePlot.width}
            height={activePlot.height}
            onZoomChange={setViewerZoom}
          />

          <View style={styles.telemetryPill}>
            <Text style={styles.telemetryText}>
              Zoom: {viewerZoom} • Drag to pan, scroll/pinch to zoom
            </Text>
          </View>

          <View style={styles.zoomControls}>
            <Pressable
              style={styles.controlBtn}
              onPress={() => viewerRef.current?.zoomIn()}
            >
              <Text style={styles.controlText}>+</Text>
            </Pressable>
            <View style={styles.controlDivider} />
            <Pressable
              style={styles.controlBtn}
              onPress={() => viewerRef.current?.zoomOut()}
            >
              <Text style={styles.controlText}>−</Text>
            </Pressable>
            <View style={styles.controlDivider} />
            <Pressable
              style={[styles.controlBtn, styles.fitBtn]}
              onPress={() => viewerRef.current?.resetView()}
            >
              <Text style={styles.fitBtnText}>Fit</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {/* Upload Bar */}
      <View style={styles.uploadBar}>
        <TextInput
          style={styles.input}
          value={titleInput}
          onChangeText={setTitleInput}
          placeholder="Layout name (optional)"
          placeholderTextColor="#94a3b8"
        />
        <Pressable style={styles.uploadBtn} onPress={handleUpload}>
          <Text style={styles.uploadBtnText}>+ Upload Layout Picture</Text>
        </Pressable>
      </View>

      {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

      {/* Uploaded Layouts Grid */}
      {plots.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>No layouts uploaded yet</Text>
          <Text style={styles.emptySubtitle}>
            Upload a layout picture above to view and zoom into it here.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.grid}>
          {plots.map((plot) => (
            <Pressable
              key={plot.id}
              style={styles.card}
              onPress={() => setActivePlot(plot)}
            >
              <Image
                source={{ uri: plot.uri }}
                style={styles.thumbnail}
                resizeMode="cover"
              />
              <View style={styles.cardFooter}>
                <View style={styles.cardMeta}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {plot.title}
                  </Text>
                  <Text style={styles.cardSub}>
                    {plot.width && plot.height
                      ? `${plot.width} × ${plot.height} px • `
                      : ''}
                    {plot.uploadedAt}
                  </Text>
                </View>
                <Pressable
                  style={styles.cardOverlayBtn}
                  onPress={(e) => {
                    e.stopPropagation();
                    onOverlayOnMap(plot);
                  }}
                >
                  <Text style={styles.cardOverlayBtnText}>Overlay on Map</Text>
                </Pressable>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  uploadBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  input: {
    flex: 1,
    minWidth: 180,
    maxWidth: 320,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontSize: 14,
  },
  uploadBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  errorText: {
    color: '#dc2626',
    fontSize: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 6,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    padding: 16,
  },
  card: {
    width: 220,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  thumbnail: {
    width: '100%',
    height: 150,
    backgroundColor: '#e2e8f0',
  },
  cardFooter: {
    padding: 10,
  },
  cardMeta: {
    gap: 2,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  cardSub: {
    fontSize: 11,
    color: '#64748b',
  },
  viewerRoot: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  viewerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 12,
  },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  viewerTitleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  viewerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  viewerMeta: {
    fontSize: 11,
    color: '#64748b',
  },
  viewerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  overlayBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#0f172a',
  },
  overlayBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  cardOverlayBtn: {
    marginTop: 8,
    paddingVertical: 6,
    borderRadius: 7,
    backgroundColor: '#0f172a',
    alignItems: 'center',
  },
  cardOverlayBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  deleteBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#fee2e2',
  },
  deleteBtnText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '700',
  },
  viewerCanvas: {
    flex: 1,
    position: 'relative',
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
  fitBtn: {
    backgroundColor: '#f8fafc',
  },
  fitBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
  },
});
