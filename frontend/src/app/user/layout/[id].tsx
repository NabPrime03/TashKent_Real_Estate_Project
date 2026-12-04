import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { WebView } from 'react-native-webview';
import { EnrichedLayout, EnrichedPlot, ServerLandDocument } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useSyncData } from '@/hooks/useSyncData';
import { propertyService } from '@/services/propertyService';
import { PlotMapViewer } from '@/components/plot/PlotMapViewer';
import { BuyerRequestModal } from '@/components/buyer/BuyerRequestModal';
import { showAlert } from '@/utils/alert';
import { formatCurrency } from '@/utils/format';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

type StatusFilter = 'all' | 'available' | 'reserved' | 'sold';

function formatShortPrice(val: string | number): string {
  const n = Number(val || 0);
  if (!n) return '—';
  if (n >= 10000000) {
    return `₹${(n / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (n >= 100000) {
    return `₹${(n / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  }
  return formatCurrency(n);
}

function getStatusLabel(status: EnrichedPlot['status']): string {
  if (status === 'available') return 'AVAILABLE';
  if (status === 'reserved') return 'BOOKED';
  return 'SOLD';
}

function getBlockColors(plot: EnrichedPlot) {
  const total = plot.total_fraction_units || 0;
  const avail = plot.available_fraction_units || 0;
  const ratio =
    plot.status === 'sold' || plot.status === 'blocked' || total <= 0
      ? 0
      : Math.max(0, Math.min(1, avail / total));

  if (ratio <= 0) {
    return {
      container: 'bg-[#fee2e2]/95 border-[#ef4444]',
      text: 'text-[#991b1b]',
    };
  }
  if (ratio <= 0.25) {
    return {
      container: 'bg-[#ffedd5]/95 border-[#f97316]',
      text: 'text-[#9a3412]',
    };
  }
  if (ratio <= 0.5) {
    return {
      container: 'bg-[#fef3c7]/95 border-[#eab308]',
      text: 'text-[#854d0e]',
    };
  }
  if (ratio <= 0.75) {
    return {
      container: 'bg-[#ecfccb]/95 border-[#84cc16]',
      text: 'text-[#3f6212]',
    };
  }
  if (ratio < 1) {
    return {
      container: 'bg-[#dcfce7]/95 border-[#4ade80]',
      text: 'text-[#166534]',
    };
  }
  return {
    container: 'bg-[#d6e7d3]/95 border-[#22c55e]',
    text: 'text-[#15382f]',
  };
}

export default function LayoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [layout, setLayout] = useState<EnrichedLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [blockSearch, setBlockSearch] = useState('');
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Legal Documents Access Modal
  const [docsModalOpen, setDocsModalOpen] = useState(false);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsSubmitting, setDocsSubmitting] = useState(false);
  const [docsMode, setDocsMode] = useState<'incomplete' | 'form' | 'list'>('form');
  const [landDocs, setLandDocs] = useState<ServerLandDocument[]>([]);
  const [viewingDoc, setViewingDoc] = useState<ServerLandDocument | null>(null);
  const [docPurpose, setDocPurpose] = useState('');
  const [reqModalOpen, setReqModalOpen] = useState(false);

  const loadLayout = useCallback(async () => {
    if (!id) return;
    try {
      const data = await propertyService.getEnrichedLayoutById(id);
      setLayout(data);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useSyncData(loadLayout, { intervalMs: 30_000, enabled: Boolean(id) });

  const counts = useMemo(() => {
    const plots = layout?.plots || [];
    const available = plots.filter((p) => p.status === 'available').length;
    const booked = plots.filter((p) => p.status === 'reserved').length;
    const sold = plots.filter(
      (p) => p.status === 'sold' || p.status === 'blocked'
    ).length;
    const prices = plots
      .map((p) => Number(p.total_price || 0))
      .filter((n) => n > 0);
    const minPrice = prices.length ? Math.min(...prices) : 0;
    const maxPrice = prices.length ? Math.max(...prices) : 0;
    return { total: plots.length, available, booked, sold, minPrice, maxPrice };
  }, [layout]);

  const visibleBlocks = useMemo(() => {
    const plots = layout?.plots || [];
    const q = blockSearch.trim().toLowerCase();
    return plots.filter((p) => {
      if (q && !p.plot_number.toLowerCase().includes(q)) return false;
      if (statusFilter === 'all') return true;
      if (statusFilter === 'sold') {
        return p.status === 'sold' || p.status === 'blocked';
      }
      return p.status === statusFilter;
    });
  }, [layout, statusFilter, blockSearch]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4]">
        <ActivityIndicator size="large" color="#15382f" />
      </View>
    );
  }

  if (!layout) {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4] p-6">
        <Text className="text-base font-bold text-[#15382f]">
          Layout not found
        </Text>
        <Pressable
          onPress={() => router.push('/user/layouts')}
          className="mt-4 rounded-full border border-[#DFD8C8] bg-white px-4 py-2"
        >
          <Text className="text-xs font-bold text-[#15382f]">
            ← All layouts
          </Text>
        </Pressable>
      </View>
    );
  }

  const address = layout.project_obj?.location || 'Address on file';
  const layoutBgUri = layout.layout_image || layout.cover_image || null;
  const projectId = layout.project_obj?.id ?? layout.project;

  const accountFullName = user
    ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
    : '';
  const accountPhone = (user?.phone || '').trim();
  const accountEmail = (user?.email || '').trim();
  const missingAccountFields = [
    !accountFullName ? 'Full Name' : '',
    !accountPhone ? 'Phone Number' : '',
    !accountEmail ? 'Email' : '',
  ].filter(Boolean);

  const handleOpenLegalDocs = async () => {
    if (!user) {
      showAlert('Sign In Required', 'Please sign in to inspect legal documents.');
      router.push('/auth/login');
      return;
    }
    setDocsModalOpen(true);
    setDocsLoading(true);
    try {
      const res = await propertyService.checkLandDocAccess(projectId);
      if (res.has_access) {
        setLandDocs(res.documents || []);
        setDocsMode('list');
      } else if (missingAccountFields.length > 0) {
        setDocsMode('incomplete');
      } else {
        setDocsMode('form');
      }
    } catch (err: any) {
      showAlert('Unable to Load', err?.message || 'Could not check document access.');
      setDocsModalOpen(false);
    } finally {
      setDocsLoading(false);
    }
  };

  const handleSubmitDocRequest = async () => {
    setDocsSubmitting(true);
    try {
      const res = await propertyService.requestLandDocAccess(projectId, {
        full_name: accountFullName,
        phone: accountPhone,
        email: accountEmail,
        city: user?.city || '',
        purpose: docPurpose.trim(),
      });
      setLandDocs(res.documents || []);
      setDocsMode('list');
    } catch (err: any) {
      showAlert('Request Failed', err?.message || 'Could not submit document request.');
    } finally {
      setDocsSubmitting(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-[#f7f8f4]"
      contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
    >
      <View className="mx-auto w-full max-w-6xl gap-5">
        {/* Emerald Hero Header */}
        <View className="rounded-2xl bg-[#15382f] p-5">
          <View className="flex-row flex-wrap items-center gap-2">
            <Pressable
              onPress={() => router.push('/user/layouts')}
              className="rounded-full border border-white/25 px-3 py-1"
            >
              <Text className="text-xs font-semibold text-white">
                ← All layouts
              </Text>
            </Pressable>
            <View className="rounded-full bg-white/10 px-2.5 py-1">
              <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#c6ad78]">
                {(layout.project_obj?.name || 'VERIFIED LAND').toUpperCase()} • 📍{' '}
                {address}
              </Text>
            </View>
            <View className="ml-auto flex-row flex-wrap items-center gap-2">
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
                className="rounded-xl border border-white/25 bg-white/10 px-4 py-2"
              >
                <Text className="text-xs font-bold text-white">
                  💬 Request / Contact Admin
                </Text>
              </Pressable>
              <Pressable
                onPress={handleOpenLegalDocs}
                className="rounded-xl bg-[#c6ad78] px-4 py-2"
              >
                <Text className="text-xs font-extrabold text-[#15382f]">
                  🛡️ Legal Documents ↗
                </Text>
              </Pressable>
            </View>
          </View>

          <Text
            style={SERIF_STYLE}
            className="mt-2.5 text-3xl font-medium text-white md:text-4xl"
          >
            {layout.name}
          </Text>
          <Text className="mt-1 text-xs text-[#c4d0c9]">
            Review the masterplan drawing and site location, then tap any plot
            block below to open its details.
          </Text>
        </View>

        {/* Top Row: 01. Masterplan Drawing | 02. Site Location */}
        <View className="flex-col items-stretch gap-4 lg:flex-row">
          {/* Card 1: Masterplan Drawing */}
          <View className="flex-1 justify-between gap-3 rounded-2xl border border-[#dce3da] bg-white p-4 shadow-sm">
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-2">
                <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#8c6d46]">
                  01 • MASTERPLAN DRAWING
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="text-lg font-semibold text-[#15382f]"
                  numberOfLines={1}
                >
                  {layout.name}
                </Text>
              </View>
              {layoutBgUri && (
                <Pressable
                  onPress={() => setLightboxOpen(true)}
                  className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-1"
                >
                  <Text className="text-[11px] font-bold text-[#15382f]">
                    Expand ↗
                  </Text>
                </Pressable>
              )}
            </View>

            <Pressable
              onPress={() => layoutBgUri && setLightboxOpen(true)}
              className="relative min-h-[210px] flex-1 overflow-hidden rounded-xl border border-[#dce3da] bg-[#dce6d7]"
            >
              {layoutBgUri ? (
                <Image
                  source={{ uri: layoutBgUri }}
                  className="h-full w-full"
                  resizeMode="cover"
                />
              ) : (
                <View className="flex-1 items-center justify-center">
                  <Text className="text-xs text-[#5c6b62]">
                    Masterplan Preview
                  </Text>
                </View>
              )}
              {layoutBgUri && (
                <View className="absolute bottom-2.5 right-2.5 rounded-lg bg-black/75 px-2.5 py-1">
                  <Text className="text-[10px] font-bold text-white">
                    🔍 View Drawing
                  </Text>
                </View>
              )}
            </Pressable>
          </View>

          {/* Card 2: Site Location (Leaflet Map + Maximise + Open in Google Maps) */}
          <View className="flex-1">
            <PlotMapViewer
              latitude={layout.project_obj?.latitude ?? null}
              longitude={layout.project_obj?.longitude ?? null}
              addressLabel={address}
              height={210}
            />
          </View>
        </View>

        {/* Bottom Row: Interactive Plot Block Map + Layout Snapshot Beside It */}
        <View className="flex-col items-start gap-5 lg:flex-row">
          {/* Left: Interactive Plot Block Map */}
          <View className="w-full flex-1 gap-4 rounded-2xl border border-[#dce3da] bg-white p-5 shadow-sm">
            <View className="flex-row flex-wrap items-center justify-between gap-3">
              <View>
                <Text className="text-sm font-bold text-[#15382f]">
                  Interactive Plot Block Map
                </Text>
                <Text className="text-xs text-[#6B7B70]">
                  Tap any plot number below to open its details directly
                </Text>
              </View>

              <View className="flex-row flex-wrap items-center gap-2">
                <TextInput
                  placeholder="Jump to plot #..."
                  placeholderTextColor="#8B968E"
                  value={blockSearch}
                  onChangeText={setBlockSearch}
                  className="w-40 rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-1.5 text-xs text-[#15382f]"
                />

                {/* Status Filter Pills */}
                <View className="flex-row flex-wrap gap-1.5">
                  <Pressable
                    onPress={() => setStatusFilter('all')}
                    className={`rounded-full border px-2.5 py-1 ${
                      statusFilter === 'all'
                        ? 'border-[#15382f] bg-[#15382f]'
                        : 'border-[#dce3da] bg-[#f7f8f4]'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        statusFilter === 'all' ? 'text-white' : 'text-[#52645c]'
                      }`}
                    >
                      All ({counts.total})
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setStatusFilter('available')}
                    className={`rounded-full border px-2.5 py-1 ${
                      statusFilter === 'available'
                        ? 'border-[#2d6a4f] bg-[#2d6a4f]'
                        : 'border-[#b5cfb0] bg-[#eaf0e8]'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        statusFilter === 'available'
                          ? 'text-white'
                          : 'text-[#2d6a4f]'
                      }`}
                    >
                      Available ({counts.available})
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setStatusFilter('reserved')}
                    className={`rounded-full border px-2.5 py-1 ${
                      statusFilter === 'reserved'
                        ? 'border-[#9a6521] bg-[#9a6521]'
                        : 'border-[#e2c28d] bg-[#fdf3e3]'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        statusFilter === 'reserved'
                          ? 'text-white'
                          : 'text-[#9a6521]'
                      }`}
                    >
                      Booked ({counts.booked})
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setStatusFilter('sold')}
                    className={`rounded-full border px-2.5 py-1 ${
                      statusFilter === 'sold'
                        ? 'border-slate-600 bg-slate-600'
                        : 'border-slate-300 bg-slate-100'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        statusFilter === 'sold'
                          ? 'text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      Sold ({counts.sold})
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Layout BG Backdrop + Color-Coded Plot Blocks */}
            <View className="relative overflow-hidden rounded-2xl border border-[#dce3da] bg-[#e9efe4] p-4">
              {layoutBgUri ? (
                <>
                  <Image
                    source={{ uri: layoutBgUri }}
                    className="absolute inset-0 h-full w-full opacity-30"
                    resizeMode="cover"
                  />
                  <View className="pointer-events-none absolute inset-0 bg-[#eef2ea]/60" />
                </>
              ) : null}

              <View className="relative z-10 mb-3 flex-row items-center justify-between">
                <View className="rounded border border-[#dce3da] bg-white/90 px-2 py-0.5">
                  <Text className="text-[10px] font-bold uppercase tracking-wider text-[#5c6b62]">
                    Main Approach Road ↓
                  </Text>
                </View>
                <View className="rounded border border-[#dce3da] bg-white/90 px-2 py-0.5">
                  <Text className="text-[10px] font-bold uppercase tracking-wider text-[#5c6b62]">
                    N ↑
                  </Text>
                </View>
              </View>

              {visibleBlocks.length === 0 ? (
                <View className="relative z-10 items-center py-10">
                  <Text className="text-xs font-semibold text-[#5c6b62]">
                    No plots match this filter.
                  </Text>
                </View>
              ) : (
                <View className="relative z-10 -mx-1.5 flex-row flex-wrap">
                  {visibleBlocks.map((p) => {
                    const colors = getBlockColors(p);
                    const tourCount = p.tour_photos?.length || 0;
                    const totalUnits = p.total_fraction_units || 0;
                    const availUnits = p.available_fraction_units || 0;
                    const availArea =
                      p.available_area_sqft !== undefined
                        ? Number(p.available_area_sqft)
                        : totalUnits > 0
                          ? (Number(p.area_sqft || 0) * availUnits) / totalUnits
                          : 0;
                    return (
                      <View
                        key={p.id}
                        className="mb-3 w-1/2 px-1.5 sm:w-1/3 md:w-1/4"
                      >
                        <Pressable
                          onPress={() => router.push(`/user/plot/${p.id}`)}
                          className={`min-h-[104px] justify-between rounded-xl border-2 p-3 active:opacity-85 ${colors.container}`}
                        >
                          <View className="flex-row items-center justify-between gap-1">
                            <Text
                              className={`text-sm font-extrabold ${colors.text}`}
                              numberOfLines={1}
                            >
                              {p.plot_number}
                            </Text>
                            {tourCount > 0 && (
                              <View className="rounded bg-white/85 px-1.5 py-0.5">
                                <Text className="text-[9px] font-bold text-[#15382f]">
                                  360°
                                </Text>
                              </View>
                            )}
                          </View>

                          <View className="my-1 flex-row items-center justify-between gap-1">
                            <Text
                              className={`text-[10px] font-bold tracking-wider opacity-85 ${colors.text}`}
                            >
                              {getStatusLabel(p.status)}
                            </Text>
                            <Text
                              className={`text-[10px] font-bold ${colors.text}`}
                            >
                              {availUnits}/{totalUnits} units
                            </Text>
                          </View>

                          <View className="flex-row items-center justify-between border-t border-black/10 pt-1">
                            <Text
                              className={`text-[10px] font-semibold opacity-90 ${colors.text}`}
                            >
                              {Math.round(availArea).toLocaleString('en-IN')}{' '}
                              sf avail
                            </Text>
                            <Text
                              className={`text-[10px] font-bold ${colors.text}`}
                            >
                              {formatShortPrice(p.available_price ?? p.total_price)}
                            </Text>
                          </View>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>

          {/* Right: Layout Snapshot (Beside Interactive Block Map) */}
          <View className="w-full gap-3.5 rounded-2xl border border-[#dce3da] bg-white p-5 shadow-sm lg:w-[320px]">
            <View className="flex-row items-center justify-between">
              <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#8c6d46]">
                LAYOUT SNAPSHOT
              </Text>
              <View className="rounded bg-[#eaf0e8] px-2 py-0.5">
                <Text className="text-[10px] font-bold text-[#2d6a4f]">
                  Docs Verified ✓
                </Text>
              </View>
            </View>

            <View className="flex-row items-baseline gap-2">
              <Text
                style={SERIF_STYLE}
                className="text-4xl font-bold text-[#15382f]"
              >
                {counts.total}
              </Text>
              <Text className="text-xs font-semibold text-[#5c6b62]">
                Total plots in layout
              </Text>
            </View>

            <View className="flex-row gap-2">
              <View className="flex-1 items-center rounded-xl bg-[#eaf0e8] p-2">
                <Text className="text-base font-extrabold text-[#2d6a4f]">
                  {counts.available}
                </Text>
                <Text className="text-[10px] font-semibold text-[#2d6a4f]">
                  Available
                </Text>
              </View>
              <View className="flex-1 items-center rounded-xl bg-[#fdf3e3] p-2">
                <Text className="text-base font-extrabold text-[#9a6521]">
                  {counts.booked}
                </Text>
                <Text className="text-[10px] font-semibold text-[#9a6521]">
                  Booked
                </Text>
              </View>
              <View className="flex-1 items-center rounded-xl bg-slate-100 p-2">
                <Text className="text-base font-extrabold text-slate-600">
                  {counts.sold}
                </Text>
                <Text className="text-[10px] font-semibold text-slate-600">
                  Sold
                </Text>
              </View>
            </View>

            <View className="gap-2 border-t border-[#edf0eb] pt-2.5">
              <View className="flex-row justify-between">
                <Text className="text-xs text-[#5c6b62]">Price range</Text>
                <Text className="text-xs font-bold text-[#15382f]">
                  {counts.minPrice
                    ? counts.minPrice === counts.maxPrice
                      ? formatShortPrice(counts.minPrice)
                      : `${formatShortPrice(counts.minPrice)} – ${formatShortPrice(counts.maxPrice)}`
                    : 'On request'}
                </Text>
              </View>
              <View className="flex-row justify-between gap-2">
                <Text className="text-xs text-[#5c6b62]">Location</Text>
                <Text
                  className="flex-1 text-right text-xs font-bold text-[#15382f]"
                  numberOfLines={2}
                >
                  📍 {address}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Masterplan Fullscreen Modal */}
      <Modal
        visible={lightboxOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxOpen(false)}
      >
        <Pressable
          onPress={() => setLightboxOpen(false)}
          className="flex-1 items-center justify-center bg-black/80 p-5"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-2xl bg-white"
          >
            <View className="flex-row items-center justify-between border-b border-[#e8ece6] px-4 py-3">
              <Text className="text-sm font-bold text-[#15382f]">
                {layout.name} — Masterplan Drawing
              </Text>
              <Pressable
                onPress={() => setLightboxOpen(false)}
                className="rounded-lg bg-[#f7f8f4] px-3 py-1"
              >
                <Text className="text-xs font-bold text-[#15382f]">
                  Close ✕
                </Text>
              </Pressable>
            </View>
            {layoutBgUri && (
              <Image
                source={{ uri: layoutBgUri }}
                className="h-[70vh] w-full bg-[#f7f8f4]"
                resizeMode="contain"
              />
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Legal Documents Access & Viewer Modal */}
      <Modal
        visible={docsModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDocsModalOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/65 p-4">
          <View className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#dce3da] bg-white">
            <View className="flex-row items-center justify-between bg-[#15382f] px-5 py-4">
              <View>
                <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#c6ad78]">
                  VERIFIED LAND RECORDS
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="text-xl font-semibold text-white"
                >
                  {layout.project_obj?.name || layout.name} — Legal Documents
                </Text>
              </View>
              <Pressable
                onPress={() => setDocsModalOpen(false)}
                className="rounded-lg bg-white/15 px-3 py-1.5"
              >
                <Text className="text-xs font-bold text-white">✕ Close</Text>
              </Pressable>
            </View>

            <View className="p-5">
              {docsLoading ? (
                <View className="items-center py-8">
                  <ActivityIndicator size="large" color="#15382f" />
                </View>
              ) : docsMode === 'incomplete' ? (
                <View className="gap-3">
                  <View className="rounded-xl border border-amber-300 bg-amber-50 p-4">
                    <Text className="text-sm font-bold text-amber-900">
                      Complete Your Account First
                    </Text>
                    <Text className="mt-1 text-xs leading-5 text-amber-800">
                      Before viewing legal documents, please update your account
                      details: {missingAccountFields.join(' • ')}.
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      setDocsModalOpen(false);
                      router.push('/user/account');
                    }}
                    className="items-center rounded-xl bg-[#15382f] py-3"
                  >
                    <Text className="text-sm font-bold text-white">
                      Update Account Details →
                    </Text>
                  </Pressable>
                </View>
              ) : docsMode === 'form' ? (
                <View className="gap-3.5">
                  <Text className="text-xs leading-5 text-[#5C6B62]">
                    Confirm your account details below to log your document
                    inspection request for this land. You only need to do this
                    once per land.
                  </Text>

                  <View className="gap-2 rounded-xl border border-[#dce3da] bg-[#f7f8f4] p-3.5">
                    <View className="flex-row justify-between">
                      <Text className="text-xs text-[#5C6B62]">Full Name</Text>
                      <Text className="text-xs font-bold text-[#15382f]">
                        {accountFullName}
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-xs text-[#5C6B62]">Phone</Text>
                      <Text className="text-xs font-bold text-[#15382f]">
                        {accountPhone}
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-xs text-[#5C6B62]">Email</Text>
                      <Text className="text-xs font-bold text-[#15382f]">
                        {accountEmail}
                      </Text>
                    </View>
                    {!!user?.city && (
                      <View className="flex-row justify-between">
                        <Text className="text-xs text-[#5C6B62]">City</Text>
                        <Text className="text-xs font-bold text-[#15382f]">
                          {user.city}
                        </Text>
                      </View>
                    )}
                  </View>

                  <View>
                    <Text className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#5C6B62]">
                      Inquiry Purpose (Optional)
                    </Text>
                    <TextInput
                      value={docPurpose}
                      onChangeText={setDocPurpose}
                      placeholder="e.g., Title deed check, EMI inquiry, site visit"
                      placeholderTextColor="#8B968E"
                      className="rounded-xl border border-[#dce3da] bg-white px-3.5 py-2.5 text-xs text-[#15382f]"
                    />
                  </View>

                  <Pressable
                    disabled={docsSubmitting}
                    onPress={handleSubmitDocRequest}
                    className="items-center rounded-xl bg-[#15382f] py-3"
                  >
                    <Text className="text-sm font-bold text-white">
                      {docsSubmitting
                        ? 'Submitting Request...'
                        : 'Submit & View Documents →'}
                    </Text>
                  </Pressable>
                </View>
              ) : landDocs.length === 0 ? (
                <Text className="py-6 text-center text-xs text-[#5C6B62]">
                  No legal documents uploaded for this land yet.
                </Text>
              ) : (
                <View className="divide-y divide-[#f0ece1]">
                  {landDocs.map((doc) => (
                    <View
                      key={doc.id}
                      className="flex-row items-center justify-between gap-3 py-3"
                    >
                      <View className="flex-1">
                        <Text className="text-sm font-bold text-[#15382f]">
                          📄 {doc.label}
                        </Text>
                        <Text className="mt-0.5 text-xs text-[#5C6B62]">
                          Ref #: {doc.reference_number || 'On file'}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => setViewingDoc(doc)}
                        className="rounded-lg bg-[#15382f] px-3.5 py-2"
                      >
                        <Text className="text-xs font-bold text-white">
                          View Doc
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Document Viewer Overlay Card */}
      <Modal
        visible={Boolean(viewingDoc)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewingDoc(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/70 p-4">
          <View className="h-[85%] w-full max-w-4xl overflow-hidden rounded-2xl border border-[#dce3da] bg-white">
            <View className="flex-row items-center justify-between gap-3 bg-[#15382f] px-5 py-3.5">
              <View className="flex-1">
                <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
                  DOCUMENT PREVIEW
                </Text>
                <Text
                  numberOfLines={1}
                  className="text-sm font-bold text-white"
                >
                  {viewingDoc?.label}
                  {viewingDoc?.reference_number
                    ? ` • Ref #${viewingDoc.reference_number}`
                    : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => setViewingDoc(null)}
                className="rounded-lg bg-[#c6ad78] px-3 py-1.5"
              >
                <Text className="text-xs font-bold text-[#15382f]">
                  ✕ Close
                </Text>
              </Pressable>
            </View>

            <View className="flex-1 bg-[#f7f8f4]">
              {viewingDoc &&
                (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(viewingDoc.file) ? (
                  <Image
                    source={{ uri: viewingDoc.file }}
                    className="h-full w-full"
                    resizeMode="contain"
                  />
                ) : Platform.OS === 'web' ? (
                  <iframe
                    src={`${viewingDoc.file}#toolbar=0&navpanes=0&scrollbar=1`}
                    title={viewingDoc.label}
                    style={{ width: '100%', height: '100%', border: 'none' }}
                  />
                ) : (
                  <WebView
                    source={{ uri: viewingDoc.file }}
                    style={{ flex: 1 }}
                  />
                ))}
            </View>
          </View>
        </View>
      </Modal>
      <BuyerRequestModal
        visible={reqModalOpen}
        onClose={() => setReqModalOpen(false)}
        defaultProjectId={projectId}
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
