import React from 'react';
import { Text, View } from 'react-native';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function getStatusVariant(status: string): BadgeVariant {
  switch (status.toLowerCase()) {
    case 'available':
    case 'active':
    case 'paid':
    case 'confirmed':
    case 'verified':
      return 'success';
    case 'reserved':
    case 'pending':
    case 'payment_pending':
    case 'draft':
      return 'warning';
    case 'sold':
    case 'cancelled':
    case 'failed':
    case 'blocked':
    case 'closed':
      return 'danger';
    default:
      return 'neutral';
  }
}

const VARIANT_CLASSES: Record<BadgeVariant, { bg: string; text: string }> = {
  success: { bg: 'bg-emerald-100', text: 'text-emerald-800' },
  warning: { bg: 'bg-amber-100', text: 'text-amber-800' },
  danger: { bg: 'bg-rose-100', text: 'text-rose-800' },
  info: { bg: 'bg-sky-100', text: 'text-sky-800' },
  neutral: { bg: 'bg-slate-100', text: 'text-slate-700' },
};

export function Badge({
  label,
  variant = 'neutral',
}: {
  label: string;
  variant?: BadgeVariant;
}) {
  const styles = VARIANT_CLASSES[variant];
  return (
    <View className={`rounded-full px-2.5 py-1 ${styles.bg}`}>
      <Text className={`text-[11px] font-bold uppercase ${styles.text}`}>
        {label.replace(/_/g, ' ')}
      </Text>
    </View>
  );
}
