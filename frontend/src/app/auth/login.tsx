import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { authService } from '@/services/authService';
import { showAlert } from '@/utils/alert';
import { logger } from '@/utils/logger';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function LoginScreen() {
  const { signIn, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ portal?: string }>();
  const [portal, setPortal] = useState<'user' | 'admin'>(
    params.portal === 'admin' ? 'admin' : 'user'
  );

  useEffect(() => {
    if (params.portal === 'admin' || params.portal === 'user') {
      setPortal(params.portal);
    }
  }, [params.portal]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [adminAddress, setAdminAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    logger.info('SignIn:UI', `Submit clicked portal=${portal} username=${username.trim() || '(empty)'}`);
    if (!username.trim() || !password) {
      logger.warn('SignIn:UI', 'Validation failed: missing username or password');
      showAlert('Missing Credentials', 'Please enter your username and password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await signIn({
        username: username.trim(),
        password,
      });

      const isAdmin = user.role === 'admin' || user.role === 'manager';
      logger.info('SignIn:UI', `Authenticated user id=${user.id} role=${user.role} portal=${portal}`);

      if (portal === 'admin' && !isAdmin) {
        logger.warn('SignIn:UI', `Portal mismatch: user id=${user.id} has role=${user.role}, signing out`);
        await signOut();
        showAlert(
          'Admin Access Required',
          'This account is registered as a Customer. Switch to User Login or use an Admin account.'
        );
        return;
      }

      if (isAdmin && adminAddress.trim()) {
        await authService.saveLocalAddress(user.id, adminAddress.trim());
      }

      const target = isAdmin ? '/admin' : '/user';
      logger.info('SignIn:UI', `Navigating to ${target}`);
      router.replace(target);
    } catch (err: any) {
      logger.error('SignIn:UI', `Sign-in failed: ${err?.message || 'Unknown error'}`);
      showAlert('Login Failed', err?.message || 'Invalid username or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-[#FCFBF7]"
    >
      {/* Top Editorial Bar */}
      <View
        style={{ paddingTop: Math.max(insets.top, 0) }}
        className="border-b border-[#E5DFD3] bg-[#FCFBF7]"
      >
        <View className="mx-auto w-full max-w-5xl flex-row items-center justify-between px-5 py-4">
          <Pressable
            onPress={() => router.push('/')}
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
                PLOTTED LIVING & REGISTRY
              </Text>
            </View>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          padding: 20,
          paddingBottom: 48,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="mx-auto w-full max-w-5xl flex-col gap-6 lg:flex-row lg:items-stretch">
          {/* Left Editorial Panel */}
          <View className="justify-between rounded-xl bg-[#154F47] p-8 lg:w-[44%]">
            <View>
              <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#EFB38E]">
                {portal === 'admin' ? 'ADMINISTRATION PORTAL' : 'BUYER PORTAL'}
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-3 text-4xl font-semibold leading-tight text-[#FCFBF7]"
              >
                {portal === 'admin'
                  ? 'Manage verified lands & plotted layouts.'
                  : 'Welcome back to your land registry.'}
              </Text>
              <Text className="mt-3 text-xs leading-5 text-[#D2E0D7]">
                {portal === 'admin'
                  ? 'Publish lands with verified Ownership Records, EC & NOC, configure flexible plots, and review buyer reservations.'
                  : 'Inspect plots in 3D, view Google Maps locations, and manage your fractional or full ownership shares.'}
              </Text>
            </View>

            <View className="mt-8 gap-2.5 border-t border-[#26675D] pt-5">
              {[
                'Verified Ownership Record, EC & NOC',
                'Interactive 3D Plot & Google Maps View',
                'Protected 3-Year Lock-In Covenant',
              ].map((line) => (
                <View key={line} className="flex-row items-center gap-2">
                  <Text className="text-xs font-bold text-[#EFB38E]">✓</Text>
                  <Text className="text-xs text-[#E4EDE7]">{line}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Right Form Card */}
          <View className="relative flex-1 justify-center overflow-hidden rounded-xl border border-[#E2DCD0] bg-white p-8">
            <View className="absolute left-0 right-0 top-0 h-[3px] bg-[#C9825B]" />
            <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#C9825B]">
              PORTAL ACCESS
            </Text>
            <Text
              style={SERIF_STYLE}
              className="mt-1 text-3xl font-semibold text-[#154F47]"
            >
              {portal === 'admin' ? 'Admin Sign In' : 'User Sign In'}
            </Text>
            <Text className="mt-1 text-xs text-[#5C6B62]">
              Enter your credentials to access your portal
            </Text>

            {/* Portal Switcher */}
            <View className="my-5 flex-row rounded-xl bg-[#F1F1EC] p-1">
              <Pressable
                onPress={() => setPortal('user')}
                className={`flex-1 rounded-lg py-2.5 ${
                  portal === 'user'
                    ? 'border border-[#E2DCD0] bg-white'
                    : 'border border-transparent'
                }`}
              >
                <Text
                  className={`text-center text-xs font-bold ${
                    portal === 'user' ? 'text-[#1B4332]' : 'text-[#6B7B70]'
                  }`}
                >
                  User Login
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPortal('admin')}
                className={`flex-1 rounded-lg py-2.5 ${
                  portal === 'admin'
                    ? 'border border-[#E2DCD0] bg-white'
                    : 'border border-transparent'
                }`}
              >
                <Text
                  className={`text-center text-xs font-bold ${
                    portal === 'admin' ? 'text-[#1B4332]' : 'text-[#6B7B70]'
                  }`}
                >
                  Admin Login
                </Text>
              </Pressable>
            </View>

            <Input
              label="Username"
              placeholder="Enter your username"
              autoCapitalize="none"
              value={username}
              onChangeText={setUsername}
            />
            <Input
              label="Password"
              placeholder="Enter your password"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            {portal === 'admin' && (
              <Input
                label="Admin Address (Optional)"
                placeholder="Office / Registered address"
                value={adminAddress}
                onChangeText={setAdminAddress}
              />
            )}

            <Button
              title={portal === 'admin' ? 'Sign In as Admin' : 'Sign In as User'}
              onPress={handleLogin}
              loading={submitting}
              className="mt-2 bg-[#1B4332]"
            />

            <View className="mt-5 flex-row justify-center border-t border-[#F0ECE1] pt-4">
              <Text className="text-xs text-[#6B7B70]">
                {portal === 'admin' ? 'New admin? ' : 'New buyer? '}
              </Text>
              <Pressable
                onPress={() => router.push(`/auth/register?portal=${portal}`)}
              >
                <Text className="text-xs font-bold text-[#1B4332] underline">
                  {portal === 'admin'
                    ? 'Register as Admin'
                    : 'Create an Account'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
