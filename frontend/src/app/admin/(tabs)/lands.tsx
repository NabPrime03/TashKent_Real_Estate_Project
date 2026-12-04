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
import { useDealerCompliance } from '@/hooks/useDealerCompliance';
import { useSyncData } from '@/hooks/useSyncData';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function AdminLandsScreen() {
  const { guardAction } = useDealerCompliance();
  const [projects, setProjects] = useState<Project[]>([]);
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const [plots, setPlots] = useState<EnrichedPlot[]>([]);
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
      const [projData, layoutData, plotData, docsData] = await Promise.all([
        propertyService.getProjects(),
        propertyService.getLayouts(),
        propertyService.getEnrichedPlots(),
        adminService.getAllLandVerificationDocs(),
      ]);
      setProjects(projData);
      setLayouts(layoutData);
      setPlots(plotData);
      setLandDocsMap(docsData);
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
    setLandForm({
      name: project.name || '',
      location: project.location || '',
      latitude: project.latitude || '',
      longitude: project.longitude || '',
      description: project.description || '',
      layoutName: layout?.name || `${project.name} Main Layout`,
      layoutImagePreview: layout?.layout_image || '',
      layoutImageFile: null,
    });
    setLandEditDocs(mergedDocs);
    setEditingLandMode(startInEdit);
    setViewingLand(project);
  };

  const handleSaveLandEdit = async () => {
    if (!viewingLand) return;
    if (!landForm.name.trim() || !landForm.location.trim()) {
      showAlert('Missing Land Info', 'Land Name and Address are required.');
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
      status: plot.status,
    });
    setEditingPlotMode(startInEdit);
    setViewingPlot(plot);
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
          <View className="bg-[#15382f] px-4 py-2">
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
          <ActivityIndicator size="large" color="#15382f" />
        </View>
      ) : (
        <FlatList
          data={filteredProjects}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{
            padding: 20,
            paddingBottom: 48,
            maxWidth: 1024,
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
                    className="mt-1 text-3xl font-semibold text-[#15382f]"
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
                  className="min-w-[200px] flex-1 rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-2 text-xs text-[#15382f]"
                />
                <View className="flex-row flex-wrap gap-1.5">
                  <Pressable
                    onPress={() => setLandFilterMode('all')}
                    className={`rounded-lg border px-3 py-1.5 ${
                      landFilterMode === 'all'
                        ? 'border-[#15382f] bg-[#15382f]'
                        : 'border-[#dce3da] bg-white'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        landFilterMode === 'all'
                          ? 'text-white'
                          : 'text-[#15382f]'
                      }`}
                    >
                      All ({projects.length})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setLandFilterMode('live')}
                    className={`rounded-lg border px-3 py-1.5 ${
                      landFilterMode === 'live'
                        ? 'border-[#15382f] bg-[#15382f]'
                        : 'border-[#dce3da] bg-white'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        landFilterMode === 'live'
                          ? 'text-white'
                          : 'text-[#15382f]'
                      }`}
                    >
                      ● Live ({liveCount})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setLandFilterMode('draft')}
                    className={`rounded-lg border px-3 py-1.5 ${
                      landFilterMode === 'draft'
                        ? 'border-[#15382f] bg-[#15382f]'
                        : 'border-[#dce3da] bg-white'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        landFilterMode === 'draft'
                          ? 'text-white'
                          : 'text-[#15382f]'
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
                          className="mt-1 text-center text-[10px] font-bold text-[#15382f]"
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
                          className="text-2xl font-bold text-[#15382f]"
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
                            : 'border-[#15382f] bg-[#15382f]'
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
                          <Text className="text-[11px] font-semibold text-[#15382f]">
                            📐 {availCount}/{landPlots.length} Plots Avail
                          </Text>
                        </View>
                        <View className="rounded-lg border border-[#e7ebe4] bg-[#f7f8f4] px-2.5 py-1">
                          <Text className="text-[11px] font-semibold text-[#15382f]">
                            💰 {priceLabel}
                          </Text>
                        </View>
                        <View className="rounded-lg border border-[#e7ebe4] bg-[#f7f8f4] px-2.5 py-1">
                          <Text className="text-[11px] font-semibold text-[#15382f]">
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
                          className="rounded-lg border border-[#15382f] bg-[#eaf0e8] px-3 py-1.5"
                        >
                          <Text className="text-[11px] font-bold text-[#15382f]">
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
                          className="rounded-lg bg-[#15382f] px-2.5 py-1.5"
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
              <Text className="text-base font-bold text-[#15382f]">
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
                  className="text-2xl font-bold text-[#15382f]"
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
          <View className="max-h-[90%] w-full max-w-2xl rounded-2xl border border-[#e7ebe4] bg-[#f7f8f4] p-6">
            <View className="mb-4 flex-row items-center justify-between border-b border-[#EFEAE0] pb-3">
              <View className="flex-1 pr-3">
                <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                  {editingLandMode ? 'EDIT LAND, LAYOUT & DOCS' : 'LAND DETAILS'}
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="text-2xl font-bold text-[#15382f]"
                >
                  {viewingLand?.name}
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                {!editingLandMode && (
                  <Pressable
                    onPress={() => setEditingLandMode(true)}
                    className="rounded-lg border border-[#15382f] bg-white px-3 py-1.5"
                  >
                    <Text className="text-xs font-bold text-[#15382f]">✎ Edit</Text>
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
                    <label className="inline-block cursor-pointer self-start rounded-xl bg-[#15382f] px-4 py-2 text-xs font-bold text-white">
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
                    className="items-center justify-center rounded-xl border border-[#15382f] bg-white px-5 py-3"
                  >
                    <Text className="text-xs font-bold text-[#15382f]">Cancel</Text>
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
              <ScrollView>
                <Card className="mb-4">
                  <Text className="text-xs font-bold text-[#15382f]">
                    Address
                  </Text>
                  <Text className="mt-1 text-xs text-[#5C6B62]">
                    {viewingLand?.location || 'No address specified'}
                  </Text>
                  {viewingLand?.description ? (
                    <>
                      <Text className="mt-3 text-xs font-bold text-[#15382f]">
                        Description
                      </Text>
                      <Text className="mt-1 text-xs text-[#5C6B62]">
                        {viewingLand.description}
                      </Text>
                    </>
                  ) : null}
                </Card>

                {landForm.layoutImagePreview ? (
                  <Card className="mb-4">
                    <Text className="mb-2 text-xs font-bold text-[#15382f]">
                      Layout Masterplan ({landForm.layoutName})
                    </Text>
                    <Image
                      source={{ uri: landForm.layoutImagePreview }}
                      className="h-48 w-full rounded-xl bg-[#dce6d8]"
                      resizeMode="contain"
                    />
                  </Card>
                ) : null}

                {viewingLand && (() => {
                  const modalPlots = plots.filter(
                    (p) => p.project_obj?.id === viewingLand.id
                  );
                  if (modalPlots.length === 0) return null;
                  return (
                    <Card className="mb-4">
                      <View className="mb-2 flex-row items-center justify-between">
                        <Text className="text-xs font-bold text-[#15382f]">
                          Interactive Plot Block Map ({modalPlots.length})
                        </Text>
                        <Text className="text-[10px] text-[#5c6b62]">
                          Tap a plot to inspect
                        </Text>
                      </View>
                      <View className="relative overflow-hidden rounded-xl border border-[#dce3da] bg-[#e9efe4] p-3">
                        {landForm.layoutImagePreview ? (
                          <>
                            <Image
                              source={{ uri: landForm.layoutImagePreview }}
                              className="absolute inset-0 h-full w-full opacity-30"
                              resizeMode="cover"
                            />
                            <View className="pointer-events-none absolute inset-0 bg-[#eef2ea]/60" />
                          </>
                        ) : null}
                        <View className="relative z-10 -mx-1 flex-row flex-wrap">
                          {modalPlots.map((p) => {
                            const bg =
                              p.status === 'available'
                                ? 'bg-[#d6e7d3]/95 border-[#9ec198]'
                                : p.status === 'reserved'
                                  ? 'bg-[#f2dab2]/95 border-[#d7af6d]'
                                  : 'bg-[#dde0df]/95 border-[#b7bcbc]';
                            const titleCls =
                              p.status === 'available'
                                ? 'text-[#15382f]'
                                : p.status === 'reserved'
                                  ? 'text-[#6d4512]'
                                  : 'text-slate-700';
                            const thumbUrl = p.tour_photos?.[0]?.image;
                            return (
                              <View key={p.id} className="mb-2.5 w-1/2 px-1 sm:w-1/3">
                                <View
                                  className={`overflow-hidden rounded-xl border-2 ${bg}`}
                                >
                                  {thumbUrl ? (
                                    <Image
                                      source={{ uri: thumbUrl }}
                                      className="h-24 w-full bg-[#dce6d8]"
                                      resizeMode="cover"
                                    />
                                  ) : (
                                    <View className="h-24 w-full items-center justify-center bg-white/50">
                                      <Text className="text-[10px] font-semibold text-[#5c6b62]">
                                        No 360° photo
                                      </Text>
                                    </View>
                                  )}
                                  <View className="p-2.5">
                                    <View className="flex-row items-center justify-between">
                                      <Text
                                        numberOfLines={1}
                                        className={`text-xs font-extrabold ${titleCls}`}
                                      >
                                        {p.plot_number}
                                      </Text>
                                      {(p.tour_photos?.length || 0) > 0 && (
                                        <View className="rounded bg-white/85 px-1.5 py-0.5">
                                          <Text className="text-[9px] font-bold text-[#15382f]">
                                            360° ({p.tour_photos?.length})
                                          </Text>
                                        </View>
                                      )}
                                    </View>
                                    <Text
                                      numberOfLines={1}
                                      className={`mt-1 text-[10px] font-semibold ${titleCls}`}
                                    >
                                      {formatArea(p.area_sqft)} •{' '}
                                      {formatCurrency(p.total_price)}
                                    </Text>
                                    <View className="mt-2 flex-row gap-1">
                                      <Pressable
                                        onPress={() => {
                                          setViewingLand(null);
                                          openPlotModal(p, false);
                                        }}
                                        className="flex-1 items-center rounded bg-white/90 py-1"
                                      >
                                        <Text className="text-[10px] font-bold text-[#15382f]">
                                          View
                                        </Text>
                                      </Pressable>
                                      <Pressable
                                        onPress={() => handleTogglePlotStatus(p)}
                                        className="flex-1 items-center rounded bg-white/90 py-1"
                                      >
                                        <Text className="text-[10px] font-bold text-slate-700">
                                          {p.status === 'available'
                                            ? 'Block'
                                            : 'Unblock'}
                                        </Text>
                                      </Pressable>
                                      <Pressable
                                        onPress={() => handleDeletePlot(p)}
                                        className="items-center rounded bg-white/90 px-1.5 py-1"
                                      >
                                        <Text className="text-[10px] font-bold text-rose-700">
                                          Del
                                        </Text>
                                      </Pressable>
                                    </View>
                                  </View>
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      </View>
                    </Card>
                  );
                })()}

                <Card className="mb-4">
                  <Text className="mb-2 text-xs font-bold text-[#15382f]">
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

                {viewingLand && (
                  <PlotMapViewer
                    latitude={viewingLand.latitude}
                    longitude={viewingLand.longitude}
                    addressLabel={viewingLand.location || viewingLand.name}
                  />
                )}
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
          <View className="max-h-[90%] w-full max-w-3xl rounded-2xl border border-[#e7ebe4] bg-[#f7f8f4] p-6">
            <View className="mb-4 flex-row items-center justify-between border-b border-[#EFEAE0] pb-3">
              <View className="flex-1 pr-3">
                <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                  {editingPlotMode
                    ? `EDIT PLOT · ${viewingPlot?.project_obj?.name || ''}`
                    : viewingPlot?.project_obj?.name || 'PLOT DETAILS'}
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="text-2xl font-bold text-[#15382f]"
                >
                  Plot #{viewingPlot?.plot_number}
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                {!editingPlotMode && (
                  <Pressable
                    onPress={() => setEditingPlotMode(true)}
                    className="rounded-lg border border-[#15382f] bg-white px-3 py-1.5"
                  >
                    <Text className="text-xs font-bold text-[#15382f]">✎ Edit</Text>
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
                        onChangeText={(v) => setPlotForm((f) => ({ ...f, areaSqft: v }))}
                        containerClassName="flex-1"
                      />
                      <Input
                        label="Total Price (₹)"
                        keyboardType="numeric"
                        value={plotForm.totalPrice}
                        onChangeText={(v) => setPlotForm((f) => ({ ...f, totalPrice: v }))}
                        containerClassName="flex-1"
                      />
                    </View>
                    <Text className="mb-1.5 text-xs font-bold text-[#15382f]">
                      Status
                    </Text>
                    <View className="mb-3 flex-row flex-wrap gap-2">
                      {(['available', 'reserved', 'sold', 'blocked'] as const).map((st) => (
                        <Pressable
                          key={st}
                          onPress={() => setPlotForm((f) => ({ ...f, status: st }))}
                          className={`rounded-lg border px-3 py-1.5 ${
                            plotForm.status === st
                              ? 'border-[#15382f] bg-[#15382f]'
                              : 'border-[#dce3da] bg-white'
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold capitalize ${
                              plotForm.status === st ? 'text-white' : 'text-[#15382f]'
                            }`}
                          >
                            {st}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <Pressable
                      onPress={() => openEditPlotTour(viewingPlot)}
                      className="mt-1 items-center rounded-xl border border-[#15382f] bg-[#f7f8f4] py-2.5"
                    >
                      <Text className="text-xs font-bold text-[#15382f]">
                        {(viewingPlot.tour_photos?.length || 0) > 0
                          ? `Edit 360° Tour & Photos (${viewingPlot.tour_photos?.length} photo(s))`
                          : '+ Upload 360° View & Photos'}
                      </Text>
                    </Pressable>
                  </Card>

                  <View className="flex-row gap-3 pb-2">
                    <Pressable
                      onPress={() => setEditingPlotMode(false)}
                      className="items-center justify-center rounded-xl border border-[#15382f] bg-white px-5 py-3"
                    >
                      <Text className="text-xs font-bold text-[#15382f]">Cancel</Text>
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
                <ScrollView>
                  <Card className="mb-4">
                    <View className="flex-row flex-wrap justify-between gap-4">
                      <View>
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Area
                        </Text>
                        <Text className="text-sm font-bold text-[#15382f]">
                          {formatArea(viewingPlot.area_sqft)}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Total Price
                        </Text>
                        <Text className="text-sm font-bold text-emerald-700">
                          {formatCurrency(viewingPlot.total_price)}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-[10px] uppercase text-[#5C6B62]">
                          Available Share
                        </Text>
                        <Text className="text-sm font-bold text-[#15382f]">
                          {viewingPlot.available_fraction_units}/
                          {viewingPlot.total_fraction_units} units
                        </Text>
                      </View>
                      <View>
                        <Badge
                          label={viewingPlot.status}
                          variant={getStatusVariant(viewingPlot.status)}
                        />
                      </View>
                    </View>
                  </Card>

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
                <View className="flex-row flex-wrap items-center justify-between gap-3 bg-[#15382f] p-5">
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
                          showPlotsDocs ? 'text-[#15382f]' : 'text-white'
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
                      <Text className="text-xs font-bold text-[#15382f]">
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
                      <Text className="text-xs font-bold uppercase tracking-wider text-[#15382f]">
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
                              <Text className="text-xs font-bold text-[#15382f]">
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
                              className="rounded-lg bg-[#15382f] px-3 py-1.5"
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

                <View className="flex-row flex-wrap items-center justify-between gap-2 border-b border-[#dce3da] bg-white p-4">
                  <TextInput
                    value={modalPlotSearch}
                    onChangeText={setModalPlotSearch}
                    placeholder="Search plot # (e.g. P-12)..."
                    placeholderTextColor="#8B968F"
                    className="min-w-[180px] flex-1 rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-2 text-xs text-[#15382f]"
                  />
                  <View className="flex-row flex-wrap gap-1.5">
                    {(
                      [
                        {
                          key: 'all',
                          label: `All (${plotsModalAllPlots.length})`,
                          activeCls: 'bg-[#15382f] border-[#15382f]',
                          idleCls: 'bg-[#f7f8f4] border-[#dce3da]',
                          activeText: 'text-white',
                          idleText: 'text-[#15382f]',
                        },
                        {
                          key: 'available',
                          label: `Available (${
                            plotsModalAllPlots.filter(
                              (p) => p.status === 'available'
                            ).length
                          })`,
                          activeCls: 'bg-[#2d6a4f] border-[#2d6a4f]',
                          idleCls: 'bg-[#eaf0e8] border-[#b5cfb0]',
                          activeText: 'text-white',
                          idleText: 'text-[#2d6a4f]',
                        },
                        {
                          key: 'reserved',
                          label: `Booked (${
                            plotsModalAllPlots.filter(
                              (p) => p.status === 'reserved'
                            ).length
                          })`,
                          activeCls: 'bg-[#9a6521] border-[#9a6521]',
                          idleCls: 'bg-[#fdf3e3] border-[#e2c28d]',
                          activeText: 'text-white',
                          idleText: 'text-[#9a6521]',
                        },
                        {
                          key: 'sold',
                          label: `Sold / Blocked (${
                            plotsModalAllPlots.filter(
                              (p) =>
                                p.status === 'sold' || p.status === 'blocked'
                            ).length
                          })`,
                          activeCls: 'bg-slate-600 border-slate-600',
                          idleCls: 'bg-slate-100 border-slate-300',
                          activeText: 'text-white',
                          idleText: 'text-slate-600',
                        },
                      ] as const
                    ).map((f) => {
                      const active = modalPlotStatus === f.key;
                      return (
                        <Pressable
                          key={f.key}
                          onPress={() => setModalPlotStatus(f.key)}
                          className={`rounded-full border px-2.5 py-1 ${
                            active ? f.activeCls : f.idleCls
                          }`}
                        >
                          <Text
                            className={`text-[11px] font-bold ${
                              active ? f.activeText : f.idleText
                            }`}
                          >
                            {f.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <ScrollView className="p-4">
                  {plotsModalFiltered.length === 0 ? (
                    <View className="items-center py-10">
                      <Text className="text-xs font-semibold text-[#5C6B62]">
                        {plotsModalAllPlots.length === 0
                          ? 'No plots added yet. Tap "+ Add Plot" above.'
                          : 'No plots match your search or filter.'}
                      </Text>
                    </View>
                  ) : (
                    <View className="flex-row flex-wrap gap-2.5 pb-4">
                      {plotsModalFiltered.map((p) => {
                        const cardStyle =
                          p.status === 'available'
                            ? 'bg-[#d6e7d3] border-[#9ec198]'
                            : p.status === 'reserved'
                              ? 'bg-[#f2dab2] border-[#d7af6d]'
                              : 'bg-[#dde0df] border-[#b7bcbc]';
                        const titleStyle =
                          p.status === 'available'
                            ? 'text-[#15382f]'
                            : p.status === 'reserved'
                              ? 'text-[#6d4512]'
                              : 'text-slate-700';

                        return (
                          <View
                            key={p.id}
                            className={`w-[48%] rounded-xl border-2 p-2.5 sm:w-[31.5%] md:w-[18.8%] ${cardStyle}`}
                          >
                            <View className="flex-row items-center justify-between">
                              <Text
                                numberOfLines={1}
                                className={`text-xs font-extrabold ${titleStyle}`}
                              >
                                {p.plot_number}
                              </Text>
                              {(p.tour_photos?.length || 0) > 0 && (
                                <View className="rounded bg-white/80 px-1.5 py-0.5">
                                  <Text className="text-[9px] font-bold text-[#15382f]">
                                    360°
                                  </Text>
                                </View>
                              )}
                            </View>
                            <Text
                              numberOfLines={1}
                              className={`mt-1 text-[10px] font-semibold ${titleStyle}`}
                            >
                              {formatArea(p.area_sqft)} •{' '}
                              {formatCurrency(p.total_price)}
                            </Text>
                            <View className="mt-2 flex-row gap-1">
                              <Pressable
                                onPress={() => {
                                  closePlotsModal();
                                  openPlotModal(p, false);
                                }}
                                className="flex-1 items-center rounded bg-white/90 py-1"
                              >
                                <Text className="text-[10px] font-bold text-[#15382f]">
                                  View
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() => handleTogglePlotStatus(p)}
                                className="flex-1 items-center rounded bg-white/90 py-1"
                              >
                                <Text className="text-[10px] font-bold text-slate-700">
                                  {p.status === 'available'
                                    ? 'Block'
                                    : 'Unblock'}
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() => handleDeletePlot(p)}
                                className="items-center rounded bg-white/90 px-1.5 py-1"
                              >
                                <Text className="text-[10px] font-bold text-rose-700">
                                  Del
                                </Text>
                              </Pressable>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
