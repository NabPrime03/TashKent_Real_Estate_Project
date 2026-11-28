import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { Card } from "@/components/common/Card";

export default function TermsScreen() {
  const { state } = useApp();
  const router = useRouter();

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[850px]">
        <Pressable
          onPress={() => router.back()}
          className="mb-4 flex-row items-center gap-1.5"
        >
          <ArrowLeft size={16} color="#60776b" />
          <Text className="text-xs text-[#60776b]">Back</Text>
        </Pressable>

        <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
          LEGAL AGREEMENT
        </Text>
        <Text className="mt-2 font-serif text-4xl font-medium text-forest-ink">
          {state.terms.title}
        </Text>
        <Text className="mt-2 mb-6 text-sm text-[#748278]">
          {state.terms.subtitle}
        </Text>

        {state.terms.sections.map((sec) => (
          <Card key={sec.id}>
            <Text className="font-serif text-lg font-medium text-forest">
              {sec.heading}
            </Text>
            <Text className="mt-2 text-sm leading-6 text-[#52645c]">
              {sec.body}
            </Text>
          </Card>
        ))}
      </View>
    </ScrollView>
  );
}
