import React, { useState } from 'react';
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
import { showAlert } from '@/utils/alert';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: 'Georgia, "Times New Roman", serif' } as any)
    : undefined;

export default function RegisterScreen() {
  const { register } = useAuth();
  const params = useLocalSearchParams<{ portal?: string }>();
  const isAdmin = params.portal === 'admin';
  const insets = useSafeAreaInsets();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    if (!username.trim() || password.length < 8) {
      showAlert(
        'Invalid Details',
        'Username and a Password (min 8 characters) are required.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await register({
        username: username.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        address: address.trim(),
        role: isAdmin ? 'admin' : 'customer',
        ...(isAdmin && adminCode.trim() ? { admin_code: adminCode.trim() } : {}),
      });
      router.replace(
        created.role === 'admin' || created.role === 'manager'
          ? '/admin'
          : '/user'
      );
    } catch (err: any) {
      showAlert('Registration Failed', err?.message || 'Could not create account.');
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
        className="border-b border-[#E6E0D4] bg-[#FCFBF7]"
      >
        <View className="mx-auto w-full max-w-5xl flex-row items-center justify-between px-5 py-4">
          <Pressable
            onPress={() => router.push('/')}
            className="flex-row items-center gap-2.5"
          >
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#1B4332]">
              <Text className="text-xs font-extrabold tracking-wider text-[#FCFBF7]">
                TK
              </Text>
            </View>
            <View>
              <Text className="text-base font-extrabold text-[#1B4332]">
                TashKent
              </Text>
              <Text className="text-[10px] font-medium uppercase tracking-widest text-[#6B7B70]">
                Land & Plot Registry
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => router.push('/')}
            className="rounded-full border border-[#D5CEC0] bg-white px-4 py-1.5"
          >
            <Text className="text-xs font-bold text-[#1B4332]">← Home</Text>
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
          <View className="justify-between rounded-3xl bg-[#1B4332] p-7 lg:w-[40%]">
            <View>
              <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#D8C7A3]">
                {isAdmin ? 'ADMINISTRATION REGISTRATION' : 'BUYER REGISTRATION'}
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-3 text-3xl font-bold leading-tight text-[#FCFBF7]"
              >
                {isAdmin
                  ? 'Manage verified lands & plotted layouts.'
                  : 'Begin your verified land ownership journey.'}
              </Text>
              <Text className="mt-3 text-xs leading-5 text-[#D2E0D7]">
                {isAdmin
                  ? 'Create an admin account to publish verified lands, configure plot layouts, and review buyer reservations.'
                  : 'Create your buyer account to explore listed plots, inspect 3D layouts, and claim full or fractional ownership.'}
              </Text>
            </View>

            <View className="mt-8 gap-2.5 border-t border-[#2D5A45] pt-5">
              {[
                '1% to 100% Flexible Ownership Shares',
                'Full Payment or EMI Settlement Options',
                'Digital History, Documents & 3-Yr Covenant',
              ].map((line) => (
                <View key={line} className="flex-row items-center gap-2">
                  <Text className="text-xs font-bold text-[#D8C7A3]">✓</Text>
                  <Text className="text-xs text-[#E4EDE7]">{line}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Right Form Card */}
          <View className="flex-1 rounded-3xl border border-[#DFD8C8] bg-white p-7 shadow-sm">
            <Text
              style={SERIF_STYLE}
              className="text-2xl font-bold text-[#1B4332]"
            >
              {isAdmin ? 'Create Admin Account' : 'Create Buyer Account'}
            </Text>
            <Text className="mt-1 mb-5 text-xs text-[#6B7B70]">
              Fill in your details to get started
            </Text>

            <View className="flex-col gap-0 sm:flex-row sm:gap-3">
              <Input
                label="First Name"
                placeholder="John"
                value={firstName}
                onChangeText={setFirstName}
                containerClassName="flex-1"
              />
              <Input
                label="Last Name"
                placeholder="Doe"
                value={lastName}
                onChangeText={setLastName}
                containerClassName="flex-1"
              />
            </View>

            <View className="flex-col gap-0 sm:flex-row sm:gap-3">
              <Input
                label="Username"
                placeholder="johndoe"
                autoCapitalize="none"
                value={username}
                onChangeText={setUsername}
                containerClassName="flex-1"
              />
              <Input
                label="Phone Number"
                placeholder="+91 9876543210"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                containerClassName="flex-1"
              />
            </View>

            <Input
              label="Email (Optional)"
              placeholder="john@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
            <Input
              label="Address (Optional)"
              placeholder="Your residential address"
              value={address}
              onChangeText={setAddress}
            />
            <Input
              label="Password"
              placeholder="Minimum 8 characters"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
            {isAdmin && (
              <Input
                label="Admin Invite Code (If Required)"
                placeholder="Optional in local dev mode"
                value={adminCode}
                onChangeText={setAdminCode}
              />
            )}

            <Button
              title={isAdmin ? 'Create Admin Account' : 'Create Buyer Account'}
              onPress={handleRegister}
              loading={submitting}
              className="mt-2 bg-[#1B4332]"
            />

            <View className="mt-5 flex-row justify-center border-t border-[#F0ECE1] pt-4">
              <Text className="text-xs text-[#6B7B70]">
                Already have an account?{' '}
              </Text>
              <Pressable
                onPress={() =>
                  router.push(`/auth/login?portal=${isAdmin ? 'admin' : 'user'}`)
                }
              >
                <Text className="text-xs font-bold text-[#1B4332] underline">
                  Sign In
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
