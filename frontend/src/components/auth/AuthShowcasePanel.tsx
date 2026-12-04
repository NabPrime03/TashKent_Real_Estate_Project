import React, { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import lottie from 'lottie-web';

interface AuthShowcasePanelProps {
  phrases: string[];
  subtitle: string;
  footerLabel: string;
  animationData: object;
}

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

/**
 * Editorial showcase panel with cycling typing headlines and a Lottie animation.
 */
export function AuthShowcasePanel({
  phrases,
  subtitle,
  footerLabel,
  animationData,
}: AuthShowcasePanelProps) {
  const [typedText, setTypedText] = useState(phrases[0] || '');
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!phrases.length) return;
    let phraseIdx = 0;
    let charIdx = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      const current = phrases[phraseIdx] || '';
      setTypedText(current.slice(0, charIdx));

      if (!deleting && charIdx < current.length) {
        charIdx += 1;
        timer = setTimeout(tick, 50);
      } else if (!deleting && charIdx === current.length) {
        deleting = true;
        timer = setTimeout(tick, 1400);
      } else if (deleting && charIdx > 0) {
        charIdx -= 1;
        timer = setTimeout(tick, 28);
      } else {
        deleting = false;
        phraseIdx = (phraseIdx + 1) % phrases.length;
        timer = setTimeout(tick, 260);
      }
    };

    tick();
    return () => clearTimeout(timer);
  }, [phrases]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !containerRef.current) return;
    const anim = lottie.loadAnimation({
      container: containerRef.current,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData,
    });
    return () => anim.destroy();
  }, [animationData]);

  return (
    <View className="min-h-[340px] flex-1 justify-between rounded-2xl bg-[#15382f] p-6">
      <View>
        <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#c6ad78]">
          MABREALITIES REGISTRY
        </Text>
        <View className="mt-2 min-h-[38px] justify-center">
          <Text
            style={SERIF_STYLE}
            className="text-2xl font-semibold leading-tight text-[#f7f8f4]"
          >
            {typedText}
            <Text className="text-[#c6ad78]">|</Text>
          </Text>
        </View>
        <Text className="mt-1 text-xs leading-5 text-[#D2E0D7]">
          {subtitle}
        </Text>
      </View>

      <View className="my-4 h-52 w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/5 p-3">
        {Platform.OS === 'web' ? (
          <div
            ref={containerRef}
            style={{ width: '100%', height: '100%' }}
          />
        ) : (
          <View className="items-center justify-center">
            <Text className="text-xs font-semibold text-[#c6ad78]">
              {footerLabel}
            </Text>
          </View>
        )}
      </View>

      <View className="flex-row items-center justify-between border-t border-white/15 pt-3">
        <Text className="text-xs text-[#D2E0D7]">{footerLabel}</Text>
        <Text className="text-xs font-bold text-[#c6ad78]">MabRealities</Text>
      </View>
    </View>
  );
}
