import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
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
import { useDealerCompliance } from '@/hooks/useDealerCompliance';
import { showAlert } from '@/utils/alert';
import { formatCurrency } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { DocumentChecklist } from '@/components/admin/DocumentChecklist';
import { LocationPickerField } from '@/components/admin/LocationPickerField';
import {
  createEmptyDraftTour,
  DraftPlotTour,
  PlotTourStudio,
} from '@/components/admin/PlotTourStudio';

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
  tour: DraftPlotTour;
}

const createEmptyPlot = (index: number): DraftPlot => ({
  localId: `${Date.now()}-${index}`,
  plotNumber: `Plot ${index + 1}`,
  lengthFt: '',
  widthFt: '',
  areaSqft: '',
  price: '',
  tour: createEmptyDraftTour(),
});

export default function CreateLandScreen() {
  const { guardAction } = useDealerCompliance();
  const [step, setStep] = useState<1 | 2>(1);
  const [editingTourPlotId, setEditingTourPlotId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [pricePerSqft, setPricePerSqft] = useState('');
  const [totalLandSqft, setTotalLandSqft] = useState('');
  const [description, setDescription] = useState('');

  const [layoutImageUrl, setLayoutImageUrl] = useState<string | null>(null);
  const [layoutImageFile, setLayoutImageFile] = useState<any | null>(null);
  const [layoutZoom, setLayoutZoom] = useState(1);
  const [layoutPan, setLayoutPan] = useState({ x: 0, y: 0 });
  const [layoutExpanded, setLayoutExpanded] = useState(false);
  const layoutDraggingRef = useRef(false);
  const layoutLastRef = useRef({ x: 0, y: 0 });
  const layoutBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const box = layoutBoxRef.current;
    if (!box) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      setLayoutZoom((z) => {
        const next = Math.max(1, Math.min(3.5, Number((z + delta).toFixed(2))));
        if (next === 1) setLayoutPan({ x: 0, y: 0 });
        return next;
      });
    };
    box.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => box.removeEventListener('wheel', onNativeWheel);
  }, [step, layoutImageUrl]);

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

  const handleLayoutFileWeb = (file: File | undefined) => {
    if (!file) return;
    setLayoutImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setLayoutImageUrl(String(e.target?.result || ''));
      setLayoutZoom(1);
      setLayoutPan({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
  };

  const buildDividedPlots = (count: number, prev: DraftPlot[]): DraftPlot[] => {
    const totalSqft = Number(totalLandSqft) || 0;
    const rate = Number(pricePerSqft) || 0;
    const perPlotSqft =
      totalSqft > 0 ? Number((totalSqft / count).toFixed(2)) : 0;
    const perPlotAreaStr = perPlotSqft > 0 ? String(perPlotSqft) : '';
    const perPlotPriceStr =
      perPlotSqft > 0 && rate > 0
        ? String(Math.round(perPlotSqft * rate))
        : '';

    return Array.from({ length: count }, (_, i) => {
      const base = prev[i] ?? createEmptyPlot(i);
      return {
        ...base,
        areaSqft: perPlotAreaStr || base.areaSqft,
        price: perPlotPriceStr || base.price,
      };
    });
  };

  const handleGeneratePlots = () => {
    const count = parseInt(plotCount, 10) || 0;
    if (count < 1 || count > 500) {
      showAlert('Invalid Plot Count', 'Please enter a number of plots between 1 and 500.');
      return;
    }
    setPlots((prev) => buildDividedPlots(count, prev));
  };

  const handleUpdatePlot = (localId: string, patch: Partial<DraftPlot>) => {
    const rate = Number(pricePerSqft) || 0;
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
        if (
          rate > 0 &&
          patch.price === undefined &&
          (patch.lengthFt !== undefined ||
            patch.widthFt !== undefined ||
            patch.areaSqft !== undefined)
        ) {
          const area = Number(next.areaSqft);
          if (area > 0) {
            next.price = String(Math.round(area * rate));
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

  const validateDocsForNext = () => {
    const missingUpload = docs.filter((d) => !d.fileName || !d.referenceNumber.trim());
    if (missingUpload.length > 0) {
      showAlert(
        'Document Upload Required',
        `Please upload a file and enter a reference number for: ${missingUpload
          .map((d) => d.label)
          .join(', ')}.`
      );
      return false;
    }
    return true;
  };

  const handleNextToPlots = () => {
    if (!name.trim() || !location.trim()) {
      showAlert('Missing Land Info', 'Please enter Land Name and Land Address.');
      return;
    }
    if (!validateDocsForNext()) return;
    setPlots((prev) => {
      const anyFilled = prev.some((p) => Boolean(p.areaSqft.trim()));
      return anyFilled ? prev : buildDividedPlots(prev.length, prev);
    });
    setStep(2);
  };

  const handleSubmit = async () => {
    if (!name.trim() || !location.trim()) {
      showAlert('Missing Land Info', 'Please enter Land Name and Land Address.');
      return;
    }
    if (!validateDocsForNext()) return;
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
    if (totalLandSqftNum > 0 && sumPlotSqft > totalLandSqftNum) {
      showAlert(
        'Total Area Exceeded',
        `Sum of plot areas (${sumPlotSqft.toLocaleString('en-IN')} sq.ft) exceeds Total Land Area (${totalLandSqftNum.toLocaleString('en-IN')} sq.ft).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const project = await adminService.createProject({
        name: name.trim(),
        location: location.trim(),
        description: description.trim(),
        latitude: latitude.trim() || null,
        longitude: longitude.trim() || null,
        price_per_sqft: pricePerSqft.trim() || null,
        total_area_sqft: totalLandSqft.trim() || null,
        status: 'draft',
      });

      for (const doc of docs) {
        if (doc.fileObj) {
          await adminService.uploadLandDocument(project.id, doc);
        }
      }
      await adminService.saveLandVerificationDocs(project.id, docs);

      const layout = await adminService.createLayout({
        project: project.id,
        name: `${project.name} Main Layout`,
        description: 'Primary plot layout',
        layout_image: layoutImageFile || undefined,
      });

      for (const p of plots) {
        const createdPlot = await adminService.createPlot({
          layout: layout.id,
          plot_number: p.plotNumber.trim(),
          area_sqft: String(Number(p.areaSqft) || 0),
          total_price: String(Number(p.price) || 0),
          total_fraction_units: 100,
          status: 'available',
          latitude: latitude.trim() || null,
          longitude: longitude.trim() || null,
        });

        // Upload this plot's tour photos and save its directional spots
        const photoIdMap: Record<string, number> = {};
        const validPhotos = p.tour.uploadedPhotos.filter((ph) => ph.file);
        for (let orderIdx = 0; orderIdx < validPhotos.length; orderIdx++) {
          const ph = validPhotos[orderIdx];
          const uploaded = await adminService.uploadPlotTourPhoto(createdPlot.id, ph.file, {
            label: ph.label,
            is_360: ph.is360,
            sort_order: orderIdx,
          });
          photoIdMap[ph.localId] = uploaded.id;
        }

        if (validPhotos.length > 0 || p.tour.recordedMoves.length > 0) {
          await adminService.savePlotTourSpots(
            createdPlot.id,
            p.tour.tourSpots.map((sp, spIdx) => ({
              client_id: sp.localId,
              label: sp.label,
              photo_id: sp.photoLocalId ? photoIdMap[sp.photoLocalId] ?? null : null,
              is_entry: spIdx === 0,
              sort_order: spIdx,
              links: sp.links,
            }))
          );
        }
      }

      showAlert(
        'Land Saved as Draft',
        `Created "${project.name}" with ${plots.length} plot(s). Use "Post to Clients" in Lands & Plots when ready to make it visible to clients.`
      );
      router.replace('/admin/lands');
    } catch (err: any) {
      showAlert('Creation Failed', err?.message || 'Could not create land.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalLandSqftNum = Number(totalLandSqft) || 0;
  const sumPlotSqft = plots.reduce(
    (sum, p) => sum + (Number(p.areaSqft) || 0),
    0
  );
  const remainingSqft = Number((totalLandSqftNum - sumPlotSqft).toFixed(2));
  const exceedsTotalSqft =
    totalLandSqftNum > 0 && sumPlotSqft > totalLandSqftNum;

  const renderAllocationSummary = () => {
    if (totalLandSqftNum <= 0) return null;
    const isOver = remainingSqft < 0;
    const isExact = Math.abs(remainingSqft) < 0.01;
    const boxCls = isOver
      ? 'border-rose-300 bg-rose-50'
      : isExact
        ? 'border-emerald-300 bg-emerald-50'
        : 'border-[#e2c28d] bg-[#fdf3e3]';
    const textCls = isOver
      ? 'text-rose-800'
      : isExact
        ? 'text-emerald-800'
        : 'text-[#9a6521]';

    return (
      <View
        className={`mb-4 flex-row flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 ${boxCls}`}
      >
        <Text className={`text-sm font-bold ${textCls}`}>
          {isOver
            ? `⚠ Exceeded by ${Math.abs(remainingSqft).toLocaleString('en-IN')} sq.ft`
            : isExact
              ? `✓ All ${totalLandSqftNum.toLocaleString('en-IN')} sq.ft allocated`
              : `Land Left: ${remainingSqft.toLocaleString('en-IN')} sq.ft`}
        </Text>
        <Text className={`text-xs font-medium ${textCls}`}>
          Used {sumPlotSqft.toLocaleString('en-IN')} /{' '}
          {totalLandSqftNum.toLocaleString('en-IN')} sq.ft
        </Text>
      </View>
    );
  };

  const editingTourPlot = editingTourPlotId
    ? plots.find((p) => p.localId === editingTourPlotId) || null
    : null;

  if (editingTourPlot) {
    return (
      <PlotTourStudio
        plotLabel={editingTourPlot.plotNumber || 'Plot'}
        tour={editingTourPlot.tour}
        onChange={(nextTour) => handleUpdatePlot(editingTourPlot.localId, { tour: nextTour })}
        onBack={() => setEditingTourPlotId(null)}
      />
    );
  }

  const renderLayoutPreview = (defaultHeight: number) => {
    const h = layoutExpanded ? 420 : defaultHeight;
    if (Platform.OS !== 'web') {
      return (
        <View
          style={{ height: h }}
          className="w-full items-center justify-center overflow-hidden rounded-xl border border-[#b4c5ae] bg-[#dce6d8]"
        >
          {layoutImageUrl ? (
            <Image source={{ uri: layoutImageUrl }} className="h-full w-full" resizeMode="contain" />
          ) : (
            <Text className="text-xs font-semibold text-[#5c6b62]">
              No layout picture uploaded yet
            </Text>
          )}
        </View>
      );
    }

    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#5c6b62]">Scroll or use + / − to zoom, drag to pan</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setLayoutZoom((z) => {
                  const next = Math.max(1, Number((z - 0.25).toFixed(2)));
                  if (next === 1) setLayoutPan({ x: 0, y: 0 });
                  return next;
                })
              }
              className="rounded border border-[#dce3da] bg-white px-2.5 py-1 font-bold text-[#15382f]"
            >
              −
            </button>
            <span className="px-2 font-bold text-[#15382f]">{Math.round(layoutZoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setLayoutZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))))}
              className="rounded border border-[#dce3da] bg-white px-2.5 py-1 font-bold text-[#15382f]"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => {
                setLayoutZoom(1);
                setLayoutPan({ x: 0, y: 0 });
              }}
              className="rounded border border-[#dce3da] bg-white px-2.5 py-1 font-semibold text-[#5c6b62]"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setLayoutExpanded((v) => !v)}
              className="rounded border border-[#dce3da] bg-white px-2.5 py-1 font-semibold text-[#15382f]"
            >
              {layoutExpanded ? 'Collapse' : 'Expand'}
            </button>
          </div>
        </div>
        <div
          ref={layoutBoxRef}
          style={{ height: h, touchAction: 'none' }}
          onMouseDown={(e) => {
            layoutDraggingRef.current = true;
            layoutLastRef.current = {
              x: e.clientX - layoutPan.x,
              y: e.clientY - layoutPan.y,
            };
          }}
          onMouseMove={(e) => {
            if (!layoutDraggingRef.current) return;
            setLayoutPan({
              x: Math.max(-220, Math.min(220, e.clientX - layoutLastRef.current.x)),
              y: Math.max(-160, Math.min(160, e.clientY - layoutLastRef.current.y)),
            });
          }}
          onMouseUp={() => {
            layoutDraggingRef.current = false;
          }}
          onMouseLeave={() => {
            layoutDraggingRef.current = false;
          }}
          className="relative w-full overflow-hidden rounded-xl border border-[#b4c5ae] bg-[#dce6d8] cursor-grab active:cursor-grabbing select-none"
        >
          <div
            style={{
              transform: `translate(${layoutPan.x}px, ${layoutPan.y}px) scale(${layoutZoom})`,
              transformOrigin: 'center center',
            }}
            className="flex h-full w-full items-center justify-center transition-transform duration-75"
          >
            {layoutImageUrl ? (
              <img
                src={layoutImageUrl}
                alt="Layout Preview"
                className="h-full w-full object-contain pointer-events-none"
              />
            ) : (
              <span className="text-xs font-semibold text-[#5c6b62]">
                Upload a layout picture above to preview & zoom here
              </span>
            )}
          </div>
        </div>
      </div>
    );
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
            className="mb-4 self-start rounded-full border border-[#e7ebe4] bg-white px-4 py-2.5"
          >
            <Text className="text-sm font-semibold text-[#15382f]">← Back</Text>
          </Pressable>

          <View className="mb-5 flex-row flex-wrap items-center justify-between gap-3">
            <View>
              <Text className="text-xs font-medium uppercase tracking-[1.8px] text-[#b69d68]">
                2-STEP LAND PUBLISHING
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-4xl font-semibold text-[#15382f]"
              >
                {step === 1
                  ? 'Step 1: Land, Legal Docs & Layout'
                  : 'Step 2: Configure Plots & 360° Tours'}
              </Text>
            </View>

            <View className="flex-row rounded-xl border border-[#dce3da] bg-white p-1">
              <Pressable
                onPress={() => setStep(1)}
                className={`rounded-lg px-4 py-2 ${
                  step === 1 ? 'bg-[#15382f]' : 'bg-transparent'
                }`}
              >
                <Text
                  className={`text-sm font-bold ${
                    step === 1 ? 'text-white' : 'text-[#5c6b62]'
                  }`}
                >
                  1. Land & Layout
                </Text>
              </Pressable>
              <Pressable
                onPress={handleNextToPlots}
                className={`rounded-lg px-4 py-2 ${
                  step === 2 ? 'bg-[#15382f]' : 'bg-transparent'
                }`}
              >
                <Text
                  className={`text-sm font-bold ${
                    step === 2 ? 'text-white' : 'text-[#5c6b62]'
                  }`}
                >
                  2. Plots ({plots.length})
                </Text>
              </Pressable>
            </View>
          </View>

          {step === 1 ? (
            <View>
              <Text className="mb-2.5 text-sm font-semibold uppercase tracking-wider text-[#15382f]">
                1. Land Details & Location
              </Text>
              <Card className="mb-5">
                <Input
                  label="Land / Project Name"
                  placeholder="e.g. Green Valley Phase 1"
                  value={name}
                  onChangeText={setName}
                />
                <LocationPickerField
                  location={location}
                  latitude={latitude}
                  longitude={longitude}
                  onChangeLocation={setLocation}
                  onChangeLatitude={setLatitude}
                  onChangeLongitude={setLongitude}
                />

                <View className="flex-row gap-3">
                  <Input
                    label="Price per sq.ft (₹)"
                    placeholder="e.g. 2500"
                    keyboardType="numeric"
                    value={pricePerSqft}
                    onChangeText={(v) => setPricePerSqft(v.replace(/[^0-9.]/g, ''))}
                    containerClassName="flex-1"
                  />
                  <Input
                    label="Total Area (sq.ft)"
                    placeholder="e.g. 10000"
                    keyboardType="numeric"
                    value={totalLandSqft}
                    onChangeText={(v) => setTotalLandSqft(v.replace(/[^0-9.]/g, ''))}
                    containerClassName="flex-1"
                  />
                </View>

                <View className="mb-3.5 flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce3da] bg-white px-4 py-3">
                  <View>
                    <Text className="text-xs font-medium uppercase tracking-[1.2px] text-black">
                      Total Estimation
                    </Text>
                    <Text className="mt-0.5 text-xs text-black">
                      {Number(pricePerSqft) > 0 && Number(totalLandSqft) > 0
                        ? `${formatCurrency(Number(pricePerSqft))} / sq.ft × ${Number(
                            totalLandSqft
                          ).toLocaleString('en-IN')} sq.ft`
                        : 'Enter Price per sq.ft and Total Area to calculate'}
                    </Text>
                  </View>
                  <Text className="text-lg font-bold text-black">
                    {formatCurrency(
                      (Number(pricePerSqft) || 0) * (Number(totalLandSqft) || 0)
                    )}
                  </Text>
                </View>

                <Input
                  label="Description"
                  placeholder="Land highlights, road width, landmarks..."
                  multiline
                  value={description}
                  onChangeText={setDescription}
                />
              </Card>

              <Text className="mb-2.5 text-sm font-semibold uppercase tracking-wider text-[#15382f]">
                2. Legal Documents Verification
              </Text>
              <View className="mb-5">
                <DocumentChecklist docs={docs} onUpdateDoc={handleUpdateDoc} />
              </View>

              <Text className="mb-2.5 text-sm font-semibold uppercase tracking-wider text-[#15382f]">
                3. Upload Layout Picture
              </Text>
              <Card className="mb-5 space-y-3">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <View className="flex-1">
                    <Text className="text-base font-medium text-[#15382f]">Layout Masterplan Image</Text>
                    <Text className="text-sm text-[#5C6B62]">
                      Shown on Step 2 and to buyers on the Layout page.
                    </Text>
                  </View>
                  {Platform.OS === 'web' && (
                    <label className="cursor-pointer rounded-xl bg-[#15382f] px-4 py-2.5 text-sm font-bold text-white">
                      {layoutImageUrl ? 'Change Layout Image' : 'Upload Layout Image'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleLayoutFileWeb(e.target.files?.[0])}
                        style={{ display: 'none' }}
                      />
                    </label>
                  )}
                </View>
                {renderLayoutPreview(220)}
              </Card>

              <Button title="Next: Configure Plots →" onPress={handleNextToPlots} />
            </View>
          ) : (
            <View>
              <Card className="mb-4 space-y-2">
                <View className="flex-row items-center justify-between">
                  <Text className="text-base font-bold text-[#15382f]">Uploaded Layout Preview</Text>
                  <Pressable onPress={() => setStep(1)}>
                    <Text className="text-sm font-extrabold text-[#15382f] underline">
                      ← Edit Land / Layout Image
                    </Text>
                  </Pressable>
                </View>
                {renderLayoutPreview(190)}
              </Card>

              {renderAllocationSummary()}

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
                    <Text className="text-sm font-extrabold text-white">OK</Text>
                  </Pressable>
                </View>
              </Card>

              {plots.map((p, idx) => {
                const photoCount = p.tour.uploadedPhotos.filter((ph) => ph.previewUrl).length;
                const linkCount = p.tour.recordedMoves.length;
                return (
                  <Card key={p.localId} className="mb-3">
                    <View className="mb-2 flex-row items-center justify-between gap-2">
                      <Text className="text-base font-extrabold text-slate-900">Plot #{idx + 1}</Text>
                      <View className="flex-row items-center gap-3">
                        <View
                          className={`rounded-full px-3 py-1 ${
                            photoCount > 0 ? 'bg-[#eaf0e8]' : 'bg-[#f7f8f4]'
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold ${
                              photoCount > 0 ? 'text-[#2d6a4f]' : 'text-[#5c6b62]'
                            }`}
                          >
                            {photoCount > 0
                              ? `${photoCount} photo(s) · ${linkCount} link(s) ✓`
                              : 'No 360° tour yet'}
                          </Text>
                        </View>
                        {plots.length > 1 && (
                          <Pressable onPress={() => handleRemovePlot(p.localId)}>
                            <Text className="text-sm font-bold text-rose-600">Remove</Text>
                          </Pressable>
                        )}
                      </View>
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
                        error={
                          exceedsTotalSqft && (Number(p.areaSqft) || 0) > 0
                            ? `Combined plots (${sumPlotSqft.toLocaleString(
                                'en-IN'
                              )} sq.ft) exceed land total (${totalLandSqftNum.toLocaleString(
                                'en-IN'
                              )} sq.ft) by ${(
                                sumPlotSqft - totalLandSqftNum
                              ).toLocaleString('en-IN')} sq.ft.`
                            : undefined
                        }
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

                    <Pressable
                      onPress={() => setEditingTourPlotId(p.localId)}
                      className="mt-1 items-center rounded-xl border border-[#15382f] bg-[#f7f8f4] py-3"
                    >
                      <Text className="text-sm font-extrabold text-[#15382f]">
                        {photoCount > 0
                          ? '🧭 Edit 360° Tour & Photos'
                          : '🧭 + Upload 360° View & Photos'}
                      </Text>
                    </Pressable>
                  </Card>
                );
              })}

              {renderAllocationSummary()}

              <View className="mt-3 flex-row gap-3">
                <Pressable
                  onPress={() => setStep(1)}
                  className="items-center justify-center rounded-xl border border-[#15382f] bg-white px-5 py-3.5"
                >
                  <Text className="text-sm font-extrabold text-[#15382f]">← Back to Step 1</Text>
                </Pressable>
                <View className="flex-1">
                  <Button
                    title={`Save Draft Land & ${plots.length} Plot(s)`}
                    onPress={handleSubmit}
                    loading={submitting}
                  />
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
