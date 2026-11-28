import { View } from 'react-native';
import { Slot } from 'expo-router';
import { Navbar } from '@/components/common/Navbar';

export default function AdminLayout() {
  return (
    <View className="flex-1 bg-[#FCFBF7]">
      <Navbar />
      <Slot />
    </View>
  );
}
