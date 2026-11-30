import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { showAlert } from '@/utils/alert';
import { logger } from '@/utils/logger';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export default function LoginScreen() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    logger.info('SignIn:UI', `Submit clicked username=${username.trim() || '(empty)'}`);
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
      logger.info('SignIn:UI', `Authenticated user id=${user.id} role=${user.role}`);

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
      className="flex-1 bg-[#f7f8f4]"
    >
      {/* Top Editorial Bar */}
      <View
        style={{ paddingTop: Math.max(insets.top, 0) }}
        className="border-b border-[#e7ebe4] bg-[#f7f8f4]"
      >
        <View className="mx-auto w-full max-w-5xl flex-row items-center justify-between px-5 py-4">
          <Pressable
            onPress={() => router.push('/')}
            className="flex-row items-center gap-2.5"
          >
            <View className="h-9 w-9 items-center justify-center rounded-[2px] bg-[#15382f]">
              <View className="items-center justify-center gap-[2px]">
                <View className="h-2.5 w-2.5 rotate-45 border-[1.5px] border-[#f7f8f4]" />
                <View className="h-[1.5px] w-3.5 bg-[#f7f8f4]/85" />
                <View className="h-[1.5px] w-3.5 bg-[#f7f8f4]/70" />
              </View>
            </View>
            <View>
              <Text
                style={SERIF_STYLE}
                className="text-[22px] font-semibold leading-6 tracking-tight text-[#15382f]"
              >
                TashKent
              </Text>
              <Text className="text-[9px] font-bold uppercase tracking-[1.5px] text-[#b69d68]">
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
          <View className="justify-between rounded-xl bg-[#15382f] p-8 lg:w-[44%]">
            <View>
              <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#c6ad78]">
                TASHKENT REGISTRY
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-3 text-4xl font-semibold leading-tight text-[#f7f8f4]"
              >
                Welcome back to your land registry.
              </Text>
              <Text className="mt-3 text-xs leading-5 text-[#D2E0D7]">
                Inspect plots in 3D, view Google Maps locations, and manage your
                verified land ownership shares.
              </Text>
            </View>

            <View className="mt-8 gap-2.5 border-t border-[#173b31] pt-5">
              {[
                'Verified Ownership Record, EC & NOC',
                'Interactive 3D Plot & Google Maps View',
                'Protected 3-Year Lock-In Covenant',
              ].map((line) => (
                <View key={line} className="flex-row items-center gap-2">
                  <Text className="text-xs font-bold text-[#c6ad78]">✓</Text>
                  <Text className="text-xs text-[#E4EDE7]">{line}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Right Form Card */}
          <View className="relative flex-1 justify-center overflow-hidden rounded-xl border border-[#e7ebe4] bg-white p-8">
            <View className="absolute left-0 right-0 top-0 h-[3px] bg-[#b69d68]" />
            <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#b69d68]">
              PORTAL ACCESS
            </Text>
            <Text
              style={SERIF_STYLE}
              className="mt-1 text-3xl font-semibold text-[#15382f]"
            >
              Sign In
            </Text>
            <Text className="mb-5 mt-1 text-xs text-[#5C6B62]">
              Enter your credentials to access your account
            </Text>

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

            <Button
              title="Sign In"
              onPress={handleLogin}
              loading={submitting}
              className="mt-2 bg-[#15382f]"
            />

            <View className="mt-5 flex-row justify-center border-t border-[#F0ECE1] pt-4">
              <Text className="text-xs text-[#6B7B70]">New buyer? </Text>
              <Pressable onPress={() => router.push('/auth/register')}>
                <Text className="text-xs font-bold text-[#15382f] underline">
                  Create an Account
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
