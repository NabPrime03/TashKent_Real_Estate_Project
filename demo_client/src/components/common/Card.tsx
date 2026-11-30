import React from "react";
import { View, ViewProps } from "react-native";

interface CardProps extends ViewProps {
  children: React.ReactNode;
  className?: string;
}

export function Card({ children, className = "", ...rest }: CardProps) {
  return (
    <View
      className={`rounded-xl border border-[#e8ece6] bg-white p-5 mb-4 ${className}`}
      {...rest}
    >
      {children}
    </View>
  );
}
