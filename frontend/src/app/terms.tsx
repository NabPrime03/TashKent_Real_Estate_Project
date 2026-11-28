import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Navbar } from '@/components/common/Navbar';
import { Card } from '@/components/common/Card';
import {
  DEFAULT_TERMS,
  TermsContent,
  termsService,
} from '@/services/termsService';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function TermsScreen() {
  const [terms, setTerms] = useState<TermsContent>(DEFAULT_TERMS);

  useEffect(() => {
    termsService.getTerms().then(setTerms);
  }, []);

  return (
    <View className="flex-1 bg-[#FCFBF7]">
      <Navbar />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <View className="mx-auto w-full max-w-4xl">
          <Pressable
            onPress={() => router.back()}
            className="mb-4 self-start rounded-full border border-[#DFD8C8] bg-white px-4 py-2"
          >
            <Text className="text-xs font-bold text-[#154F47]">← Back</Text>
          </Pressable>

          <Card className="p-7">
            <View className="mb-5 border-b border-[#EFEAE0] pb-4">
              <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#C9825B]">
                LEGAL COVENANT
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-3xl font-bold text-[#154F47]"
              >
                {terms.title}
              </Text>
              <Text className="mt-1 text-xs text-[#5C6B62]">
                {terms.subtitle}
              </Text>
            </View>

            {terms.sections.map((sec) => (
              <View key={sec.number} className="mb-4">
                <Text className="text-sm font-bold text-[#154F47]">
                  {sec.number}. {sec.heading}
                </Text>
                <Text className="mt-1 text-xs leading-5 text-[#5C6B62]">
                  {sec.body}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}
