import React, { useCallback, useState } from 'react';
import {
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { useFontScale } from '@/context/FontScaleContext';
import { useSyncData } from '@/hooks/useSyncData';
import { notificationService } from '@/services/notificationService';
import { BrandLogo } from '@/components/common/BrandLogo';

interface NavItem {
  label: string;
  href: string;
  badgeKey?: string;
  match: (path: string) => boolean;
}

export function Navbar() {
  const { user, signOut } = useAuth();
  const {
    fontScale,
    increaseFont,
    decreaseFont,
    resetFont,
    canIncrease,
    canDecrease,
  } = useFontScale();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const loadSummary = useCallback(async () => {
    if (!user) return;
    try {
      const summary = await notificationService.getSummary();
      setCounts(summary.counts || {});
    } catch {
      // Ignore silent background errors
    }
  }, [user]);

  useSyncData(loadSummary, { intervalMs: 30_000, enabled: Boolean(user) });

  if (!user) return null;

  const isCompact = width < 1024;
  const isAdmin = user.role === 'admin' || user.role === 'manager';

  const navItems: NavItem[] = isAdmin
    ? [
        {
          label: 'Dashboard',
          href: '/admin',
          match: (p) => p === '/admin' || p === '/admin/',
        },
        {
          label: 'Lands & Plots',
          href: '/admin/lands',
          badgeKey: 'lands',
          match: (p) =>
            p.startsWith('/admin/lands') ||
            p.startsWith('/admin/create-land'),
        },
        {
          label: 'Bookings',
          href: '/admin/bookings',
          badgeKey: 'bookings',
          match: (p) => p.startsWith('/admin/bookings'),
        },
        {
          label: 'Registry',
          href: '/admin/manage',
          match: (p) => p.startsWith('/admin/manage'),
        },
        {
          label: 'Requests',
          href: '/admin/buyer-requests',
          badgeKey: 'requests',
          match: (p) =>
            p.startsWith('/admin/buyer-requests') ||
            p.startsWith('/admin/doc-requests'),
        },
        {
          label: 'Account',
          href: '/admin/account',
          match: (p) =>
            p.startsWith('/admin/account') || p.startsWith('/terms'),
        },
      ]
    : [
        {
          label: 'Explore',
          href: '/user',
          match: (p) => p === '/user' || p === '/user/',
        },
        {
          label: 'Layouts',
          href: '/user/layouts',
          badgeKey: 'layouts',
          match: (p) =>
            p.startsWith('/user/layouts') ||
            p.startsWith('/user/layout') ||
            p.startsWith('/user/plot'),
        },
        {
          label: 'My Bookings',
          href: '/user/bookings',
          badgeKey: 'bookings',
          match: (p) => p.startsWith('/user/bookings'),
        },
        {
          label: 'My Requests',
          href: '/user/requests',
          badgeKey: 'requests',
          match: (p) => p.startsWith('/user/requests'),
        },
        {
          label: 'Account',
          href: '/user/account',
          badgeKey: 'account',
          match: (p) => p.startsWith('/user/account'),
        },
      ];

  const displayName =
    [user.first_name, user.last_name].filter(Boolean).join(' ') ||
    user.username;

  const handleNavigate = (href: string) => {
    setMenuOpen(false);
    router.push(href as any);
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    await signOut();
    router.replace('/auth/login');
  };

  const fontPercent = Math.round(fontScale * 100);

  return (
    <View
      style={{ paddingTop: Math.max(insets.top, 0) }}
      className="border-b border-[#e8ece7] bg-white"
    >
      <View className="mx-auto w-full max-w-[1440px] flex-row items-center justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        {/* Brand */}
        <Pressable
          onPress={() => handleNavigate(isAdmin ? '/admin' : '/user')}
          className="active:opacity-80"
        >
          <BrandLogo
            subtitle={isAdmin ? 'ADMIN REGISTRY' : 'PLOTTED LIVING & REGISTRY'}
          />
        </Pressable>

        {!isCompact ? (
          <>
            {/* Desktop Navigation Tabs */}
            <View className="flex-1 flex-row flex-wrap items-center justify-center gap-1.5">
              {navItems.map((item) => {
                const active = item.match(pathname);
                const badgeCount = item.badgeKey ? counts[item.badgeKey] || 0 : 0;
                return (
                  <Pressable
                    key={item.href}
                    onPress={() => handleNavigate(item.href)}
                    className={`flex-row items-center gap-2 rounded-full px-4 py-2 ${
                      active ? 'bg-[#1d4d40]' : 'hover:bg-[#eaf0e8]'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold tracking-wide ${
                        active ? 'text-white' : 'text-[#52645c]'
                      }`}
                    >
                      {item.label}
                    </Text>
                    {badgeCount > 0 && (
                      <View
                        className={`min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 ${
                          active ? 'bg-[#c6ad78]' : 'bg-[#1d4d40]'
                        }`}
                      >
                        <Text
                          className={`text-[10px] font-extrabold ${
                            active ? 'text-[#1d4d40]' : 'text-white'
                          }`}
                        >
                          {badgeCount}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>

            {/* Desktop Font Adjuster, User Badge & Logout */}
            <View className="flex-row items-center gap-2.5">
              <View className="flex-row items-center overflow-hidden rounded-lg border border-[#dce3da] bg-[#f7f8f4]">
                <Pressable
                  onPress={decreaseFont}
                  disabled={!canDecrease}
                  accessibilityLabel="Decrease font size"
                  className={`px-2.5 py-2 ${
                    canDecrease ? 'hover:bg-[#eaf0e8] active:opacity-75' : 'opacity-40'
                  }`}
                >
                  <Text className="text-xs font-extrabold text-[#1d4d40]">-</Text>
                </Pressable>
                <Pressable
                  onPress={resetFont}
                  accessibilityLabel="Reset font size"
                  className="border-x border-[#dce3da] bg-white px-2.5 py-2"
                >
                  <Text className="text-[11px] font-bold text-[#1d4d40]">
                    A {fontPercent}%
                  </Text>
                </Pressable>
                <Pressable
                  onPress={increaseFont}
                  disabled={!canIncrease}
                  accessibilityLabel="Increase font size"
                  className={`px-2.5 py-2 ${
                    canIncrease ? 'hover:bg-[#eaf0e8] active:opacity-75' : 'opacity-40'
                  }`}
                >
                  <Text className="text-xs font-extrabold text-[#1d4d40]">+</Text>
                </Pressable>
              </View>

              <View className="flex-row items-center gap-2 rounded-lg border border-[#e7ebe4] bg-white px-3.5 py-2">
                <View className="rounded bg-[#1d4d40] px-2 py-0.5">
                  <Text className="text-[10px] font-extrabold uppercase tracking-wider text-[#f7f8f4]">
                    {isAdmin ? 'ADMIN' : 'BUYER'}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  className="max-w-[140px] text-xs font-semibold text-[#1d4d40]"
                >
                  {displayName}
                </Text>
              </View>

              <Pressable
                onPress={handleLogout}
                className="rounded-lg bg-[#b69d68] px-4 py-2.5"
              >
                <Text className="text-[11px] font-bold uppercase tracking-[1.2px] text-[#f7f8f4]">
                  Logout ↗
                </Text>
              </Pressable>
            </View>
          </>
        ) : (
          /* Mobile / Tablet Font Controls & Hamburger Trigger */
          <View className="flex-row items-center gap-2">
            <View className="flex-row items-center overflow-hidden rounded-lg border border-[#dce3da] bg-[#f7f8f4]">
              <Pressable
                onPress={decreaseFont}
                disabled={!canDecrease}
                accessibilityLabel="Decrease font size"
                className={`px-2 py-1.5 ${canDecrease ? '' : 'opacity-40'}`}
              >
                <Text className="text-xs font-extrabold text-[#1d4d40]">-</Text>
              </Pressable>
              <Pressable
                onPress={resetFont}
                accessibilityLabel="Reset font size"
                className="border-x border-[#dce3da] bg-white px-2 py-1.5"
              >
                <Text className="text-[11px] font-bold text-[#1d4d40]">
                  {fontPercent}%
                </Text>
              </Pressable>
              <Pressable
                onPress={increaseFont}
                disabled={!canIncrease}
                accessibilityLabel="Increase font size"
                className={`px-2 py-1.5 ${canIncrease ? '' : 'opacity-40'}`}
              >
                <Text className="text-xs font-extrabold text-[#1d4d40]">+</Text>
              </Pressable>
            </View>

            <View className="rounded-full bg-[#1d4d40] px-2.5 py-1">
              <Text className="text-[10px] font-extrabold uppercase text-[#f7f8f4]">
                {isAdmin ? 'ADMIN' : 'BUYER'}
              </Text>
            </View>
            <Pressable
              onPress={() => setMenuOpen((v) => !v)}
              accessibilityLabel="Toggle navigation menu"
              className="rounded-xl border border-[#dce3da] bg-white px-3.5 py-2"
            >
              <Text className="text-sm font-bold text-[#1d4d40]">
                {menuOpen ? '✕' : '☰'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Mobile / Tablet Dropdown Menu */}
      {isCompact && menuOpen && (
        <View className="border-t border-[#e7ebe4] bg-[#f7f8f4] px-4 py-3">
          <View className="mb-2.5 flex-row items-center justify-between rounded-xl border border-[#dce3da] bg-white px-3 py-2">
            <Text className="text-xs font-semibold text-[#1d4d40]">
              {displayName}
            </Text>
            <Text className="text-[11px] text-[#5C6B62]">{user.email}</Text>
          </View>

          <View className="gap-1.5">
            {navItems.map((item) => {
              const active = item.match(pathname);
              const badgeCount = item.badgeKey ? counts[item.badgeKey] || 0 : 0;
              return (
                <Pressable
                  key={item.href}
                  onPress={() => handleNavigate(item.href)}
                  className={`flex-row items-center justify-between rounded-xl px-3.5 py-2.5 ${
                    active ? 'bg-[#1d4d40]' : 'border border-[#dce3da] bg-white'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      active ? 'text-[#f7f8f4]' : 'text-[#1d4d40]'
                    }`}
                  >
                    {item.label}
                  </Text>
                  {badgeCount > 0 && (
                    <View
                      className={`rounded-full px-2 py-0.5 ${
                        active ? 'bg-[#c6ad78]' : 'bg-[#1d4d40]'
                      }`}
                    >
                      <Text
                        className={`text-[10px] font-extrabold ${
                          active ? 'text-[#1d4d40]' : 'text-white'
                        }`}
                      >
                        {badgeCount}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}

            <Pressable
              onPress={handleLogout}
              className="mt-1 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5"
            >
              <Text className="text-center text-xs font-bold text-rose-700">
                Logout
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
