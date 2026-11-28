import React, { useEffect } from "react";
import { Stack, useRouter } from "expo-router";
import { useApp } from "@/context/AppContext";

export default function UserLayout() {
  const { currentUser, hydrated } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (hydrated && (!currentUser || currentUser.role !== "customer")) {
      router.replace("/auth/login?portal=user");
    }
  }, [hydrated, currentUser, router]);

  if (!currentUser || currentUser.role !== "customer") return null;

  return <Stack screenOptions={{ headerShown: false }} />;
}
