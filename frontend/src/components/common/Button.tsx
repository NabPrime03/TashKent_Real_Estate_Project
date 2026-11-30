import React from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'danger' | 'accent';
  loading?: boolean;
  disabled?: boolean;
  className?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  className = '',
}: ButtonProps) {
  const isDisabled = disabled || loading;

  const containerStyle =
    variant === 'outline'
      ? 'border border-[#D5CEC0] bg-white'
      : variant === 'danger'
        ? 'bg-rose-700'
        : variant === 'accent'
          ? 'bg-[#b69d68]'
          : 'bg-[#15382f]';

  const textStyle =
    variant === 'outline' ? 'text-[#15382f]' : 'text-[#f7f8f4]';

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      className={`items-center justify-center rounded-lg px-5 py-3.5 ${containerStyle} ${
        isDisabled ? 'opacity-50' : 'active:opacity-85'
      } ${className}`}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'outline' ? '#15382f' : '#f7f8f4'}
        />
      ) : (
        <Text className={`text-xs font-bold uppercase tracking-[1.2px] ${textStyle}`}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}
