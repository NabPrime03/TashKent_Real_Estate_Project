import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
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
import { EnrichedLayout, ServerLandDocument } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { useSyncData } from '@/hooks/useSyncData';
import { propertyService } from '@/services/propertyService';
import { PlotMapViewer } from '@/components/plot/PlotMapViewer';
import { InteractiveLayoutPlotsView } from '@/components/common/InteractiveLayoutPlotsView';
import { BuyerRequestModal } from '@/components/buyer/BuyerRequestModal';
import { showAlert } from '@/utils/alert';
import { formatCurrency } from '@/utils/format';

import { SERIF_STYLE } from '@/constants/theme';

function formatShortPrice(val: string | number): string {
  const n = Number(val || 0);
  if (!n) return '—';
  if (n >= 10000000) {
    return `₹${(n / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (n >= 100000) {
    return `₹${(n / 100000).toFixed(2).replace(/0$/, '').replace(/\.0$/, '')}L`;
  }
  return formatCurrency(n);
}

export default function LayoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [layout, setLayout] = useState<EnrichedLayout | null>(null);
  const [loading, setLoading] = useState(true);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  //  -nudge prompt state & refs
  const [peekToastVisible, setPeekToastVisible] = useState(false);
  const peekTranslateY = useRef(new Animated.Value(0)).current;
  const peekToastAnim = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollYRef = useRef(0);
  const viewportHeightRef = useRef(0);
  const contentHeightRef = useRef(0);
  const plotsSectionYRef = useRef(0);
  const plotsSectionHeightRef = useRef(0);
  const hasSeenPlotsRef = useRef(false);
  const isPeekingRef = useRef(false);
  const activeAbortRef = useRef(false);
  const peekRafRef = useRef<number | null>(null);
  const nudgeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const peekAnimRef = useRef<Animated.CompositeAnimation | null>(null);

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
    const sumPlotArea = plots.reduce(
      (sum, p) => sum + Number(p.area_sqft || 0),
      0
    );
    const totalAreaSqft =
      sumPlotArea > 0
        ? sumPlotArea
        : Number(layout?.project_obj?.total_area_sqft || 0);
    return {
      total: plots.length,
      available,
      booked,
      sold,
      minPrice,
      maxPrice,
      totalAreaSqft,
    };
  }, [layout]);

  const showToast = useCallback(
    (show: boolean) => {
      if (show) {
        setPeekToastVisible(true);
      }
      peekToastAnim.stopAnimation();
      Animated.timing(peekToastAnim, {
        toValue: show ? 1 : 0,
        duration: show ? 220 : 480,
        useNativeDriver: false,
      }).start(({ finished }) => {
        if (finished && !show) {
          setPeekToastVisible(false);
        }
      });
    },
    [peekToastAnim]
  );

  const stopActivePeek = useCallback(() => {
    activeAbortRef.current = true;
    isPeekingRef.current = false;
    if (peekRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(peekRafRef.current);
      peekRafRef.current = null;
    }
    peekAnimRef.current?.stop();
    peekTranslateY.setValue(0);
    showToast(false);
  }, [peekTranslateY, showToast]);

  const markPlotsSeen = useCallback(() => {
    if (hasSeenPlotsRef.current) return;
    hasSeenPlotsRef.current = true;
    stopActivePeek();
    if (nudgeIntervalRef.current) {
      clearInterval(nudgeIntervalRef.current);
      nudgeIntervalRef.current = null;
    }
  }, [stopActivePeek]);

  const runPeekNudge = useCallback(() => {
    if (
      hasSeenPlotsRef.current ||
      isPeekingRef.current ||
      scrollYRef.current > 40
    ) {
      return;
    }
    isPeekingRef.current = true;
    activeAbortRef.current = false;
    showToast(true);

    peekTranslateY.setValue(0);
    peekAnimRef.current = Animated.sequence([
      Animated.timing(peekTranslateY, {
        toValue: -28,
        duration: 570,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(peekTranslateY, {
        toValue: 0,
        duration: 510,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(peekTranslateY, {
        toValue: -9,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(peekTranslateY, {
        toValue: 0,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }),
    ]);
    peekAnimRef.current.start();

    const duration = 1500;
    const maxPeek = 95;
    const start = Date.now();

    if (typeof requestAnimationFrame === 'function') {
      const step = () => {
        if (activeAbortRef.current || hasSeenPlotsRef.current) {
          isPeekingRef.current = false;
          showToast(false);
          return;
        }
        const t = Math.min(1, (Date.now() - start) / duration);
        const ease = Math.sin(t * Math.PI);
        if (contentHeightRef.current > viewportHeightRef.current + 40) {
          scrollRef.current?.scrollTo({
            y: Math.round(maxPeek * ease * ease),
            animated: false,
          });
        }
        if (t < 1) {
          peekRafRef.current = requestAnimationFrame(step);
        } else {
          peekRafRef.current = null;
          isPeekingRef.current = false;
          showToast(false);
        }
      };
      peekRafRef.current = requestAnimationFrame(step);
    } else {
      setTimeout(() => {
        isPeekingRef.current = false;
        showToast(false);
      }, duration);
    }
  }, [peekTranslateY, showToast]);

  useEffect(() => {
    hasSeenPlotsRef.current = false;
    if (loading || !layout) return;

    const initialTimer = setTimeout(runPeekNudge, 700);
    nudgeIntervalRef.current = setInterval(runPeekNudge, 5500);

    const handleUserInteract = () => {
      if (isPeekingRef.current) stopActivePeek();
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const evts = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
      evts.forEach((evt) =>
        window.addEventListener(evt, handleUserInteract, { passive: true })
      );
      return () => {
        clearTimeout(initialTimer);
        if (nudgeIntervalRef.current) {
          clearInterval(nudgeIntervalRef.current);
          nudgeIntervalRef.current = null;
        }
        stopActivePeek();
        evts.forEach((evt) =>
          window.removeEventListener(evt, handleUserInteract)
        );
      };
    }

    return () => {
      clearTimeout(initialTimer);
      if (nudgeIntervalRef.current) {
        clearInterval(nudgeIntervalRef.current);
        nudgeIntervalRef.current = null;
      }
      stopActivePeek();
    };
  }, [id, loading, Boolean(layout), runPeekNudge, stopActivePeek]);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4]">
        <ActivityIndicator size="large" color="#1d4d40" />
      </View>
    );
  }

  if (!layout) {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4] p-6">
        <Text className="text-base font-bold text-[#1d4d40]">
          Layout not found
        </Text>
        <Pressable
          onPress={() => router.push('/user/layouts')}
          className="mt-4 rounded-full border border-[#dce3da] bg-white px-4 py-2"
        >
          <Text className="text-xs font-bold text-[#1d4d40]">
            ← All layouts
          </Text>
        </Pressable>
      </View>
    );
  }

  const address = layout.project_obj?.location || 'Address on file';
  const shortLocationTitle =
    address
      .split(',')
      .slice(0, 2)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ') || 'Interactive Map';
  const layoutBgUri = layout.layout_image || layout.cover_image || null;
  const projectId = layout.project_obj?.id ?? layout.project;
  const docsVerified =
    (layout.project_obj?.verified_doc_keys?.length ||
      layout.project_obj?.land_documents?.length ||
      0) > 0;
  const priceRangeText =
    counts.minPrice > 0
      ? counts.minPrice === counts.maxPrice
        ? formatShortPrice(counts.minPrice)
        : `${formatShortPrice(counts.minPrice)} – ${formatShortPrice(counts.maxPrice)}`
      : 'On Request';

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
    <View className="relative flex-1 bg-[#f7f8f4]">
      <ScrollView
        ref={scrollRef}
        className="flex-1 bg-[#f7f8f4]"
        contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
        scrollEventThrottle={16}
        onLayout={(e) => {
          viewportHeightRef.current = e.nativeEvent.layout.height;
        }}
        onContentSizeChange={(_w, h) => {
          contentHeightRef.current = h;
        }}
        onScrollBeginDrag={() => {
          if (isPeekingRef.current) stopActivePeek();
        }}
        onScroll={(e) => {
          const y = e.nativeEvent.contentOffset.y;
          scrollYRef.current = y;
          if (!isPeekingRef.current && !hasSeenPlotsRef.current) {
            const pY = plotsSectionYRef.current;
            const pH = plotsSectionHeightRef.current;
            const vH = viewportHeightRef.current;
            const seenSection =
              pH > 0 && y > 40 && y + vH >= pY + pH * 0.35;
            if (y > 140 || seenSection) {
              markPlotsSeen();
            }
          }
        }}
      >
        <Animated.View
          style={{ width: '100%', transform: [{ translateY: peekTranslateY }] }}
        >
          <View
            style={{ gap: 20 }}
            className="mx-auto w-full max-w-[1440px] gap-5"
          >
          {/* Emerald Hero Header */}
          <View className="rounded-2xl bg-[#1d4d40] p-5">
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
                  <Text className="text-xs font-extrabold text-[#1d4d40]">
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
              Review the site location and land details below, then scroll down
              to explore the interactive masterplan and plots.
            </Text>
          </View>

          {/* Top Row: 01 • Site Location (Left) | 02 • Land Details (Right) */}
          <View className="flex-col items-stretch gap-4 lg:flex-row">
            {/* Left: 01 • Site Location */}
            <View className="flex-1">
              <PlotMapViewer
                eyebrow="01 • SITE LOCATION"
                title={shortLocationTitle}
                latitude={layout.project_obj?.latitude ?? null}
                longitude={layout.project_obj?.longitude ?? null}
                addressLabel={address}
                height={220}
              />
            </View>

            {/* Right: 02 • Land Details */}
            <View className="flex-1 justify-between gap-3.5 rounded-2xl border border-[#dce3da] bg-white p-4 shadow-sm">
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-1 pr-2">
                  <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#8c6d46]">
                    02 • LAND DETAILS
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="text-lg font-semibold text-[#1d4d40]"
                  >
                    Layout Snapshot & Extent
                  </Text>
                </View>
                <View className="rounded bg-[#eaf0e8] px-2.5 py-1">
                  <Text className="text-[11px] font-bold text-[#2d6a4f]">
                    {docsVerified ? 'Docs Verified ✓' : 'Verified Registry'}
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-2">
                <View className="flex-1 items-center rounded-xl bg-[#eaf0e8] p-2.5">
                  <Text className="text-lg font-extrabold text-[#2d6a4f]">
                    {counts.available}
                  </Text>
                  <Text className="text-[11px] font-semibold text-[#2d6a4f]">
                    Available
                  </Text>
                </View>
                <View className="flex-1 items-center rounded-xl bg-[#fdf3e3] p-2.5">
                  <Text className="text-lg font-extrabold text-[#9a6521]">
                    {counts.booked}
                  </Text>
                  <Text className="text-[11px] font-semibold text-[#9a6521]">
                    Booked
                  </Text>
                </View>
                <View className="flex-1 items-center rounded-xl bg-slate-100 p-2.5">
                  <Text className="text-lg font-extrabold text-slate-600">
                    {counts.sold}
                  </Text>
                  <Text className="text-[11px] font-semibold text-slate-600">
                    Sold
                  </Text>
                </View>
              </View>

              <View className="gap-2 border-t border-[#edf0eb] pt-3">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-xs text-[#5c6b62]">Total Plots</Text>
                  <Text className="text-xs font-bold text-[#1d4d40]">
                    {counts.total} Plots
                  </Text>
                </View>
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-xs text-[#5c6b62]">Total Plot Area</Text>
                  <Text className="text-xs font-bold text-[#1d4d40]">
                    {counts.totalAreaSqft > 0
                      ? `${counts.totalAreaSqft.toLocaleString('en-IN', {
                          maximumFractionDigits: 2,
                        })} sq.ft`
                      : 'On file'}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-xs text-[#5c6b62]">Price Range</Text>
                  <Text className="text-xs font-bold text-[#1d4d40]">
                    {priceRangeText}
                  </Text>
                </View>
                <View className="flex-row items-start justify-between gap-3">
                  <Text className="text-xs text-[#5c6b62]">Location</Text>
                  <Text
                    className="flex-1 text-right text-xs font-bold text-[#1d4d40]"
                    numberOfLines={2}
                  >
                    📍 {address}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Bottom Row: 03 • Single Interactive Masterplan Drawing (Left) + Scrollable Plots List (Right) */}
          <View
            onLayout={(e) => {
              plotsSectionYRef.current = e.nativeEvent.layout.y;
              plotsSectionHeightRef.current = e.nativeEvent.layout.height;
            }}
          >
            <InteractiveLayoutPlotsView
              eyebrow="03 • MASTERPLAN DRAWING"
              title={layout.name}
              showBoxesOnlyOnHover={true}
              enablePanZoom={true}
              layoutImageUrl={layoutBgUri || null}
              plots={layout.plots || []}
              onSelectPlot={(p) => router.push(`/user/plot/${p.id}`)}
              onExpandImage={layoutBgUri ? () => setLightboxOpen(true) : undefined}
            />
          </View>
          </View>
        </Animated.View>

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
              <Text className="text-sm font-bold text-[#1d4d40]">
                {layout.name} — Masterplan Drawing
              </Text>
              <Pressable
                onPress={() => setLightboxOpen(false)}
                className="rounded-lg bg-[#f7f8f4] px-3 py-1"
              >
                <Text className="text-xs font-bold text-[#1d4d40]">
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
            <View className="flex-row items-center justify-between bg-[#1d4d40] px-5 py-4">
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
                  <ActivityIndicator size="large" color="#1d4d40" />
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
                    className="items-center rounded-xl bg-[#1d4d40] py-3"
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
                      <Text className="text-xs font-bold text-[#1d4d40]">
                        {accountFullName}
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-xs text-[#5C6B62]">Phone</Text>
                      <Text className="text-xs font-bold text-[#1d4d40]">
                        {accountPhone}
                      </Text>
                    </View>
                    <View className="flex-row justify-between">
                      <Text className="text-xs text-[#5C6B62]">Email</Text>
                      <Text className="text-xs font-bold text-[#1d4d40]">
                        {accountEmail}
                      </Text>
                    </View>
                    {!!user?.city && (
                      <View className="flex-row justify-between">
                        <Text className="text-xs text-[#5C6B62]">City</Text>
                        <Text className="text-xs font-bold text-[#1d4d40]">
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
                      className="rounded-xl border border-[#dce3da] bg-white px-3.5 py-2.5 text-xs text-[#1d4d40]"
                    />
                  </View>

                  <Pressable
                    disabled={docsSubmitting}
                    onPress={handleSubmitDocRequest}
                    className="items-center rounded-xl bg-[#1d4d40] py-3"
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
                        <Text className="text-sm font-bold text-[#1d4d40]">
                          📄 {doc.label}
                        </Text>
                        <Text className="mt-0.5 text-xs text-[#5C6B62]">
                          Ref #: {doc.reference_number || 'On file'}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => setViewingDoc(doc)}
                        className="rounded-lg bg-[#1d4d40] px-3.5 py-2"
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
            <View className="flex-row items-center justify-between gap-3 bg-[#1d4d40] px-5 py-3.5">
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
                <Text className="text-xs font-bold text-[#1d4d40]">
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

      {peekToastVisible && (
        <View
          pointerEvents="none"
          style={{
            position: Platform.OS === 'web' ? ('fixed' as any) : 'absolute',
            bottom: 24,
            left: 0,
            right: 0,
            zIndex: 9999,
            alignItems: 'center',
          }}
        >
          <Animated.View
            style={{
              opacity: peekToastAnim,
              transform: [
                {
                  translateY: peekToastAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, 0],
                  }),
                },
              ],
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                backgroundColor: 'rgba(29, 77, 64, 0.96)',
                borderColor: 'rgba(198, 173, 120, 0.75)',
                borderWidth: 1,
                borderRadius: 9999,
                paddingHorizontal: 18,
                paddingVertical: 10,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.25,
                shadowRadius: 12,
                elevation: 8,
              }}
            >
              <Text className="text-xs font-semibold text-white">
                Scroll down to check & select plots
              </Text>
              <Text className="text-sm font-bold text-[#c6ad78]">↓</Text>
            </View>
          </Animated.View>
        </View>
      )}
    </View>
  );
}
