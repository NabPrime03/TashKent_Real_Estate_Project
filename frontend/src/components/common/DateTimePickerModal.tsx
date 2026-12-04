import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';

interface DateTimePickerModalProps {
  visible: boolean;
  initialValue?: string;
  title?: string;
  onClose: () => void;
  onConfirm: (formatted: string) => void;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const QUICK_TIMES = [
  { h24: 10, min: '00', label: '10:00 AM' },
  { h24: 11, min: '30', label: '11:30 AM' },
  { h24: 15, min: '00', label: '3:00 PM' },
  { h24: 17, min: '00', label: '5:00 PM' },
];
const MINUTE_STEPS = ['00', '15', '30', '45'];

export function formatSlotDateTime(
  year: number,
  monthZero: number,
  day: number,
  h12: number,
  minStr: string,
  ampm: 'AM' | 'PM'
): string {
  const dt = new Date(year, monthZero, day);
  const dateStr = dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
  return `${dateStr} • ${h12}:${minStr} ${ampm}`;
}

/**
 * Cross-platform 12-hour AM/PM Calendar & Time overlay card.
 */
export function DateTimePickerModal({
  visible,
  title = 'SELECT DATE & TIME',
  onClose,
  onConfirm,
}: DateTimePickerModalProps) {
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selDay, setSelDay] = useState(now.getDate());
  const [h12, setH12] = useState(3);
  const [minStr, setMinStr] = useState('00');
  const [ampm, setAmpm] = useState<'AM' | 'PM'>('PM');

  useEffect(() => {
    if (visible) {
      const today = new Date();
      setCalYear(today.getFullYear());
      setCalMonth(today.getMonth());
      setSelDay(today.getDate());
    }
  }, [visible]);

  const monthTitle = new Date(calYear, calMonth, 1).toLocaleDateString(
    'en-US',
    { month: 'long', year: 'numeric' }
  );
  const firstWeekday = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  const shiftMonth = (delta: number) => {
    let nextM = calMonth + delta;
    let nextY = calYear;
    if (nextM < 0) {
      nextM = 11;
      nextY -= 1;
    } else if (nextM > 11) {
      nextM = 0;
      nextY += 1;
    }
    setCalMonth(nextM);
    setCalYear(nextY);
    const maxDay = new Date(nextY, nextM + 1, 0).getDate();
    if (selDay > maxDay) setSelDay(maxDay);
  };

  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const formattedPreview = formatSlotDateTime(
    calYear,
    calMonth,
    selDay,
    h12,
    minStr,
    ampm
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
        className="flex-1 items-center justify-center bg-[#0d1f1a]/55 p-4"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-sm overflow-hidden rounded-3xl border border-[#dce3da] bg-white"
        >
          {/* Header */}
          <View className="flex-row items-center justify-between bg-[#15382f] px-5 py-4">
            <View>
              <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
                {title}
              </Text>
              <Text className="mt-0.5 text-sm font-bold text-white">
                {formattedPreview}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              className="rounded-full bg-white/10 p-1.5"
            >
              <X size={16} color="#ffffff" />
            </Pressable>
          </View>

          <View className="gap-4 p-5">
            {/* Month Switcher */}
            <View className="flex-row items-center justify-between">
              <Pressable
                onPress={() => shiftMonth(-1)}
                className="rounded-lg border border-[#dce3da] p-1.5"
              >
                <ChevronLeft size={16} color="#15382f" />
              </Pressable>
              <Text className="text-sm font-bold text-[#15382f]">
                {monthTitle}
              </Text>
              <Pressable
                onPress={() => shiftMonth(1)}
                className="rounded-lg border border-[#dce3da] p-1.5"
              >
                <ChevronRight size={16} color="#15382f" />
              </Pressable>
            </View>

            {/* Weekday Header */}
            <View className="flex-row">
              {WEEKDAYS.map((w) => (
                <Text
                  key={w}
                  className="flex-1 text-center text-[11px] font-bold text-[#849188]"
                >
                  {w}
                </Text>
              ))}
            </View>

            {/* Calendar Grid */}
            <View className="flex-row flex-wrap">
              {cells.map((day, idx) => {
                if (day === null) {
                  return <View key={`empty-${idx}`} className="h-9 w-[14.28%]" />;
                }
                const selected = day === selDay;
                return (
                  <View
                    key={`day-${day}`}
                    className="w-[14.28%] items-center py-0.5"
                  >
                    <Pressable
                      onPress={() => setSelDay(day)}
                      className={`h-8 w-8 items-center justify-center rounded-xl ${
                        selected ? 'bg-[#15382f]' : 'bg-transparent'
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          selected ? 'text-white' : 'text-[#15382f]'
                        }`}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            {/* 12-Hour Time Selector */}
            <View className="gap-2.5 border-t border-[#f0ece1] pt-3">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-xs font-bold text-[#15382f]">
                  Time (12-Hr)
                </Text>
                <View className="flex-row items-center gap-1.5">
                  <Pressable
                    onPress={() => setH12((prev) => (prev % 12) + 1)}
                    className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-2.5 py-1"
                  >
                    <Text className="text-xs font-bold text-[#15382f]">
                      {String(h12).padStart(2, '0')} hr
                    </Text>
                  </Pressable>
                  <Text className="text-xs font-bold text-[#5C6B62]">:</Text>
                  <Pressable
                    onPress={() => {
                      const nextIdx =
                        (MINUTE_STEPS.indexOf(minStr) + 1) %
                        MINUTE_STEPS.length;
                      setMinStr(MINUTE_STEPS[nextIdx]);
                    }}
                    className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-2.5 py-1"
                  >
                    <Text className="text-xs font-bold text-[#15382f]">
                      {minStr}
                    </Text>
                  </Pressable>
                  <View className="flex-row overflow-hidden rounded-lg border border-[#dce3da] bg-[#f7f8f4]">
                    {(['AM', 'PM'] as const).map((period) => (
                      <Pressable
                        key={period}
                        onPress={() => setAmpm(period)}
                        className={`px-2.5 py-1 ${
                          ampm === period ? 'bg-[#15382f]' : 'bg-transparent'
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-bold ${
                            ampm === period ? 'text-white' : 'text-[#5C6B62]'
                          }`}
                        >
                          {period}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>

              <View className="flex-row flex-wrap gap-1.5">
                {QUICK_TIMES.map((qt) => {
                  const qtH12 = qt.h24 % 12 || 12;
                  const qtAmpm = qt.h24 >= 12 ? 'PM' : 'AM';
                  const active =
                    h12 === qtH12 && minStr === qt.min && ampm === qtAmpm;
                  return (
                    <Pressable
                      key={qt.label}
                      onPress={() => {
                        setH12(qtH12);
                        setMinStr(qt.min);
                        setAmpm(qtAmpm);
                      }}
                      className={`rounded-lg border px-2.5 py-1 ${
                        active
                          ? 'border-[#15382f] bg-[#eaf0e8]'
                          : 'border-[#dce3da] bg-white'
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-semibold ${
                          active ? 'text-[#15382f]' : 'text-[#5C6B62]'
                        }`}
                      >
                        {qt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Footer */}
            <View className="flex-row gap-2 pt-1">
              <Pressable
                onPress={onClose}
                className="flex-1 items-center rounded-xl border border-[#dce3da] py-2.5"
              >
                <Text className="text-xs font-bold text-[#5C6B62]">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => onConfirm(formattedPreview)}
                className="flex-1 items-center rounded-xl bg-[#15382f] py-2.5"
              >
                <Text className="text-xs font-bold text-white">
                  Update Time
                </Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
