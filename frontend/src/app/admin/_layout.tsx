import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, Slot } from 'expo-router';
import { Navbar } from '@/components/common/Navbar';
import { useAuth } from '@/context/AuthContext';

export default function AdminLayout() {
  const { user, loading } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'manager';

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/auth/login?portal=admin');
    } else if (!isAdmin) {
      router.replace('/user');
    }
  }, [user, loading, isAdmin]);

  if (loading || !user || !isAdmin) {
    return (
      <View className="flex-1 items-center justify-center bg-[#FCFBF7]">
        <ActivityIndicator size="large" color="#154F47" />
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
