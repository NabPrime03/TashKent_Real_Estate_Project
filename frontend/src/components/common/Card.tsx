import React from 'react';
import { View, ViewProps } from 'react-native';

interface CardProps extends ViewProps {
  className?: string;
  accent?: 'copper' | 'forest' | 'none';
  children: React.ReactNode;
}

export function Card({
  className = '',
  accent = 'none',
  children,
  ...rest
}: CardProps) {
  return (
    <View
      className={`overflow-hidden rounded-xl border border-[#E2DCD0] bg-white p-5 ${className}`}
      {...rest}
    >
      {accent !== 'none' ? (
        <View
          className={`absolute left-0 right-0 top-0 h-[3px] ${
            accent === 'copper' ? 'bg-[#C9825B]' : 'bg-[#154F47]'
          }`}
        />
      ) : null}
      {children}
    </View>
  );
}
