import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { CreditCard, Trash2 } from 'lucide-react-native';
import { SavedPaymentMethod } from '@/types';
import { bookingService } from '@/services/bookingService';
import { showAlert } from '@/utils/alert';

interface SavedPaymentsModalProps {
  visible: boolean;
  onClose: () => void;
  onChanged?: (methods: SavedPaymentMethod[]) => void;
}

export function SavedPaymentsModal({
  visible,
  onClose,
  onChanged,
}: SavedPaymentsModalProps) {
  const [methods, setMethods] = useState<SavedPaymentMethod[]>([]);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await bookingService.getSavedPaymentMethods();
      setMethods(data);
      onChanged?.(data);
    } catch (err: any) {
      showAlert('Error', err?.message || 'Could not load saved payment methods.');
    } finally {
      setLoading(false);
    }
  }, [onChanged]);

  useEffect(() => {
    if (visible) load();
  }, [visible, load]);

  const handleDelete = async (item: SavedPaymentMethod) => {
    setDeletingId(item.id);
    try {
      await bookingService.deleteSavedPaymentMethod(item.id);
      const next = methods.filter((m) => m.id !== item.id);
      setMethods(next);
      onChanged?.(next);
    } catch (err: any) {
      showAlert('Delete Failed', err?.message || 'Could not delete saved payment method.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-black/45 p-4">
        <View className="max-h-[80%] w-full max-w-md rounded-2xl border border-[#e2e7df] bg-white p-6">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1">
              <Text className="text-xs font-bold uppercase tracking-[1.6px] text-[#b69d68]">
                PAYMENT METHODS
              </Text>
              <Text className="mt-1 text-xl font-bold text-[#15382f]">
                Saved Payments
              </Text>
              <Text className="mt-0.5 text-xs text-[#5C6B62]">
                View or remove your saved cards, UPI IDs, and banks
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              className="rounded-full border border-[#e2e7df] px-3.5 py-1.5"
            >
              <Text className="text-xs font-semibold text-[#5C6B62]">
                Close
              </Text>
            </Pressable>
          </View>

          {loading ? (
            <View className="items-center py-10">
              <ActivityIndicator size="large" color="#15382f" />
            </View>
          ) : methods.length === 0 ? (
            <View className="mt-5 items-center rounded-xl bg-[#f7f8f4] p-6">
              <CreditCard size={24} color="#849188" strokeWidth={1.8} />
              <Text className="mt-2 text-sm font-bold text-[#15382f]">
                No saved payment methods
              </Text>
              <Text className="mt-1 text-center text-xs text-[#5C6B62]">
                Select &quot;Secure &amp; save&quot; during checkout to store a card, UPI ID, or bank for faster payments.
              </Text>
            </View>
          ) : (
            <ScrollView className="mt-4 max-h-80">
              <View className="gap-2.5">
                {methods.map((m) => (
                  <View
                    key={m.id}
                    className="flex-row items-center justify-between gap-3 rounded-xl border border-[#e2e7df] bg-[#f7f8f4] p-3.5"
                  >
                    <View className="flex-1">
                      <View className="flex-row items-center gap-2">
                        <View className="rounded border border-[#dce3da] bg-white px-1.5 py-0.5">
                          <Text className="text-[10px] font-extrabold text-[#15382f]">
                            {m.badge || m.method_type.toUpperCase()}
                          </Text>
                        </View>
                        <Text className="text-sm font-bold text-[#15382f]">
                          {m.title}
                        </Text>
                      </View>
                      <Text className="mt-1 text-xs text-[#5C6B62]">
                        {m.label}
                        {m.expiry ? ` • Exp ${m.expiry}` : ''}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => handleDelete(m)}
                      disabled={deletingId === m.id}
                      className="flex-row items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 active:opacity-75"
                    >
                      {deletingId === m.id ? (
                        <ActivityIndicator size="small" color="#be123c" />
                      ) : (
                        <>
                          <Trash2 size={14} color="#be123c" strokeWidth={2} />
                          <Text className="text-xs font-bold text-rose-700">
                            Delete
                          </Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}
