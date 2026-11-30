import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { LandDocKey, LandVerificationDoc } from '@/types';
import { adminService } from '@/services/adminService';
import { showAlert } from '@/utils/alert';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { DocumentChecklist } from '@/components/admin/DocumentChecklist';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

interface DraftPlot {
  localId: string;
  plotNumber: string;
  lengthFt: string;
  widthFt: string;
  areaSqft: string;
  price: string;
}

const createEmptyPlot = (index: number): DraftPlot => ({
  localId: `${Date.now()}-${index}`,
  plotNumber: `Plot ${index + 1}`,
  lengthFt: '',
  widthFt: '',
  areaSqft: '',
  price: '',
});

export default function CreateLandScreen() {
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [description, setDescription] = useState('');

  const [docs, setDocs] = useState<LandVerificationDoc[]>([
    {
      key: 'ownership_record',
      label: 'Ownership Record / Title Deed',
      referenceNumber: '',
      verified: false,
    },
    {
      key: 'ec',
      label: 'Encumbrance Certificate (EC)',
      referenceNumber: '',
      verified: false,
    },
    {
      key: 'noc',
      label: 'No Objection Certificate (NOC)',
      referenceNumber: '',
      verified: false,
    },
  ]);

  const [plotCount, setPlotCount] = useState('1');
  const [plots, setPlots] = useState<DraftPlot[]>([createEmptyPlot(0)]);
  const [submitting, setSubmitting] = useState(false);

  const handleUpdateDoc = (key: LandDocKey, patch: Partial<LandVerificationDoc>) => {
    setDocs((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };

  const handleGeneratePlots = () => {
    const count = parseInt(plotCount, 10) || 0;
    if (count < 1 || count > 500) {
      showAlert('Invalid Plot Count', 'Please enter a number of plots between 1 and 500.');
      return;
    }
    setPlots((prev) =>
      Array.from({ length: count }, (_, i) => prev[i] ?? createEmptyPlot(i))
    );
  };

  const handleUpdatePlot = (localId: string, patch: Partial<DraftPlot>) => {
    setPlots((prev) =>
      prev.map((p) => {
        if (p.localId !== localId) return p;
        const next = { ...p, ...patch };
        if (patch.lengthFt !== undefined || patch.widthFt !== undefined) {
          const l = Number(next.lengthFt);
          const w = Number(next.widthFt);
          if (l > 0 && w > 0) {
            next.areaSqft = String(Math.round(l * w));
          }
        }
        return next;
      })
    );
  };

  const handleRemovePlot = (localId: string) => {
    if (plots.length <= 1) return;
    setPlots((prev) => prev.filter((p) => p.localId !== localId));
  };

  const allDocsVerified = docs.every((d) => d.verified);

  const handleSubmit = async () => {
    if (!name.trim() || !location.trim()) {
      showAlert('Missing Land Info', 'Please enter Land Name and Land Address.');
      return;
    }

    if (!allDocsVerified) {
      showAlert(
        'Document Verification Required',
        'All legal documents (Ownership Record, EC, and NOC) must be verified before publishing the land.'
      );
      return;
    }

    if (plots.length < 1) {
      showAlert('No Plots', 'Please enter the number of plots and click OK.');
      return;
    }

    for (const p of plots) {
      if (!p.plotNumber.trim()) {
        showAlert('Invalid Plot Details', 'Every plot must have a Plot Number.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const project = await adminService.createProject({
        name: name.trim(),
        location: location.trim(),
        description: description.trim(),
        latitude: latitude.trim() || null,
        longitude: longitude.trim() || null,
        status: 'active',
      });

      await adminService.saveLandVerificationDocs(project.id, docs);

      const layout = await adminService.createLayout({
        project: project.id,
        name: `${project.name} Main Layout`,
        description: 'Primary plot layout',
      });

      for (const p of plots) {
        await adminService.createPlot({
          layout: layout.id,
          plot_number: p.plotNumber.trim(),
          area_sqft: String(Number(p.areaSqft) || 0),
          total_price: String(Number(p.price) || 0),
          total_fraction_units: 100,
          status: 'available',
          latitude: latitude.trim() || null,
          longitude: longitude.trim() || null,
        });
      }

      showAlert(
        'Land Published!',
        `Created "${project.name}" with ${plots.length} plot(s).`
      );
      router.replace('/admin/lands');
    } catch (err: any) {
      showAlert('Creation Failed', err?.message || 'Could not create land.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-[#f7f8f4]"
    >
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="mx-auto w-full max-w-4xl">
          <Pressable
            onPress={() => router.back()}
            className="mb-4 self-start rounded-full border border-[#e7ebe4] bg-white px-4 py-2"
          >
            <Text className="text-xs font-bold text-[#15382f]">← Back</Text>
          </Pressable>
          <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#b69d68]">
            NEW PARCEL & PLOTS
          </Text>
          <Text
            style={SERIF_STYLE}
            className="mt-1 mb-1 text-3xl font-semibold text-[#15382f]"
          >
            Create Land & Plots
          </Text>
          <Text className="mb-5 text-xs text-[#5C6B62]">
            Verify documents & add any number of plots
          </Text>
        {/* 1. Land Details */}
        <Text className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          1. Land Details & Location
        </Text>
        <Card className="mb-5">
          <Input
            label="Land / Project Name"
            placeholder="e.g. Green Valley Phase 1"
            value={name}
            onChangeText={setName}
          />
          <Input
            label="Land Address"
            placeholder="Full address for Google Maps"
            value={location}
            onChangeText={setLocation}
          />
          <View className="flex-row gap-3">
            <Input
              label="Latitude (Optional)"
              placeholder="e.g. 12.9716"
              keyboardType="numeric"
              value={latitude}
              onChangeText={setLatitude}
              containerClassName="flex-1"
            />
            <Input
              label="Longitude (Optional)"
              placeholder="e.g. 77.5946"
              keyboardType="numeric"
              value={longitude}
              onChangeText={setLongitude}
              containerClassName="flex-1"
            />
          </View>
          <Input
            label="Description"
            placeholder="Land highlights, road width, landmarks..."
            multiline
            value={description}
            onChangeText={setDescription}
          />
        </Card>

        {/* 2. Legal Document Verification */}
        <Text className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          2. Legal Documents Verification
        </Text>
        <View className="mb-5">
          <DocumentChecklist docs={docs} onUpdateDoc={handleUpdateDoc} />
        </View>

        {/* 3. Plot Count + Editable Plot List */}
        <Text className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          3. Plots ({plots.length})
        </Text>
        <Card className="mb-4">
          <View className="flex-row items-end gap-3">
            <Input
              label="Number of Plots"
              placeholder="e.g. 20"
              keyboardType="numeric"
              value={plotCount}
              onChangeText={(v) => setPlotCount(v.replace(/[^0-9]/g, ''))}
              containerClassName="flex-1 mb-0"
            />
            <Pressable
              onPress={handleGeneratePlots}
              className="mb-0.5 h-11 items-center justify-center rounded-xl bg-[#15382f] px-5"
            >
              <Text className="text-xs font-bold text-white">OK</Text>
            </Pressable>
          </View>
          <Text className="mt-2 text-xs text-[#5C6B62]">
            Enter how many plots and tap OK to generate Plot 1 to Plot N. Area and
            price can be filled now or left blank to update later.
          </Text>
        </Card>

        {plots.map((p, idx) => (
          <Card key={p.localId} className="mb-3">
            <View className="mb-2 flex-row items-center justify-between">
              <Text className="text-sm font-bold text-slate-900">Plot #{idx + 1}</Text>
              {plots.length > 1 && (
                <Pressable onPress={() => handleRemovePlot(p.localId)}>
                  <Text className="text-xs font-semibold text-rose-600">Remove</Text>
                </Pressable>
              )}
            </View>

            <Input
              label="Plot Number"
              placeholder="e.g. Plot 1"
              value={p.plotNumber}
              onChangeText={(v) => handleUpdatePlot(p.localId, { plotNumber: v })}
            />

            <View className="flex-row gap-3">
              <Input
                label="Length (ft)"
                placeholder="40"
                keyboardType="numeric"
                value={p.lengthFt}
                onChangeText={(v) => handleUpdatePlot(p.localId, { lengthFt: v })}
                containerClassName="flex-1"
              />
              <Input
                label="Width (ft)"
                placeholder="30"
                keyboardType="numeric"
                value={p.widthFt}
                onChangeText={(v) => handleUpdatePlot(p.localId, { widthFt: v })}
                containerClassName="flex-1"
              />
            </View>

            <View className="flex-row gap-3">
              <Input
                label="Total Area (sq.ft, optional)"
                placeholder="1200"
                keyboardType="numeric"
                value={p.areaSqft}
                onChangeText={(v) => handleUpdatePlot(p.localId, { areaSqft: v })}
                containerClassName="flex-1"
              />
              <Input
                label="Plot Price (₹, optional)"
                placeholder="2500000"
                keyboardType="numeric"
                value={p.price}
                onChangeText={(v) => handleUpdatePlot(p.localId, { price: v })}
                containerClassName="flex-1"
              />
            </View>
          </Card>
        ))}

        <Button
          title={`Publish Land & ${plots.length} Plot(s)`}
          onPress={handleSubmit}
          loading={submitting}
          className="mt-3"
        />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
