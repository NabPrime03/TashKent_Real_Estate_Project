import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { LandDocKey, LandVerificationDoc } from '@/types';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';

interface DocumentChecklistProps {
  docs: LandVerificationDoc[];
  onUpdateDoc: (key: LandDocKey, patch: Partial<LandVerificationDoc>) => void;
}

export function DocumentChecklist({
  docs,
  onUpdateDoc,
}: DocumentChecklistProps) {
  return (
    <Card>
      <Text className="mb-3 text-xs text-slate-500">
        Enter reference numbers and verify Ownership Record, EC, and NOC before
        publishing this land.
      </Text>

      {docs.map((doc, idx) => (
        <View
          key={doc.key}
          className={`py-3 ${idx > 0 ? 'border-t border-slate-100' : ''}`}
        >
          <View className="mb-2 flex-row items-center justify-between">
            <Text className="flex-1 pr-2 text-sm font-bold text-slate-800">
              {doc.label}
            </Text>
            <Badge
              label={doc.verified ? 'verified' : 'pending'}
              variant={doc.verified ? 'success' : 'warning'}
            />
          </View>

          <View className="flex-row items-center gap-2">
            <TextInput
              placeholder="Document / Certificate Ref #"
              placeholderTextColor="#8B968E"
              value={doc.referenceNumber}
              onChangeText={(val) =>
                onUpdateDoc(doc.key, { referenceNumber: val })
              }
              className="flex-1 rounded-xl border border-[#DFD8C8] bg-[#F8F8F5] px-3 py-2 text-xs text-[#1B4332]"
            />
            <Pressable
              onPress={() =>
                onUpdateDoc(doc.key, { verified: !doc.verified })
              }
              className={`rounded-xl px-3.5 py-2 ${
                doc.verified ? 'bg-[#1B4332]' : 'bg-[#EFEAE0]'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  doc.verified ? 'text-[#F8F8F5]' : 'text-[#1B4332]'
                }`}
              >
                {doc.verified ? '✓ Verified' : 'Mark Verified'}
              </Text>
            </Pressable>
          </View>
        </View>
      ))}
    </Card>
  );
}
