import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

export interface PillOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: [PillOption<T>, PillOption<T>];
  value: T;
  onChange: (value: T) => void;
  width?: number;
  height?: number;
}

export function SlidingPillSwitch<T extends string>({
  options,
  value,
  onChange,
  width = 216,
  height = 38,
}: Props<T>) {
  const padding = 3;
  const thumbWidth = (width - padding * 2) / 2;
  const activeIndex = value === options[0].value ? 0 : 1;
  const translateX = useRef(new Animated.Value(activeIndex * thumbWidth)).current;

  useEffect(() => {
    Animated.spring(translateX, {
      toValue: activeIndex * thumbWidth,
      useNativeDriver: true,
      bounciness: 6,
      speed: 18,
    }).start();
  }, [activeIndex, thumbWidth, translateX]);

  return (
    <View style={[styles.track, { width, height, padding, borderRadius: height / 2 }]}>
      <Animated.View
        style={[
          styles.thumb,
          {
            width: thumbWidth,
            height: height - padding * 2,
            borderRadius: (height - padding * 2) / 2,
            transform: [{ translateX }],
          },
        ]}
      />
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            style={[styles.option, { width: thumbWidth }]}
            onPress={() => onChange(opt.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
          >
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e2e8f0',
    position: 'relative',
  },
  thumb: {
    position: 'absolute',
    left: 3,
    top: 3,
    backgroundColor: '#0f172a',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  option: {
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  labelActive: {
    color: '#ffffff',
  },
});
