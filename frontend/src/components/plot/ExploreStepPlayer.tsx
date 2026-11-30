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
}

const STEPS: StepConfig[] = [
  {
    num: '01',
    short: 'Pick Layout',
    eyebrow: '01 · VERIFIED LAYOUTS',
    headline: 'Verified Layouts & Plots',
    sub: 'Title, EC & NOC verified before any plot goes live.',
  },
  {
    num: '02',
    short: 'Choose Share',
    eyebrow: '02 · FLEXIBLE SHARES',
    headline: 'Own 1% to 100%',
    sub: 'Start with 1% or acquire a full plot with EMI support.',
  },
  {
    num: '03',
    short: 'Sign & Pay',
    eyebrow: '03 · DIGITAL COVENANT',
    headline: 'Instant Registry Docs',
    sub: 'Your ownership share & receipts saved in your account.',
  },
];

const MINI_PLOTS = [
  { id: 'A1', price: '₹12L' },
  { id: 'A2', price: '₹14L' },
  { id: 'B1', price: '₹11L' },
  { id: 'B2', price: '₹15L' },
];

const DOC_NAMES = ['Title Deed', 'EC Checked', 'NOC Clear'];

interface ExploreStepPlayerProps {
  layoutCount: number;
  plotCount: number;
}

/**
 * Auto-playing 3-step ownership guide (Design 2: vertical timeline rail + live mini-UI stage).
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
          setActiveStep((s) => (s + 1) % STEPS.length);
          return 0;
        }
        return prev + 2;
      });
    }, 60);
    return () => clearInterval(interval);
  }, []);

  const selectStep = (idx: number) => {
    setActiveStep(idx);
    setProgress(0);
  };

  const step = STEPS[activeStep];
  const headline =
    activeStep === 0
      ? `${layoutCount} Layouts · ${plotCount} Plots`
      : step.headline;

  const renderLiveStage = () => {
    if (activeStep === 0) {
      const isLocked = progress >= 45;
      const activeIdx = progress < 22 ? 0 : 1;
      return (
        <View className="gap-2 rounded-xl border border-[#b4c5ae] bg-[#dce6d8] p-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-[#173b31]">
              Plot Map Preview
            </Text>
            <View
              className={`rounded-full border px-2.5 py-0.5 ${
                isLocked
                  ? 'border-[#15382f] bg-[#15382f]'
                  : 'border-[#b4c5ae] bg-white'
              }`}
            >
              <Text
                className={`text-[11px] font-bold ${
                  isLocked ? 'text-white' : 'text-[#15382f]'
                }`}
              >
                {isLocked
                  ? `${MINI_PLOTS[activeIdx].id} Selected ✓`
                  : `${MINI_PLOTS[activeIdx].id} · ${MINI_PLOTS[activeIdx].price}`}
              </Text>
            </View>
          </View>
          <View className="flex-row gap-1.5">
            {MINI_PLOTS.map((p, i) => {
              const selected = i === activeIdx;
              return (
                <View
                  key={p.id}
                  className={`flex-1 items-center rounded-lg border py-2 ${
                    selected
                      ? isLocked
                        ? 'border-[#c6ad78] bg-[#15382f]'
                        : 'border-[#15382f] bg-[#15382f]'
                      : 'border-[#b4c5ae] bg-white'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      selected ? 'text-white' : 'text-[#415349]'
                    }`}
                  >
                    {p.id}
                    {selected && isLocked ? ' ✓' : ''}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      );
    }

    if (activeStep === 1) {
      const isLocked = progress >= 55;
      const pct = isLocked
        ? 25
        : Math.min(25, Math.round(10 + (progress / 55) * 15));
      const sqft = Math.round((1200 * pct) / 100);
      const price = Math.round((1200000 * pct) / 100);

      return (
        <View className="gap-2 rounded-xl border border-[#b4c5ae] bg-[#dce6d8] p-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-xs font-semibold text-[#173b31]">
              Share Calculator
            </Text>
            <View
              className={`rounded-full border px-2.5 py-0.5 ${
                isLocked
                  ? 'border-[#15382f] bg-[#15382f]'
                  : 'border-[#b4c5ae] bg-white'
              }`}
            >
              <Text
                className={`text-[11px] font-bold ${
                  isLocked ? 'text-white' : 'text-[#9a7139]'
                }`}
              >
                {isLocked ? `${pct}% Selected ✓` : `${pct}% · ${sqft} sqft`}
              </Text>
            </View>
          </View>
          <View className="h-2.5 w-full overflow-hidden rounded-full border border-[#b4c5ae] bg-white">
            <View
              className={`h-full ${isLocked ? 'bg-[#c6ad78]' : 'bg-[#15382f]'}`}
              style={{ width: `${pct}%` }}
            />
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="text-[11px] text-[#415349]">
              Payable:{' '}
              <Text className="font-bold text-[#15382f]">
                {formatCurrency(price)}
              </Text>{' '}
              ({sqft} sqft)
            </Text>
            <Text className="text-[11px] font-semibold text-[#173b31]">
              Full or EMI
            </Text>
          </View>
        </View>
      );
    }

    const docsDone = Math.min(3, Math.floor(progress / 24) + 1);
    return (
      <View className="gap-2 rounded-xl border border-[#b4c5ae] bg-[#dce6d8] p-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-semibold text-[#173b31]">
            Legal Verification
          </Text>
          <View
            className={`rounded-full border bg-white px-2.5 py-0.5 ${
              docsDone === 3 ? 'border-[#5a9a76]' : 'border-[#c6ad78]'
            }`}
          >
            <Text
              className={`text-[11px] font-bold ${
                docsDone === 3 ? 'text-[#2d6a4f]' : 'text-[#9a7139]'
              }`}
            >
              {docsDone === 3 ? 'Confirmed ✓' : 'Checking...'}
            </Text>
          </View>
        </View>
        <View className="flex-row gap-1.5">
          {DOC_NAMES.map((doc, i) => {
            const ticked = i < docsDone;
            return (
              <View
                key={doc}
                className={`flex-1 items-center rounded-lg border px-1.5 py-2 ${
                  ticked
                    ? 'border-[#5a9a76] bg-white'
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
  };

  return (
    <View className="w-full rounded-2xl border border-[#e7ebe4] bg-[#fcfbf7] p-4">
      <View className="flex-col gap-4 sm:flex-row">
        {/* Left Vertical Timeline Rail */}
        <View className="flex-row justify-between gap-2 sm:w-48 sm:flex-col">
          {STEPS.map((st, idx) => {
            const isActive = idx === activeStep;
            const fill = idx < activeStep ? 100 : isActive ? progress : 0;
            return (
              <Pressable
                key={st.num}
                onPress={() => selectStep(idx)}
                className={`flex-1 rounded-xl border p-2.5 sm:flex-none ${
                  isActive
                    ? 'border-[#15382f] bg-[#15382f]'
                    : 'border-[#dce3da] bg-[#f4f4ed]'
                }`}
              >
                <View className="flex-row items-center gap-1.5">
                  <Text
                    className={`text-xs font-bold ${
                      isActive ? 'text-[#c6ad78]' : 'text-[#849188]'
                    }`}
                  >
                    {st.num}
                  </Text>
                  <Text
                    className={`text-xs font-bold ${
                      isActive ? 'text-white' : 'text-[#52645c]'
                    }`}
                    numberOfLines={1}
                  >
                    {st.short}
                  </Text>
                </View>
                <View
                  className={`mt-1.5 h-1 overflow-hidden rounded-full ${
                    isActive ? 'bg-white/20' : 'bg-[#dce3da]'
                  }`}
                >
                  <View
                    className="h-full bg-[#c6ad78]"
                    style={{ width: `${fill}%` }}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Right Stage: Editorial Text + Live Animation */}
        <View className="flex-1 justify-between gap-3">
          <View className="gap-1">
            <Text className="text-[11px] font-bold tracking-wider text-[#b69d68]">
              {step.eyebrow}
            </Text>
            <Text
              style={SERIF_STYLE}
              className="text-xl font-semibold text-[#15382f]"
            >
              {headline}
            </Text>
            <Text className="text-xs leading-4 text-[#5e7066]">{step.sub}</Text>
          </View>
          {renderLiveStage()}
        </View>
      </View>
    </View>
  );
}
