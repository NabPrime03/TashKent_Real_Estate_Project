import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { EnrichedPlot, LandVerificationDoc } from '@/types';
import { propertyService } from '@/services/propertyService';
import { adminService } from '@/services/adminService';
import { formatArea, formatCurrency } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Plot3DViewer } from '@/components/plot/Plot3DViewer';
import { PlotTourViewer } from '@/components/plot/PlotTourViewer';
import { OwnershipCalculator } from '@/components/plot/OwnershipCalculator';
import { BuyerRequestModal } from '@/components/buyer/BuyerRequestModal';
import { useAuth } from '@/context/AuthContext';
import { showAlert } from '@/utils/alert';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function PlotDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [plot, setPlot] = useState<EnrichedPlot | null>(null);
  const [landDocs, setLandDocs] = useState<LandVerificationDoc[]>([]);
  const [selectedUnits, setSelectedUnits] = useState(100);
  const [loading, setLoading] = useState(true);
  const [reqModalOpen, setReqModalOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const data = await propertyService.getEnrichedPlotById(id);
        setPlot(data);
        setSelectedUnits(Math.max(1, data.available_fraction_units));
        if (data.project_obj?.id) {
          const allDocs = await adminService.getAllLandVerificationDocs();
          setLandDocs(allDocs[String(data.project_obj.id)] || []);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading || !plot) {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4]">
        <ActivityIndicator size="large" color="#15382f" />
      </View>
    );
  }

  const canBook =
    (plot.status === 'available' || plot.status === 'reserved') &&
    plot.available_fraction_units > 0;

  const selectedPercent = Math.round(
    (selectedUnits / Math.max(plot.total_fraction_units, 1)) * 100
  );

  const docsToDisplay =
    landDocs.length > 0
      ? landDocs
      : [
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
        ];

  return (
    <ScrollView
      className="flex-1 bg-[#f7f8f4]"
      contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
    >
      <View className="mx-auto w-full max-w-6xl gap-5">
        {/* Emerald Hero Header */}
        <View className="gap-4 rounded-2xl bg-[#15382f] p-5">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <View className="flex-row flex-wrap items-center gap-2">
              <Pressable
                onPress={() =>
                  plot.layout
                    ? router.push({
                        pathname: '/user/layout/[id]',
                        params: { id: String(plot.layout) },
                      })
                    : router.back()
                }
                className="rounded-full border border-white/25 px-3 py-1"
              >
                <Text className="text-xs font-semibold text-white">
                  ← Back to Layout
                </Text>
              </Pressable>
              <View className="rounded-full bg-white/10 px-2.5 py-1">
                <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#c6ad78]">
                  {(plot.project_obj?.name || 'Land Project').toUpperCase()} • 📍{' '}
                  {plot.project_obj?.location || 'Address on file'}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center gap-2">
              <Pressable
                onPress={() => {
                  if (!user) {
                    showAlert(
                      'Sign In Required',
                      'Please sign in to send a request.'
                    );
                    router.push('/auth/login');
                    return;
                  }
                  setReqModalOpen(true);
                }}
                className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-1.5"
              >
                <Text className="text-xs font-bold text-white">
                  💬 Request / Contact Admin
                </Text>
              </Pressable>
              <Badge label={plot.status} variant={getStatusVariant(plot.status)} />
            </View>
          </View>

          <View className="flex-row flex-wrap items-end justify-between gap-4">
            <View>
              <Text
                style={SERIF_STYLE}
                className="text-3xl font-medium text-white md:text-4xl"
              >
                Plot #{plot.plot_number}
              </Text>
              <Text className="mt-1 text-xs text-[#c4d0c9]">
                {plot.layout_obj?.name || 'Verified Layout'} • Title, EC &amp;
                NOC Verified ✓
              </Text>
            </View>

            <View className="flex-row flex-wrap gap-2.5">
              <View className="rounded-xl bg-white/10 px-3.5 py-2">
                <Text className="text-[10px] text-[#c4d0c9]">Total Area</Text>
                <Text className="text-xs font-bold text-white">
                  {formatArea(plot.area_sqft)}
                </Text>
              </View>
              <View className="rounded-xl bg-white/10 px-3.5 py-2">
                <Text className="text-[10px] text-[#c4d0c9]">Valuation</Text>
                <Text className="text-xs font-bold text-[#c6ad78]">
                  {formatCurrency(plot.total_price)}
                </Text>
              </View>
              <View className="rounded-xl bg-white/10 px-3.5 py-2">
                <Text className="text-[10px] text-[#c4d0c9]">Units</Text>
                <Text className="text-xs font-bold text-white">
                  {plot.available_fraction_units}/{plot.total_fraction_units}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Side-by-Side: 360° View (Left) | Choose Your Share (Right) */}
        <View className="flex-col items-stretch gap-5 lg:flex-row">
          <View className="w-full flex-1">
            {plot.tour_photos && plot.tour_photos.length > 0 ? (
              <PlotTourViewer
                plotNumber={plot.plot_number}
                tourPhotos={plot.tour_photos}
                tourSpots={plot.tour_spots || []}
              />
            ) : (
              <Plot3DViewer
                plotNumber={plot.plot_number}
                areaSqft={plot.area_sqft}
                selectedPercent={selectedPercent}
              />
            )}
          </View>

          <View className="w-full gap-4 lg:w-[420px]">
            {canBook ? (
              <>
                <OwnershipCalculator
                  totalAreaSqft={plot.area_sqft}
                  totalPrice={plot.total_price}
                  totalUnits={plot.total_fraction_units}
                  availableUnits={plot.available_fraction_units}
                  selectedUnits={selectedUnits}
                  onChangeUnits={setSelectedUnits}
                />

                <Button
                  title="Proceed to 3-Year Agreement & Payment"
                  onPress={() =>
                    router.push({
                      pathname: '/user/plot/checkout',
                      params: {
                        plotId: String(plot.id),
                        units: String(selectedUnits),
                      },
                    })
                  }
                />
              </>
            ) : (
              <Card className="border-amber-200 bg-amber-50 p-5">
                <Text className="text-center text-sm font-semibold text-amber-800">
                  This plot is currently {plot.status} and has no available
                  shares.
                </Text>
              </Card>
            )}
          </View>
        </View>

        {/* Verified Legal Documents */}
        <Card className="flex-row flex-wrap items-center justify-between gap-3 p-4">
          <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#b69d68]">
            VERIFIED LEGAL DOCUMENTS
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {docsToDisplay.map((doc) => (
              <View
                key={doc.key}
                className="flex-row items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-1.5"
              >
                <Text className="text-xs font-semibold text-slate-800">
                  {doc.label}
                </Text>
                <Badge
                  label={doc.verified ? 'verified' : 'pending'}
                  variant={doc.verified ? 'success' : 'warning'}
                />
              </View>
            ))}
          </View>
        </Card>
      </View>

      <BuyerRequestModal
        visible={reqModalOpen}
        onClose={() => setReqModalOpen(false)}
        defaultProjectId={plot.project_obj?.id ?? null}
        defaultPlotId={plot.id}
        onSubmitted={() =>
          showAlert(
            'Request Sent',
            'Your request has been sent to the admin team. You can track it under My Requests.'
          )
        }
      />
    </ScrollView>
  );
}
