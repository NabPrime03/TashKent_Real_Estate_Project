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
import { LayoutPlotDetectorPanel } from '@/components/admin/LayoutPlotDetectorPanel';
import { cropLayoutImage, type CropRect, type DetectedPlot } from '../../../../layout_plot_engine';

import { SERIF_STYLE } from '@/constants/theme';

interface DraftPlot {
  localId: string;
  plotNumber: string;
  lengthFt: string;
  widthFt: string;
  areaSqft: string;
  price: string;
  categoryLabel?: string;
  tour: DraftPlotTour;
  layoutPolygon?: [number, number][];
  layoutCentroid?: [number, number];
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
  const [origLayoutImageUrl, setOrigLayoutImageUrl] = useState<string | null>(null);
  const [origLayoutImageFile, setOrigLayoutImageFile] = useState<any | null>(null);
  const [isCroppingLayout, setIsCroppingLayout] = useState(false);
  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [isCropped, setIsCropped] = useState(false);
  const [croppingBusy, setCroppingBusy] = useState(false);
  const [layoutZoom, setLayoutZoom] = useState(1);
  const [layoutPan, setLayoutPan] = useState({ x: 0, y: 0 });
  const [layoutExpanded, setLayoutExpanded] = useState(false);
  const layoutDraggingRef = useRef(false);
  const layoutLastRef = useRef({ x: 0, y: 0 });
  const layoutBoxRef = useRef<HTMLDivElement | null>(null);
  const cropImgWrapRef = useRef<HTMLDivElement | null>(null);
  const cropStartRef = useRef<{ x: number; y: number } | null>(null);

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
  const [catLabel, setCatLabel] = useState('');
  const [catAreaSqft, setCatAreaSqft] = useState('');
  const [catRangeInput, setCatRangeInput] = useState('');
  const [selectedPlotIds, setSelectedPlotIds] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleUpdateDoc = (key: LandDocKey, patch: Partial<LandVerificationDoc>) => {
    setDocs((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  };

  const handleLayoutFileWeb = (file: File | undefined) => {
    if (!file) return;
    setLayoutImageFile(file);
    setOrigLayoutImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = String(e.target?.result || '');
      setLayoutImageUrl(dataUrl);
      setOrigLayoutImageUrl(dataUrl);
      setIsCroppingLayout(false);
      setCropRect(null);
      setIsCropped(false);
      setLayoutZoom(1);
      setLayoutPan({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
  };

  const getCropRelPct = (clientX: number, clientY: number) => {
    const el = cropImgWrapRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
    };
  };

  const applyLayoutCrop = async (): Promise<boolean> => {
    if (!layoutImageUrl || !cropRect || cropRect.w < 2 || cropRect.h < 2) {
      showAlert('Select Crop Area', 'Drag a box over the layout image before cropping.');
      return false;
    }
    setCroppingBusy(true);
    try {
      const res = await cropLayoutImage(layoutImageUrl, cropRect);
      const blob = await (await fetch(res.uri)).blob();
      const baseName = origLayoutImageFile?.name
        ? String(origLayoutImageFile.name).replace(/\.[^.]+$/, '')
        : 'layout';
      const croppedFile = new File([blob], `${baseName}-cropped.png`, {
        type: blob.type || 'image/png',
      });
      setLayoutImageUrl(res.uri);
      setLayoutImageFile(croppedFile);
      setIsCropped(true);
      setIsCroppingLayout(false);
      setCropRect(null);
      setLayoutZoom(1);
      setLayoutPan({ x: 0, y: 0 });
      return true;
    } catch (err: any) {
      showAlert('Crop Failed', err?.message || 'Could not crop the layout image.');
      return false;
    } finally {
      setCroppingBusy(false);
    }
  };

  const handleResetCrop = () => {
    if (!origLayoutImageUrl) return;
    setLayoutImageUrl(origLayoutImageUrl);
    setLayoutImageFile(origLayoutImageFile);
    setIsCropped(false);
    setIsCroppingLayout(false);
    setCropRect(null);
    setLayoutZoom(1);
    setLayoutPan({ x: 0, y: 0 });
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

  const handleSyncDetectedPlots = (detected: DetectedPlot[]) => {
    const count = detected.length;
    setPlotCount(String(count));
    if (count === 0) {
      setPlots([]);
      return;
    }
    const totalSqft = Number(totalLandSqft) || 0;
    const rate = Number(pricePerSqft) || 0;
    const perPlotSqft = totalSqft > 0 ? Number((totalSqft / count).toFixed(2)) : 0;
    const perPlotAreaStr = perPlotSqft > 0 ? String(perPlotSqft) : '';
    const perPlotPriceStr =
      perPlotSqft > 0 && rate > 0 ? String(Math.round(perPlotSqft * rate)) : '';

    setPlots((prev) =>
      detected.map((dp, i) => {
        const base = prev[i] ?? createEmptyPlot(i);
        return {
          ...base,
          plotNumber: dp.label || String(i + 1),
          areaSqft: perPlotAreaStr || base.areaSqft,
          price: perPlotPriceStr || base.price,
          layoutPolygon: dp.polygon,
          layoutCentroid: dp.centroid,
        };
      }),
    );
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
    setSelectedPlotIds((prev) => {
      const next = { ...prev };
      delete next[localId];
      return next;
    });
  };

  const togglePlotSelection = (localId: string) => {
    setSelectedPlotIds((prev) => ({ ...prev, [localId]: !prev[localId] }));
  };

  const handleSelectRange = () => {
    const raw = catRangeInput.trim();
    if (!raw) return;
    const wanted = new Set<string>();
    for (const part of raw.split(',')) {
      const token = part.trim();
      if (!token) continue;
      const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
      if (rangeMatch) {
        const start = Number(rangeMatch[1]);
        const end = Number(rangeMatch[2]);
        const lo = Math.min(start, end);
        const hi = Math.max(start, end);
        for (let n = lo; n <= hi; n++) wanted.add(String(n));
      } else {
        wanted.add(token.toLowerCase());
      }
    }
    const next: Record<string, boolean> = { ...selectedPlotIds };
    plots.forEach((p, idx) => {
      const numStr = String(p.plotNumber || '').trim().toLowerCase();
      const idxStr = String(idx + 1);
      if (wanted.has(numStr) || wanted.has(idxStr)) {
        next[p.localId] = true;
      }
    });
    setSelectedPlotIds(next);
  };

  const handleAssignCategorySize = () => {
    const sqftNum = Number(catAreaSqft);
    if (!sqftNum || sqftNum <= 0) {
      showAlert('Invalid Size', 'Enter a valid plot size in sq.ft (e.g. 1162.5).');
      return;
    }
    const selectedKeys = Object.keys(selectedPlotIds).filter((k) => selectedPlotIds[k]);
    if (selectedKeys.length === 0) {
      showAlert('No Plots Selected', 'Select one or more plot numbers below first.');
      return;
    }
    const selectedSet = new Set(selectedKeys);
    const rate = Number(pricePerSqft) || 0;
    const labelTrim = catLabel.trim() || `${sqftNum} sq.ft`;
    const areaStr = String(sqftNum);

    setPlots((prev) =>
      prev.map((p) => {
        if (!selectedSet.has(p.localId)) return p;
        return {
          ...p,
          areaSqft: areaStr,
          categoryLabel: labelTrim,
          price: rate > 0 ? String(Math.round(sqftNum * rate)) : p.price,
        };
      })
    );
    setSelectedPlotIds({});
  };

  const handleAllotRemaining = () => {
    if (totalLandSqftNum <= 0) {
      showAlert('Total Land Required', 'Enter Total Area (sq.ft) in Step 1 first.');
      return;
    }
    const selectedKeys = Object.keys(selectedPlotIds).filter((k) => selectedPlotIds[k]);
    const targetIds =
      selectedKeys.length > 0
        ? new Set(selectedKeys)
        : new Set(plots.filter((p) => !p.areaSqft || Number(p.areaSqft) <= 0).map((p) => p.localId));

    if (targetIds.size === 0) {
      showAlert(
        'Select Plots',
        'Select plot numbers (or leave some unassigned) to divide the remaining land.'
      );
      return;
    }

    const otherAllocated = plots.reduce(
      (sum, p) => (targetIds.has(p.localId) ? sum : sum + (Number(p.areaSqft) || 0)),
      0
    );
    const pool = Number((totalLandSqftNum - otherAllocated).toFixed(2));
    if (pool <= 0) {
      showAlert(
        'No Remaining Land',
        `Other plots already use ${otherAllocated.toLocaleString('en-IN')} sq.ft of ${totalLandSqftNum.toLocaleString('en-IN')} sq.ft.`
      );
      return;
    }

    const count = targetIds.size;
    const baseEach = Math.floor((pool / count) * 100) / 100;
    const remainder = Number((pool - baseEach * count).toFixed(2));
    const rate = Number(pricePerSqft) || 0;
    const labelTrim = catLabel.trim() || 'Remaining';

    let seen = 0;
    setPlots((prev) =>
      prev.map((p) => {
        if (!targetIds.has(p.localId)) return p;
        seen += 1;
        const thisArea =
          seen === count ? Number((baseEach + remainder).toFixed(2)) : baseEach;
        return {
          ...p,
          areaSqft: String(thisArea),
          categoryLabel: labelTrim,
          price: rate > 0 ? String(Math.round(thisArea * rate)) : p.price,
        };
      })
    );
    setSelectedPlotIds({});
  };

  const handleClearAllPlotSizes = () => {
    setPlots((prev) =>
      prev.map((p) => ({
        ...p,
        areaSqft: '',
        price: '',
        categoryLabel: undefined,
      }))
    );
    setSelectedPlotIds({});
  };

  const validateDocsForNext = () => {
    const missingUpload = docs.filter((d) => !d.fileName || !d.referenceNumber.trim());
    return true;
  };

  const handleNextToPlots = async () => {
    if (!name.trim() || !location.trim()) {
      showAlert('Missing Land Info', 'Please enter Land Name and Land Address.');
      return;
    }
    if (!validateDocsForNext()) return;
    if (isCroppingLayout && cropRect && cropRect.w >= 2 && cropRect.h >= 2) {
      const ok = await applyLayoutCrop();
      if (!ok) return;
    }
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
    if (exceedsTotalSqft) {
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
          layout_polygon: p.layoutPolygon,
          layout_centroid: p.layoutCentroid,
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

  const totalLandSqftNum = Number((Number(totalLandSqft) || 0).toFixed(2));
  const sumPlotSqft = Number(
    plots
      .reduce((sum, p) => sum + (Number(p.areaSqft) || 0), 0)
      .toFixed(2)
  );
  const remainingSqft = Number((totalLandSqftNum - sumPlotSqft).toFixed(2));
  const exceedsTotalSqft =
    totalLandSqftNum > 0 && sumPlotSqft - totalLandSqftNum > 0.01;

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

    if (isCroppingLayout && layoutImageUrl) {
      return (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2c28d] bg-[#fdf8ee] px-3 py-2 text-xs">
            <span className="font-semibold text-[#1d4d40]">
              Drag a box over the plot layout area (exclude borders/tables)
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={croppingBusy || !cropRect || cropRect.w < 2 || cropRect.h < 2}
                onClick={applyLayoutCrop}
                className="rounded-lg bg-[#1d4d40] px-3 py-1.5 font-bold text-white disabled:opacity-50"
              >
                {croppingBusy ? 'Cropping...' : 'Apply Crop'}
              </button>
              <button
                type="button"
                disabled={croppingBusy || !cropRect || cropRect.w < 2 || cropRect.h < 2}
                onClick={handleNextToPlots}
                className="rounded-lg bg-[#276749] px-3 py-1.5 font-bold text-white disabled:opacity-50"
              >
                {croppingBusy ? 'Cropping...' : 'Crop & Next →'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCroppingLayout(false);
                  setCropRect(null);
                }}
                className="rounded-lg border border-[#dce3da] bg-white px-2.5 py-1.5 font-semibold text-[#5c6b62]"
              >
                Cancel
              </button>
            </div>
          </div>
          <div className="flex w-full items-center justify-center rounded-xl border border-[#b4c5ae] bg-[#dce6d8] p-2">
            <div
              ref={cropImgWrapRef}
              onMouseDown={(e) => {
                const pt = getCropRelPct(e.clientX, e.clientY);
                if (!pt) return;
                cropStartRef.current = pt;
                setCropRect({ x: pt.x, y: pt.y, w: 1, h: 1 });
              }}
              onMouseMove={(e) => {
                if (!cropStartRef.current) return;
                const pt = getCropRelPct(e.clientX, e.clientY);
                if (!pt) return;
                const x = Math.min(cropStartRef.current.x, pt.x);
                const y = Math.min(cropStartRef.current.y, pt.y);
                const w = Math.max(1, Math.abs(pt.x - cropStartRef.current.x));
                const hRect = Math.max(1, Math.abs(pt.y - cropStartRef.current.y));
                setCropRect({ x, y, w, h: hRect });
              }}
              onMouseUp={() => {
                cropStartRef.current = null;
              }}
              onMouseLeave={() => {
                cropStartRef.current = null;
              }}
              className="relative inline-block cursor-crosshair select-none overflow-hidden rounded"
              style={{ touchAction: 'none' }}
            >
              <img
                src={layoutImageUrl}
                alt="Crop Layout"
                draggable={false}
                className="block max-h-[420px] max-w-full object-contain pointer-events-none"
              />
              {cropRect && (
                <div
                  style={{
                    left: `${cropRect.x}%`,
                    top: `${cropRect.y}%`,
                    width: `${cropRect.w}%`,
                    height: `${cropRect.h}%`,
                  }}
                  className="pointer-events-none absolute border-2 border-dashed border-[#1d4d40] bg-[#1d4d40]/20"
                />
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#5c6b62]">Scroll or use + / − to zoom, drag to pan</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {layoutImageUrl && (
              <button
                type="button"
                onClick={() => {
                  setLayoutZoom(1);
                  setLayoutPan({ x: 0, y: 0 });
                  setCropRect(null);
                  setIsCroppingLayout(true);
                }}
                className="rounded border border-[#1d4d40] bg-[#eaf0e8] px-2.5 py-1 font-bold text-[#1d4d40]"
              >
                ✂️ Crop Layout
              </button>
            )}
            {isCropped && origLayoutImageUrl && (
              <button
                type="button"
                onClick={handleResetCrop}
                className="rounded border border-[#dce3da] bg-white px-2.5 py-1 font-semibold text-[#5c6b62]"
              >
                Reset Original
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setLayoutZoom((z) => {
                  const next = Math.max(1, Number((z - 0.25).toFixed(2)));
                  if (next === 1) setLayoutPan({ x: 0, y: 0 });
                  return next;
                })
              }
              className="rounded border border-[#dce3da] bg-white px-2.5 py-1 font-bold text-[#1d4d40]"
            >
              −
            </button>
            <span className="px-2 font-bold text-[#1d4d40]">{Math.round(layoutZoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setLayoutZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))))}
              className="rounded border border-[#dce3da] bg-white px-2.5 py-1 font-bold text-[#1d4d40]"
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
              className="rounded border border-[#dce3da] bg-white px-2.5 py-1 font-semibold text-[#1d4d40]"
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
        className="flex-1 px-4 sm:px-6 lg:px-8"
        contentContainerStyle={{ paddingTop: 24, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="mx-auto w-full max-w-[1440px]">
          <Pressable
            onPress={() => router.back()}
            className="mb-4 self-start rounded-full border border-[#e7ebe4] bg-white px-4 py-2.5"
          >
            <Text className="text-sm font-semibold text-[#1d4d40]">← Back</Text>
          </Pressable>

          <View className="mb-5 flex-row flex-wrap items-center justify-between gap-3">
            <View>
              <Text className="text-xs font-medium uppercase tracking-[1.8px] text-[#b69d68]">
                2-STEP LAND PUBLISHING
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-4xl font-semibold text-[#1d4d40]"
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
                  step === 1 ? 'bg-[#1d4d40]' : 'bg-transparent'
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
                  step === 2 ? 'bg-[#1d4d40]' : 'bg-transparent'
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
              <Text className="mb-2.5 text-sm font-semibold uppercase tracking-wider text-[#1d4d40]">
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

              <Text className="mb-2.5 text-sm font-semibold uppercase tracking-wider text-[#1d4d40]">
                2. Legal Documents Verification
              </Text>
              <View className="mb-5">
                <DocumentChecklist docs={docs} onUpdateDoc={handleUpdateDoc} />
              </View>

              <Text className="mb-2.5 text-sm font-semibold uppercase tracking-wider text-[#1d4d40]">
                3. Upload Layout Picture
              </Text>
              <Card className="mb-5 space-y-3">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <View className="flex-1">
                    <Text className="text-base font-medium text-[#1d4d40]">Layout Masterplan Image</Text>
                    <Text className="text-sm text-[#5C6B62]">
                      {isCropped
                        ? 'Cropped layout ready — only this cropped image will be saved and detected.'
                        : 'Upload and optionally crop the layout before moving to Step 2.'}
                    </Text>
                  </View>
                  {Platform.OS === 'web' && (
                    <View className="flex-row flex-wrap items-center gap-2">
                      {layoutImageUrl && !isCroppingLayout && (
                        <Pressable
                          onPress={() => {
                            setLayoutZoom(1);
                            setLayoutPan({ x: 0, y: 0 });
                            setCropRect(null);
                            setIsCroppingLayout(true);
                          }}
                          className="rounded-xl border border-[#1d4d40] bg-[#eaf0e8] px-3.5 py-2.5"
                        >
                          <Text className="text-sm font-bold text-[#1d4d40]">✂️ Crop Layout</Text>
                        </Pressable>
                      )}
                      <label className="cursor-pointer rounded-xl bg-[#1d4d40] px-4 py-2.5 text-sm font-bold text-white">
                        {layoutImageUrl ? 'Change Layout Image' : 'Upload Layout Image'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => handleLayoutFileWeb(e.target.files?.[0])}
                          style={{ display: 'none' }}
                        />
                      </label>
                    </View>
                  )}
                </View>
                {renderLayoutPreview(220)}
              </Card>

              <Button title="Next: Configure Plots →" onPress={handleNextToPlots} />
            </View>
          ) : (
            <View>
              <Card className="mb-4 space-y-3">
                <View className="flex-row items-center justify-between">
                  <Text className="text-base font-bold text-[#1d4d40]">
                    Detect &amp; Finalize Plots
                  </Text>
                  <Pressable onPress={() => setStep(1)}>
                    <Text className="text-sm font-extrabold text-[#1d4d40] underline">
                      ← Edit Land / Layout Image
                    </Text>
                  </Pressable>
                </View>
                <LayoutPlotDetectorPanel
                  layoutImageUrl={layoutImageUrl}
                  autoRunOnMount={true}
                  onPlotsDetected={handleSyncDetectedPlots}
                />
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
                    className="mb-0.5 h-11 items-center justify-center rounded-xl bg-[#1d4d40] px-5"
                  >
                    <Text className="text-sm font-extrabold text-white">OK</Text>
                  </Pressable>
                </View>
              </Card>

              {/* Categorical Plot Size Allocator */}
              <Card className="mb-4 space-y-3">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <View className="flex-1">
                    <Text className="text-base font-bold text-[#1d4d40]">
                      Categorically Allocate Plot Sizes (sq.ft)
                    </Text>
                    <Text className="text-xs text-[#5C6B62]">
                      Select plot numbers (or enter a range like 1-25, 32-39) and assign their size in sq.ft, then allot any remaining land.
                    </Text>
                  </View>
                  <Pressable
                    onPress={handleClearAllPlotSizes}
                    className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-1.5"
                  >
                    <Text className="text-xs font-bold text-[#5C6B62]">Reset All Sizes</Text>
                  </Pressable>
                </View>

                {/* Live Allotment Check Bar */}
                {(() => {
                  const assignedCount = plots.filter((p) => Number(p.areaSqft) > 0).length;
                  const unassignedCount = plots.length - assignedCount;
                  const isOver = totalLandSqftNum > 0 && remainingSqft < 0;
                  const isExact = totalLandSqftNum > 0 && Math.abs(remainingSqft) < 0.01;
                  const barCls = isOver
                    ? 'border-rose-300 bg-rose-50'
                    : isExact
                      ? 'border-emerald-300 bg-emerald-50'
                      : 'border-[#e2c28d] bg-[#fdf8ee]';
                  const txtCls = isOver
                    ? 'text-rose-800'
                    : isExact
                      ? 'text-emerald-800'
                      : 'text-[#9a6521]';
                  return (
                    <View className={`rounded-xl border px-3.5 py-2.5 ${barCls}`}>
                      <View className="flex-row flex-wrap items-center justify-between gap-2">
                        <Text className={`text-xs font-extrabold ${txtCls}`}>
                          {totalLandSqftNum <= 0
                            ? `Allocated: ${sumPlotSqft.toLocaleString('en-IN')} sq.ft (Set Total Area in Step 1 to verify)`
                            : isOver
                              ? `⚠ Over-allocated by ${Math.abs(remainingSqft).toLocaleString('en-IN')} sq.ft`
                              : isExact
                                ? `✓ Total allotment matches ${totalLandSqftNum.toLocaleString('en-IN')} sq.ft`
                                : `Remaining Land Left: ${remainingSqft.toLocaleString('en-IN')} sq.ft`}
                        </Text>
                        <Text className={`text-xs font-bold ${txtCls}`}>
                          {assignedCount}/{plots.length} plots sized
                          {unassignedCount > 0 ? ` • ${unassignedCount} unassigned` : ''}
                        </Text>
                      </View>
                      {totalLandSqftNum > 0 && (
                        <Text className={`mt-0.5 text-[11px] font-medium ${txtCls}`}>
                          Allocated {sumPlotSqft.toLocaleString('en-IN')} sq.ft of{' '}
                          {totalLandSqftNum.toLocaleString('en-IN')} sq.ft
                        </Text>
                      )}
                    </View>
                  );
                })()}

                <View className="flex-row flex-wrap items-end gap-2.5">
                  <Input
                    label="Category Name (optional)"
                    placeholder="e.g. 9x12 M / Odd"
                    value={catLabel}
                    onChangeText={setCatLabel}
                    containerClassName="min-w-[160px] flex-1 mb-0"
                  />
                  <Input
                    label="Size per Plot (sq.ft)"
                    placeholder="e.g. 1162.5"
                    keyboardType="numeric"
                    value={catAreaSqft}
                    onChangeText={(v) => setCatAreaSqft(v.replace(/[^0-9.]/g, ''))}
                    containerClassName="min-w-[140px] flex-1 mb-0"
                  />
                  <Pressable
                    onPress={handleAssignCategorySize}
                    className="mb-0.5 h-11 items-center justify-center rounded-xl bg-[#1d4d40] px-4"
                  >
                    <Text className="text-xs font-extrabold text-white">
                      Assign to Selected ({Object.values(selectedPlotIds).filter(Boolean).length})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleAllotRemaining}
                    className="mb-0.5 h-11 items-center justify-center rounded-xl border border-[#1d4d40] bg-[#eaf0e8] px-4"
                  >
                    <Text className="text-xs font-extrabold text-[#1d4d40]">
                      {Object.values(selectedPlotIds).filter(Boolean).length > 0
                        ? `Allot Remaining to Selected (${Object.values(selectedPlotIds).filter(Boolean).length})`
                        : `Allot Remaining to Unassigned (${plots.filter((p) => !p.areaSqft || Number(p.areaSqft) <= 0).length})`}
                    </Text>
                  </Pressable>
                </View>

                {/* Quick Range & Selection Controls */}
                <View className="flex-row flex-wrap items-end gap-2">
                  <Input
                    label="Quick Select Plot Range"
                    placeholder="e.g. 1-25, 29-39"
                    value={catRangeInput}
                    onChangeText={setCatRangeInput}
                    containerClassName="min-w-[180px] flex-1 mb-0"
                  />
                  <Pressable
                    onPress={handleSelectRange}
                    className="mb-0.5 h-11 items-center justify-center rounded-xl border border-[#1d4d40] bg-[#eaf0e8] px-3.5"
                  >
                    <Text className="text-xs font-bold text-[#1d4d40]">Select Range</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      const next: Record<string, boolean> = {};
                      plots.forEach((p) => {
                        if (!p.areaSqft || Number(p.areaSqft) <= 0) next[p.localId] = true;
                      });
                      setSelectedPlotIds(next);
                    }}
                    className="mb-0.5 h-11 items-center justify-center rounded-xl border border-[#dce3da] bg-[#f7f8f4] px-3"
                  >
                    <Text className="text-xs font-bold text-[#1d4d40]">Unassigned</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      const next: Record<string, boolean> = {};
                      plots.forEach((p) => {
                        next[p.localId] = true;
                      });
                      setSelectedPlotIds(next);
                    }}
                    className="mb-0.5 h-11 items-center justify-center rounded-xl border border-[#dce3da] bg-[#f7f8f4] px-3"
                  >
                    <Text className="text-xs font-bold text-[#1d4d40]">All</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setSelectedPlotIds({})}
                    className="mb-0.5 h-11 items-center justify-center rounded-xl border border-[#dce3da] bg-white px-3"
                  >
                    <Text className="text-xs font-semibold text-[#5C6B62]">Clear</Text>
                  </Pressable>
                </View>

                {/* Clickable Plot Number Chips */}
                <View className="flex-row flex-wrap gap-1.5 rounded-xl border border-[#dce3da] bg-[#f7f8f4] p-2.5">
                  {plots.map((p, idx) => {
                    const isSel = Boolean(selectedPlotIds[p.localId]);
                    const hasArea = Number(p.areaSqft) > 0;
                    return (
                      <Pressable
                        key={p.localId}
                        onPress={() => togglePlotSelection(p.localId)}
                        className={`rounded-lg border px-2.5 py-1.5 ${
                          isSel
                            ? 'border-[#1d4d40] bg-[#1d4d40]'
                            : hasArea
                              ? 'border-[#9ec198] bg-[#eaf0e8]'
                              : 'border-[#dce3da] bg-white'
                        }`}
                      >
                        <Text
                          className={`text-xs font-extrabold ${
                            isSel ? 'text-white' : 'text-[#1d4d40]'
                          }`}
                        >
                          {p.plotNumber || `#${idx + 1}`}
                          {hasArea ? ` • ${Number(p.areaSqft)} sf` : ''}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Live Category Breakdown Table */}
                {(() => {
                  const groups = new Map<
                    string,
                    { label: string; sqft: number; plotNums: string[]; totalSqft: number }
                  >();
                  plots.forEach((p, idx) => {
                    const sqft = Number(p.areaSqft) || 0;
                    if (sqft <= 0) return;
                    const label = p.categoryLabel || `${sqft} sq.ft`;
                    const key = `${label}__${sqft}`;
                    const existing = groups.get(key) || {
                      label,
                      sqft,
                      plotNums: [],
                      totalSqft: 0,
                    };
                    existing.plotNums.push(p.plotNumber || String(idx + 1));
                    existing.totalSqft += sqft;
                    groups.set(key, existing);
                  });
                  const rows = Array.from(groups.values());
                  if (rows.length === 0) return null;
                  return (
                    <View className="rounded-xl border border-[#dce3da] bg-white p-3">
                      <Text className="mb-2 text-xs font-bold uppercase tracking-wider text-[#1d4d40]">
                        Category Size Breakdown
                      </Text>
                      {rows.map((r) => (
                        <View
                          key={`${r.label}-${r.sqft}`}
                          className="flex-row flex-wrap items-center justify-between gap-2 border-t border-[#eef2ea] py-1.5"
                        >
                          <View className="flex-1 min-w-[180px]">
                            <Text className="text-xs font-bold text-[#1d4d40]">
                              {r.label} ({r.sqft.toLocaleString('en-IN')} sq.ft each)
                            </Text>
                            <Text className="text-[11px] text-[#5C6B62]" numberOfLines={2}>
                              Plots: {r.plotNums.join(', ')}
                            </Text>
                          </View>
                          <View className="items-end">
                            <Text className="text-xs font-extrabold text-[#1d4d40]">
                              {r.plotNums.length} plot{r.plotNums.length === 1 ? '' : 's'}
                            </Text>
                            <Text className="text-[11px] font-semibold text-[#5C6B62]">
                              {r.totalSqft.toLocaleString('en-IN')} sq.ft total
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  );
                })()}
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
                      className="mt-1 items-center rounded-xl border border-[#1d4d40] bg-[#f7f8f4] py-3"
                    >
                      <Text className="text-sm font-extrabold text-[#1d4d40]">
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
                  className="items-center justify-center rounded-xl border border-[#1d4d40] bg-white px-5 py-3.5"
                >
                  <Text className="text-sm font-extrabold text-[#1d4d40]">← Back to Step 1</Text>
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
