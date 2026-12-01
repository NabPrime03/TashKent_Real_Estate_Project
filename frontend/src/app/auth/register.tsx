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
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: 'Georgia, "Times New Roman", serif' } as any)
    : undefined;

export default function RegisterScreen() {
  const { register } = useAuth();
  const insets = useSafeAreaInsets();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const COMMON_PASSWORDS = new Set([
    'password',
    'password1',
    'password123',
    '12345678',
    '123456789',
    'qwerty123',
    'admin123',
    'welcome123',
    'letmein123',
    'iloveyou',
  ]);

  const hasMinLength = password.length >= 8;
  const hasUpperAndLower = /[A-Z]/.test(password) && /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password) && !/^\d+$/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const allBasicRulesMet =
    hasMinLength && hasUpperAndLower && hasNumber && hasSpecial;

  const passwordRules = [
    {
      label: 'At least 8 characters',
      met: hasMinLength,
    },
    {
      label: 'Includes uppercase & lowercase letters',
      met: hasUpperAndLower,
    },
    {
      label: 'Includes a number (not only numbers)',
      met: hasNumber,
    },
    {
      label: 'Includes a special symbol (e.g. @, #, !, $)',
      met: hasSpecial,
    },
    {
      label: 'Not a common password (like password123)',
      met:
        allBasicRulesMet && !COMMON_PASSWORDS.has(password.toLowerCase()),
    },
  ];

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
      await register({
        username: username.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        address: address.trim(),
        role: 'customer',
      });
      router.replace('/user');
    } catch (err: any) {
      showAlert('Registration Failed', err?.message || 'Could not create account.');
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
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#15382f]">
              <Text className="text-xs font-extrabold tracking-wider text-[#f7f8f4]">
                TK
              </Text>
            </View>
            <View>
              <Text className="text-base font-extrabold text-[#15382f]">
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
            <Text className="text-xs font-bold text-[#15382f]">← Home</Text>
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
          <View className="justify-between rounded-3xl bg-[#15382f] p-7 lg:w-[40%]">
            <View>
              <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#c6ad78]">
                BUYER REGISTRATION
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-3 text-3xl font-bold leading-tight text-[#f7f8f4]"
              >
                Begin your verified land ownership journey.
              </Text>
              <Text className="mt-3 text-xs leading-5 text-[#D2E0D7]">
                Create your buyer account to explore listed plots, inspect 3D
                layouts, and claim full or fractional ownership.
              </Text>
            </View>

            <View className="mt-8 gap-2.5 border-t border-[#315b48] pt-5">
              {[
                '1% to 100% Flexible Ownership Shares',
                'Full Payment or EMI Settlement Options',
                'Digital History, Documents & 3-Yr Covenant',
              ].map((line) => (
                <View key={line} className="flex-row items-center gap-2">
                  <Text className="text-xs font-bold text-[#c6ad78]">✓</Text>
                  <Text className="text-xs text-[#E4EDE7]">{line}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Right Form Card */}
          <View className="flex-1 rounded-3xl border border-[#DFD8C8] bg-white p-7 shadow-sm">
            <Text
              style={SERIF_STYLE}
              className="text-2xl font-bold text-[#15382f]"
            >
              Create Buyer Account
            </Text>
            <Text className="mb-5 mt-1 text-xs text-[#6B7B70]">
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

            <View className="mb-4 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] p-3">
              <Text className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5c6b62]">
                Password Requirements
              </Text>
              <View className="gap-1">
                {passwordRules.map((rule) => (
                  <View key={rule.label} className="flex-row items-center gap-2">
                    <Text
                      className={`text-xs font-bold ${
                        rule.met ? 'text-emerald-700' : 'text-[#9aa59e]'
                      }`}
                    >
                      {rule.met ? '✓' : '○'}
                    </Text>
                    <Text
                      className={`text-xs ${
                        rule.met
                          ? 'font-semibold text-emerald-700'
                          : 'text-[#6B7B70]'
                      }`}
                    >
                      {rule.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <Button
              title="Create Buyer Account"
              onPress={handleRegister}
              loading={submitting}
              className="mt-2 bg-[#15382f]"
            />

            <View className="mt-5 flex-row justify-center border-t border-[#F0ECE1] pt-4">
              <Text className="text-xs text-[#6B7B70]">
                Already have an account?{' '}
              </Text>
              <Pressable onPress={() => router.push('/auth/login')}>
                <Text className="text-xs font-bold text-[#15382f] underline">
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
