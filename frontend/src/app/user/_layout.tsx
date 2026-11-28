import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, Slot } from 'expo-router';
import { Navbar } from '@/components/common/Navbar';
import { useAuth } from '@/context/AuthContext';

export default function UserLayout() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/auth/login?portal=user');
    }
  }, [user, loading]);

  if (loading || !user) {
    return (
      <View className="flex-1 items-center justify-center bg-[#FCFBF7]">
        <ActivityIndicator size="large" color="#1B4332" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#FCFBF7]">
      <Navbar />
      <Slot />
    </View>
  );
}
