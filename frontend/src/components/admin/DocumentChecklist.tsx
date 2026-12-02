import React from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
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
  const handleFilePickWeb = (key: LandDocKey, file?: File | null) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    onUpdateDoc(key, {
      fileName: file.name,
      fileUrl: url,
      fileObj: file,
      verified: true,
    });
  };

  return (
    <Card>
      <Text className="mb-3 text-sm font-medium text-black">
        Upload each document file and enter its reference number before
        proceeding to plots.
      </Text>

      {docs.map((doc, idx) => {
        const isUploaded = Boolean(doc.fileName);
        return (
          <View
            key={doc.key}
            className={`py-3.5 ${idx > 0 ? 'border-t border-slate-100' : ''}`}
          >
            <View className="mb-2.5 flex-row items-center justify-between">
              <Text className="flex-1 pr-2 text-base font-medium text-black">
                {doc.label} <Text className="text-rose-600">*</Text>
              </Text>
              <Badge
                label={isUploaded ? 'uploaded' : 'required'}
                variant={isUploaded ? 'success' : 'warning'}
              />
            </View>

            <View className="mb-2.5 flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#c9d3c5] bg-[#f7f8f4] px-3.5 py-2.5">
              <Text
                numberOfLines={1}
                className={`flex-1 text-sm ${
                  isUploaded
                    ? 'font-medium text-emerald-700'
                    : 'font-normal text-black'
                }`}
              >
                {isUploaded
                  ? `✓ Successfully uploaded: ${doc.fileName}`
                  : '📄 No document file uploaded'}
              </Text>
              {Platform.OS === 'web' && (
                <label className="cursor-pointer rounded-lg bg-[#15382f] px-4 py-2 text-xs font-semibold text-white">
                  {isUploaded ? 'Change File' : 'Upload Doc'}
                  <input
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    onChange={(e) =>
                      handleFilePickWeb(doc.key, e.target.files?.[0])
                    }
                    style={{ display: 'none' }}
                  />
                </label>
              )}
            </View>

            <TextInput
              placeholder="Document / Certificate Ref #"
              placeholderTextColor="#8B968E"
              value={doc.referenceNumber}
              onChangeText={(val) =>
                onUpdateDoc(doc.key, { referenceNumber: val })
              }
              className="rounded-xl border border-[#DFD8C8] bg-white px-3.5 py-2.5 text-sm font-bold text-black"
            />
          </View>
        );
      })}
    </Card>
  );
}
