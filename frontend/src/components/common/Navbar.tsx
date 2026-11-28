import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

interface NavItem {
  label: string;
  href: string;
  match: (path: string) => boolean;
}

export function Navbar() {
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return null;

  const isCompact = width < 820;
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
          match: (p) => p.startsWith('/admin/lands'),
        },
        {
          label: 'Create Land & Plots',
          href: '/admin/create-land',
          match: (p) => p.startsWith('/admin/create-land'),
        },
        {
          label: 'Bookings',
          href: '/admin/bookings',
          match: (p) => p.startsWith('/admin/bookings'),
        },
        {
          label: 'Manage',
          href: '/admin/manage',
          match: (p) => p.startsWith('/admin/manage'),
        },
        {
          label: 'Terms (3-Yr Lock-In)',
          href: '/terms',
          match: (p) => p.startsWith('/terms'),
        },
      ]
    : [
        {
          label: 'Listed Plots',
          href: '/user',
          match: (p) =>
            p === '/user' ||
            p === '/user/' ||
            p.startsWith('/user/plot'),
        },
        {
          label: 'My Bookings',
          href: '/user/bookings',
          match: (p) => p.startsWith('/user/bookings'),
        },
        {
          label: 'Notifications',
          href: '/user/notifications',
          match: (p) => p.startsWith('/user/notifications'),
        },
        {
          label: 'My Account',
          href: '/user/account',
          match: (p) => p.startsWith('/user/account'),
        },
        {
          label: 'Terms & Conditions',
          href: '/terms',
          match: (p) => p.startsWith('/terms'),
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

  return (
    <View
      style={{ paddingTop: Math.max(insets.top, 0) }}
      className="border-b border-[#E5DFD3] bg-[#FCFBF7]"
    >
      <View className="mx-auto w-full max-w-6xl flex-row items-center justify-between gap-3 px-4 py-3">
        {/* Brand */}
        <Pressable
          onPress={() => handleNavigate(isAdmin ? '/admin' : '/user')}
          className="flex-row items-center gap-2.5"
        >
          <View className="h-9 w-9 items-center justify-center rounded-[2px] bg-[#154F47]">
            <View className="items-center justify-center gap-[2px]">
              <View className="h-2.5 w-2.5 rotate-45 border-[1.5px] border-[#FCFBF7]" />
              <View className="h-[1.5px] w-3.5 bg-[#FCFBF7]/85" />
              <View className="h-[1.5px] w-3.5 bg-[#FCFBF7]/70" />
            </View>
          </View>
          <View>
            <Text
              style={SERIF_STYLE}
              className="text-[22px] font-semibold leading-6 tracking-tight text-[#154F47]"
            >
              TashKent
            </Text>
            <Text className="text-[9px] font-bold uppercase tracking-[1.5px] text-[#C9825B]">
              {isAdmin ? 'ADMIN REGISTRY' : 'PLOTTED LIVING & REGISTRY'}
            </Text>
          </View>
        </Pressable>

        {!isCompact ? (
          <>
            {/* Desktop Navigation Pills */}
            <View className="flex-1 flex-row flex-wrap items-center justify-center gap-1 rounded-full border border-[#E2DCD0] bg-white px-2 py-1">
              {navItems.map((item) => {
                const active = item.match(pathname);
                return (
                  <Pressable
                    key={item.href}
                    onPress={() => handleNavigate(item.href)}
                    className={`rounded-full px-3.5 py-1.5 ${
                      active ? 'bg-[#154F47]' : 'hover:bg-[#F5F4EE]'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold tracking-wide ${
                        active ? 'text-[#FCFBF7]' : 'text-[#485C58]'
                      }`}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Desktop User Badge & Logout */}
            <View className="flex-row items-center gap-2.5">
              <View className="flex-row items-center gap-2 rounded-lg border border-[#E2DCD0] bg-white px-3 py-1.5">
                <View className="rounded bg-[#154F47] px-2 py-0.5">
                  <Text className="text-[9px] font-extrabold uppercase tracking-wider text-[#FCFBF7]">
                    {isAdmin ? 'ADMIN' : 'BUYER'}
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  className="max-w-[130px] text-xs font-semibold text-[#154F47]"
                >
                  {displayName}
                </Text>
              </View>

              <Pressable
                onPress={handleLogout}
                className="rounded-lg bg-[#C9825B] px-3.5 py-2"
              >
                <Text className="text-[10px] font-bold uppercase tracking-[1.2px] text-[#FCFBF7]">
                  Logout ↗
                </Text>
              </Pressable>
            </View>
          </>
        ) : (
          /* Mobile / Tablet Hamburger Trigger */
          <View className="flex-row items-center gap-2">
            <View className="rounded-full bg-[#1B4332] px-2.5 py-1">
              <Text className="text-[10px] font-extrabold uppercase text-[#F8F8F5]">
                {isAdmin ? 'ADMIN' : 'BUYER'}
              </Text>
            </View>
            <Pressable
              onPress={() => setMenuOpen((v) => !v)}
              accessibilityLabel="Toggle navigation menu"
              className="rounded-xl border border-[#DFD8C8] bg-white px-3 py-1.5"
            >
              <Text className="text-sm font-bold text-[#1B4332]">
                {menuOpen ? '✕' : '☰'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Mobile / Tablet Dropdown Menu */}
      {isCompact && menuOpen && (
        <View className="border-t border-[#E6E0D4] bg-[#F2F2ED] px-4 py-3">
          <View className="mb-2.5 flex-row items-center justify-between rounded-xl border border-[#DFD8C8] bg-white px-3 py-2">
            <Text className="text-xs font-semibold text-[#1B4332]">
              {displayName}
            </Text>
            <Text className="text-[11px] text-[#6B7B70]">{user.email}</Text>
          </View>

          <View className="gap-1.5">
            {navItems.map((item) => {
              const active = item.match(pathname);
              return (
                <Pressable
                  key={item.href}
                  onPress={() => handleNavigate(item.href)}
                  className={`rounded-xl px-3.5 py-2.5 ${
                    active ? 'bg-[#1B4332]' : 'border border-[#DFD8C8] bg-white'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      active ? 'text-[#F8F8F5]' : 'text-[#1B4332]'
                    }`}
                  >
                    {item.label}
                  </Text>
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
