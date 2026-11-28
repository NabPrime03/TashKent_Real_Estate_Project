import React from 'react';
import { Text, TextInput, TextInputProps, View } from 'react-native';

interface InputProps extends TextInputProps {
  label?: string;
  containerClassName?: string;
  error?: string;
}

export function Input({
  label,
  containerClassName = '',
  error,
  className = '',
  ...rest
}: InputProps) {
  return (
    <View className={`mb-3.5 ${containerClassName}`}>
      {label ? (
        <Text className="mb-1.5 text-[10px] font-bold uppercase tracking-[1.3px] text-[#5C6B62]">
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor="#8B968E"
        className={`rounded-lg border border-[#DED8CA] bg-[#FCFBF7] px-3.5 py-2.5 text-sm text-[#154F47] ${
          rest.multiline ? 'min-h-[84px] text-top' : ''
        } ${className}`}
        {...rest}
      />
      {error ? (
        <Text className="mt-1 text-xs text-rose-600">{error}</Text>
      ) : null}
    </View>
  );
}
