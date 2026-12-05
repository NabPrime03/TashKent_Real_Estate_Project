import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Navbar } from '@/components/common/Navbar';
import { Card } from '@/components/common/Card';
import { SERIF_STYLE } from '@/constants/theme';
import {
  DEFAULT_TERMS,
  TermsContent,
  termsService,
} from '@/services/termsService';

export default function TermsScreen() {
  const [terms, setTerms] = useState<TermsContent>(DEFAULT_TERMS);

  useEffect(() => {
    termsService.getTerms().then(setTerms);
  }, []);

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      <Navbar />
      <ScrollView
        className="flex-1 px-4 sm:px-6 lg:px-8"
        contentContainerStyle={{ paddingTop: 24, paddingBottom: 48 }}
      >
        <View className="mx-auto w-full max-w-[1440px]">
          <Pressable
            onPress={() => router.back()}
            className="mb-4 self-start rounded-full border border-[#dce3da] bg-white px-4 py-2 hover:bg-[#eaf0e8] active:opacity-80"
          >
            <Text className="text-xs font-bold text-[#1d4d40]">← Back</Text>
          </Pressable>

          <Card className="p-6 sm:p-7">
            <View className="mb-5 border-b border-[#e7ebe4] pb-4">
              <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#b69d68]">
                LEGAL COVENANT
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-3xl font-semibold text-[#1d4d40]"
              >
                {terms.title}
              </Text>
              <Text className="mt-1 text-xs text-[#5C6B62]">
                {terms.subtitle}
              </Text>
            </View>

            {terms.sections.map((sec) => (
              <View key={sec.number} className="mb-4">
                <Text className="text-sm font-bold text-[#1d4d40]">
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
