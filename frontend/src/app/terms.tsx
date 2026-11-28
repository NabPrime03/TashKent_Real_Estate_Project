import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Navbar } from '@/components/common/Navbar';
import { Card } from '@/components/common/Card';

const SECTIONS = [
  {
    number: '1',
    heading: '3-Year Non-Sale Lock-In Covenant (Mandatory)',
    body: 'Upon purchasing either full ownership (100%) or any fractional percentage of a plot, a 3-Year Agreement is executed between the Land Admin and the Buyer. Under this agreement, the Buyer SHALL NOT sell, resell, transfer, gift, or assign their plot ownership share to any third party for a continuous period of three (3) years from the date of purchase.',
  },
  {
    number: '2',
    heading: 'Verified Land & Legal Documentation',
    body: 'All lands listed on TashKent undergo verification of three mandatory documents prior to listing: (a) Ownership Record (Title Deed / RTC), (b) Encumbrance Certificate (EC), and (c) No Objection Certificate (NOC). Plots cannot be published without verified status on all three records.',
  },
  {
    number: '3',
    heading: 'Fractional & Full Ownership Area Calculation',
    body: 'Buyers may claim 100% full ownership or any available fractional percentage of a plot. The exact land area belonging to the Buyer is calculated proportionally (Owned Area = Total Plot Area × Claimed Percentage) and recorded in the 3-Year Agreement.',
  },
  {
    number: '4',
    heading: 'Full Payment & EMI Settlement Terms',
    body: 'Buyers may choose either Full Payment or an EMI plan (6, 12, 24, or 36 months). In the case of EMI, the 3-year non-sale lock-in period begins on the initial purchase date. Defaulting on EMI installments may result in administrative review under the agreement.',
  },
  {
    number: '5',
    heading: 'Post-Lock-In Transferability',
    body: 'Once the 3-year lock-in period expires, the Buyer gains full transferability rights and may sell or transfer their owned plot area subject to standard registration.',
  },
];

export default function TermsScreen() {
  return (
    <View className="flex-1 bg-[#F8F8F5]">
      <Navbar />
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <View className="mx-auto w-full max-w-4xl">
          <Pressable
            onPress={() => router.back()}
            className="mb-4 self-start rounded-full border border-[#DFD8C8] bg-white px-4 py-2"
          >
            <Text className="text-xs font-bold text-[#1B4332]">← Back</Text>
          </Pressable>

          <Card className="p-7">
            <View className="mb-5 border-b border-[#EFEAE0] pb-4">
              <Text className="text-[11px] font-bold uppercase tracking-[2px] text-[#8C6D46]">
                LEGAL COVENANT
              </Text>
              <Text className="mt-1 text-2xl font-extrabold text-[#1B4332]">
                Terms & Conditions & 3-Year Lock-In Agreement
              </Text>
              <Text className="mt-1 text-xs text-[#6B7B70]">
                Mandatory Covenant Between Land Admin and Buyer
              </Text>
            </View>

            {SECTIONS.map((sec) => (
              <View key={sec.number} className="mb-4">
                <Text className="text-sm font-bold text-[#1B4332]">
                  {sec.number}. {sec.heading}
                </Text>
                <Text className="mt-1 text-xs leading-5 text-[#4A5D52]">
                  {sec.body}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}
