import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import lottie from 'lottie-web';

interface LottieBoxProps {
  animationData: object;
  loop?: boolean;
  size?: number;
}

export function LottieBox({
  animationData,
  loop = true,
  size = 150,
}: LottieBoxProps) {
  const containerRef = useRef<any>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || !containerRef.current) return;
    const anim = lottie.loadAnimation({
      container: containerRef.current,
      renderer: 'svg',
      loop,
      autoplay: true,
      animationData,
    });
    return () => anim.destroy();
  }, [animationData, loop]);

  if (Platform.OS !== 'web') {
    return (
      <View
        style={{ width: size, height: size }}
        className="items-center justify-center"
      >
        <ActivityIndicator size="large" color="#15382f" />
      </View>
    );
  }

  return (
    <View
      ref={containerRef}
      style={{ width: size, height: size }}
      className="items-center justify-center overflow-hidden"
    />
  );
}
