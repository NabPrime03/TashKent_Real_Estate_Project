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
  plotNumber: `P-${index + 1}`,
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

  const [plots, setPlots] = useState<DraftPlot[]>([createEmptyPlot(0)]);
  const [submitting, setSubmitting] = useState(false);

  const handleUpdateDoc = (key: LandDocKey, patch: Partial<LandVerificationDoc>) => {
    setDocs((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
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

  const handleAddPlot = () => {
    setPlots((prev) => [...prev, createEmptyPlot(prev.length)]);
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

    for (const p of plots) {
      if (!p.plotNumber.trim() || !Number(p.areaSqft) || !Number(p.price)) {
        showAlert(
          'Invalid Plot Details',
          `Please enter Plot Number, Area (sq.ft), and Price for ${
            p.plotNumber || 'every plot'
          }.`
        );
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
          area_sqft: String(Number(p.areaSqft)),
          total_price: String(Number(p.price)),
          total_fraction_units: 100,
          status: 'available',
          latitude: latitude.trim() || null,
          longitude: longitude.trim() || null,
        });
      }

      showAlert(
        'Land Published!',
        `Created "${project.name}" with ${plots.length} verified plot(s).`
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
      className="flex-1 bg-[#FCFBF7]"
    >
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="mx-auto w-full max-w-4xl">
          <Pressable
            onPress={() => router.back()}
            className="mb-4 self-start rounded-full border border-[#E2DCD0] bg-white px-4 py-2"
          >
            <Text className="text-xs font-bold text-[#154F47]">← Back</Text>
          </Pressable>
          <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#C9825B]">
            NEW PARCEL & PLOTS
          </Text>
          <Text
            style={SERIF_STYLE}
            className="mt-1 mb-1 text-3xl font-semibold text-[#154F47]"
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

        {/* 3. Flexible Plot Builder */}
        <View className="mb-2 flex-row items-center justify-between">
          <Text className="text-xs font-bold uppercase tracking-wider text-slate-500">
            3. Plots ({plots.length})
          </Text>
          <Pressable
            onPress={handleAddPlot}
            className="rounded-lg bg-emerald-100 px-3 py-1"
          >
            <Text className="text-xs font-bold text-emerald-800">+ Add Another Plot</Text>
          </Pressable>
        </View>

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
              placeholder="e.g. A-101"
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
                label="Total Area (sq.ft)"
                placeholder="1200"
                keyboardType="numeric"
                value={p.areaSqft}
                onChangeText={(v) => handleUpdatePlot(p.localId, { areaSqft: v })}
                containerClassName="flex-1"
              />
              <Input
                label="Plot Price (₹)"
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
