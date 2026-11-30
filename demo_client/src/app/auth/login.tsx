import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  UserCheck,
} from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { Card } from "@/components/common/Card";
import { Input } from "@/components/common/Input";
import { Button } from "@/components/common/Button";

export default function LoginScreen() {
  const params = useLocalSearchParams<{ portal?: string }>();
  const router = useRouter();
  const { currentUser, login } = useApp();

  const [portal, setPortal] = useState<"user" | "admin">(
    params.portal === "admin" ? "admin" : "user"
  );
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setPortal(params.portal === "admin" ? "admin" : "user");
    setError("");
  }, [params.portal]);

  useEffect(() => {
    if (currentUser) {
      router.replace(currentUser.role === "customer" ? "/user" : "/admin");
    }
  }, [currentUser, router]);

  const handleSubmit = () => {
    setError("");
    if (!username.trim() || !password) {
      setError("Please enter both username and password.");
      return;
    }
    const res = login({ portal, username, password, address });
    if (!res.ok) {
      setError(res.error || "Sign in failed.");
      return;
    }
    router.replace(res.role === "customer" ? "/user" : "/admin");
  };

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[540px]">
        <Pressable
          onPress={() => router.push("/")}
          className="mb-4 flex-row items-center gap-1.5"
        >
          <ArrowLeft size={16} color="#60776b" />
          <Text className="text-xs text-[#60776b]">Back to home</Text>
        </Pressable>

        <Card className="p-7">
          <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
            {portal === "admin" ? "ADMINISTRATION PORTAL" : "BUYER PORTAL"}
          </Text>
          <Text className="mt-2 font-serif text-3xl font-medium text-forest">
            Sign in to TashKent
          </Text>
          <Text className="mt-1 text-xs text-[#738078]">
            Choose your portal below to continue with your account.
          </Text>

          <View className="my-5 flex-row gap-2 rounded-lg bg-[#f1f4ef] p-1">
            <Pressable
              onPress={() => {
                setPortal("user");
                setError("");
              }}
              className={`flex-1 flex-row items-center justify-center gap-2 rounded-md py-2.5 ${
                portal === "user" ? "bg-forest" : ""
              }`}
            >
              <UserCheck
                size={15}
                color={portal === "user" ? "#fff" : "#52645c"}
              />
              <Text
                className={`text-xs font-semibold ${
                  portal === "user" ? "text-white" : "text-[#52645c]"
                }`}
              >
                User Sign In
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setPortal("admin");
                setError("");
              }}
              className={`flex-1 flex-row items-center justify-center gap-2 rounded-md py-2.5 ${
                portal === "admin" ? "bg-forest" : ""
              }`}
            >
              <Building2
                size={15}
                color={portal === "admin" ? "#fff" : "#52645c"}
              />
              <Text
                className={`text-xs font-semibold ${
                  portal === "admin" ? "text-white" : "text-[#52645c]"
                }`}
              >
                Admin Sign In
              </Text>
            </Pressable>
          </View>

          {!!error && (
            <View className="mb-4 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3">
              <Text className="text-xs text-[#b42318]">{error}</Text>
            </View>
          )}

          <View className="gap-3.5">
            <Input
              label="Username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              placeholder={
                portal === "admin" ? "e.g. admin or manager" : "e.g. sindhu"
              }
            />
            <Input
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Enter your password"
            />
            {portal === "admin" && (
              <Input
                label="Office Address (optional)"
                value={address}
                onChangeText={setAddress}
                placeholder="Update office address for this session"
              />
            )}
            <Button
              title={
                portal === "admin" ? "Enter Admin Portal" : "Enter Buyer Portal"
              }
              onPress={handleSubmit}
              fullWidth
              icon={<ArrowRight size={16} color="#18342e" />}
            />
          </View>

          <View className="mt-5 flex-row flex-wrap items-center gap-2 border-t border-[#edf0eb] pt-4">
            <Text className="text-xs text-[#849188]">Quick demo fill:</Text>
            {portal === "user" ? (
              <>
                <Pressable
                  onPress={() => {
                    setUsername("sindhu");
                    setPassword("password123");
                    setError("");
                  }}
                  className="rounded-md border border-[#dce3da] bg-white px-2.5 py-1.5"
                >
                  <Text className="text-xs font-semibold text-forest-ink">
                    Sindhu (Customer)
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setUsername("rahul");
                    setPassword("password123");
                    setError("");
                  }}
                  className="rounded-md border border-[#dce3da] bg-white px-2.5 py-1.5"
                >
                  <Text className="text-xs font-semibold text-forest-ink">
                    Rahul (Customer)
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable
                  onPress={() => {
                    setUsername("admin");
                    setPassword("password123");
                    setError("");
                  }}
                  className="rounded-md border border-[#dce3da] bg-white px-2.5 py-1.5"
                >
                  <Text className="text-xs font-semibold text-forest-ink">
                    Admin
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setUsername("manager");
                    setPassword("password123");
                    setError("");
                  }}
                  className="rounded-md border border-[#dce3da] bg-white px-2.5 py-1.5"
                >
                  <Text className="text-xs font-semibold text-forest-ink">
                    Manager
                  </Text>
                </Pressable>
              </>
            )}
          </View>

          <View className="mt-5 flex-row items-center gap-1">
            <Text className="text-xs text-[#68776e]">New buyer?</Text>
            <Pressable onPress={() => router.push("/auth/register")}>
              <Text className="text-xs font-bold text-forest-soft">
                Create an account →
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}
