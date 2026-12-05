import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

interface CalendarDatePickerProps {
  label: string;
  value: string;
  onChange: (dateStr: string) => void;
  placeholder?: string;
  containerClassName?: string;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseDateParts(val: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((val || '').trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function pad2(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

export function CalendarDatePicker({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  containerClassName = '',
}: CalendarDatePickerProps) {
  const parsed = parseDateParts(value);
  const currentYear = new Date().getFullYear();
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'days' | 'months' | 'years'>('days');
  const [viewYear, setViewYear] = useState(parsed?.year || 1995);
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? 0);

  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = currentYear; y >= 1940; y -= 1) {
      list.push(y);
    }
    return list;
  }, [currentYear]);

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const grid: (number | null)[] = [];
    for (let i = 0; i < firstDay; i += 1) grid.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) grid.push(d);
    return grid;
  }, [viewYear, viewMonth]);

  const handlePrev = () => {
    if (viewMode === 'days') {
      if (viewMonth === 0) {
        setViewMonth(11);
        setViewYear((y) => y - 1);
      } else {
        setViewMonth((m) => m - 1);
      }
    } else if (viewMode === 'months') {
      setViewYear((y) => y - 1);
    }
  };

  const handleNext = () => {
    if (viewMode === 'days') {
      if (viewMonth === 11) {
        setViewMonth(0);
        setViewYear((y) => y + 1);
      } else {
        setViewMonth((m) => m + 1);
      }
    } else if (viewMode === 'months') {
      setViewYear((y) => y + 1);
    }
  };

  const handleHeaderTap = () => {
    if (viewMode === 'days') setViewMode('months');
    else if (viewMode === 'months') setViewMode('years');
    else setViewMode('months');
  };

  const centerTitle =
    viewMode === 'days'
      ? `${MONTHS[viewMonth]} ${viewYear} ▾`
      : viewMode === 'months'
      ? `${viewYear} ▾`
      : `1940 – ${currentYear} ▴`;

  return (
    <View className={`mb-4 ${containerClassName}`}>
      <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-800">
        {label}
      </Text>

      <Pressable
        onPress={() => {
          if (!open && parsed) {
            setViewYear(parsed.year);
            setViewMonth(parsed.month);
          }
          setViewMode('days');
          setOpen(true);
        }}
        className="flex-row items-center justify-between rounded-xl border border-[#dce3da] bg-white px-3.5 py-2.5"
      >
        <Text
          className={`text-sm font-semibold ${
            value ? 'text-slate-900' : 'text-slate-400'
          }`}
        >
          {value || placeholder}
        </Text>
        <Text className="text-base">📅</Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          onPress={() => setOpen(false)}
          className="flex-1 items-center justify-center bg-black/50 p-4"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#dce3da] bg-white shadow-xl"
          >
            <View className="flex-row items-center justify-between bg-[#1d4d40] px-4 py-3">
              <View>
                <Text className="text-[10px] font-bold uppercase tracking-[1.5px] text-[#c6ad78]">
                  {label}
                </Text>
                <Text className="text-sm font-bold text-white">
                  {value || 'Choose Date'}
                </Text>
              </View>
              <Pressable
                onPress={() => setOpen(false)}
                className="rounded-lg border border-white/25 px-2.5 py-1"
              >
                <Text className="text-xs font-bold text-white">✕</Text>
              </Pressable>
            </View>

            <View className="p-4">
              {/* Header: Month -> Year -> Years Grid */}
              <View className="mb-3 flex-row items-center justify-between">
                <Pressable
                  onPress={handlePrev}
                  className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-1.5"
                >
                  <Text className="text-xs font-bold text-[#1d4d40]">‹</Text>
                </Pressable>

                <Pressable
                  onPress={handleHeaderTap}
                  className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3.5 py-1.5"
                >
                  <Text className="text-xs font-bold text-[#1d4d40]">
                    {centerTitle}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleNext}
                  className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-1.5"
                >
                  <Text className="text-xs font-bold text-[#1d4d40]">›</Text>
                </Pressable>
              </View>

              {viewMode === 'years' ? (
                <ScrollView className="max-h-52">
                  <View className="flex-row flex-wrap gap-1.5">
                    {years.map((y) => {
                      const active = y === viewYear;
                      return (
                        <Pressable
                          key={y}
                          onPress={() => {
                            setViewYear(y);
                            setViewMode('months');
                          }}
                          className={`rounded-lg px-2.5 py-1.5 ${
                            active
                              ? 'bg-[#1d4d40]'
                              : 'border border-[#dce3da] bg-[#f7f8f4]'
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold ${
                              active ? 'text-white' : 'text-[#1d4d40]'
                            }`}
                          >
                            {y}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              ) : viewMode === 'months' ? (
                <View className="flex-row flex-wrap gap-2">
                  {SHORT_MONTHS.map((m, idx) => {
                    const active = idx === viewMonth;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => {
                          setViewMonth(idx);
                          setViewMode('days');
                        }}
                        className={`w-[30.5%] items-center rounded-xl py-2.5 ${
                          active
                            ? 'bg-[#1d4d40]'
                            : 'border border-[#dce3da] bg-[#f7f8f4]'
                        }`}
                      >
                        <Text
                          className={`text-xs font-bold ${
                            active ? 'text-white' : 'text-[#1d4d40]'
                          }`}
                        >
                          {m}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <>
                  <View className="mb-1 flex-row">
                    {WEEKDAYS.map((wd) => (
                      <View key={wd} className="flex-1 items-center py-1">
                        <Text className="text-[10px] font-bold uppercase text-slate-400">
                          {wd}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <View className="flex-row flex-wrap">
                    {cells.map((day, idx) => {
                      if (!day) {
                        return (
                          <View key={`empty-${idx}`} className="w-[14.28%] py-2" />
                        );
                      }
                      const dateStr = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
                      const selected = value === dateStr;
                      return (
                        <Pressable
                          key={dateStr}
                          onPress={() => {
                            onChange(dateStr);
                            setOpen(false);
                          }}
                          className={`w-[14.28%] items-center rounded-lg py-2 ${
                            selected ? 'bg-[#1d4d40]' : ''
                          }`}
                        >
                          <Text
                            className={`text-xs font-semibold ${
                              selected ? 'text-white' : 'text-[#1d4d40]'
                            }`}
                          >
                            {day}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}

              <View className="mt-3 flex-row justify-between border-t border-[#e7ebe4] pt-2.5">
                <Pressable
                  onPress={() => {
                    onChange('');
                    setOpen(false);
                  }}
                >
                  <Text className="text-xs font-bold text-slate-500">Clear</Text>
                </Pressable>
                <Pressable onPress={() => setOpen(false)}>
                  <Text className="text-xs font-bold text-[#1d4d40]">Close</Text>
                </Pressable>
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
