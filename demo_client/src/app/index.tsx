import React, { useEffect } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  FileCheck2,
  Layers,
  Lock,
  ShieldCheck,
} from "lucide-react-native";
import { useApp } from "@/context/AppContext";

export default function LandingScreen() {
  const { state, currentUser, hydrated } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (hydrated && currentUser) {
      router.replace(currentUser.role === "customer" ? "/user" : "/admin");
    }
  }, [hydrated, currentUser, router]);

  const activeLands = state.lands.filter((l) => l.status === "active").length;
  const availablePlots = state.plots.filter(
    (p) =>
      p.status === "available" ||
      (p.available_units > 0 && p.status === "reserved")
  ).length;

  return (
    <ScrollView className="flex-1 bg-cream">
      {/* Hero */}
      <View className="bg-forest px-5 py-12">
        <View className="mx-auto w-full max-w-[1180px] flex-row flex-wrap items-center justify-between gap-10">
          <View className="flex-1 min-w-[290px] max-w-[540px]">
            <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
              A SMARTER WAY TO OWN LAND
            </Text>
            <Text className="mt-4 font-serif text-5xl font-medium leading-tight text-white">
              Own a piece of{"\n"}
              <Text className="italic text-gold-light">what's next.</Text>
            </Text>
            <Text className="mt-4 text-sm leading-6 text-[#c4d0c9]">
              Explore thoughtfully planned plots, verify legal records, preview
              fractional ownership from 1% to 100%, and manage your trusted
              agreement — all in one place.
            </Text>

            <View className="mt-7 flex-row flex-wrap items-center gap-3">
              <Pressable
                onPress={() => router.push("/auth/login?portal=user")}
                className="flex-row items-center gap-2 rounded-lg bg-gold px-5 py-3.5 active:opacity-85"
              >
                <Text className="text-sm font-bold text-forest-ink">
                  User Sign In
                </Text>
                <ArrowRight size={16} color="#18342e" />
              </Pressable>
              <Pressable
                onPress={() => router.push("/auth/login?portal=admin")}
                className="rounded-lg border border-white/35 bg-white/10 px-5 py-3.5 active:opacity-85"
              >
                <Text className="text-sm font-semibold text-white">
                  Admin Sign In
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push("/auth/register")}
                className="px-3 py-2"
              >
                <Text className="text-sm font-semibold text-gold-pale">
                  Register
                </Text>
              </Pressable>
            </View>

            <View className="mt-10 flex-row gap-8">
              <View>
                <Text className="font-serif text-3xl text-gold-pale">
                  {activeLands}
                </Text>
                <Text className="text-[11px] text-[#bdcbc3]">
                  Active projects
                </Text>
              </View>
              <View>
                <Text className="font-serif text-3xl text-gold-pale">
                  {availablePlots}
                </Text>
                <Text className="text-[11px] text-[#bdcbc3]">Plots open</Text>
              </View>
              <View>
                <Text className="font-serif text-3xl text-gold-pale">
                  1%–100%
                </Text>
                <Text className="text-[11px] text-[#bdcbc3]">
                  Flexible share
                </Text>
              </View>
            </View>
          </View>

          {/* Mini Layout Preview Card */}
          <View className="w-full max-w-[430px] rounded-2xl bg-cream-card p-5">
            <View className="flex-row justify-between">
              <Text className="text-[9px] font-bold tracking-widest text-[#66796f]">
                PROPERTY OVERVIEW
              </Text>
              <Text className="text-[9px] font-bold tracking-widest text-[#55764e]">
                ● VERIFIED
              </Text>
            </View>
            <View className="relative my-4 flex-row flex-wrap justify-between gap-1.5 rounded-lg bg-[#e4e8dc] p-3">
              {["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4", "C1", "C2", "C3", "C4"].map(
                (code, idx) => {
                  const bg =
                    idx === 1 || idx === 6
                      ? "bg-[#e7c99a]"
                      : idx === 3
                      ? "bg-[#c7c7bb]"
                      : "bg-[#d2dfc8]";
                  return (
                    <View
                      key={code}
                      className={`w-[23%] items-center justify-center rounded border border-[#9fb49b] py-4 ${bg}`}
                    >
                      <Text className="text-[11px] font-semibold text-[#345c46]">
                        {code}
                      </Text>
                    </View>
                  );
                }
              )}
            </View>
            <View className="flex-row items-center justify-between">
              <View className="flex-row gap-4">
                <View className="flex-row items-center gap-1.5">
                  <View className="h-2.5 w-2.5 rounded-full bg-[#91b58b]" />
                  <Text className="text-[10px] text-[#66796f]">Available</Text>
                </View>
                <View className="flex-row items-center gap-1.5">
                  <View className="h-2.5 w-2.5 rounded-full bg-[#d8ae6f]" />
                  <Text className="text-[10px] text-[#66796f]">Reserved</Text>
                </View>
                <View className="flex-row items-center gap-1.5">
                  <View className="h-2.5 w-2.5 rounded-full bg-[#9ca6a0]" />
                  <Text className="text-[10px] text-[#66796f]">Sold</Text>
                </View>
              </View>
              <View className="flex-row items-center gap-1">
                <ShieldCheck size={14} color="#28463a" />
                <Text className="text-[10px] font-semibold text-[#28463a]">
                  Trusted Agreement
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Platform Highlights */}
      <View className="mx-auto w-full max-w-[1180px] px-5 py-12">
        <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
          PLATFORM HIGHLIGHTS
        </Text>
        <Text className="mt-2 mb-6 font-serif text-3xl font-medium text-forest-ink">
          Built for transparent land ownership
        </Text>

        <View className="flex-row flex-wrap gap-4">
          {[
            {
              icon: <FileCheck2 size={22} color="#173b31" />,
              title: "Verified Docs",
              desc: "Every land project requires verified Ownership Record, EC, and NOC references before publishing.",
            },
            {
              icon: <Compass size={22} color="#173b31" />,
              title: "Visual Maps",
              desc: "Inspect interactive plot layouts alongside Google Maps coordinates and site views.",
            },
            {
              icon: <Layers size={22} color="#173b31" />,
              title: "1%–100% Ownership",
              desc: "Claim exact fractional units or full plot ownership with instant sq.ft and pricing calculation.",
            },
            {
              icon: <Lock size={22} color="#173b31" />,
              title: "Trusted Agreement",
              desc: "Protected by a clear ownership agreement with Full Payment or flexible EMI plans.",
            },
          ].map((h) => (
            <View
              key={h.title}
              className="min-w-[240px] flex-1 rounded-xl border border-cream-border bg-white p-5"
            >
              {h.icon}
              <Text className="mt-3 font-serif text-xl font-medium text-forest-ink">
                {h.title}
              </Text>
              <Text className="mt-2 text-xs leading-5 text-[#68776e]">
                {h.desc}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Legal Transparency Strip */}
      <View className="bg-cream-sage px-5 py-8">
        <View className="mx-auto w-full max-w-[1180px] flex-row flex-wrap gap-6">
          <View className="min-w-[220px] flex-1 flex-row items-start gap-3">
            <ShieldCheck size={22} color="#52785e" />
            <View className="flex-1">
              <Text className="text-sm font-bold text-forest-ink">
                Ownership Record
              </Text>
              <Text className="mt-1 text-xs text-[#78877e]">
                Verified Title Deed reference for every listed project
              </Text>
            </View>
          </View>
          <View className="min-w-[220px] flex-1 flex-row items-start gap-3">
            <FileCheck2 size={22} color="#52785e" />
            <View className="flex-1">
              <Text className="text-sm font-bold text-forest-ink">
                Encumbrance Certificate (EC)
              </Text>
              <Text className="mt-1 text-xs text-[#78877e]">
                Clear encumbrance history checked prior to listing
              </Text>
            </View>
          </View>
          <View className="min-w-[220px] flex-1 flex-row items-start gap-3">
            <CheckCircle2 size={22} color="#52785e" />
            <View className="flex-1">
              <Text className="text-sm font-bold text-forest-ink">
                No Objection Certificate (NOC)
              </Text>
              <Text className="mt-1 text-xs text-[#78877e]">
                Applicable authority approvals verified on record
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Footer */}
      <View className="bg-forest-dark px-5 py-6">
        <View className="mx-auto w-full max-w-[1180px] flex-row flex-wrap items-center justify-between gap-2">
          <Text className="text-xs tracking-[1.4px] text-white">
            TASHKENT <Text className="font-bold">REAL ESTATE</Text>
          </Text>
          <Text className="text-[11px] text-[#92a79b]">
            © 2026 Tashkent Real Estate · React Native &amp; NativeWind
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}
