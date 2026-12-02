import React, { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

interface AddressSuggestion {
  street: string;
  city: string;
  state: string;
  pincode: string;
}

const ADDRESS_RECOMMENDATIONS: AddressSuggestion[] = [
  { street: '12th Main, HAL 2nd Stage, Indiranagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560038' },
  { street: '80 Feet Road, Koramangala 4th Block', city: 'Bengaluru', state: 'Karnataka', pincode: '560034' },
  { street: '100 Feet Road, Whitefield Main Rd', city: 'Bengaluru', state: 'Karnataka', pincode: '560066' },
  { street: 'Pali Hill, Bandra West', city: 'Mumbai', state: 'Maharashtra', pincode: '400050' },
  { street: 'Linking Road, Santacruz West', city: 'Mumbai', state: 'Maharashtra', pincode: '400054' },
  { street: 'Road No. 36, Jubilee Hills', city: 'Hyderabad', state: 'Telangana', pincode: '500033' },
  { street: 'HITEC City Main Rd, Madhapur', city: 'Hyderabad', state: 'Telangana', pincode: '500081' },
  { street: 'Connaught Place, Outer Circle', city: 'New Delhi', state: 'Delhi', pincode: '110001' },
  { street: '2nd Avenue, Anna Nagar', city: 'Chennai', state: 'Tamil Nadu', pincode: '600040' },
  { street: 'Paud Road, Kothrud', city: 'Pune', state: 'Maharashtra', pincode: '411038' },
  { street: 'Sector V, Salt Lake', city: 'Kolkata', state: 'West Bengal', pincode: '700091' },
  { street: 'CG Road, Navrangpura', city: 'Ahmedabad', state: 'Gujarat', pincode: '380009' },
];

const CITY_TO_STATE: Record<string, { city: string; state: string; pincode?: string }> = {
  bengaluru: { city: 'Bengaluru', state: 'Karnataka' },
  bangalore: { city: 'Bengaluru', state: 'Karnataka' },
  indiranagar: { city: 'Bengaluru', state: 'Karnataka', pincode: '560038' },
  koramangala: { city: 'Bengaluru', state: 'Karnataka', pincode: '560034' },
  whitefield: { city: 'Bengaluru', state: 'Karnataka', pincode: '560066' },
  mumbai: { city: 'Mumbai', state: 'Maharashtra' },
  bandra: { city: 'Mumbai', state: 'Maharashtra', pincode: '400050' },
  hyderabad: { city: 'Hyderabad', state: 'Telangana' },
  'jubilee hills': { city: 'Hyderabad', state: 'Telangana', pincode: '500033' },
  'new delhi': { city: 'New Delhi', state: 'Delhi' },
  delhi: { city: 'New Delhi', state: 'Delhi' },
  chennai: { city: 'Chennai', state: 'Tamil Nadu' },
  'anna nagar': { city: 'Chennai', state: 'Tamil Nadu', pincode: '600040' },
  pune: { city: 'Pune', state: 'Maharashtra' },
  kothrud: { city: 'Pune', state: 'Maharashtra', pincode: '411038' },
  kolkata: { city: 'Kolkata', state: 'West Bengal' },
  ahmedabad: { city: 'Ahmedabad', state: 'Gujarat' },
  jaipur: { city: 'Jaipur', state: 'Rajasthan' },
  kochi: { city: 'Kochi', state: 'Kerala' },
  gurugram: { city: 'Gurugram', state: 'Haryana' },
  noida: { city: 'Noida', state: 'Uttar Pradesh' },
  lucknow: { city: 'Lucknow', state: 'Uttar Pradesh' },
};

const KNOWN_STATES = [
  'Karnataka',
  'Maharashtra',
  'Telangana',
  'Delhi',
  'Tamil Nadu',
  'West Bengal',
  'Gujarat',
  'Rajasthan',
  'Kerala',
  'Haryana',
  'Uttar Pradesh',
];

interface SmartAddressInputProps {
  apartment: string;
  onChangeApartment: (val: string) => void;
  street: string;
  onChangeStreet: (val: string) => void;
  onAutoFill: (fields: { city?: string; state?: string; pincode?: string }) => void;
}

export function SmartAddressInput({
  apartment,
  onChangeApartment,
  street,
  onChangeStreet,
  onAutoFill,
}: SmartAddressInputProps) {
  const [focused, setFocused] = useState(false);
  const [detectedLabel, setDetectedLabel] = useState('');

  const suggestions = useMemo(() => {
    const q = street.trim().toLowerCase();
    if (!focused || q.length < 2) return [];
    return ADDRESS_RECOMMENDATIONS.filter((item) =>
      `${item.street} ${item.city} ${item.state} ${item.pincode}`
        .toLowerCase()
        .includes(q)
    ).slice(0, 5);
  }, [street, focused]);

  const handleStreetChange = (raw: string) => {
    onChangeStreet(raw);
    const lower = raw.toLowerCase();
    const updates: { city?: string; state?: string; pincode?: string } = {};
    const detected: string[] = [];

    const pinMatch = raw.match(/\b(\d{6})\b/);
    if (pinMatch) {
      updates.pincode = pinMatch[1];
      detected.push('Pincode');
    }

    for (const key of Object.keys(CITY_TO_STATE)) {
      if (lower.includes(key)) {
        const info = CITY_TO_STATE[key];
        updates.city = info.city;
        updates.state = info.state;
        if (!pinMatch && info.pincode) {
          updates.pincode = info.pincode;
        }
        detected.push('City & State');
        break;
      }
    }

    for (const st of KNOWN_STATES) {
      if (lower.includes(st.toLowerCase())) {
        updates.state = st;
        if (!detected.includes('City & State')) detected.push('State');
        break;
      }
    }

    if (detected.length > 0) {
      onAutoFill(updates);
      setDetectedLabel(`✨ Auto-detected: ${detected.join(', ')}`);
    } else {
      setDetectedLabel('');
    }
  };

  return (
    <View>
      <View className="mb-4">
        <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-800">
          Apartment / Building / Flat No.
        </Text>
        <TextInput
          value={apartment}
          onChangeText={onChangeApartment}
          placeholder="e.g. Flat 4B, Emerald Heights"
          placeholderTextColor="#94a3b8"
          className="rounded-xl border border-[#dce3da] bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900"
        />
      </View>

      <View className="mb-4">
        <View className="mb-1.5 flex-row items-center justify-between gap-2">
          <Text className="text-xs font-semibold uppercase tracking-wider text-slate-800">
            Street Address / Area
          </Text>
          {!!detectedLabel && (
            <View className="rounded-full bg-[#eaf0e8] px-2 py-0.5">
              <Text className="text-[10px] font-bold text-[#2d6a4f]">
                {detectedLabel}
              </Text>
            </View>
          )}
        </View>
        <TextInput
          value={street}
          onChangeText={handleStreetChange}
          onFocus={() => setFocused(true)}
          placeholder="Type street, locality, city or pincode..."
          placeholderTextColor="#94a3b8"
          className="rounded-xl border border-[#dce3da] bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900"
        />

        {suggestions.length > 0 && (
          <View className="mt-1.5 overflow-hidden rounded-xl border border-[#dce3da] bg-white shadow-sm">
            {suggestions.map((item, idx) => (
              <Pressable
                key={`${item.street}-${idx}`}
                onPress={() => {
                  onChangeStreet(item.street);
                  onAutoFill({
                    city: item.city,
                    state: item.state,
                    pincode: item.pincode,
                  });
                  setDetectedLabel('✨ Filled City, State & Pincode');
                  setFocused(false);
                }}
                className="flex-row items-center justify-between border-b border-[#f0ece1] px-3.5 py-2.5"
              >
                <View className="flex-1 pr-2">
                  <Text className="text-xs font-bold text-[#15382f]">
                    {item.street}
                  </Text>
                  <Text className="text-[11px] text-[#5C6B62]">
                    {item.city}, {item.state} • {item.pincode}
                  </Text>
                </View>
                <Text className="text-[10px] font-bold text-[#2d6a4f]">
                  Use ↵
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}
