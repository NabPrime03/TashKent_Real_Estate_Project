import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: 'Georgia, "Times New Roman", serif' } as any)
    : undefined;

export default function LandingPage() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading || !user) return;
    const isAdmin = user.role === 'admin' || user.role === 'manager';
    router.replace(isAdmin ? '/admin' : '/user');
  }, [user, loading]);

  if (loading || user) {
    return (
      <View className="flex-1 items-center justify-center bg-[#FCFBF7]">
        <ActivityIndicator size="large" color="#1B4332" />
        <Text className="mt-3 text-xs font-medium text-[#4A5D52]">
          Loading TashKent Registry...
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-[#FCFBF7]"
      contentContainerStyle={{ paddingBottom: 64 }}
    >
      {/* Top Editorial Header */}
      <View className="border-b border-[#E6E0D4] bg-[#FCFBF7]">
        <View className="mx-auto w-full max-w-6xl flex-row flex-wrap items-center justify-between gap-3 px-5 py-4">
          <View className="flex-row items-center gap-3">
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-[#1B4332]">
              <Text className="text-sm font-extrabold tracking-wider text-[#FCFBF7]">
                TK
              </Text>
            </View>
            <View>
              <Text className="text-lg font-extrabold tracking-tight text-[#1B4332]">
                TashKent
              </Text>
              <Text className="text-[11px] font-medium uppercase tracking-widest text-[#6B7B70]">
                Land & Plot Registry
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-2.5">
            <Pressable
              onPress={() => router.push('/auth/login?portal=user')}
              className="rounded-full bg-[#1B4332] px-4 py-2"
            >
              <Text className="text-xs font-bold text-[#FCFBF7]">
                User Sign In
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/auth/login?portal=admin')}
              className="rounded-full border border-[#1B4332] bg-white px-4 py-2"
            >
              <Text className="text-xs font-bold text-[#1B4332]">
                Admin Sign In
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Hero Section */}
      <View className="mx-auto w-full max-w-6xl px-5 pt-12 pb-14">
        <View className="flex-col gap-10 lg:flex-row lg:items-center">
          {/* Left: Editorial Copy & CTAs */}
          <View className="flex-1 pr-0 lg:pr-8">
            <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#8C6D46]">
              01 • VERIFIED PLOTTED DEVELOPMENTS
            </Text>

            <Text
              style={SERIF_STYLE}
              className="mt-3 text-4xl font-bold leading-tight text-[#1B4332] md:text-5xl"
            >
              Designed like old neighbourhoods once were.
            </Text>

            <Text className="mt-4 max-w-xl text-sm leading-6 text-[#4A5D52]">
              Explore legally verified lands with Ownership Records, EC & NOC.
              Inspect every plot in interactive 3D, pinpoint it on Google Maps,
              and claim 100% or fractional ownership with transparent area
              calculations.
            </Text>

            {/* Primary Portal Buttons */}
            <View className="mt-7 flex-row flex-wrap gap-3">
              <Pressable
                onPress={() => router.push('/auth/login?portal=user')}
                className="rounded-full bg-[#1B4332] px-6 py-3"
              >
                <Text className="text-xs font-bold text-[#FCFBF7]">
                  User Sign In
                </Text>
              </Pressable>

              <Pressable
                onPress={() => router.push('/auth/login?portal=admin')}
                className="rounded-full border border-[#1B4332] bg-white px-6 py-3"
              >
                <Text className="text-xs font-bold text-[#1B4332]">
                  Admin Sign In
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Right: Editorial Highlights Card */}
          <View className="w-full lg:w-[420px]">
            <View className="rounded-3xl border border-[#DFD8C8] bg-white p-6 shadow-sm">
              <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#8C6D46]">
                PLATFORM HIGHLIGHTS
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1.5 text-xl font-bold text-[#1B4332]"
              >
                Transparent Land & Plot Ownership
              </Text>

              <View className="mt-5 gap-3.5">
                {[
                  {
                    stat: '100% Verified',
                    label: 'Ownership Record, EC & NOC on every land',
                  },
                  {
                    stat: '3D + Maps',
                    label: 'Interactive 3D plot view & Google Maps pin',
                  },
                  {
                    stat: '1% – 100%',
                    label: 'Flexible fractional or full plot ownership',
                  },
                  {
                    stat: '3-Year Lock-In',
                    label: 'Protected agreement between Admin & Buyer',
                  },
                ].map((item) => (
                  <View
                    key={item.stat}
                    className="flex-row items-center justify-between rounded-2xl border border-[#EDE7DA] bg-[#FCFBF7] px-4 py-3"
                  >
                    <Text className="text-xs font-extrabold text-[#1B4332]">
                      {item.stat}
                    </Text>
                    <Text className="ml-3 flex-1 text-right text-[11px] text-[#4A5D52]">
                      {item.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Section 02: Legal Transparency */}
      <View className="border-t border-[#E6E0D4] bg-[#F5F4EE] py-12">
        <View className="mx-auto w-full max-w-6xl px-5">
          <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#8C6D46]">
            02 • LEGAL TRANSPARENCY
          </Text>
          <Text
            style={SERIF_STYLE}
            className="mt-2 text-2xl font-bold text-[#1B4332]"
          >
            Every land verified before a single plot is listed.
          </Text>

          <View className="mt-6 flex-col gap-4 md:flex-row">
            {[
              {
                title: 'Ownership Record',
                desc: 'Title deeds and land registry records verified by the Admin prior to publishing.',
              },
              {
                title: 'Encumbrance Certificate (EC)',
                desc: 'Clear encumbrance history ensuring zero hidden liens or legal disputes.',
              },
              {
                title: 'No Objection Certificate (NOC)',
                desc: 'All municipal and development clearances confirmed on file.',
              },
            ].map((item) => (
              <View
                key={item.title}
                className="flex-1 rounded-2xl border border-[#DFD8C8] bg-[#FCFBF7] p-5"
              >
                <Text className="text-sm font-bold text-[#1B4332]">
                  {item.title}
                </Text>
                <Text className="mt-1.5 text-xs leading-5 text-[#4A5D52]">
                  {item.desc}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Section 03: 3-Year Lock-In */}
      <View className="mx-auto w-full max-w-6xl px-5 pt-12">
        <View className="rounded-3xl bg-[#1B4332] p-7 md:p-10">
          <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#D8C7A3]">
            03 • 3-YEAR LOCK-IN COVENANT
          </Text>
          <Text
            style={SERIF_STYLE}
            className="mt-2 text-2xl font-bold text-[#FCFBF7] md:text-3xl"
          >
            Built for long-term neighbourhood value.
          </Text>
          <Text className="mt-3 max-w-2xl text-xs leading-5 text-[#D2E0D7]">
            Inspect plots in 3D, check exact Google Maps coordinates, and settle
            in Full or via EMI. Every purchase includes a 3-Year Non-Sale
            Agreement between Admin and Buyer to protect community stability.
          </Text>

          <View className="mt-6 flex-row flex-wrap gap-3">
            <Pressable
              onPress={() => router.push('/auth/register')}
              className="rounded-full bg-[#FCFBF7] px-5 py-2.5"
            >
              <Text className="text-xs font-bold text-[#1B4332]">
                Register as Buyer
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/terms')}
              className="rounded-full border border-[#6A8E7A] px-5 py-2.5"
            >
              <Text className="text-xs font-bold text-[#FCFBF7]">
                Read 3-Year Terms
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
