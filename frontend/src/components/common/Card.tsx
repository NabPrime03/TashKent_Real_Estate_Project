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
      className={`overflow-hidden rounded-xl border border-[#e7ebe4] bg-white p-5 ${className}`}
      {...rest}
    >
      {accent !== 'none' ? (
        <View
          className={`absolute left-0 right-0 top-0 h-[3px] ${
            accent === 'copper' ? 'bg-[#b69d68]' : 'bg-[#1d4d40]'
          }`}
        />
      ) : null}
      {children}
    </View>
  );
}
