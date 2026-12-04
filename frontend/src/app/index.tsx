import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileText,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { propertyService } from '@/services/propertyService';
import { ExploreLandsMap } from '@/components/common/ExploreLandsMap';
import { PublicExploreProject, PublicPlotSummary } from '@/types';
import { calculateMonthlyEmi, formatArea, formatCurrency } from '@/utils/format';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: 'Georgia, "Times New Roman", serif' } as any)
    : undefined;

type PublicTab = 'overview' | 'explore' | 'how' | 'legal';

const DOC_BADGE_LABELS: Record<string, string> = {
  ownership_record: 'Ownership',
  ec: 'EC',
  noc: 'NOC',
};

export default function LandingPage() {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<PublicTab>('overview');
  const [projects, setProjects] = useState<PublicExploreProject[]>([]);
  const [loadingExplore, setLoadingExplore] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState('All');
  const [selectedLandId, setSelectedLandId] = useState<number | null>(null);

  // Calculator state
  const [calcPct, setCalcPct] = useState(10);

  // Modals
  const [inspectTarget, setInspectTarget] = useState<{
    land: PublicExploreProject;
    plot: PublicPlotSummary;
  } | null>(null);
  const [gateActionLabel, setGateActionLabel] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !user) return;
    if (pathname !== '/' && pathname !== '') return;
    const isAdmin = user.role === 'admin' || user.role === 'manager';
    router.replace(isAdmin ? '/admin' : '/user');
  }, [user, loading, pathname]);

  useEffect(() => {
    let mounted = true;
    propertyService
      .getPublicExplore()
      .then((data) => {
        if (!mounted) return;
        setProjects(data);
        if (data.length > 0) setSelectedLandId(data[0].id);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoadingExplore(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const zones = useMemo(() => {
    const unique = Array.from(
      new Set(projects.map((p) => p.zone?.trim()).filter(Boolean))
    ) as string[];
    return ['All', ...unique];
  }, [projects]);

  const filteredLands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (zoneFilter !== 'All' && p.zone !== zoneFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.location} ${p.zone}`.toLowerCase().includes(q);
    });
  }, [projects, zoneFilter, searchQuery]);

  const selectedLand = useMemo(
    () =>
      filteredLands.find((l) => l.id === selectedLandId) ||
      filteredLands[0] ||
      null,
    [filteredLands, selectedLandId]
  );

  // Calculator baseline uses first active project's sample plot or defaults
  const samplePlot = projects[0]?.plots?.[0];
  const basePlotArea = samplePlot ? Number(samplePlot.area_sqft || 2178) : 2178;
  const basePlotPrice = samplePlot
    ? Number(samplePlot.total_price || 5445000)
    : 5445000;
  const estSqft = Math.round((basePlotArea * calcPct) / 100);
  const estFullPrice = (basePlotPrice * calcPct) / 100;
  const estEmi = calculateMonthlyEmi(estFullPrice, 12);

  if (loading || user) {
    return (
      <View className="flex-1 items-center justify-center bg-[#f7f8f4]">
        <ActivityIndicator size="large" color="#15382f" />
        <Text className="mt-3 text-xs font-medium text-[#4A5D52]">
          Loading MabRealities Registry...
        </Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {/* Sticky Public Navbar */}
      <View
        style={{ paddingTop: Math.max(insets.top, 0) }}
        className="border-b border-[#e2e7df] bg-[#f7f8f4]"
      >
        <View className="mx-auto w-full max-w-6xl flex-row flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <Pressable
            onPress={() => setActiveTab('overview')}
            className="flex-row items-center gap-3"
          >
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#15382f]">
              <Text className="text-sm font-extrabold tracking-wider text-[#c6ad78]">
                TK
              </Text>
            </View>
            <View>
              <Text
                style={SERIF_STYLE}
                className="text-lg font-extrabold tracking-tight text-[#15382f]"
              >
                MabRealities
              </Text>
              <Text className="text-[10px] font-bold uppercase tracking-[1.5px] text-[#8C6D46]">
                Land &amp; Plot Registry
              </Text>
            </View>
          </Pressable>

          <View className="flex-row flex-wrap items-center gap-1 rounded-full border border-[#dce3da] bg-white p-1">
            {(
              [
                { key: 'overview', label: 'Overview' },
                { key: 'explore', label: 'Explore Lands' },
                { key: 'how', label: 'How It Works' },
                { key: 'legal', label: 'Legal & Trust' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  className={`rounded-full px-3.5 py-1.5 ${
                    active ? 'bg-[#15382f]' : 'bg-transparent'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      active ? 'text-white' : 'text-[#5C6B62]'
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => router.push('/auth/login')}
              className="rounded-full bg-[#15382f] px-4 py-2"
            >
              <Text className="text-xs font-bold text-white">Sign In</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/auth/register')}
              className="rounded-full border border-[#15382f] bg-white px-4 py-2"
            >
              <Text className="text-xs font-bold text-[#15382f]">
                Create Account
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          flexGrow: 1,
        }}
      >
        <View className="flex-1">
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <View className="mx-auto w-full max-w-6xl gap-10 px-5 pt-10">
            <View className="flex-col gap-8 lg:flex-row lg:items-center">
              <View className="flex-1 gap-5 lg:pr-6">
                <View className="flex-row items-center gap-2 self-start rounded-full border border-[#dfd8c8] bg-white px-3.5 py-1.5">
                  <View className="h-2 w-2 rounded-full bg-[#047857]" />
                  <Text className="text-[11px] font-bold uppercase tracking-[1.6px] text-[#8C6D46]">
                    01 • Verified Plotted Developments
                  </Text>
                </View>

                <Text
                  style={SERIF_STYLE}
                  className="text-4xl font-bold leading-tight text-[#15382f] md:text-5xl"
                >
                  Designed like old neighbourhoods once were.
                </Text>

                <Text className="max-w-xl text-sm leading-6 text-[#4A5D52]">
                  Browse verified residential lands, inspect plot dimensions and
                  live availability as a guest—then sign in to unlock certified
                  legal records (EC, NOC, Title Deeds), interactive 3D tours,
                  and fractional or full ownership.
                </Text>

                <View className="flex-row flex-wrap gap-3 pt-1">
                  <Pressable
                    onPress={() => setActiveTab('explore')}
                    className="flex-row items-center gap-2 rounded-full bg-[#15382f] px-6 py-3"
                  >
                    <Text className="text-xs font-bold text-white">
                      Explore Lands &amp; Plots
                    </Text>
                    <ArrowRight size={14} color="#ffffff" />
                  </Pressable>
                  <Pressable
                    onPress={() => router.push('/auth/login')}
                    className="rounded-full border border-[#15382f] bg-white px-6 py-3"
                  >
                    <Text className="text-xs font-bold text-[#15382f]">
                      Sign In to Portal
                    </Text>
                  </Pressable>
                </View>

                <View className="flex-row flex-wrap gap-3 pt-2">
                  {[
                    { stat: '100%', label: 'Title & EC Verified' },
                    { stat: '1%–100%', label: 'Fractional Shares' },
                    { stat: '3D + Maps', label: 'Plot Coordinates' },
                    { stat: '6–36 mo', label: 'Flexible EMI Plans' },
                  ].map((item) => (
                    <View
                      key={item.stat}
                      className="min-w-[125px] flex-1 rounded-2xl border border-[#e2e7df] bg-white p-3.5"
                    >
                      <Text className="text-base font-bold text-[#15382f]">
                        {item.stat}
                      </Text>
                      <Text className="text-[11px] text-[#5C6B62]">
                        {item.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Interactive Share & EMI Calculator */}
              <View className="w-full overflow-hidden rounded-3xl border border-[#DFD8C8] bg-white lg:w-[420px]">
                <View className="bg-[#15382f] px-6 py-5">
                  <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#c6ad78]">
                    LIVE GUEST CALCULATOR
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="mt-1 text-xl font-semibold text-white"
                  >
                    Estimate Your Plot Share
                  </Text>
                  <Text className="mt-0.5 text-xs text-[#D2E0D7]">
                    {projects[0]?.name || 'Verified Layout'} •{' '}
                    {formatArea(basePlotArea)} Plot
                  </Text>
                </View>

                <View className="gap-4 p-6">
                  <View>
                    <View className="flex-row items-center justify-between">
                      <Text className="text-xs font-bold text-[#15382f]">
                        Ownership Share
                      </Text>
                      <View className="rounded-full bg-[#eaf0e8] px-3 py-1">
                        <Text className="text-xs font-bold text-[#15382f]">
                          {calcPct}% ({formatArea(estSqft)})
                        </Text>
                      </View>
                    </View>

                    <View className="mt-3 flex-row flex-wrap gap-1.5">
                      {[1, 10, 25, 50, 100].map((pct) => (
                        <Pressable
                          key={pct}
                          onPress={() => setCalcPct(pct)}
                          className={`flex-1 items-center rounded-xl border py-2 ${
                            calcPct === pct
                              ? 'border-[#15382f] bg-[#15382f]'
                              : 'border-[#dce3da] bg-[#f7f8f4]'
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold ${
                              calcPct === pct ? 'text-white' : 'text-[#15382f]'
                            }`}
                          >
                            {pct}%
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  <View className="flex-row gap-3 rounded-2xl border border-[#e2e7df] bg-[#f7f8f4] p-4">
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#5C6B62]">
                        Full Settlement
                      </Text>
                      <Text className="mt-0.5 text-base font-bold text-[#15382f]">
                        {formatCurrency(estFullPrice)}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#5C6B62]">
                        12-Month EMI Est.
                      </Text>
                      <Text className="mt-0.5 text-base font-bold text-[#047857]">
                        {formatCurrency(estEmi.monthlyEmi)}/mo
                      </Text>
                    </View>
                  </View>

                  <View className="gap-2">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-xs text-[#5C6B62]">
                        ✓ Public Land &amp; Plot Preview
                      </Text>
                      <Text className="text-xs font-bold text-[#047857]">
                        Unlocked
                      </Text>
                    </View>
                    <View className="flex-row items-center justify-between">
                      <Text className="text-xs text-[#5C6B62]">
                        🔒 Certified EC, NOC &amp; Booking
                      </Text>
                      <Text className="text-xs font-bold text-[#8C6D46]">
                        Sign In Required
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => setActiveTab('explore')}
                    className="items-center rounded-xl bg-[#15382f] py-3"
                  >
                    <Text className="text-xs font-bold text-white">
                      Browse Available Lands →
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* TAB 2: EXPLORE LANDS + INTERACTIVE MAP */}
        {activeTab === 'explore' && (
          <View className="mx-auto w-full max-w-6xl gap-5 px-5 pt-8">
            <View className="flex-row flex-wrap items-end justify-between gap-4">
              <View>
                <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#8C6D46]">
                  GUEST EXPLORER
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="mt-1 text-3xl font-semibold text-[#15382f]"
                >
                  Explore Verified Lands
                </Text>
                <Text className="mt-0.5 text-xs text-[#5C6B62]">
                  Inspect layouts, plot dimensions, and locations—sign in to
                  unlock docs &amp; booking
                </Text>
              </View>

              <View className="flex-row flex-wrap items-center gap-2">
                <View className="flex-row items-center gap-2 rounded-full border border-[#dce3da] bg-white px-3.5 py-1.5">
                  <Search size={14} color="#849188" />
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search location or land..."
                    placeholderTextColor="#849188"
                    className="w-44 text-xs text-[#15382f]"
                  />
                </View>

                {zones.length > 1 && (
                  <View className="flex-row flex-wrap gap-1 rounded-full border border-[#dce3da] bg-white p-1">
                    {zones.map((z) => (
                      <Pressable
                        key={z}
                        onPress={() => setZoneFilter(z)}
                        className={`rounded-full px-3 py-1 ${
                          zoneFilter === z ? 'bg-[#15382f]' : 'bg-transparent'
                        }`}
                      >
                        <Text
                          className={`text-xs font-bold ${
                            zoneFilter === z ? 'text-white' : 'text-[#5C6B62]'
                          }`}
                        >
                          {z}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            </View>

            {loadingExplore ? (
              <View className="items-center py-16">
                <ActivityIndicator size="large" color="#15382f" />
              </View>
            ) : (
              <View className="flex-col gap-6 lg:flex-row lg:items-start">
                {/* Left: Land Cards */}
                <View className="flex-1 gap-4">
                  {filteredLands.map((land) => {
                    const isSel = selectedLand?.id === land.id;
                    const pctAvail = land.total_plots
                      ? Math.round(
                          (land.available_plots / land.total_plots) * 100
                        )
                      : 0;
                    const docBadges = (land.verified_doc_keys || [])
                      .map((k) => DOC_BADGE_LABELS[k] || k.toUpperCase())
                      .join(' • ');

                    return (
                      <Pressable
                        key={land.id}
                        onPress={() => setSelectedLandId(land.id)}
                        className={`overflow-hidden rounded-3xl border-2 bg-white ${
                          isSel ? 'border-[#15382f]' : 'border-[#dce3da]'
                        }`}
                      >
                        <View className="bg-[#15382f] px-5 py-4">
                          <View className="flex-row items-center justify-between gap-2">
                            <View className="rounded-full bg-[#c6ad78] px-2.5 py-0.5">
                              <Text className="text-[10px] font-bold uppercase text-[#15382f]">
                                VERIFIED{docBadges ? ` • ${docBadges}` : ''}
                              </Text>
                            </View>
                            <Text className="text-[11px] text-[#D2E0D7]">
                              {land.available_plots}/{land.total_plots} Plots
                              Open
                            </Text>
                          </View>
                          <Text
                            style={SERIF_STYLE}
                            className="mt-2 text-xl font-semibold text-white"
                          >
                            {land.name}
                          </Text>
                          <View className="mt-0.5 flex-row items-center gap-1">
                            <MapPin size={12} color="#c6ad78" />
                            <Text className="flex-1 text-xs text-[#D2E0D7]">
                              {land.location || 'Verified Location'}
                            </Text>
                          </View>
                        </View>

                        <View className="gap-3.5 p-5">
                          <View>
                            <View className="flex-row justify-between">
                              <Text className="text-[11px] text-[#5C6B62]">
                                Layout Availability
                              </Text>
                              <Text className="text-[11px] font-bold text-[#047857]">
                                {pctAvail}% Open
                              </Text>
                            </View>
                            <View className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#eaf0e8]">
                              <View
                                style={{ width: `${pctAvail}%` }}
                                className="h-full rounded-full bg-[#047857]"
                              />
                            </View>
                          </View>

                          <View className="flex-row gap-2 rounded-2xl bg-[#f7f8f4] p-3">
                            <View className="flex-1">
                              <Text className="text-[11px] text-[#5C6B62]">
                                Total Area
                              </Text>
                              <Text className="text-xs font-bold text-[#15382f]">
                                {land.total_area_sqft
                                  ? formatArea(land.total_area_sqft)
                                  : 'Verified Layout'}
                              </Text>
                            </View>
                            <View className="flex-1">
                              <Text className="text-[11px] text-[#5C6B62]">
                                10% Share From
                              </Text>
                              <Text className="text-xs font-bold text-[#047857]">
                                {formatCurrency(land.min_share_price)}
                              </Text>
                            </View>
                          </View>

                          {land.plots.length > 0 && (() => {
                            const partialPlots = land.plots.filter(
                              (p) => p.available_pct < 100
                            );
                            const fullCount = Math.max(
                              land.available_plots - partialPlots.length,
                              0
                            );
                            const firstFullPlot =
                              land.plots.find((p) => p.available_pct === 100) ||
                              land.plots[0];
                            return (
                              <View className="flex-row flex-wrap gap-1.5">
                                {partialPlots.map((p) => {
                                  const label = String(p.plot_number)
                                    .toLowerCase()
                                    .startsWith('plot')
                                    ? p.plot_number
                                    : `Plot ${p.plot_number}`;
                                  return (
                                    <Pressable
                                      key={p.id}
                                      onPress={() =>
                                        setInspectTarget({ land, plot: p })
                                      }
                                      className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5"
                                    >
                                      <Text className="text-[11px] font-bold text-amber-900">
                                        {label} • {p.available_pct}% left
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                                {fullCount > 0 && firstFullPlot && (
                                  <Pressable
                                    onPress={() =>
                                      setInspectTarget({
                                        land,
                                        plot: firstFullPlot,
                                      })
                                    }
                                    className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-2.5 py-1.5"
                                  >
                                    <Text className="text-[11px] font-semibold text-[#15382f]">
                                      {partialPlots.length > 0
                                        ? `+ ${fullCount}`
                                        : fullCount}{' '}
                                      full{' '}
                                      {fullCount === 1 ? 'plot' : 'plots'}{' '}
                                      available
                                    </Text>
                                  </Pressable>
                                )}
                              </View>
                            );
                          })()}

                          <View className="flex-row gap-2 pt-1">
                            <Pressable
                              onPress={() =>
                                setGateActionLabel(
                                  `View Legal Docs for ${land.name}`
                                )
                              }
                              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-[#dce3da] bg-[#f7f8f4] py-2.5"
                            >
                              <Lock size={12} color="#15382f" />
                              <Text className="text-xs font-bold text-[#15382f]">
                                Legal Docs
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() => {
                                if (land.plots[0]) {
                                  setInspectTarget({
                                    land,
                                    plot: land.plots[0],
                                  });
                                } else {
                                  setGateActionLabel(`Inspect ${land.name}`);
                                }
                              }}
                              className="flex-1 items-center rounded-xl bg-[#15382f] py-2.5"
                            >
                              <Text className="text-xs font-bold text-white">
                                Inspect Plots →
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Right: Real OpenStreetMap (Leaflet) of All Land Locations */}
                <ExploreLandsMap
                  projects={filteredLands}
                  selectedLand={selectedLand}
                  onSelectLand={(id) => setSelectedLandId(id)}
                  onInspectLand={(land) => {
                    if (land.plots[0]) {
                      setInspectTarget({ land, plot: land.plots[0] });
                    } else {
                      setGateActionLabel(`Inspect ${land.name}`);
                    }
                  }}
                />
              </View>
            )}
          </View>
        )}

        {/* TAB 3: HOW IT WORKS */}
        {activeTab === 'how' && (
          <View className="mx-auto w-full max-w-6xl gap-6 px-5 pt-10">
            <View>
              <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#8C6D46]">
                02 • SIMPLE WORKFLOW
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-3xl font-semibold text-[#15382f]"
              >
                From Guest Discovery to Verified Ownership
              </Text>
            </View>

            <View className="flex-col gap-4 md:flex-row">
              {[
                {
                  num: '01',
                  title: 'Browse & Compare',
                  desc: 'Explore verified projects publicly, compare plot sizes, road widths, facing, and starting share prices.',
                },
                {
                  num: '02',
                  title: 'Sign In & Inspect Docs',
                  desc: 'Create an account to view Ownership Records, EC, NOC, interactive 3D plot views, and request site visits.',
                },
                {
                  num: '03',
                  title: 'Reserve 1%–100% Share',
                  desc: 'Accept the 3-year protection agreement, settle via Full Payment or 6–36 month EMI, and track allotment.',
                },
              ].map((step) => (
                <View
                  key={step.num}
                  className="flex-1 rounded-3xl border border-[#dce3da] bg-white p-6"
                >
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#15382f]">
                    <Text className="text-xs font-bold text-[#c6ad78]">
                      {step.num}
                    </Text>
                  </View>
                  <Text
                    style={SERIF_STYLE}
                    className="mt-4 text-lg font-bold text-[#15382f]"
                  >
                    {step.title}
                  </Text>
                  <Text className="mt-2 text-xs leading-5 text-[#5C6B62]">
                    {step.desc}
                  </Text>
                </View>
              ))}
            </View>

            <View className="flex-row flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#15382f] p-7">
              <View>
                <Text className="text-[11px] font-bold uppercase tracking-[1.8px] text-[#c6ad78]">
                  READY TO EXPLORE?
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="mt-1 text-2xl font-semibold text-white"
                >
                  Start browsing live plotted developments
                </Text>
              </View>
              <Pressable
                onPress={() => setActiveTab('explore')}
                className="rounded-full bg-[#c6ad78] px-6 py-3"
              >
                <Text className="text-xs font-bold text-[#15382f]">
                  Explore Lands Now →
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* TAB 4: LEGAL & TRUST */}
        {activeTab === 'legal' && (
          <View className="mx-auto w-full max-w-6xl gap-6 px-5 pt-10">
            <View>
              <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#8C6D46]">
                03 • LEGAL TRANSPARENCY
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-3xl font-semibold text-[#15382f]"
              >
                Every land verified before a single plot is listed.
              </Text>
            </View>

            <View className="flex-col gap-4 md:flex-row">
              {[
                {
                  icon: FileText,
                  title: 'Ownership Record',
                  desc: 'Title deeds, RTC/Khata, and land registry records verified by the Admin prior to publishing.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Encumbrance Certificate (EC)',
                  desc: 'Clear encumbrance history ensuring zero hidden liens, mortgages, or legal disputes.',
                },
                {
                  icon: CheckCircle2,
                  title: 'No Objection Certificate (NOC)',
                  desc: 'All municipal, layout, and development clearances confirmed on file before listing.',
                },
              ].map((item) => {
                const IconComp = item.icon;
                return (
                  <View
                    key={item.title}
                    className="flex-1 rounded-3xl border border-[#DFD8C8] bg-white p-6"
                  >
                    <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#eaf0e8]">
                      <IconComp size={20} color="#15382f" />
                    </View>
                    <Text className="mt-4 text-base font-bold text-[#15382f]">
                      {item.title}
                    </Text>
                    <Text className="mt-1.5 text-xs leading-5 text-[#4A5D52]">
                      {item.desc}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}
        </View>

        {/* Proper Editorial Footer */}
        <View
          style={{ paddingBottom: Math.max(insets.bottom + 24, 40) }}
          className="mt-14 border-t border-[#e2e7df] bg-[#15382f] px-5 pt-10"
        >
          <View className="mx-auto w-full max-w-6xl gap-8">
            <View className="flex-col justify-between gap-8 md:flex-row">
              {/* Brand */}
              <View className="max-w-sm gap-3">
                <View className="flex-row items-center gap-3">
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                    <Text className="text-sm font-extrabold tracking-wider text-[#c6ad78]">
                      TK
                    </Text>
                  </View>
                  <View>
                    <Text
                      style={SERIF_STYLE}
                      className="text-lg font-extrabold text-white"
                    >
                      MabRealities
                    </Text>
                    <Text className="text-[10px] font-bold uppercase tracking-[1.5px] text-[#c6ad78]">
                      Land &amp; Plot Registry
                    </Text>
                  </View>
                </View>
                <Text className="text-xs leading-5 text-[#D2E0D7]">
                  Legally verified residential lands with transparent fractional
                  &amp; full plot ownership, 3D tours, and Google Maps
                  verification.
                </Text>
              </View>

              {/* Navigation Columns */}
              <View className="flex-row flex-wrap gap-10">
                <View className="gap-2">
                  <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
                    EXPLORE
                  </Text>
                  {(
                    [
                      { key: 'overview', label: 'Overview' },
                      { key: 'explore', label: 'Explore Lands' },
                      { key: 'how', label: 'How It Works' },
                      { key: 'legal', label: 'Legal & Trust' },
                    ] as const
                  ).map((link) => (
                    <Pressable
                      key={`ft-${link.key}`}
                      onPress={() => setActiveTab(link.key)}
                    >
                      <Text className="text-xs font-medium text-[#D2E0D7]">
                        {link.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <View className="gap-2">
                  <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
                    PORTAL &amp; LEGAL
                  </Text>
                  <Pressable onPress={() => router.push('/auth/login')}>
                    <Text className="text-xs font-medium text-[#D2E0D7]">
                      Sign In
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => router.push('/auth/register')}>
                    <Text className="text-xs font-medium text-[#D2E0D7]">
                      Create Account
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => router.push('/terms')}>
                    <Text className="text-xs font-medium text-[#D2E0D7]">
                      Terms &amp; Agreement
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>

            <View className="flex-row flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-5">
              <Text className="text-[11px] text-[#D2E0D7]">
                © {new Date().getFullYear()} MabRealities Land &amp; Plot Registry.
                All rights reserved.
              </Text>
              <Text className="text-[11px] font-semibold text-[#c6ad78]">
                Verified EC • NOC • 3-Year Protected Agreement
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Guest Plot Inspector Modal */}
      <Modal
        visible={!!inspectTarget}
        transparent
        animationType="fade"
        onRequestClose={() => setInspectTarget(null)}
      >
        <Pressable
          onPress={() => setInspectTarget(null)}
          className="flex-1 items-center justify-center bg-[#0d1f1a]/55 p-4"
        >
          {inspectTarget && (
            <Pressable
              onPress={(e) => e.stopPropagation()}
              className="w-full max-w-lg overflow-hidden rounded-3xl border border-[#dce3da] bg-white"
            >
              <View className="flex-row items-start justify-between bg-[#15382f] px-6 py-4">
                <View className="flex-1">
                  <View className="self-start rounded bg-[#c6ad78] px-2 py-0.5">
                    <Text className="text-[10px] font-bold uppercase text-[#15382f]">
                      GUEST PLOT PREVIEW
                    </Text>
                  </View>
                  <Text
                    style={SERIF_STYLE}
                    className="mt-1.5 text-xl font-semibold text-white"
                  >
                    Plot {inspectTarget.plot.plot_number} •{' '}
                    {inspectTarget.land.name}
                  </Text>
                  <Text className="text-xs text-[#D2E0D7]">
                    {inspectTarget.plot.facing || 'Verified Facing'} •{' '}
                    {inspectTarget.land.road_width || 'Approved Approach Road'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setInspectTarget(null)}
                  className="rounded-full bg-white/10 p-1.5"
                >
                  <X size={16} color="#ffffff" />
                </Pressable>
              </View>

              <View className="gap-4 p-6">
                <View className="flex-row gap-2 rounded-2xl border border-[#e2e7df] bg-[#f7f8f4] p-3.5">
                  <View className="flex-1 items-center">
                    <Text className="text-[11px] text-[#5C6B62]">
                      Plot Area
                    </Text>
                    <Text className="mt-0.5 text-xs font-bold text-[#15382f]">
                      {formatArea(inspectTarget.plot.area_sqft)}
                    </Text>
                  </View>
                  <View className="flex-1 items-center">
                    <Text className="text-[11px] text-[#5C6B62]">
                      Available
                    </Text>
                    <Text className="mt-0.5 text-xs font-bold text-[#047857]">
                      {inspectTarget.plot.available_pct}%
                    </Text>
                  </View>
                  <View className="flex-1 items-center">
                    <Text className="text-[11px] text-[#5C6B62]">1% Share</Text>
                    <Text className="mt-0.5 text-xs font-bold text-[#15382f]">
                      {formatCurrency(inspectTarget.plot.share_price_1pct)}
                    </Text>
                  </View>
                </View>

                <View className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
                  <Text className="text-xs font-bold text-amber-900">
                    Sign In to Unlock Full Plot Controls
                  </Text>
                  <Text className="mt-0.5 text-[11px] text-amber-800">
                    3D plot walkthrough ({inspectTarget.plot.tour_photo_count}{' '}
                    views), exact Google Maps coordinates, Ownership/EC/NOC
                    downloads, and Share Booking require an account.
                  </Text>
                </View>

                <View className="flex-row gap-2.5">
                  <Pressable
                    onPress={() => {
                      const title = `View Legal Docs for ${inspectTarget.land.name}`;
                      setInspectTarget(null);
                      setGateActionLabel(title);
                    }}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-[#dce3da] bg-[#f7f8f4] py-2.5"
                  >
                    <Lock size={12} color="#15382f" />
                    <Text className="text-xs font-bold text-[#15382f]">
                      Legal Docs
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      const title = `Open 3D & Map for Plot ${inspectTarget.plot.plot_number}`;
                      setInspectTarget(null);
                      setGateActionLabel(title);
                    }}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-[#dce3da] bg-[#f7f8f4] py-2.5"
                  >
                    <Compass size={12} color="#15382f" />
                    <Text className="text-xs font-bold text-[#15382f]">
                      3D &amp; Map
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => {
                    const title = `Reserve Plot ${inspectTarget.plot.plot_number} Shares`;
                    setInspectTarget(null);
                    setGateActionLabel(title);
                  }}
                  className="items-center rounded-xl bg-[#15382f] py-3"
                >
                  <Text className="text-xs font-bold text-white">
                    Sign In to Book Shares →
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          )}
        </Pressable>
      </Modal>

      {/* Sign-In Gate Modal */}
      <Modal
        visible={!!gateActionLabel}
        transparent
        animationType="fade"
        onRequestClose={() => setGateActionLabel(null)}
      >
        <Pressable
          onPress={() => setGateActionLabel(null)}
          className="flex-1 items-center justify-center bg-[#0d1f1a]/60 p-4"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-[#dce3da] bg-white"
          >
            <View className="bg-[#15382f] px-6 py-4">
              <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
                SIGN IN REQUIRED
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-lg font-semibold text-white"
              >
                {gateActionLabel}
              </Text>
            </View>
            <View className="gap-4 p-6">
              <Text className="text-xs leading-5 text-[#5C6B62]">
                Guests can browse public land &amp; plot summaries. Please Sign
                In or Create an Account to access certified legal documents, 3D
                tours, or share booking.
              </Text>
              <View className="flex-row gap-2.5">
                <Pressable
                  onPress={() => setGateActionLabel(null)}
                  className="flex-1 items-center rounded-xl border border-[#dce3da] py-2.5"
                >
                  <Text className="text-xs font-bold text-[#5C6B62]">
                    Keep Browsing
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setGateActionLabel(null);
                    router.push('/auth/login');
                  }}
                  className="flex-1 items-center rounded-xl bg-[#15382f] py-2.5"
                >
                  <Text className="text-xs font-bold text-white">
                    Sign In / Register
                  </Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
