import React, { useEffect } from "react";
import { Stack, useRouter } from "expo-router";
import { useApp } from "@/context/AppContext";

export default function AdminLayout() {
  const { currentUser, hydrated } = useApp();
  const router = useRouter();

  const isAdmin =
    currentUser &&
    (currentUser.role === "admin" || currentUser.role === "manager");

  useEffect(() => {
    if (hydrated && !isAdmin) {
      router.replace("/auth/login?portal=admin");
    }
  }, [hydrated, isAdmin, router]);

  if (!isAdmin) return null;

  return <Stack screenOptions={{ headerShown: false }} />;
}
