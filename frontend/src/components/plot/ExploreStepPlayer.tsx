import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { formatCurrency } from '@/utils/format';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

interface StepConfig {
  num: string;
  short: string;
  eyebrow: string;
  headline: string;
  sub: string;
  icon: 'map' | 'pie' | 'shield';
}

const STEPS: StepConfig[] = [
  {
    num: '01',
    short: 'Inspect Layout',
    eyebrow: '01 · MASTERPLAN & 360°',
    headline: 'Verified Layouts & Plots',
    sub: 'View plot boundaries, layout drawings & 360° site tours.',
    icon: 'map',
  },
  {
    num: '02',
    short: 'Pick Share %',
    eyebrow: '02 · FLEXIBLE FRACTIONS',
    headline: 'Own from 1% up to 100%',
    sub: 'Live unit calculator with full payment or monthly EMI.',
    icon: 'pie',
  },
  {
    num: '03',
    short: 'Sign & Pay',
    eyebrow: '03 · VERIFIED REGISTRY',
    headline: 'Title, EC & NOC Checked',
    sub: 'Complete Full or EMI settlement with digital covenant.',
    icon: 'shield',
  },
];

const DEMO_PLOT = 'Plot 1';
const DEMO_BASE_PRICE = 1200000;
const SELECTED_PCT = 25;
const SELECTED_AMOUNT = Math.round((DEMO_BASE_PRICE * SELECTED_PCT) / 100);

const MINI_PLOTS = [
  { id: 'Plot 1', price: '₹12L' },
  { id: 'Plot 2', price: '₹14L' },
  { id: 'Plot 3', price: '₹11L' },
  { id: 'Plot 4', price: '₹15L' },
];

const DOC_NAMES = ['Title Deed', 'EC Checked', 'NOC Clear'];

function StepIcon({
  kind,
  active,
}: {
  kind: StepConfig['icon'];
  active: boolean;
}) {
  const color = active ? '#15382f' : '#ffffff';
  if (Platform.OS !== 'web') {
    const glyph = kind === 'map' ? '🗺' : kind === 'pie' ? '◔' : '✓';
    return (
      <Text style={{ color }} className="text-xs font-bold">
        {glyph}
      </Text>
    );
  }
  if (kind === 'map') {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke={color} strokeWidth={2}>
        <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
        <line x1="8" y1="2" x2="8" y2="18" />
        <line x1="16" y1="6" x2="16" y2="22" />
      </svg>
    );
  }
  if (kind === 'pie') {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke={color} strokeWidth={2}>
        <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
        <path d="M22 12A10 10 0 0 0 12 2v10z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke={color} strokeWidth={2}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  );
}

interface ExploreStepPlayerProps {
  layoutCount: number;
  plotCount: number;
}

/**
 * Auto-playing 3-step ownership guide + final "Successfully Invested" card on the right view.
 */
export function ExploreStepPlayer({
  layoutCount,
  plotCount,
}: ExploreStepPlayerProps) {
  const [activeStep, setActiveStep] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev + 2 >= 100) {
          setActiveStep((s) => (s + 1) % 4);
          return 0;
        }
        return prev + 2;
      });
    }, 65);
    return () => clearInterval(interval);
  }, []);

  const selectStep = (idx: number) => {
    setActiveStep(idx);
    setProgress(0);
  };

  const isOutcomeCard = activeStep === 3;
  const step = STEPS[activeStep] || STEPS[0];
  const eyebrow = isOutcomeCard ? 'SUCCESSFULLY INVESTED' : step.eyebrow;
  const headline = isOutcomeCard
    ? `${DEMO_PLOT} (${SELECTED_PCT}%) Is Now Yours ✓`
    : activeStep === 0
    ? `${layoutCount} Verified Layout · ${plotCount} Plots`
    : step.headline;
  const sub = isOutcomeCard
    ? `${formatCurrency(SELECTED_AMOUNT)} settled • Ownership Certificate & Digital Covenant issued.`
    : step.sub;

  const renderLiveStage = () => {
    if (activeStep === 0) {
      const cycleOrder = [1, 2, 3, 0];
      const activeIdx = cycleOrder[Math.min(3, Math.floor(progress / 25))];
      return (
        <View className="rounded-xl border border-[#dce3da] bg-[#f4f4ed] p-3">
          <View className="flex-row flex-wrap gap-2">
            {MINI_PLOTS.map((p, i) => {
              const selected = i === activeIdx;
              return (
                <View
                  key={p.id}
                  className={`min-w-[45%] flex-1 flex-row items-center justify-between rounded-lg border px-2.5 py-2 ${
                    selected
                      ? 'border-[#15382f] bg-[#15382f]'
                      : 'border-[#b4c5ae] bg-[#dce6d8]'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      selected ? 'text-white' : 'text-[#15382f]'
                    }`}
                  >
                    {p.id}
                  </Text>
                  <Text
                    className={`text-[11px] font-bold ${
                      selected ? 'text-[#c6ad78]' : 'text-[#5c6b62]'
                    }`}
                  >
                    {p.price}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      );
    }

    if (activeStep === 1) {
      const pct = progress < 35 ? 10 : progress < 70 ? 15 : SELECTED_PCT;
      const stepAmount = Math.round((DEMO_BASE_PRICE * pct) / 100);
      return (
        <View className="gap-2 rounded-xl border border-[#dce3da] bg-[#f4f4ed] p-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-bold text-[#15382f]">
              {DEMO_PLOT} · Share: {pct}%
            </Text>
            <Text className="text-xs font-bold text-[#2d6a4f]">
              {formatCurrency(stepAmount)}
            </Text>
          </View>
          <View className="h-2 overflow-hidden rounded-full bg-[#dce3da]">
            <View
              className="h-full rounded-full bg-[#15382f]"
              style={{ width: `${pct}%` }}
            />
          </View>
          <View className="flex-row justify-between">
            <Text className="text-[10px] text-[#5c6b62]">1% Min</Text>
            <Text className="text-[10px] text-[#5c6b62]">EMI Eligible</Text>
            <Text className="text-[10px] text-[#5c6b62]">100% Full</Text>
          </View>
        </View>
      );
    }

    if (activeStep === 2) {
      const docsChecked = progress < 33 ? 1 : progress < 66 ? 2 : 3;
      return (
        <View className="gap-2 rounded-xl border border-[#dce3da] bg-[#f4f4ed] p-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-[11px] text-[#5c6b62]">
              Verifying{' '}
              <Text className="font-bold text-[#15382f]">
                {DEMO_PLOT} ({SELECTED_PCT}%)
              </Text>
            </Text>
            <Text className="text-[11px] font-bold text-[#2d6a4f]">
              {formatCurrency(SELECTED_AMOUNT)}
            </Text>
          </View>
          <View className="flex-row gap-1.5">
            {DOC_NAMES.map((doc, i) => {
              const ticked = i < docsChecked;
              return (
                <View
                  key={doc}
                  className={`flex-1 rounded-lg border py-2 ${
                    ticked
                      ? 'border-[#5a9a76] bg-[#eaf0e8]'
                      : 'border-[#b4c5ae] bg-white/60'
                  }`}
                >
                  <Text
                    className={`text-center text-[11px] font-semibold ${
                      ticked ? 'text-[#2d6a4f]' : 'text-[#6d7e73]'
                    }`}
                  >
                    {doc}
                    {ticked ? ' ✓' : ''}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      );
    }

    return (
      <View className="flex-row items-center justify-between gap-3 rounded-xl border border-[#5a9a76] bg-[#eaf0e8] p-3.5">
        <View className="flex-1 flex-row items-center gap-3">
          <View className="h-9 w-9 items-center justify-center rounded-full bg-[#15382f]">
            <Text className="text-xs font-bold text-[#c6ad78]">✓</Text>
          </View>
          <View className="flex-1">
            <Text className="text-xs font-bold text-[#15382f]">
              {DEMO_PLOT} · {SELECTED_PCT}% Share • {formatCurrency(SELECTED_AMOUNT)}
            </Text>
            <Text className="text-[11px] text-[#2d6a4f]">
              Registered in your portfolio • Title, EC &amp; NOC Verified
            </Text>
          </View>
        </View>
        <View className="rounded-full bg-white px-2.5 py-1">
          <Text className="text-[10px] font-bold text-[#2d6a4f]">
            Active Asset
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View className="w-full rounded-2xl border border-white/15 bg-[#0e261f] p-4">
      <View className="flex-col gap-4 sm:flex-row">
        {/* Left Vertical Timeline Rail (3 Steps) */}
        <View className="flex-row justify-between gap-2 sm:w-52 sm:flex-col">
          {STEPS.map((st, idx) => {
            const isActive = idx === activeStep;
            const fill = idx < activeStep ? 100 : isActive ? progress : 0;
            return (
              <Pressable
                key={st.num}
                onPress={() => selectStep(idx)}
                className={`flex-1 rounded-xl border p-2.5 sm:flex-none ${
                  isActive
                    ? 'border-[#c6ad78] bg-white/15'
                    : 'border-white/10 bg-white/5'
                }`}
              >
                <View className="flex-row items-center gap-2">
                  <View
                    className={`h-7 w-7 items-center justify-center rounded-lg ${
                      isActive ? 'bg-[#c6ad78]' : 'bg-white/10'
                    }`}
                  >
                    <StepIcon kind={st.icon} active={isActive} />
                  </View>
                  <Text
                    className={`flex-1 text-xs font-bold ${
                      isActive ? 'text-white' : 'text-white/75'
                    }`}
                    numberOfLines={1}
                  >
                    {st.num} · {st.short}
                  </Text>
                </View>
                <View className="mt-2 h-1 overflow-hidden rounded-full bg-white/15">
                  <View
                    className="h-full bg-[#c6ad78]"
                    style={{ width: `${fill}%` }}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Right Stage: Editorial Text + Live Stage / Outcome Card */}
        <View className="flex-1 justify-between gap-3 rounded-xl border border-white/10 bg-[#fcfbf7] p-4">
          <View className="gap-0.5">
            <Text className="text-[10px] font-bold tracking-wider text-[#b69d68]">
              {eyebrow}
            </Text>
            <Text
              style={SERIF_STYLE}
              className="text-2xl font-semibold text-[#15382f]"
            >
              {headline}
            </Text>
            <Text className="text-xs leading-4 text-[#5e7066]">{sub}</Text>
          </View>
          {renderLiveStage()}
        </View>
      </View>
    </View>
  );
}
