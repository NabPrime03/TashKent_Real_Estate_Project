import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { DetectedPlot } from '../types/map';

interface Props {
  layout: { uri: string; width: number; height: number; title: string };
  initialPlots?: DetectedPlot[];
  onBack: () => void;
  onProceedToMap: (plots: DetectedPlot[]) => void;
}

export function LayoutPlotsDetector({
  layout,
  initialPlots,
  onBack,
  onProceedToMap,
}: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <Text style={styles.title}>{layout.title}</Text>
        <Text style={styles.subtitle}>
          Layout ready for map overlay.
        </Text>
        <View style={styles.row}>
          <Pressable style={styles.backBtn} onPress={onBack}>
            <Text style={styles.backBtnText}>← Back</Text>
          </Pressable>
          <Pressable
            style={styles.applyBtn}
            onPress={() => onProceedToMap(initialPlots ?? [])}
          >
            <Text style={styles.applyBtnText}>Overlay on Map →</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0f172a', padding: 20 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 20, width: '100%', maxWidth: 380, gap: 12 },
  title: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 13, color: '#475569' },
  row: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  backBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#f1f5f9' },
  backBtnText: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  applyBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#16a34a' },
  applyBtnText: { fontSize: 13, fontWeight: '800', color: '#fff' },
});
