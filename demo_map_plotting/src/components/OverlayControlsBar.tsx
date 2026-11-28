import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PlotOverlayState } from '../types/map';

interface Props {
  overlay: PlotOverlayState;
  onChange: (next: PlotOverlayState) => void;
  onFixOnMap: () => void;
  onUnlock: () => void;
  onFocusOverlay: () => void;
  onRemove: () => void;
}

export function OverlayControlsBar({
  overlay,
  onChange,
  onFixOnMap,
  onUnlock,
  onFocusOverlay,
  onRemove,
}: Props) {
  const updateOpacity = (delta: number) => {
    const next = Math.min(1, Math.max(0.1, Number((overlay.opacity + delta).toFixed(2))));
    onChange({ ...overlay, opacity: next });
  };

  const updateScreenScale = (delta: number) => {
    const next = Math.min(0.88, Math.max(0.25, Number((overlay.screenScale + delta).toFixed(2))));
    onChange({ ...overlay, screenScale: next });
  };

  const updateRotation = (delta: number) => {
    const next = ((overlay.rotationDeg + delta) % 360 + 360) % 360;
    onChange({ ...overlay, rotationDeg: next });
  };

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {overlay.title}
          </Text>
          <Text style={styles.meta}>
            {overlay.locked
              ? `Fixed on map • ${overlay.rotationDeg}° • Opacity ${Math.round(overlay.opacity * 100)}%`
              : `Pan & zoom map to align • ${overlay.rotationDeg}° • Opacity ${Math.round(overlay.opacity * 100)}%`}
          </Text>
        </View>
        <Pressable style={styles.removeBtn} onPress={onRemove}>
          <Text style={styles.removeBtnText}>✕</Text>
        </Pressable>
      </View>

      <View style={styles.controlsRow}>
        {!overlay.locked && (
          <>
            <View style={styles.controlGroup}>
              <Text style={styles.groupLabel}>Size</Text>
              <View style={styles.btnGroup}>
                <Pressable style={styles.miniBtn} onPress={() => updateScreenScale(-0.08)}>
                  <Text style={styles.miniBtnText}>−</Text>
                </Pressable>
                <Pressable style={styles.miniBtn} onPress={() => updateScreenScale(0.08)}>
                  <Text style={styles.miniBtnText}>+</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.controlGroup}>
              <Text style={styles.groupLabel}>Rotate</Text>
              <View style={styles.btnGroup}>
                <Pressable style={styles.miniBtn} onPress={() => updateRotation(-5)}>
                  <Text style={styles.miniBtnText}>↺</Text>
                </Pressable>
                <Pressable style={styles.miniBtn} onPress={() => updateRotation(5)}>
                  <Text style={styles.miniBtnText}>↻</Text>
                </Pressable>
              </View>
            </View>
          </>
        )}

        <View style={styles.controlGroup}>
          <Text style={styles.groupLabel}>Opacity</Text>
          <View style={styles.btnGroup}>
            <Pressable style={styles.miniBtn} onPress={() => updateOpacity(-0.1)}>
              <Text style={styles.miniBtnText}>−</Text>
            </Pressable>
            <Pressable style={styles.miniBtn} onPress={() => updateOpacity(0.1)}>
              <Text style={styles.miniBtnText}>+</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.actionsRight}>
          {!overlay.locked ? (
            <Pressable style={styles.fixBtn} onPress={onFixOnMap}>
              <Text style={styles.fixBtnText}>✓ Fix Layout on Map</Text>
            </Pressable>
          ) : (
            <>
              <Pressable style={styles.secondaryBtn} onPress={onFocusOverlay}>
                <Text style={styles.secondaryBtnText}>Zoom to Layout</Text>
              </Pressable>
              <Pressable style={styles.secondaryBtn} onPress={onUnlock}>
                <Text style={styles.secondaryBtnText}>Re-align</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    bottom: 14,
    left: 14,
    right: 14,
    maxWidth: 460,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  meta: {
    fontSize: 11,
    color: '#475569',
    marginTop: 1,
  },
  removeBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtnText: {
    color: '#dc2626',
    fontSize: 13,
    fontWeight: '800',
  },
  controlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: 12,
  },
  controlGroup: {
    gap: 4,
  },
  groupLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  btnGroup: {
    flexDirection: 'row',
    gap: 4,
  },
  miniBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  actionsRight: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
  },
  fixBtn: {
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fixBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  secondaryBtn: {
    paddingHorizontal: 11,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
});
