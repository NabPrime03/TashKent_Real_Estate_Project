import { View } from 'react-native';
import { Slot } from 'expo-router';
import { Navbar } from '@/components/common/Navbar';

export default function AdminLayout() {
  return (
    <View className="flex-1 bg-[#F8F8F5]">
      <Navbar />
      <Slot />
    </View>
  );
}
