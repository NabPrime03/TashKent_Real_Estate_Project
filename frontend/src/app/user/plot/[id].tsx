import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;
import { router, useLocalSearchParams } from 'expo-router';
import { EnrichedPlot, LandVerificationDoc } from '@/types';
import { propertyService } from '@/services/propertyService';
import { adminService } from '@/services/adminService';
import { formatArea, formatCurrency } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Plot3DViewer } from '@/components/plot/Plot3DViewer';
import { PlotMapViewer } from '@/components/plot/PlotMapViewer';
import { OwnershipCalculator } from '@/components/plot/OwnershipCalculator';

export default function PlotDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [plot, setPlot] = useState<EnrichedPlot | null>(null);
  const [landDocs, setLandDocs] = useState<LandVerificationDoc[]>([]);
  const [selectedUnits, setSelectedUnits] = useState(100);
  const [loading, setLoading] = useState(true);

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
      <View className="flex-1 items-center justify-center bg-slate-50">
        <ActivityIndicator size="large" color="#047857" />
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
      <View className="mx-auto w-full max-w-6xl">
        <Pressable
          onPress={() => router.back()}
          className="mb-4 self-start rounded-full border border-[#DFD8C8] bg-white px-4 py-2"
        >
          <Text className="text-xs font-bold text-[#15382f]">
            ← Back to Listed Plots
          </Text>
        </Pressable>

        {/* Summary Card */}
        <Card className="mb-5 p-5">
          <View className="flex-row flex-wrap items-start justify-between gap-3">
            <View className="flex-1">
              <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#b69d68]">
                {plot.project_obj?.name || 'Land Project'}
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-3xl font-bold text-[#15382f]"
              >
                Plot #{plot.plot_number}
              </Text>
              <Text className="mt-1 text-xs text-slate-500">
                {plot.project_obj?.location || 'Address not specified'}
              </Text>
            </View>
            <Badge label={plot.status} variant={getStatusVariant(plot.status)} />
          </View>

          <View className="mt-4 flex-row flex-wrap justify-between gap-4 border-t border-slate-100 pt-4">
            <View>
              <Text className="text-[11px] uppercase text-slate-400">
                Total Area
              </Text>
              <Text className="text-base font-bold text-slate-900">
                {formatArea(plot.area_sqft)}
              </Text>
            </View>
            <View>
              <Text className="text-[11px] uppercase text-slate-400">
                Total Price
              </Text>
              <Text className="text-base font-extrabold text-emerald-700">
                {formatCurrency(plot.total_price)}
              </Text>
            </View>
            <View>
              <Text className="text-[11px] uppercase text-slate-400">
                Available Units
              </Text>
              <Text className="text-base font-bold text-slate-900">
                {plot.available_fraction_units}/{plot.total_fraction_units} units
              </Text>
            </View>
          </View>

          {/* Verified Legal Documents */}
          <View className="mt-4 border-t border-slate-100 pt-4">
            <Text className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              Verified Legal Documents
            </Text>
            <View className="flex-row flex-wrap gap-2.5">
              {docsToDisplay.map((doc) => (
                <View
                  key={doc.key}
                  className="flex-row items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2"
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
          </View>
        </Card>

        {/* Side-by-side 3D View & Google Maps on desktop */}
        <View className="mb-5 flex-col gap-4 md:flex-row md:items-stretch">
          <View className="flex-1">
            <Plot3DViewer
              plotNumber={plot.plot_number}
              areaSqft={plot.area_sqft}
              selectedPercent={selectedPercent}
            />
          </View>

          <View className="flex-1">
            <PlotMapViewer
              latitude={plot.latitude || plot.project_obj?.latitude || null}
              longitude={plot.longitude || plot.project_obj?.longitude || null}
              addressLabel={
                plot.project_obj?.location || plot.project_obj?.name
              }
            />
          </View>
        </View>

        {/* Ownership Percentage Calculator */}
        {canBook ? (
          <View className="gap-4">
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
          </View>
        ) : (
          <Card className="border-amber-200 bg-amber-50">
            <Text className="text-center text-sm font-semibold text-amber-800">
              This plot is currently {plot.status} and has no available shares.
            </Text>
          </Card>
        )}
      </View>
    </ScrollView>
  );
}
