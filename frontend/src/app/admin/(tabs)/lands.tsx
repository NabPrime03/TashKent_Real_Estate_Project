import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { propertyService } from '@/services/propertyService';
import { adminService } from '@/services/adminService';
import {
  EnrichedPlot,
  LandDocKey,
  LandVerificationDoc,
  Layout,
  Ownership,
  Plot,
  Project,
  TourDirection,
} from '@/types';
import { showAlert } from '@/utils/alert';
import { formatArea, formatCurrency } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { DocumentChecklist } from '@/components/admin/DocumentChecklist';
import {
  createEmptyDraftTour,
  DraftPlotTour,
  PlotTourStudio,
} from '@/components/admin/PlotTourStudio';
import { Plot3DViewer } from '@/components/plot/Plot3DViewer';
import { PlotTourViewer } from '@/components/plot/PlotTourViewer';
import { PlotMapViewer } from '@/components/plot/PlotMapViewer';
import { InteractiveLayoutPlotsView } from '@/components/common/InteractiveLayoutPlotsView';
import { useDealerCompliance } from '@/hooks/useDealerCompliance';
import { useSyncData } from '@/hooks/useSyncData';

import { SERIF_STYLE } from '@/constants/theme';

export default function AdminLandsScreen() {
  const { guardAction } = useDealerCompliance();
  const [projects, setProjects] = useState<Project[]>([]);
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const [plots, setPlots] = useState<EnrichedPlot[]>([]);
  const [ownerships, setOwnerships] = useState<Ownership[]>([]);
  const [landDocsMap, setLandDocsMap] = useState<
    Record<string, LandVerificationDoc[]>
  >({});
  const [landSearch, setLandSearch] = useState('');
  const [landFilterMode, setLandFilterMode] = useState<'all' | 'live' | 'draft'>('all');
  const [plotsModalLandId, setPlotsModalLandId] = useState<number | null>(null);
  const [modalPlotSearch, setModalPlotSearch] = useState('');
  const [modalPlotStatus, setModalPlotStatus] = useState<'all' | 'available' | 'reserved' | 'sold'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // View / Edit Land & Plot Modals
  const [viewingLand, setViewingLand] = useState<Project | null>(null);
  const [editingLandMode, setEditingLandMode] = useState(false);
  const [landForm, setLandForm] = useState({
    name: '',
    location: '',
    latitude: '',
    longitude: '',
    description: '',
    totalAreaSqft: '',
    pricePerSqft: '',
    totalPrice: '',
    layoutName: '',
    layoutImagePreview: '' as string,
    layoutImageFile: null as any,
  });
  const [landEditDocs, setLandEditDocs] = useState<LandVerificationDoc[]>([]);
  const [savingLand, setSavingLand] = useState(false);

  const [viewingPlot, setViewingPlot] = useState<EnrichedPlot | null>(null);
  const [editingPlotMode, setEditingPlotMode] = useState(false);
  const [plotForm, setPlotForm] = useState({
    plotNumber: '',
    areaSqft: '',
    totalPrice: '',
    pricePerSqft: '',
    status: 'available' as Plot['status'],
  });
  const [savingPlot, setSavingPlot] = useState(false);

  // Edit Plot 360° Tour Studio
  const [editingTourPlot, setEditingTourPlot] = useState<EnrichedPlot | null>(null);
  const [draftTour, setDraftTour] = useState<DraftPlotTour>(createEmptyDraftTour());
  const [savingTour, setSavingTour] = useState(false);

  // Create Plot Modal
  const [createPlotForLand, setCreatePlotForLand] = useState<Project | null>(
    null
  );
  const [plotNumber, setPlotNumber] = useState('');
  const [areaSqft, setAreaSqft] = useState('');
  const [plotPrice, setPlotPrice] = useState('');
  const [creatingPlot, setCreatingPlot] = useState(false);
  const [showPlotsDocs, setShowPlotsDocs] = useState(false);

  const openPlotsModal = (project: Project) => {
    setPlotsModalLandId(project.id);
    setModalPlotSearch('');
    setModalPlotStatus('all');
    setShowPlotsDocs(false);
  };

  const closePlotsModal = () => {
    setPlotsModalLandId(null);
    setShowPlotsDocs(false);
  };

  const loadData = useCallback(async () => {
    try {
      const [projData, layoutData, plotData, docsData, ownershipData] = await Promise.all([
        propertyService.getProjects(),
        propertyService.getLayouts(),
        propertyService.getEnrichedPlots(),
        adminService.getAllLandVerificationDocs(),
        adminService.getOwnerships().catch(() => [] as Ownership[]),
      ]);
      setProjects(projData);
      setLayouts(layoutData);
      setPlots(plotData);
      setLandDocsMap(docsData);
      setOwnerships(ownershipData);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useSyncData(loadData, { intervalMs: 30_000 });

  const handleToggleProjectStatus = async (project: Project) => {
    const isLive = project.status === 'active';
    if (!isLive && !guardAction('post a land to clients')) return;
    const nextStatus = isLive ? 'draft' : 'active';
    try {
      await adminService.updateProject(project.id, { status: nextStatus });
      loadData();
    } catch (err: any) {
      showAlert('Update Failed', err?.message || 'Could not update land visibility.');
    }
  };

  const handleDeleteProject = async (project: Project) => {
    try {
      await adminService.deleteProject(project.id);
      loadData();
    } catch (err: any) {
      showAlert('Delete Failed', err?.message || 'Could not delete land.');
    }
  };

  const handleTogglePlotStatus = async (plot: EnrichedPlot) => {
    const nextStatus = plot.status === 'available' ? 'blocked' : 'available';
    try {
      await adminService.updatePlot(plot.id, { status: nextStatus });
      loadData();
    } catch (err: any) {
      showAlert('Update Failed', err?.message || 'Could not update plot status.');
    }
  };

  const handleDeletePlot = async (plot: EnrichedPlot) => {
    try {
      await adminService.deletePlot(plot.id);
      loadData();
    } catch (err: any) {
      showAlert(
        'Delete Failed',
        err?.message || 'Plot may have existing bookings/ownerships.'
      );
    }
  };

  const handleCreatePlotSubmit = async () => {
    if (!createPlotForLand) return;
    if (!plotNumber.trim() || !Number(areaSqft) || !Number(plotPrice)) {
      showAlert(
        'Invalid Plot',
        'Please enter Plot Number, Area (sq.ft), and Price.'
      );
      return;
    }

    setCreatingPlot(true);
    try {
      let targetLayout = layouts.find(
        (l) => l.project === createPlotForLand.id
      );
      if (!targetLayout) {
        targetLayout = await adminService.createLayout({
          project: createPlotForLand.id,
          name: `${createPlotForLand.name} Main Layout`,
          description: 'Primary plot layout',
        });
      }

      await adminService.createPlot({
        layout: targetLayout.id,
        plot_number: plotNumber.trim(),
        area_sqft: String(Number(areaSqft)),
        total_price: String(Number(plotPrice)),
        total_fraction_units: 100,
        status: 'available',
        latitude: createPlotForLand.latitude,
        longitude: createPlotForLand.longitude,
      });

      setCreatePlotForLand(null);
      setPlotNumber('');
      setAreaSqft('');
      setPlotPrice('');
      setPlotsModalLandId(createPlotForLand.id);
      showAlert('Plot Created', 'New plot added to this land.');
      loadData();
    } catch (err: any) {
      showAlert('Creation Failed', err?.message || 'Could not create plot.');
    } finally {
      setCreatingPlot(false);
    }
  };

  const DEFAULT_DOCS: LandVerificationDoc[] = [
    { key: 'ownership_record', label: 'Ownership Record / Title Deed', referenceNumber: '', verified: false },
    { key: 'ec', label: 'Encumbrance Certificate (EC)', referenceNumber: '', verified: false },
    { key: 'noc', label: 'No Objection Certificate (NOC)', referenceNumber: '', verified: false },
  ];

  const openLandModal = (project: Project, startInEdit = false) => {
    const layout = layouts.find((l) => l.project === project.id);
    const localDocs = landDocsMap[String(project.id)] || DEFAULT_DOCS;
    const serverDocs = project.land_documents || [];
    const mergedDocs = DEFAULT_DOCS.map((d) => {
      const sDoc = serverDocs.find((sd) => sd.doc_key === d.key);
      const localMatch = localDocs.find((ld) => ld.key === d.key);
      if (!sDoc) {
        return {
          ...d,
          referenceNumber: localMatch?.referenceNumber || '',
          verified: false,
        };
      }
      return {
        ...d,
        referenceNumber: sDoc.reference_number || localMatch?.referenceNumber || '',
        fileName: sDoc.file.split('/').pop() || sDoc.label,
        fileUrl: sDoc.file,
        verified: true,
      };
    });
    const totalAreaSqft = String(project.total_area_sqft || '');
    const pricePerSqft = String(project.price_per_sqft || '');
    setLandForm({
      name: project.name || '',
      location: project.location || '',
      latitude: project.latitude || '',
      longitude: project.longitude || '',
      description: project.description || '',
      totalAreaSqft,
      pricePerSqft,
      totalPrice:
        Number(totalAreaSqft) > 0 && Number(pricePerSqft) > 0
          ? (Number(totalAreaSqft) * Number(pricePerSqft)).toFixed(2)
          : '',
      layoutName: layout?.name || `${project.name} Main Layout`,
      layoutImagePreview: layout?.layout_image || '',
      layoutImageFile: null,
    });
    setLandEditDocs(mergedDocs);
    setEditingLandMode(startInEdit);
    setViewingLand(project);
  };

  const updateLandArea = (totalAreaSqft: string) => {
    setLandForm((form) => {
      const area = Number(totalAreaSqft);
      const rate = Number(form.pricePerSqft);
      return {
        ...form,
        totalAreaSqft,
        totalPrice:
          totalAreaSqft.trim() &&
          form.pricePerSqft.trim() &&
          area > 0 &&
          Number.isFinite(rate)
            ? (area * rate).toFixed(2)
            : '',
      };
    });
  };

  const updateLandPricePerSqft = (pricePerSqft: string) => {
    setLandForm((form) => {
      const area = Number(form.totalAreaSqft);
      const rate = Number(pricePerSqft);
      return {
        ...form,
        pricePerSqft,
        totalPrice:
          pricePerSqft.trim() &&
          form.totalAreaSqft.trim() &&
          area > 0 &&
          Number.isFinite(rate)
            ? (area * rate).toFixed(2)
            : '',
      };
    });
  };

  const updateLandTotalPrice = (totalPrice: string) => {
    setLandForm((form) => {
      const area = Number(form.totalAreaSqft);
      const price = Number(totalPrice);
      return {
        ...form,
        totalPrice,
        pricePerSqft:
          totalPrice.trim() &&
          form.totalAreaSqft.trim() &&
          area > 0 &&
          Number.isFinite(price)
            ? (price / area).toFixed(2)
            : totalPrice.trim()
              ? form.pricePerSqft
              : '',
      };
    });
  };

  const handleSaveLandEdit = async () => {
    if (!viewingLand) return;
    if (!landForm.name.trim() || !landForm.location.trim()) {
      showAlert('Missing Land Info', 'Land Name and Address are required.');
      return;
    }
    const totalArea = Number(landForm.totalAreaSqft);
    const pricePerSqft = Number(landForm.pricePerSqft);
    const totalPrice = Number(landForm.totalPrice);
    if (
      (landForm.totalAreaSqft.trim() &&
        (!Number.isFinite(totalArea) || totalArea <= 0)) ||
      (landForm.pricePerSqft.trim() &&
        (!Number.isFinite(pricePerSqft) || pricePerSqft < 0)) ||
      (landForm.totalPrice.trim() &&
        (!Number.isFinite(totalPrice) || totalPrice < 0))
    ) {
      showAlert(
        'Invalid Land Pricing',
        'Enter a positive land area and a valid price per sq.ft.'
      );
      return;
    }
    if (
      landForm.totalPrice.trim() &&
      totalArea <= 0
    ) {
      showAlert(
        'Land Area Required',
        'Enter the total land area before setting a total land price.'
      );
      return;
    }
    setSavingLand(true);
    try {
      const updatedProj = await adminService.updateProject(viewingLand.id, {
        name: landForm.name.trim(),
        location: landForm.location.trim(),
        latitude: landForm.latitude.trim() || null,
        longitude: landForm.longitude.trim() || null,
        description: landForm.description.trim(),
        total_area_sqft: landForm.totalAreaSqft.trim()
          ? String(Number(landForm.totalAreaSqft))
          : null,
        price_per_sqft: landForm.pricePerSqft.trim()
          ? String(Number(landForm.pricePerSqft))
          : null,
      });
      for (const doc of landEditDocs) {
        if (doc.fileObj) {
          await adminService.uploadLandDocument(viewingLand.id, doc);
        }
      }
      await adminService.saveLandVerificationDocs(viewingLand.id, landEditDocs);

      const layout = layouts.find((l) => l.project === viewingLand.id);
      if (layout) {
        await adminService.updateLayout(layout.id, {
          name: landForm.layoutName.trim() || layout.name,
          layout_image: landForm.layoutImageFile || undefined,
        });
      } else if (landForm.layoutImageFile) {
        await adminService.createLayout({
          project: viewingLand.id,
          name: landForm.layoutName.trim() || `${updatedProj.name} Main Layout`,
          description: 'Primary plot layout',
          layout_image: landForm.layoutImageFile,
        });
      }

      setViewingLand(updatedProj);
      setEditingLandMode(false);
      await loadData();
      showAlert('Saved', 'Land, layout & documents updated.');
    } catch (err: any) {
      showAlert('Update Failed', err?.message || 'Could not update land.');
    } finally {
      setSavingLand(false);
    }
  };

  const openPlotModal = (plot: EnrichedPlot, startInEdit = false) => {
    setPlotForm({
      plotNumber: plot.plot_number,
      areaSqft: String(plot.area_sqft || ''),
      totalPrice: String(plot.total_price || ''),
      pricePerSqft:
        Number(plot.area_sqft) > 0
          ? (
              Number(plot.total_price || 0) /
              Number(plot.area_sqft)
            ).toFixed(2)
          : '',
      status: plot.status,
    });
    setEditingPlotMode(startInEdit);
    setViewingPlot(plot);
  };

  const updatePlotArea = (areaSqft: string) => {
    setPlotForm((form) => {
      const rate = Number(form.pricePerSqft);
      const area = Number(areaSqft);
      return {
        ...form,
        areaSqft,
        totalPrice:
          form.pricePerSqft.trim() &&
          area > 0 &&
          Number.isFinite(rate)
            ? (rate * area).toFixed(2)
            : form.totalPrice,
      };
    });
  };

  const updatePlotTotalPrice = (totalPrice: string) => {
    setPlotForm((form) => {
      const area = Number(form.areaSqft);
      const price = Number(totalPrice);
      return {
        ...form,
        totalPrice,
        pricePerSqft:
          area > 0 && Number.isFinite(price)
            ? (price / area).toFixed(2)
            : '',
      };
    });
  };

  const updatePlotPricePerSqft = (pricePerSqft: string) => {
    setPlotForm((form) => {
      const area = Number(form.areaSqft);
      const rate = Number(pricePerSqft);
      return {
        ...form,
        pricePerSqft,
        totalPrice:
          pricePerSqft.trim() && area > 0 && Number.isFinite(rate)
            ? (rate * area).toFixed(2)
            : pricePerSqft.trim()
              ? form.totalPrice
              : '',
      };
    });
  };

  const handleSavePlotEdit = async () => {
    if (!viewingPlot) return;
    if (!plotForm.plotNumber.trim()) {
      showAlert('Invalid Plot', 'Plot Number is required.');
      return;
    }
    setSavingPlot(true);
    try {
      const updated = await adminService.updatePlot(viewingPlot.id, {
        plot_number: plotForm.plotNumber.trim(),
        area_sqft: String(Number(plotForm.areaSqft) || 0),
        total_price: String(Number(plotForm.totalPrice) || 0),
        status: plotForm.status,
      });
      setViewingPlot({ ...viewingPlot, ...updated });
      setEditingPlotMode(false);
      await loadData();
      showAlert('Saved', 'Plot details updated.');
    } catch (err: any) {
      showAlert('Update Failed', err?.message || 'Could not update plot.');
    } finally {
      setSavingPlot(false);
    }
  };

  const openEditPlotTour = (plot: EnrichedPlot) => {
    const existingPhotos = (plot.tour_photos || []).map((ph, idx) => ({
      localId: `srv-photo-${ph.id}`,
      serverId: ph.id,
      label: ph.label || `Photo ${idx + 1}`,
      previewUrl: ph.image,
      fileName: ph.label || `photo-${ph.id}`,
      file: null,
      is360: ph.is_360,
    }));
    const existingSpots = (plot.tour_spots || []).map((sp) => {
      const mappedLinks: Partial<Record<TourDirection, string>> = {};
      if (sp.links) {
        (Object.entries(sp.links) as Array<[TourDirection, number]>).forEach(([dir, targetId]) => {
          if (targetId) mappedLinks[dir] = `srv-spot-${targetId}`;
        });
      }
      return {
        localId: `srv-spot-${sp.id}`,
        label: sp.label,
        photoLocalId: sp.photo ? `srv-photo-${sp.photo}` : null,
        is360: true,
        links: mappedLinks,
      };
    });

    if (existingPhotos.length > 0 || existingSpots.length > 0) {
      setDraftTour({
        uploadedPhotos:
          existingPhotos.length > 0
            ? existingPhotos
            : createEmptyDraftTour().uploadedPhotos,
        tourSpots:
          existingSpots.length > 0 ? existingSpots : createEmptyDraftTour().tourSpots,
        recordedMoves: [],
        activeSpotIdx: 0,
      });
    } else {
      setDraftTour(createEmptyDraftTour());
    }
    setViewingPlot(null);
    setEditingTourPlot(plot);
  };

  const handleSavePlotTour = async () => {
    if (!editingTourPlot) return;
    setSavingTour(true);
    try {
      const plotId = editingTourPlot.id;
      const oldServerIds = new Set((editingTourPlot.tour_photos || []).map((p) => p.id));
      const keptServerIds = new Set(
        draftTour.uploadedPhotos.map((p) => p.serverId).filter((id): id is number => Boolean(id))
      );

      for (const oldId of oldServerIds) {
        if (!keptServerIds.has(oldId)) {
          await adminService.deletePlotTourPhoto(plotId, oldId);
        }
      }

      const photoIdMap: Record<string, number> = {};
      const validPhotos = draftTour.uploadedPhotos.filter((p) => p.previewUrl);
      for (let i = 0; i < validPhotos.length; i++) {
        const ph = validPhotos[i];
        if (ph.serverId && !ph.file) {
          await adminService.updatePlotTourPhoto(plotId, ph.serverId, {
            label: ph.label,
            is_360: ph.is360,
            sort_order: i,
          });
          photoIdMap[ph.localId] = ph.serverId;
        } else if (ph.file) {
          const uploaded = await adminService.uploadPlotTourPhoto(plotId, ph.file, {
            label: ph.label,
            is_360: ph.is360,
            sort_order: i,
          });
          photoIdMap[ph.localId] = uploaded.id;
        }
      }

      await adminService.savePlotTourSpots(
        plotId,
        draftTour.tourSpots.map((sp, spIdx) => ({
          client_id: sp.localId,
          label: sp.label,
          photo_id: sp.photoLocalId ? photoIdMap[sp.photoLocalId] ?? null : null,
          is_entry: spIdx === 0,
          sort_order: spIdx,
          links: sp.links,
        }))
      );

      setEditingTourPlot(null);
      await loadData();
      showAlert('Tour Saved', `Updated 360° tour for Plot #${editingTourPlot.plot_number}.`);
    } catch (err: any) {
      showAlert('Save Failed', err?.message || 'Could not save plot tour.');
    } finally {
      setSavingTour(false);
    }
  };

  if (editingTourPlot) {
    return (
      <View className="flex-1 bg-[#f7f8f4]">
        {savingTour && (
          <View className="bg-[#1d4d40] px-4 py-2">
            <Text className="text-center text-xs font-bold text-white">
              Saving 360° tour photos & links...
            </Text>
          </View>
        )}
        <PlotTourStudio
          plotLabel={`Plot #${editingTourPlot.plot_number}`}
          tour={draftTour}
          onChange={setDraftTour}
          onBack={handleSavePlotTour}
        />
      </View>
    );
  }

  const liveCount = projects.filter((p) => p.status === 'active').length;
  const draftCount = projects.length - liveCount;
  const searchLower = landSearch.trim().toLowerCase();
  const filteredProjects = projects.filter((p) => {
    if (landFilterMode === 'live' && p.status !== 'active') return false;
    if (landFilterMode === 'draft' && p.status === 'active') return false;
    if (searchLower) {
      const hay = `${p.name} ${p.location || ''}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  const plotsModalLand =
    plotsModalLandId !== null
      ? projects.find((p) => p.id === plotsModalLandId) || null
      : null;
  const plotsModalAllPlots = plotsModalLand
    ? plots.filter((p) => p.project_obj?.id === plotsModalLand.id)
    : [];
  const plotsModalLayout = plotsModalLand
    ? layouts.find((l) => l.project === plotsModalLand.id)
    : undefined;
  const modalSearchLower = modalPlotSearch.trim().toLowerCase();
  const plotsModalFiltered = plotsModalAllPlots.filter((p) => {
    if (
      modalSearchLower &&
      !p.plot_number.toLowerCase().includes(modalSearchLower)
    ) {
      return false;
    }
    if (modalPlotStatus === 'available' && p.status !== 'available') return false;
    if (modalPlotStatus === 'reserved' && p.status !== 'reserved') return false;
    if (
      modalPlotStatus === 'sold' &&
      p.status !== 'sold' &&
      p.status !== 'blocked'
    ) {
      return false;
    }
    return true;
  });

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#1d4d40" />
        </View>
      ) : (
        <FlatList
          data={filteredProjects}
          keyExtractor={(item) => String(item.id)}
          className="px-4 sm:px-6 lg:px-8"
          contentContainerStyle={{
            paddingTop: 24,
            paddingBottom: 48,
            maxWidth: 1440,
            width: '100%',
            alignSelf: 'center',
          }}
          ListHeaderComponent={
            <View className="mb-5">
              <View className="mb-4 flex-row flex-wrap items-center justify-between gap-3">
                <View>
                  <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#b69d68]">
                    LAND & PLOT REGISTRY
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="mt-1 text-3xl font-semibold text-[#1d4d40]"
                  >
                    Lands & Plots
                  </Text>
                  <Text className="mt-0.5 text-xs text-[#5C6B62]">
                    {liveCount} Live • {draftCount} Hidden (Draft) • {plots.length}{' '}
                    Plots
                  </Text>
                </View>
                <Button
                  title="+ Create Land & Plots"
                  onPress={() => router.push('/admin/create-land')}
                  className="px-4 py-2.5"
                />
              </View>

              <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce3da] bg-white p-3">
                <TextInput
                  value={landSearch}
                  onChangeText={setLandSearch}
                  placeholder="Search land name or location..."
                  placeholderTextColor="#8B968F"
                  className="w-full rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-2 text-xs text-[#1d4d40] md:flex-1"
                />
                <View className="flex-row flex-wrap gap-1.5">
                  <Pressable
                    onPress={() => setLandFilterMode('all')}
                    className={`rounded-lg border px-3 py-1.5 ${
                      landFilterMode === 'all'
                        ? 'border-[#1d4d40] bg-[#1d4d40]'
                        : 'border-[#dce3da] bg-white'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        landFilterMode === 'all'
                          ? 'text-white'
                          : 'text-[#1d4d40]'
                      }`}
                    >
                      All ({projects.length})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setLandFilterMode('live')}
                    className={`rounded-lg border px-3 py-1.5 ${
                      landFilterMode === 'live'
                        ? 'border-[#1d4d40] bg-[#1d4d40]'
                        : 'border-[#dce3da] bg-white'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        landFilterMode === 'live'
                          ? 'text-white'
                          : 'text-[#1d4d40]'
                      }`}
                    >
                      ● Live ({liveCount})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setLandFilterMode('draft')}
                    className={`rounded-lg border px-3 py-1.5 ${
                      landFilterMode === 'draft'
                        ? 'border-[#1d4d40] bg-[#1d4d40]'
                        : 'border-[#dce3da] bg-white'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        landFilterMode === 'draft'
                          ? 'text-white'
                          : 'text-[#1d4d40]'
                      }`}
                    >
                      ○ Drafts ({draftCount})
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
            />
          }
          renderItem={({ item }) => {
            const landPlots = plots.filter((p) => p.project_obj?.id === item.id);
            const landLayout = layouts.find((l) => l.project === item.id);
            const verifiedDocs = (item.land_documents || []).length;
            const availCount = landPlots.filter(
              (p) => p.status === 'available'
            ).length;
            const tourViewsCount = landPlots.reduce(
              (sum, p) => sum + (p.tour_photos?.length || 0),
              0
            );
            const prices = landPlots
              .map((p) => Number(p.total_price))
              .filter((n) => Number.isFinite(n) && n > 0);
            const priceLabel =
              prices.length === 0
                ? 'No prices yet'
                : Math.min(...prices) === Math.max(...prices)
                  ? formatCurrency(Math.min(...prices))
                  : `${formatCurrency(Math.min(...prices))} - ${formatCurrency(
                      Math.max(...prices)
                    )}`;
            const isLive = item.status === 'active';

            return (
              <Card
                className={`mb-3.5 border ${
                  isLive ? 'border-[#dce3da]' : 'border-[#e2c28d]'
                }`}
              >
                <View className="flex-col gap-4 md:flex-row md:items-start">
                  <View className="h-28 w-full overflow-hidden rounded-xl border border-[#dce3da] bg-[#eef2ea] md:w-36">
                    {landLayout?.layout_image ? (
                      <Image
                        source={{ uri: landLayout.layout_image }}
                        className="h-full w-full"
                        resizeMode="cover"
                      />
                    ) : (
                      <View className="flex-1 items-center justify-center p-2">
                        <Text className="text-lg">🗺️</Text>
                        <Text
                          numberOfLines={1}
                          className="mt-1 text-center text-[10px] font-bold text-[#1d4d40]"
                        >
                          {landLayout?.name || item.name}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View className="flex-1">
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text
                          style={SERIF_STYLE}
                          className="text-2xl font-bold text-[#1d4d40]"
                        >
                          {item.name}
                        </Text>
                        <View
                          className={`rounded-full px-2.5 py-0.5 ${
                            isLive ? 'bg-[#eaf0e8]' : 'bg-[#fdf3e3]'
                          }`}
                        >
                          <Text
                            className={`text-[10px] font-bold ${
                              isLive ? 'text-[#2d6a4f]' : 'text-[#9a6521]'
                            }`}
                          >
                            {isLive ? '● Live to Clients' : '○ Hidden (Draft)'}
                          </Text>
                        </View>
                      </View>

                      <Pressable
                        onPress={() => handleToggleProjectStatus(item)}
                        className={`rounded-lg border px-3 py-1.5 ${
                          isLive
                            ? 'border-[#e2c28d] bg-[#fdf3e3]'
                            : 'border-[#1d4d40] bg-[#1d4d40]'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-bold ${
                            isLive ? 'text-[#9a6521]' : 'text-white'
                          }`}
                        >
                          {isLive ? 'Unpost (Hide)' : 'Post to Clients'}
                        </Text>
                      </Pressable>
                    </View>

                    <Text className="mt-1 text-xs text-[#5C6B62]">
                      📍 {item.location || 'No address'}
                      {item.description ? ` • ${item.description}` : ''}
                    </Text>

                    <View className="mt-2.5 flex-row flex-wrap items-center justify-between gap-2 border-t border-[#f0ece1] pt-2.5">
                      <View className="flex-row flex-wrap gap-1.5">
                        <View className="rounded-lg border border-[#e7ebe4] bg-[#f7f8f4] px-2.5 py-1">
                          <Text className="text-[11px] font-semibold text-[#1d4d40]">
                            📐 {availCount}/{landPlots.length} Plots Avail
                          </Text>
                        </View>
                        <View className="rounded-lg border border-[#e7ebe4] bg-[#f7f8f4] px-2.5 py-1">
                          <Text className="text-[11px] font-semibold text-[#1d4d40]">
                            💰 {priceLabel}
                          </Text>
                        </View>
                        <View className="rounded-lg border border-[#e7ebe4] bg-[#f7f8f4] px-2.5 py-1">
                          <Text className="text-[11px] font-semibold text-[#1d4d40]">
                            🧭 {tourViewsCount} 360° Views
                          </Text>
                        </View>
                        <View className="rounded-lg bg-[#eaf0e8] px-2.5 py-1">
                          <Text className="text-[11px] font-semibold text-[#2d6a4f]">
                            🛡️ {verifiedDocs}/3 Docs Verified
                          </Text>
                        </View>
                      </View>

                      <View className="flex-row flex-wrap items-center gap-1.5">
                        <Pressable
                          onPress={() => openLandModal(item, false)}
                          className="rounded-lg border border-[#1d4d40] bg-[#eaf0e8] px-3 py-1.5"
                        >
                          <Text className="text-[11px] font-bold text-[#1d4d40]">
                            View Land ({landPlots.length} Plots)
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setPlotNumber(`P-${landPlots.length + 1}`);
                            setAreaSqft('');
                            setPlotPrice('');
                            setCreatePlotForLand(item);
                          }}
                          className="rounded-lg bg-[#1d4d40] px-2.5 py-1.5"
                        >
                          <Text className="text-[11px] font-bold text-[#f7f8f4]">
                            + Plot
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleDeleteProject(item)}
                          className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5"
                        >
                          <Text className="text-[11px] font-bold text-rose-700">
                            Delete
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <View className="mt-16 items-center px-6">
              <Text className="text-base font-bold text-[#1d4d40]">
                {projects.length === 0
                  ? 'No lands yet'
                  : 'No lands match your filter'}
              </Text>
              <Text className="mt-1 text-center text-xs text-[#5C6B62]">
                {projects.length === 0
                  ? 'Tap "+ Create Land & Plots" to create a land, verify its documents, and add plots.'
                  : 'Try clearing your search or switching the visibility filter.'}
              </Text>
            </View>
          }
        />
      )}

      {/* Create Plot Modal */}
      <Modal
        visible={Boolean(createPlotForLand)}
        transparent
        animationType="fade"
        onRequestClose={() => setCreatePlotForLand(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-4">
          <View className="w-full max-w-md rounded-2xl border border-[#e7ebe4] bg-[#f7f8f4] p-6">
            <View className="mb-4 flex-row items-center justify-between">
              <View>
                <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                  ADD PLOT TO LAND
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="text-2xl font-bold text-[#1d4d40]"
                >
                  {createPlotForLand?.name}
                </Text>
              </View>
              <Pressable
                onPress={() => setCreatePlotForLand(null)}
                className="rounded-lg border border-[#e7ebe4] bg-white px-3 py-1.5"
              >
                <Text className="text-xs font-bold text-slate-700">✕</Text>
              </Pressable>
            </View>

            <Input
              label="Plot Number"
              placeholder="e.g. A-101"
              value={plotNumber}
              onChangeText={setPlotNumber}
            />
            <Input
              label="Area (sq.ft)"
              placeholder="1200"
              keyboardType="numeric"
              value={areaSqft}
              onChangeText={setAreaSqft}
            />
            <Input
              label="Total Price (₹)"
              placeholder="2500000"
              keyboardType="numeric"
              value={plotPrice}
              onChangeText={setPlotPrice}
            />

            <Button
              title="Create Plot"
              loading={creatingPlot}
              onPress={handleCreatePlotSubmit}
              className="mt-2"
            />
          </View>
        </View>
      </Modal>

      {/* View / Edit Land & Layout Modal */}
      <Modal
        visible={Boolean(viewingLand)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setEditingLandMode(false);
          setViewingLand(null);
        }}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-4">
          <View
            className={`max-h-[92%] w-full rounded-2xl border border-[#e7ebe4] bg-[#f7f8f4] p-6 ${
              editingLandMode ? 'max-w-3xl' : 'max-w-6xl'
            }`}
          >
            <View className="mb-4 flex-row items-center justify-between border-b border-[#EFEAE0] pb-3">
              <View className="flex-1 pr-3">
                <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                  {editingLandMode ? 'EDIT LAND, LAYOUT & DOCS' : 'LAND DETAILS'}
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="text-2xl font-bold text-[#1d4d40]"
                >
                  {viewingLand?.name}
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                {!editingLandMode && (
                  <Pressable
                    onPress={() => setEditingLandMode(true)}
                    className="rounded-lg border border-[#1d4d40] bg-white px-3 py-1.5"
                  >
                    <Text className="text-xs font-bold text-[#1d4d40]">✎ Edit</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => {
                    setEditingLandMode(false);
                    setViewingLand(null);
                  }}
                  className="rounded-lg border border-[#e7ebe4] bg-white px-3 py-1.5"
                >
                  <Text className="text-xs font-bold text-slate-700">✕</Text>
                </Pressable>
              </View>
            </View>

            {editingLandMode ? (
              <ScrollView keyboardShouldPersistTaps="handled">
                <Card className="mb-4">
                  <Input
                    label="Land / Project Name"
                    value={landForm.name}
                    onChangeText={(v) => setLandForm((f) => ({ ...f, name: v }))}
                  />
                  <Input
                    label="Address"
                    value={landForm.location}
                    onChangeText={(v) => setLandForm((f) => ({ ...f, location: v }))}
                  />
                  <View className="flex-row gap-3">
                    <Input
                      label="Total Land Area (sq.ft)"
                      keyboardType="numeric"
                      value={landForm.totalAreaSqft}
                      onChangeText={updateLandArea}
                      containerClassName="flex-1"
                    />
                    <Input
                      label="Price per sq.ft (₹)"
                      keyboardType="numeric"
                      value={landForm.pricePerSqft}
                      onChangeText={updateLandPricePerSqft}
                      containerClassName="flex-1"
                    />
                  </View>
                  <Input
                    label="Total Land Price (₹)"
                    keyboardType="numeric"
                    value={landForm.totalPrice}
                    onChangeText={updateLandTotalPrice}
                  />
                  <Text className="mb-3 text-xs text-[#5C6B62]">
                    Total land price is calculated from area × price per sq.ft.
                    Editing the total adjusts the per-sq.ft rate.
                  </Text>
                  <View className="flex-row gap-3">
                    <Input
                      label="Latitude"
                      keyboardType="numeric"
                      value={landForm.latitude}
                      onChangeText={(v) => setLandForm((f) => ({ ...f, latitude: v }))}
                      containerClassName="flex-1"
                    />
                    <Input
                      label="Longitude"
                      keyboardType="numeric"
                      value={landForm.longitude}
                      onChangeText={(v) => setLandForm((f) => ({ ...f, longitude: v }))}
                      containerClassName="flex-1"
                    />
                  </View>
                  <Input
                    label="Description"
                    multiline
                    value={landForm.description}
                    onChangeText={(v) => setLandForm((f) => ({ ...f, description: v }))}
                  />
                </Card>

                <Card className="mb-4 space-y-3">
                  <Input
                    label="Layout Name"
                    value={landForm.layoutName}
                    onChangeText={(v) => setLandForm((f) => ({ ...f, layoutName: v }))}
                  />
                  {Platform.OS === 'web' && (
                    <label className="inline-block cursor-pointer self-start rounded-xl bg-[#1d4d40] px-4 py-2 text-xs font-bold text-white">
                      {landForm.layoutImagePreview ? 'Replace Layout Image' : 'Upload Layout Image'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            setLandForm((f) => ({
                              ...f,
                              layoutImageFile: file,
                              layoutImagePreview: String(ev.target?.result || ''),
                            }));
                          };
                          reader.readAsDataURL(file);
                        }}
                        style={{ display: 'none' }}
                      />
                    </label>
                  )}
                  {landForm.layoutImagePreview ? (
                    <Image
                      source={{ uri: landForm.layoutImagePreview }}
                      className="h-44 w-full rounded-xl bg-[#dce6d8]"
                      resizeMode="contain"
                    />
                  ) : null}
                </Card>

                <View className="mb-4">
                  <DocumentChecklist
                    docs={landEditDocs}
                    onUpdateDoc={(key: LandDocKey, patch: Partial<LandVerificationDoc>) =>
                      setLandEditDocs((prev) =>
                        prev.map((d) => (d.key === key ? { ...d, ...patch } : d))
                      )
                    }
                  />
                </View>

                <View className="flex-row gap-3 pb-2">
                  <Pressable
                    onPress={() => setEditingLandMode(false)}
                    className="items-center justify-center rounded-xl border border-[#1d4d40] bg-white px-5 py-3"
                  >
                    <Text className="text-xs font-bold text-[#1d4d40]">Cancel</Text>
                  </Pressable>
                  <View className="flex-1">
                    <Button
                      title="Save Land & Layout"
                      loading={savingLand}
                      onPress={handleSaveLandEdit}
                    />
                  </View>
                </View>
              </ScrollView>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {viewingLand && (() => {
                  const modalPlots = plots.filter(
                    (p) => p.project_obj?.id === viewingLand.id
                  );
                  const landPlotIds = new Set(modalPlots.map((p) => p.id));
                  const landOwnerships = ownerships.filter(
                    (o) =>
                      (o.project_id === viewingLand.id || landPlotIds.has(o.plot)) &&
                      o.status !== 'cancelled'
                  );
                  const totalSqftHeld = landOwnerships.reduce((acc, o) => {
                    const matchedPlot = modalPlots.find((p) => p.id === o.plot);
                    const plotArea = Number(o.plot_area_sqft ?? matchedPlot?.area_sqft ?? 0);
                    const totalUnits = Number(
                      o.total_fraction_units ?? matchedPlot?.total_fraction_units ?? 0
                    );
                    if (plotArea > 0 && totalUnits > 0) {
                      return acc + (plotArea * o.fraction_units) / totalUnits;
                    }
                    return acc;
                  }, 0);
                  const totalInvested = landOwnerships.reduce(
                    (acc, o) => acc + Number(o.purchase_price || 0),
                    0
                  );
                  const uniqueHolders = new Set(landOwnerships.map((o) => o.user)).size;

                  return (
                    <>
                      {/* Top Row: Layout Picture (Left) + Scrollable Plots List (Right) */}
                      <View className="mb-4">
                        <InteractiveLayoutPlotsView
                          layoutImageUrl={landForm.layoutImagePreview || null}
                          plots={modalPlots}
                          onSelectPlot={(p) => {
                            setViewingLand(null);
                            openPlotModal(p, false);
                          }}
                          renderPlotActions={(p) => (
                            <>
                              <Pressable
                                onPress={() => {
                                  setViewingLand(null);
                                  openPlotModal(p, false);
                                }}
                                className="rounded bg-white px-2.5 py-1 border border-[#dce3da]"
                              >
                                <Text className="text-[10px] font-bold text-[#1d4d40]">
                                  View Details
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() => handleTogglePlotStatus(p)}
                                className="rounded bg-white px-2.5 py-1 border border-[#dce3da]"
                              >
                                <Text className="text-[10px] font-bold text-slate-700">
                                  {p.status === 'available' ? 'Block' : 'Unblock'}
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() => handleDeletePlot(p)}
                                className="rounded bg-white px-2 py-1 border border-rose-200"
                              >
                                <Text className="text-[10px] font-bold text-rose-700">
                                  Del
                                </Text>
                              </Pressable>
                            </>
                          )}
                        />
                      </View>

                      {/* Land Summary KPIs */}
                      {(() => {
                        const totalLandAreaSqft = modalPlots.reduce(
                          (sum, p) => sum + Number(p.area_sqft || 0),
                          0
                        );
                        const totalLandValue = modalPlots.reduce(
                          (sum, p) => sum + Number(p.total_price || 0),
                          0
                        );
                        const availCount = modalPlots.filter(
                          (p) => p.status === 'available'
                        ).length;
                        const soldCount = modalPlots.filter(
                          (p) => p.status === 'sold'
                        ).length;
                        const remainingSqft = Math.max(
                          0,
                          totalLandAreaSqft - totalSqftHeld
                        );

                        return (
                          <View className="mb-4 flex-row flex-wrap gap-2">
                            <View className="min-w-[140px] flex-1 rounded-xl border border-[#e7ebe4] bg-white p-3">
                              <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                                Total Plots
                              </Text>
                              <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                                {modalPlots.length}
                              </Text>
                              <Text className="mt-0.5 text-[10px] text-[#5C6B62]">
                                {availCount} avail • {soldCount} sold
                              </Text>
                            </View>

                            <View className="min-w-[140px] flex-1 rounded-xl border border-[#e7ebe4] bg-white p-3">
                              <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                                Total Land Area
                              </Text>
                              <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                                {formatArea(totalLandAreaSqft)}
                              </Text>
                              <Text className="mt-0.5 text-[10px] text-[#5C6B62]">
                                {formatArea(remainingSqft)} remaining
                              </Text>
                            </View>

                            <View className="min-w-[140px] flex-1 rounded-xl border border-[#e7ebe4] bg-white p-3">
                              <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                                Area Sold / Held
                              </Text>
                              <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                                {formatArea(totalSqftHeld)}
                              </Text>
                              <Text className="mt-0.5 text-[10px] text-[#5C6B62]">
                                {uniqueHolders} shareholder{uniqueHolders === 1 ? '' : 's'}
                              </Text>
                            </View>

                            <View className="min-w-[140px] flex-1 rounded-xl border border-[#e7ebe4] bg-white p-3">
                              <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                                Total Valuation
                              </Text>
                              <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                                {formatCurrency(totalLandValue)}
                              </Text>
                              <Text className="mt-0.5 text-[10px] text-[#5C6B62]">
                                {viewingLand.status === 'active' ? 'Live' : 'Draft'}
                              </Text>
                            </View>
                          </View>
                        );
                      })()}

                      {/* Below: Shareholders in This Land */}
                      <Card className="mb-4">
                        <View className="mb-3 flex-row flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-2.5">
                          <View>
                            <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#b69d68]">
                              OWNERSHIP REGISTRY
                            </Text>
                            <Text className="text-sm font-bold text-[#1d4d40]">
                              Shareholders in This Land ({uniqueHolders})
                            </Text>
                          </View>
                          {landOwnerships.length > 0 && (
                            <View className="flex-row flex-wrap items-center gap-3">
                              <View className="rounded-lg bg-[#eef4ed] px-2.5 py-1">
                                <Text className="text-[11px] font-bold text-[#1d4d40]">
                                  {formatArea(totalSqftHeld)} held
                                </Text>
                              </View>
                              <View className="rounded-lg bg-[#f5f0e5] px-2.5 py-1">
                                <Text className="text-[11px] font-bold text-[#6d4512]">
                                  {formatCurrency(totalInvested)} invested
                                </Text>
                              </View>
                            </View>
                          )}
                        </View>

                        {landOwnerships.length === 0 ? (
                          <Text className="py-3 text-xs text-[#5C6B62]">
                            No active shareholders hold shares in this land yet.
                          </Text>
                        ) : (
                          <View className="gap-2">
                            {landOwnerships.map((o) => {
                              const matchedPlot = modalPlots.find((p) => p.id === o.plot);
                              const plotLabel =
                                o.plot_number || matchedPlot?.plot_number || `Plot #${o.plot}`;
                              const plotArea = Number(
                                o.plot_area_sqft ?? matchedPlot?.area_sqft ?? 0
                              );
                              const totalUnits = Number(
                                o.total_fraction_units ?? matchedPlot?.total_fraction_units ?? 0
                              );
                              const sharePct =
                                totalUnits > 0
                                  ? ((o.fraction_units / totalUnits) * 100).toFixed(1)
                                  : null;
                              const sqftHeld =
                                plotArea > 0 && totalUnits > 0
                                  ? (plotArea * o.fraction_units) / totalUnits
                                  : null;
                              const holderName = o.username || `User #${o.user}`;
                              const purchasedDate = o.purchased_at
                                ? new Date(o.purchased_at).toLocaleDateString('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : '';

                              return (
                                <View
                                  key={o.id}
                                  className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] px-3.5 py-2.5"
                                >
                                  <View className="min-w-[180px] flex-1">
                                    <View className="flex-row flex-wrap items-center gap-2">
                                      <Text className="text-xs font-bold text-[#1d4d40]">
                                        @{holderName}
                                      </Text>
                                      {o.user_email ? (
                                        <Text className="text-[11px] text-[#5C6B62]">
                                          {o.user_email}
                                        </Text>
                                      ) : null}
                                    </View>
                                    <Text className="mt-0.5 text-[11px] text-[#5C6B62]">
                                      {plotLabel} • {o.fraction_units} units
                                      {sharePct ? ` (${sharePct}%)` : ''}
                                      {sqftHeld !== null ? ` • ${formatArea(sqftHeld)}` : ''}
                                      {o.booking_ref ? ` • ${o.booking_ref}` : ''}
                                      {purchasedDate ? ` • ${purchasedDate}` : ''}
                                    </Text>
                                  </View>

                                  <View className="flex-row items-center gap-2.5">
                                    <Text className="text-xs font-bold text-[#1d4d40]">
                                      {formatCurrency(o.purchase_price)}
                                    </Text>
                                    <Badge
                                      label={o.status.toUpperCase()}
                                      variant={getStatusVariant(o.status)}
                                    />
                                  </View>
                                </View>
                              );
                            })}
                          </View>
                        )}
                      </Card>

                      {/* Below: Other Land Details & Legal Documents */}
                      <View className="mb-4 flex-col gap-4 lg:flex-row">
                        <Card className="flex-1">
                          <Text className="text-xs font-bold text-[#1d4d40]">
                            Address
                          </Text>
                          <Text className="mt-1 text-xs text-[#5C6B62]">
                            {viewingLand.location || 'No address specified'}
                          </Text>
                          {viewingLand.description ? (
                            <>
                              <Text className="mt-3 text-xs font-bold text-[#1d4d40]">
                                Description
                              </Text>
                              <Text className="mt-1 text-xs text-[#5C6B62]">
                                {viewingLand.description}
                              </Text>
                            </>
                          ) : null}
                        </Card>

                        <Card className="flex-1">
                          <Text className="mb-2 text-xs font-bold text-[#1d4d40]">
                            Legal Documents
                          </Text>
                          {landEditDocs.map((d) => (
                            <View
                              key={d.key}
                              className="flex-row items-center justify-between py-1.5"
                            >
                              <Text className="text-xs text-[#5C6B62]">
                                {d.label}
                                {d.referenceNumber ? ` (${d.referenceNumber})` : ''}
                              </Text>
                              <Badge
                                label={d.verified ? 'verified' : 'pending'}
                                variant={d.verified ? 'success' : 'warning'}
                              />
                            </View>
                          ))}
                        </Card>
                      </View>

                      <PlotMapViewer
                        latitude={viewingLand.latitude}
                        longitude={viewingLand.longitude}
                        addressLabel={viewingLand.location || viewingLand.name}
                      />
                    </>
                  );
                })()}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* View / Edit Plot Modal */}
      <Modal
        visible={Boolean(viewingPlot)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setEditingPlotMode(false);
          setViewingPlot(null);
        }}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-4">
          <View
            className={`max-h-[92%] w-full rounded-2xl border border-[#e7ebe4] bg-[#f7f8f4] p-6 ${
              editingPlotMode ? 'max-w-3xl' : 'max-w-6xl'
            }`}
          >
            <View className="mb-4 flex-row items-center justify-between border-b border-[#EFEAE0] pb-3">
              <View className="flex-1 pr-3">
                <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                  {editingPlotMode
                    ? `EDIT PLOT · ${viewingPlot?.project_obj?.name || ''}`
                    : viewingPlot?.project_obj?.name || 'PLOT DETAILS'}
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="text-2xl font-bold text-[#1d4d40]"
                >
                  Plot #{viewingPlot?.plot_number}
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                {!editingPlotMode && (
                  <Pressable
                    onPress={() => setEditingPlotMode(true)}
                    className="rounded-lg border border-[#1d4d40] bg-white px-3 py-1.5"
                  >
                    <Text className="text-xs font-bold text-[#1d4d40]">✎ Edit</Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => {
                    setEditingPlotMode(false);
                    setViewingPlot(null);
                  }}
                  className="rounded-lg border border-[#e7ebe4] bg-white px-3 py-1.5"
                >
                  <Text className="text-xs font-bold text-slate-700">✕</Text>
                </Pressable>
              </View>
            </View>

            {viewingPlot &&
              (editingPlotMode ? (
                <ScrollView keyboardShouldPersistTaps="handled">
                  <Card className="mb-4">
                    <Input
                      label="Plot Number"
                      value={plotForm.plotNumber}
                      onChangeText={(v) => setPlotForm((f) => ({ ...f, plotNumber: v }))}
                    />
                    <View className="flex-row gap-3">
                      <Input
                        label="Area (sq.ft)"
                        keyboardType="numeric"
                        value={plotForm.areaSqft}
                        onChangeText={updatePlotArea}
                        containerClassName="flex-1"
                      />
                      <Input
                        label="Total Price (₹)"
                        keyboardType="numeric"
                        value={plotForm.totalPrice}
                        onChangeText={updatePlotTotalPrice}
                        containerClassName="flex-1"
                      />
                    </View>
                    <Input
                      label="Price per sq.ft (₹)"
                      keyboardType="numeric"
                      value={plotForm.pricePerSqft}
                      onChangeText={updatePlotPricePerSqft}
                    />
                    <Text className="mb-1.5 text-xs font-bold text-[#1d4d40]">
                      Status
                    </Text>
                    <View className="mb-3 flex-row flex-wrap gap-2">
                      {(['available', 'reserved', 'sold', 'blocked'] as const).map((st) => (
                        <Pressable
                          key={st}
                          onPress={() => setPlotForm((f) => ({ ...f, status: st }))}
                          className={`rounded-lg border px-3 py-1.5 ${
                            plotForm.status === st
                              ? 'border-[#1d4d40] bg-[#1d4d40]'
                              : 'border-[#dce3da] bg-white'
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold capitalize ${
                              plotForm.status === st ? 'text-white' : 'text-[#1d4d40]'
                            }`}
                          >
                            {st}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <Pressable
                      onPress={() => openEditPlotTour(viewingPlot)}
                      className="mt-1 items-center rounded-xl border border-[#1d4d40] bg-[#f7f8f4] py-2.5"
                    >
                      <Text className="text-xs font-bold text-[#1d4d40]">
                        {(viewingPlot.tour_photos?.length || 0) > 0
                          ? `Edit 360° Tour & Photos (${viewingPlot.tour_photos?.length} photo(s))`
                          : '+ Upload 360° View & Photos'}
                      </Text>
                    </Pressable>
                  </Card>

                  <View className="flex-row gap-3 pb-2">
                    <Pressable
                      onPress={() => setEditingPlotMode(false)}
                      className="items-center justify-center rounded-xl border border-[#1d4d40] bg-white px-5 py-3"
                    >
                      <Text className="text-xs font-bold text-[#1d4d40]">Cancel</Text>
                    </Pressable>
                    <View className="flex-1">
                      <Button
                        title="Save Plot Changes"
                        loading={savingPlot}
                        onPress={handleSavePlotEdit}
                      />
                    </View>
                  </View>
                </ScrollView>
              ) : (
                <ScrollView showsVerticalScrollIndicator={false}>
                  {(() => {
                    const areaNum = Number(viewingPlot.area_sqft || 0);
                    const totalPriceNum = Number(viewingPlot.total_price || 0);
                    const pricePerSqft = areaNum > 0 ? totalPriceNum / areaNum : 0;
                    const totalUnits = Number(viewingPlot.total_fraction_units || 0);
                    const availUnits = Number(viewingPlot.available_fraction_units || 0);
                    const soldUnits = Math.max(0, totalUnits - availUnits);
                    const availSqft =
                      areaNum > 0 && totalUnits > 0 ? (areaNum * availUnits) / totalUnits : 0;
                    const soldSqft = Math.max(0, areaNum - availSqft);
                    const pricePerUnit = totalUnits > 0 ? totalPriceNum / totalUnits : 0;
                    const plotOwnerships = ownerships.filter(
                      (o) => o.plot === viewingPlot.id && o.status !== 'cancelled'
                    );

                    return (
                      <>
                        <Card className="mb-4">
                          <View className="flex-row flex-wrap items-start justify-between gap-4">
                            <View className="min-w-[110px]">
                              <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                                Area
                              </Text>
                              <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                                {formatArea(viewingPlot.area_sqft)}
                              </Text>
                              {totalUnits > 0 && (
                                <Text className="mt-0.5 text-[10px] text-[#5C6B62]">
                                  {formatArea(availSqft)} avail • {formatArea(soldSqft)} sold
                                </Text>
                              )}
                            </View>

                            <View className="min-w-[120px]">
                              <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                                Total Price
                              </Text>
                              <Text className="mt-0.5 text-sm font-bold text-emerald-700">
                                {formatCurrency(viewingPlot.total_price)}
                              </Text>
                              {pricePerUnit > 0 && (
                                <Text className="mt-0.5 text-[10px] text-[#5C6B62]">
                                  {formatCurrency(pricePerUnit)} / unit
                                </Text>
                              )}
                            </View>

                            <View className="min-w-[110px]">
                              <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                                Price / sq.ft
                              </Text>
                              <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                                {pricePerSqft > 0 ? formatCurrency(pricePerSqft) : '—'}
                              </Text>
                              <Text className="mt-0.5 text-[10px] text-[#5C6B62]">
                                per sq.ft
                              </Text>
                            </View>

                            <View className="min-w-[120px]">
                              <Text className="text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                                Available Share
                              </Text>
                              <Text className="mt-0.5 text-sm font-bold text-[#1d4d40]">
                                {availUnits}/{totalUnits} units
                              </Text>
                              {totalUnits > 0 && (
                                <Text className="mt-0.5 text-[10px] text-[#5C6B62]">
                                  {((availUnits / totalUnits) * 100).toFixed(1)}% open • {soldUnits} sold
                                </Text>
                              )}
                            </View>

                            <View className="items-end">
                              <Text className="mb-1 text-[10px] font-bold uppercase tracking-[0.8px] text-[#5C6B62]">
                                Status
                              </Text>
                              <Badge
                                label={viewingPlot.status}
                                variant={getStatusVariant(viewingPlot.status)}
                              />
                            </View>
                          </View>
                        </Card>

                        {plotOwnerships.length > 0 && (
                          <Card className="mb-4">
                            <Text className="mb-2 text-xs font-bold text-[#1d4d40]">
                              Plot Shareholders ({plotOwnerships.length})
                            </Text>
                            <View className="gap-2">
                              {plotOwnerships.map((o) => {
                                const sharePct =
                                  totalUnits > 0
                                    ? ((o.fraction_units / totalUnits) * 100).toFixed(1)
                                    : null;
                                const sqftHeld =
                                  areaNum > 0 && totalUnits > 0
                                    ? (areaNum * o.fraction_units) / totalUnits
                                    : null;
                                return (
                                  <View
                                    key={o.id}
                                    className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] px-3 py-2"
                                  >
                                    <View>
                                      <Text className="text-xs font-bold text-[#1d4d40]">
                                        @{o.username || `User #${o.user}`}
                                        {o.user_email ? ` (${o.user_email})` : ''}
                                      </Text>
                                      <Text className="mt-0.5 text-[10px] text-[#5C6B62]">
                                        {o.fraction_units} units
                                        {sharePct ? ` (${sharePct}%)` : ''}
                                        {sqftHeld !== null ? ` • ${formatArea(sqftHeld)}` : ''}
                                        {o.booking_ref ? ` • ${o.booking_ref}` : ''}
                                      </Text>
                                    </View>
                                    <View className="flex-row items-center gap-2">
                                      <Text className="text-xs font-bold text-[#1d4d40]">
                                        {formatCurrency(o.purchase_price)}
                                      </Text>
                                      <Badge
                                        label={o.status.toUpperCase()}
                                        variant={getStatusVariant(o.status)}
                                      />
                                    </View>
                                  </View>
                                );
                              })}
                            </View>
                          </Card>
                        )}
                      </>
                    );
                  })()}

                  <View
                    className={`gap-4 ${
                      viewingPlot.tour_photos && viewingPlot.tour_photos.length > 0
                        ? 'flex-col'
                        : 'flex-col md:flex-row'
                    }`}
                  >
                    <View className="flex-1">
                      {viewingPlot.tour_photos && viewingPlot.tour_photos.length > 0 ? (
                        <PlotTourViewer
                          plotNumber={viewingPlot.plot_number}
                          tourPhotos={viewingPlot.tour_photos}
                          tourSpots={viewingPlot.tour_spots || []}
                        />
                      ) : (
                        <Plot3DViewer
                          plotNumber={viewingPlot.plot_number}
                          areaSqft={viewingPlot.area_sqft}
                          selectedPercent={100}
                        />
                      )}
                    </View>
                    <View className="flex-1">
                      <PlotMapViewer
                        latitude={
                          viewingPlot.latitude ||
                          viewingPlot.project_obj?.latitude ||
                          null
                        }
                        longitude={
                          viewingPlot.longitude ||
                          viewingPlot.project_obj?.longitude ||
                          null
                        }
                        addressLabel={
                          viewingPlot.project_obj?.location ||
                          viewingPlot.project_obj?.name
                        }
                      />
                    </View>
                  </View>
                </ScrollView>
              ))}
          </View>
        </View>
      </Modal>

      {/* Plots Overlay Modal (scales cleanly to 50-100+ plots) */}
      <Modal
        visible={Boolean(plotsModalLand)}
        transparent
        animationType="fade"
        onRequestClose={closePlotsModal}
      >
        <View className="flex-1 items-center justify-center bg-black/55 p-4">
          <View className="max-h-[90%] w-full max-w-4xl overflow-hidden rounded-2xl border border-[#e7ebe4] bg-[#f7f8f4]">
            {plotsModalLand && (
              <>
                <View className="flex-row flex-wrap items-center justify-between gap-3 bg-[#1d4d40] p-5">
                  <View className="flex-1">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#c6ad78]">
                      {plotsModalLayout?.name || 'Main Layout'} • 📍{' '}
                      {plotsModalLand.location || 'No address'}
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-0.5 text-2xl font-medium text-white"
                    >
                      {plotsModalLand.name} — All Plots (
                      {plotsModalAllPlots.length})
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <Pressable
                      onPress={() => setShowPlotsDocs((v) => !v)}
                      className={`rounded-lg border px-3.5 py-1.5 ${
                        showPlotsDocs
                          ? 'border-[#c6ad78] bg-[#c6ad78]'
                          : 'border-white/25 bg-white/10'
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          showPlotsDocs ? 'text-[#1d4d40]' : 'text-white'
                        }`}
                      >
                        🛡️ Docs ({(plotsModalLand.land_documents || []).length})
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        const land = plotsModalLand;
                        const count = plotsModalAllPlots.length;
                        closePlotsModal();
                        setPlotNumber(`P-${count + 1}`);
                        setAreaSqft('');
                        setPlotPrice('');
                        setCreatePlotForLand(land);
                      }}
                      className="rounded-lg bg-[#c6ad78] px-3.5 py-1.5"
                    >
                      <Text className="text-xs font-bold text-[#1d4d40]">
                        + Add Plot
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={closePlotsModal}
                      className="rounded-lg bg-white/15 px-3 py-1.5"
                    >
                      <Text className="text-xs font-bold text-white">
                        ✕ Close
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {showPlotsDocs && (
                  <View className="border-b border-[#dce3da] bg-white px-5 py-4">
                    <View className="mb-2 flex-row items-center justify-between">
                      <Text className="text-xs font-bold uppercase tracking-wider text-[#1d4d40]">
                        Uploaded Land Documents (
                        {(plotsModalLand.land_documents || []).length})
                      </Text>
                      <Pressable onPress={() => setShowPlotsDocs(false)}>
                        <Text className="text-xs font-bold text-[#5C6B62]">
                          Hide
                        </Text>
                      </Pressable>
                    </View>
                    {(plotsModalLand.land_documents || []).length === 0 ? (
                      <Text className="text-xs text-[#5C6B62]">
                        No documents uploaded to the database for this land yet.
                      </Text>
                    ) : (
                      <View className="gap-2">
                        {(plotsModalLand.land_documents || []).map((doc) => (
                          <View
                            key={doc.id}
                            className="flex-row items-center justify-between gap-3 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] px-3.5 py-2.5"
                          >
                            <View className="flex-1">
                              <Text className="text-xs font-bold text-[#1d4d40]">
                                📄 {doc.label}
                              </Text>
                              <Text className="text-[11px] text-[#5C6B62]">
                                Ref #: {doc.reference_number || 'On file'}
                              </Text>
                            </View>
                            <Pressable
                              onPress={() => {
                                if (Platform.OS === 'web') {
                                  window.open(
                                    doc.file,
                                    '_blank',
                                    'noopener,noreferrer'
                                  );
                                } else {
                                  Linking.openURL(doc.file);
                                }
                              }}
                              className="rounded-lg bg-[#1d4d40] px-3 py-1.5"
                            >
                              <Text className="text-xs font-bold text-white">
                                Open ↗
                              </Text>
                            </Pressable>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                )}

                <ScrollView className="p-4">
                  <InteractiveLayoutPlotsView
                    layoutImageUrl={plotsModalLayout?.layout_image || null}
                    plots={plotsModalAllPlots}
                    emptyText='No plots added yet. Tap "+ Add Plot" above.'
                    onSelectPlot={(p) => {
                      closePlotsModal();
                      openPlotModal(p, false);
                    }}
                    renderPlotActions={(p) => (
                      <>
                        <Pressable
                          onPress={() => {
                            closePlotsModal();
                            openPlotModal(p, false);
                          }}
                          className="rounded border border-[#dce3da] bg-white px-2.5 py-1"
                        >
                          <Text className="text-[10px] font-bold text-[#1d4d40]">
                            View Details
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleTogglePlotStatus(p)}
                          className="rounded border border-[#dce3da] bg-white px-2.5 py-1"
                        >
                          <Text className="text-[10px] font-bold text-slate-700">
                            {p.status === 'available' ? 'Block' : 'Unblock'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleDeletePlot(p)}
                          className="rounded border border-rose-200 bg-white px-2 py-1"
                        >
                          <Text className="text-[10px] font-bold text-rose-700">
                            Del
                          </Text>
                        </Pressable>
                      </>
                    )}
                  />
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
