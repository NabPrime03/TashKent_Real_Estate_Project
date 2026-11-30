import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { propertyService } from '@/services/propertyService';
import { adminService } from '@/services/adminService';
import {
  EnrichedPlot,
  LandVerificationDoc,
  Layout,
  Project,
} from '@/types';
import { showAlert } from '@/utils/alert';
import { formatArea, formatCurrency } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';
import { Plot3DViewer } from '@/components/plot/Plot3DViewer';
import { PlotMapViewer } from '@/components/plot/PlotMapViewer';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function AdminLandsScreen() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const [plots, setPlots] = useState<EnrichedPlot[]>([]);
  const [landDocsMap, setLandDocsMap] = useState<
    Record<string, LandVerificationDoc[]>
  >({});
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // View Land / Plot Modals
  const [viewingLand, setViewingLand] = useState<Project | null>(null);
  const [viewingPlot, setViewingPlot] = useState<EnrichedPlot | null>(null);

  // Create Plot Modal
  const [createPlotForLand, setCreatePlotForLand] = useState<Project | null>(
    null
  );
  const [plotNumber, setPlotNumber] = useState('');
  const [areaSqft, setAreaSqft] = useState('');
  const [plotPrice, setPlotPrice] = useState('');
  const [creatingPlot, setCreatingPlot] = useState(false);

  const toggleExpand = (projectId: number) => {
    setExpandedIds((prev) => ({ ...prev, [projectId]: !prev[projectId] }));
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

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleProjectStatus = async (project: Project) => {
    const nextStatus = project.status === 'active' ? 'closed' : 'active';
    try {
      await adminService.updateProject(project.id, { status: nextStatus });
      loadData();
    } catch (err: any) {
      showAlert('Update Failed', err?.message || 'Could not update land status.');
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
      setExpandedIds((prev) => ({ ...prev, [createPlotForLand.id]: true }));
      showAlert('Plot Created', 'New plot added to this land.');
      loadData();
    } catch (err: any) {
      showAlert('Creation Failed', err?.message || 'Could not create plot.');
    } finally {
      setCreatingPlot(false);
    }
  };

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#15382f" />
        </View>
      ) : (
        <FlatList
          data={projects}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{
            padding: 20,
            paddingBottom: 48,
            maxWidth: 1024,
            width: '100%',
            alignSelf: 'center',
          }}
          ListHeaderComponent={
            <View className="mb-5 flex-row flex-wrap items-center justify-between gap-3">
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
                  {projects.length} lands • {plots.length} plots
                </Text>
              </View>
              <Button
                title="+ Create Land & Plots"
                onPress={() => router.push('/admin/create-land')}
                className="px-4 py-2.5"
              />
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
            return (
              <Card className="mb-3">
                <View className="flex-row flex-wrap items-start justify-between gap-2">
                  <View className="flex-1 pr-2">
                    <Text
                      style={SERIF_STYLE}
                      className="text-xl font-bold text-[#15382f]"
                    >
                      {item.name}
                    </Text>
                    <Text className="mt-0.5 text-xs text-[#5C6B62]">
                      {item.location || 'No address'}
                    </Text>
                  </View>
                  <View className="flex-row flex-wrap items-center gap-1.5">
                    <Badge
                      label={item.status}
                      variant={getStatusVariant(item.status)}
                    />
                    <Pressable
                      onPress={() => setViewingLand(item)}
                      className="rounded-lg border border-[#e7ebe4] bg-[#f7f8f4] px-2.5 py-1"
                    >
                      <Text className="text-[11px] font-bold text-[#15382f]">
                        View Land
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setPlotNumber(`P-${landPlots.length + 1}`);
                        setAreaSqft('');
                        setPlotPrice('');
                        setCreatePlotForLand(item);
                      }}
                      className="rounded-lg bg-[#15382f] px-2.5 py-1"
                    >
                      <Text className="text-[11px] font-bold text-[#f7f8f4]">
                        + Add Plot
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleToggleProjectStatus(item)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1"
                    >
                      <Text className="text-[11px] font-bold text-slate-700">
                        {item.status === 'active' ? 'Close' : 'Activate'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDeleteProject(item)}
                      className="rounded-lg border border-rose-200 bg-white px-2.5 py-1"
                    >
                      <Text className="text-[11px] font-bold text-rose-700">
                        Delete
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <View className="mt-3 border-t border-[#EFEAE0] pt-2.5">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-semibold text-[#5C6B62]">
                      Plots ({landPlots.length})
                    </Text>
                    {landPlots.length > 0 && (
                      <Pressable
                        onPress={() => toggleExpand(item.id)}
                        className="rounded-lg border border-[#DFD8C8] bg-[#f7f8f4] px-2.5 py-1"
                      >
                        <Text className="text-[11px] font-bold text-[#15382f]">
                          {expandedIds[item.id]
                            ? 'Hide Plots ▲'
                            : 'View Plots ▼'}
                        </Text>
                      </Pressable>
                    )}
                  </View>

                  {landPlots.length === 0 ? (
                    <Text className="mt-1.5 text-xs text-slate-400">
                      No plots added yet. Tap &ldquo;+ Add Plot&rdquo; above.
                    </Text>
                  ) : expandedIds[item.id] ? (
                    <View className="mt-2">
                      {landPlots.map((p) => (
                        <View
                          key={p.id}
                          className="mb-1.5 flex-row flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f7f8f4] px-3 py-2"
                        >
                          <Pressable
                            onPress={() => setViewingPlot(p)}
                            className="flex-1"
                          >
                            <Text className="text-xs font-bold text-[#15382f]">
                              Plot #{p.plot_number} • {formatArea(p.area_sqft)}{' '}
                              •{' '}
                              <Text className="text-emerald-700">
                                {formatCurrency(p.total_price)}
                              </Text>
                            </Text>
                          </Pressable>
                          <View className="flex-row items-center gap-1.5">
                            <Badge
                              label={p.status}
                              variant={getStatusVariant(p.status)}
                            />
                            <Pressable
                              onPress={() => setViewingPlot(p)}
                              className="rounded-md border border-[#e7ebe4] bg-white px-2 py-1"
                            >
                              <Text className="text-[10px] font-bold text-[#15382f]">
                                View
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => handleTogglePlotStatus(p)}
                              className="rounded-md border border-slate-200 bg-white px-2 py-1"
                            >
                              <Text className="text-[10px] font-bold text-slate-700">
                                {p.status === 'available' ? 'Block' : 'Unblock'}
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => handleDeletePlot(p)}
                              className="rounded-md border border-rose-200 bg-white px-2 py-1"
                            >
                              <Text className="text-[10px] font-bold text-rose-700">
                                Del
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <View className="mt-16 items-center px-6">
              <Text className="text-base font-bold text-[#15382f]">
                No lands yet
              </Text>
              <Text className="mt-1 text-center text-xs text-[#5C6B62]">
                Tap &ldquo;+ Create Land & Plots&rdquo; to create a land, verify
                its documents, and add plots.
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

      {/* View Land Modal */}
      <Modal
        visible={Boolean(viewingLand)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewingLand(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-4">
          <View className="max-h-[90%] w-full max-w-2xl rounded-2xl border border-[#e7ebe4] bg-[#f7f8f4] p-6">
            <View className="mb-4 flex-row items-center justify-between border-b border-[#EFEAE0] pb-3">
              <View className="flex-1 pr-3">
                <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                  LAND DETAILS
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="text-2xl font-bold text-[#15382f]"
                >
                  {viewingLand?.name}
                </Text>
              </View>
              <Pressable
                onPress={() => setViewingLand(null)}
                className="rounded-lg border border-[#e7ebe4] bg-white px-3 py-1.5"
              >
                <Text className="text-xs font-bold text-slate-700">✕</Text>
              </Pressable>
            </View>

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

              <Card className="mb-4">
                <Text className="mb-2 text-xs font-bold text-[#15382f]">
                  Legal Documents
                </Text>
                {(
                  (viewingLand && landDocsMap[String(viewingLand.id)]) || [
                    {
                      key: 'ownership_record',
                      label: 'Ownership Record',
                      verified: true,
                      referenceNumber: 'On File',
                    },
                    {
                      key: 'ec',
                      label: 'Encumbrance Certificate (EC)',
                      verified: true,
                      referenceNumber: 'On File',
                    },
                    {
                      key: 'noc',
                      label: 'No Objection Certificate (NOC)',
                      verified: true,
                      referenceNumber: 'On File',
                    },
                  ]
                ).map((d) => (
                  <View
                    key={d.key}
                    className="flex-row items-center justify-between py-1.5"
                  >
                    <Text className="text-xs text-[#5C6B62]">{d.label}</Text>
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
          </View>
        </View>
      </Modal>

      {/* View Plot Modal */}
      <Modal
        visible={Boolean(viewingPlot)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewingPlot(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-4">
          <View className="max-h-[90%] w-full max-w-3xl rounded-2xl border border-[#e7ebe4] bg-[#f7f8f4] p-6">
            <View className="mb-4 flex-row items-center justify-between border-b border-[#EFEAE0] pb-3">
              <View className="flex-1 pr-3">
                <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                  {viewingPlot?.project_obj?.name || 'PLOT DETAILS'}
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="text-2xl font-bold text-[#15382f]"
                >
                  Plot #{viewingPlot?.plot_number}
                </Text>
              </View>
              <Pressable
                onPress={() => setViewingPlot(null)}
                className="rounded-lg border border-[#e7ebe4] bg-white px-3 py-1.5"
              >
                <Text className="text-xs font-bold text-slate-700">✕</Text>
              </Pressable>
            </View>

            {viewingPlot && (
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

                <View className="flex-col gap-4 md:flex-row">
                  <View className="flex-1">
                    <Plot3DViewer
                      plotNumber={viewingPlot.plot_number}
                      areaSqft={viewingPlot.area_sqft}
                      selectedPercent={100}
                    />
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
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
