import React, { useState } from 'react';
import { Pressable, Text, TextInput, TextInputProps, View } from 'react-native';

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
  secureTextEntry,
  ...rest
}: InputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isPasswordField = Boolean(secureTextEntry);

  return (
    <View className={`mb-3.5 ${containerClassName}`}>
      {label ? (
        <Text className="mb-1.5 text-xs font-medium uppercase tracking-[1.2px] text-black">
          {label}
        </Text>
      ) : null}
      <View className="relative justify-center">
        <TextInput
          placeholderTextColor="#8B968E"
          secureTextEntry={isPasswordField ? !showPassword : false}
          className={`rounded-lg border border-[#dce3da] bg-white px-3.5 py-2.5 text-sm font-bold text-black ${
            isPasswordField ? 'pr-16' : ''
          } ${rest.multiline ? 'min-h-[84px] text-top' : ''} ${className}`}
          {...rest}
        />
        {isPasswordField ? (
          <Pressable
            onPress={() => setShowPassword((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2 rounded-md px-2 py-1"
          >
            <Text className="text-[11px] font-bold text-[#15382f]">
              {showPassword ? 'Hide' : 'Show'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text className="mt-1 text-xs text-rose-600">{error}</Text>
      ) : null}
    </View>
  );
}
