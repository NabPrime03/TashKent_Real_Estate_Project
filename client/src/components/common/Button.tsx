import React from "react";
import { Pressable, Text, View } from "react-native";

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  disabled?: boolean;
  icon?: React.ReactNode;
  fullWidth?: boolean;
  className?: string;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled = false,
  icon,
  fullWidth = false,
  className = "",
}: ButtonProps) {
  const base =
    "flex-row items-center justify-center gap-2 rounded-lg px-4 py-3 active:opacity-85";
  const widthCls = fullWidth ? "w-full" : "";
  const disabledCls = disabled ? "opacity-50" : "";

  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary: "bg-gold",
    secondary: "bg-forest-mid",
    outline: "bg-white border border-[#dce3da]",
    danger: "bg-white border border-[#f5c2c0]",
    ghost: "bg-transparent px-2 py-1.5",
  };

  const textVariants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary: "text-forest-ink font-bold text-sm",
    secondary: "text-white font-semibold text-sm",
    outline: "text-forest-ink font-semibold text-xs",
    danger: "text-[#b42318] font-semibold text-xs",
    ghost: "text-forest-soft font-semibold text-xs",
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`${base} ${variants[variant]} ${widthCls} ${disabledCls} ${className}`}
    >
      {icon && <View>{icon}</View>}
      <Text className={textVariants[variant]}>{title}</Text>
    </Pressable>
  );
}
