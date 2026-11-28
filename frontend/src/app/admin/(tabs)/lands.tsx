import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { propertyService } from '@/services/propertyService';
import { adminService } from '@/services/adminService';
import { EnrichedPlot, Project } from '@/types';
import { showAlert } from '@/utils/alert';
import { formatArea, formatCurrency } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';

export default function AdminLandsScreen() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [plots, setPlots] = useState<EnrichedPlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [projData, plotData] = await Promise.all([
        propertyService.getProjects(),
        propertyService.getEnrichedPlots(),
      ]);
      setProjects(projData);
      setPlots(plotData);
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

  return (
    <View className="flex-1 bg-[#F8F8F5]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#047857" />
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
                <Text className="text-2xl font-extrabold text-slate-900">
                  Lands & Plots
                </Text>
                <Text className="mt-0.5 text-xs text-slate-500">
                  {projects.length} lands • {plots.length} plots
                </Text>
              </View>
              <Button
                title="+ New Land"
                onPress={() => router.push('/admin/create-land')}
                className="px-4 py-2"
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
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-2">
                    <Text className="text-base font-bold text-slate-900">
                      {item.name}
                    </Text>
                    <Text className="mt-0.5 text-xs text-slate-500">
                      {item.location || 'No address'}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <Badge label={item.status} variant={getStatusVariant(item.status)} />
                    <Pressable
                      onPress={() => handleToggleProjectStatus(item)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1"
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

                <View className="mt-3 border-t border-slate-100 pt-2.5">
                  <Text className="mb-1.5 text-xs font-semibold text-slate-600">
                    Plots ({landPlots.length})
                  </Text>
                  {landPlots.length === 0 ? (
                    <Text className="text-xs text-slate-400">No plots added yet.</Text>
                  ) : (
                    landPlots.map((p) => (
                      <View
                        key={p.id}
                        className="mb-1.5 flex-row flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2"
                      >
                        <Text className="text-xs font-bold text-slate-800">
                          Plot #{p.plot_number} • {formatArea(p.area_sqft)} •{' '}
                          <Text className="text-emerald-700">
                            {formatCurrency(p.total_price)}
                          </Text>
                        </Text>
                        <View className="flex-row items-center gap-1.5">
                          <Badge label={p.status} variant={getStatusVariant(p.status)} />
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
                    ))
                  )}
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <View className="mt-16 items-center px-6">
              <Text className="text-base font-bold text-slate-700">No lands yet</Text>
              <Text className="mt-1 text-center text-xs text-slate-500">
                Tap &ldquo;+ New Land&rdquo; to create a land, verify its documents, and add plots.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}
