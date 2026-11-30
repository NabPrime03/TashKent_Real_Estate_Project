import React, { useEffect } from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { Stack } from "expo-router";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { AppProvider } from "@/context/AppContext";
import { Navbar } from "@/components/common/Navbar";
import "../../global.css";

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const id = "tashkent-google-fonts";
      if (!document.getElementById(id)) {
        const link = document.createElement("link");
        link.id = id;
        link.rel = "stylesheet";
        link.href =
          "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;1,500;1,600&display=swap";
        document.head.appendChild(link);
      }
    }
  }, []);

  return (
    <SafeAreaProvider>
      <AppProvider>
        <SafeAreaView className="flex-1 bg-cream" edges={["top"]}>
          <Navbar />
          <View className="flex-1">
            <Stack screenOptions={{ headerShown: false }} />
          </View>
        </SafeAreaView>
      </AppProvider>
    </SafeAreaProvider>
  );
}
