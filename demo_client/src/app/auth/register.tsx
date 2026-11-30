import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ArrowLeft, ArrowRight } from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { Card } from "@/components/common/Card";
import { Input } from "@/components/common/Input";
import { Button } from "@/components/common/Button";

export default function RegisterScreen() {
  const router = useRouter();
  const { currentUser, register } = useApp();
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    username: "",
    phone: "",
    email: "",
    address: "",
    password: "",
  });
  const [error, setError] = useState("");

  useEffect(() => {
    if (currentUser) {
      router.replace(currentUser.role === "customer" ? "/user" : "/admin");
    }
  }, [currentUser, router]);

  const handleSubmit = () => {
    setError("");
    if (
      !form.first_name.trim() ||
      !form.last_name.trim() ||
      !form.username.trim() ||
      !form.phone.trim() ||
      !form.email.trim()
    ) {
      setError("Please fill all required fields.");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    const res = register(form);
    if (!res.ok) {
      setError(res.error || "Registration failed.");
      return;
    }
    router.replace("/user");
  };

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[600px]">
        <Pressable
          onPress={() => router.push("/")}
          className="mb-4 flex-row items-center gap-1.5"
        >
          <ArrowLeft size={16} color="#60776b" />
          <Text className="text-xs text-[#60776b]">Back to home</Text>
        </Pressable>

        <Card className="p-7">
          <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
            BUYER REGISTRATION
          </Text>
          <Text className="mt-2 font-serif text-3xl font-medium text-forest">
            Create your buyer account
          </Text>
          <Text className="mt-1 mb-5 text-xs text-[#738078]">
            Register as a customer to explore layouts, claim fractional plot
            shares, and manage your trusted agreements.
          </Text>

          {!!error && (
            <View className="mb-4 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3">
              <Text className="text-xs text-[#b42318]">{error}</Text>
            </View>
          )}

          <View className="gap-3.5">
            <View className="flex-row flex-wrap gap-3">
              <Input
                label="First name"
                value={form.first_name}
                onChangeText={(first_name) => setForm({ ...form, first_name })}
                placeholder="First name"
                className="min-w-[140px] flex-1"
              />
              <Input
                label="Last name"
                value={form.last_name}
                onChangeText={(last_name) => setForm({ ...form, last_name })}
                placeholder="Last name"
                className="min-w-[140px] flex-1"
              />
            </View>
            <View className="flex-row flex-wrap gap-3">
              <Input
                label="Username"
                value={form.username}
                onChangeText={(username) => setForm({ ...form, username })}
                autoCapitalize="none"
                placeholder="Choose a username"
                className="min-w-[140px] flex-1"
              />
              <Input
                label="Phone number"
                value={form.phone}
                onChangeText={(phone) => setForm({ ...form, phone })}
                keyboardType="phone-pad"
                placeholder="+91 90000 00000"
                className="min-w-[140px] flex-1"
              />
            </View>
            <Input
              label="Email address"
              value={form.email}
              onChangeText={(email) => setForm({ ...form, email })}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="you@example.com"
            />
            <Input
              label="Address (optional)"
              value={form.address}
              onChangeText={(address) => setForm({ ...form, address })}
              placeholder="Residential address"
            />
            <Input
              label="Password (min 8 characters)"
              value={form.password}
              onChangeText={(password) => setForm({ ...form, password })}
              secureTextEntry
              placeholder="Minimum 8 characters"
            />
            <Button
              title="Create Account & Explore Plots"
              onPress={handleSubmit}
              fullWidth
              icon={<ArrowRight size={16} color="#18342e" />}
            />
          </View>

          <View className="mt-5 flex-row items-center gap-1">
            <Text className="text-xs text-[#68776e]">Already registered?</Text>
            <Pressable onPress={() => router.push("/auth/login?portal=user")}>
              <Text className="text-xs font-bold text-forest-soft">
                Sign in →
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}
