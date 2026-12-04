import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Calendar } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { propertyService } from '@/services/propertyService';
import { BuyerRequestItem, Layout, Plot, Project } from '@/types';
import { DateTimePickerModal } from '@/components/common/DateTimePickerModal';
import { showAlert } from '@/utils/alert';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

const REQUEST_TYPES = [
  {
    key: 'callback',
    icon: '📞',
    label: 'Callback',
    fieldLabel: 'Preferred Call Time',
    options: [
      'Morning (9 AM – 12 PM)',
      'Afternoon (12 PM – 4 PM)',
      'Evening (4 PM – 8 PM)',
    ],
  },
  {
    key: 'site_visit',
    icon: '📍',
    label: 'Site Visit',
    fieldLabel: 'Preferred Visit Slot',
    options: [
      'Tomorrow 10:00 AM',
      'This Saturday 11:00 AM',
      'This Sunday 4:00 PM',
    ],
  },
  {
    key: 'extra_details',
    icon: '📐',
    label: 'Extra Details',
    fieldLabel: 'Detail Needed',
    options: [
      'Facing / Vastu & Dimensions',
      'Road Width & Utilities',
      'Zoning / Approval Copy',
    ],
  },
  {
    key: 'emi_quote',
    icon: '💰',
    label: 'EMI Quote',
    fieldLabel: 'Preferred Tenure',
    options: ['12 Months', '24 Months', '36 Months'],
  },
  {
    key: 'plot_hold',
    icon: '⏳',
    label: 'Plot Hold',
    fieldLabel: 'Hold Duration',
    options: ['24 Hours', '48 Hours', '72 Hours'],
  },
  {
    key: 'signed_docs',
    icon: '📄',
    label: 'Signed Docs',
    fieldLabel: 'Document Needed',
    options: ['Allotment Letter', 'Sale Agreement', 'Payment Receipt'],
  },
  {
    key: 'support',
    icon: '💬',
    label: 'Support',
    fieldLabel: 'Topic',
    options: ['Booking Question', 'Payment / EMI Help', 'Nominee Update'],
  },
  {
    key: 'other',
    icon: '✏️',
    label: 'Other',
    fieldLabel: '',
    options: [],
  },
] as const;

interface BuyerRequestModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmitted?: (created: BuyerRequestItem) => void;
  defaultProjectId?: number | null;
  defaultPlotId?: number | null;
}

export function BuyerRequestModal({
  visible,
  onClose,
  onSubmitted,
  defaultProjectId = null,
  defaultPlotId = null,
}: BuyerRequestModalProps) {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const [plots, setPlots] = useState<Plot[]>([]);

  const [chosenProject, setChosenProject] = useState<Project | null>(null);
  const [landSearch, setLandSearch] = useState('');
  const [landDropdownOpen, setLandDropdownOpen] = useState(false);
  const selectingLandRef = useRef(false);

  const [chosenPlot, setChosenPlot] = useState<Plot | null>(null);
  const [plotSearch, setPlotSearch] = useState('');
  const [plotDropdownOpen, setPlotDropdownOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [customSlot, setCustomSlot] = useState('');
  const selectingPlotRef = useRef(false);

  const [selectedType, setSelectedType] = useState<string>('callback');
  const [selectedOption, setSelectedOption] = useState<string>(
    REQUEST_TYPES[0].options[0]
  );
  const [customInquiry, setCustomInquiry] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const accountFullName = [user?.first_name, user?.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
  const accountPhone = (user?.phone || '').trim();
  const accountEmail = (user?.email || '').trim();
  const missingFields = [
    !accountFullName ? 'Full Name' : '',
    !accountPhone ? 'Phone Number' : '',
    !accountEmail ? 'Email' : '',
  ].filter(Boolean);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    Promise.all([
      propertyService.getProjects().catch(() => [] as Project[]),
      propertyService.getLayouts().catch(() => [] as Layout[]),
      propertyService.getPlots().catch(() => [] as Plot[]),
    ]).then(([projs, lays, plts]) => {
      if (!active) return;
      setProjects(projs);
      setLayouts(lays);
      setPlots(plts);
      if (defaultProjectId) {
        const found = projs.find((p) => p.id === defaultProjectId) || null;
        setChosenProject(found);
        setLandSearch(found ? found.name : '');
      } else {
        setChosenProject(null);
        setLandSearch('');
      }
      if (defaultPlotId) {
        const foundPlot = plts.find((pl) => pl.id === defaultPlotId) || null;
        setChosenPlot(foundPlot);
        setPlotSearch(foundPlot ? foundPlot.plot_number : '');
      } else {
        setChosenPlot(null);
        setPlotSearch('');
      }
      setLandDropdownOpen(false);
      setPlotDropdownOpen(false);
    });
    return () => {
      active = false;
    };
  }, [visible, defaultProjectId, defaultPlotId]);

  const activeCfg = useMemo(
    () => REQUEST_TYPES.find((t) => t.key === selectedType) || REQUEST_TYPES[0],
    [selectedType]
  );

  const matchingProjects = useMemo(() => {
    const q = landSearch.trim().toLowerCase();
    return projects.filter((p) => {
      if (!q) return true;
      const layoutNames = layouts
        .filter((l) => l.project === p.id)
        .map((l) => l.name)
        .join(' ');
      return `${p.name} ${p.location || ''} ${layoutNames}`
        .toLowerCase()
        .includes(q);
    });
  }, [projects, layouts, landSearch]);

  const projectPlots = useMemo(() => {
    if (!chosenProject) return [];
    const layoutIds = new Set(
      layouts.filter((l) => l.project === chosenProject.id).map((l) => l.id)
    );
    return plots.filter((pl) => layoutIds.has(pl.layout));
  }, [chosenProject, layouts, plots]);

  const matchingPlots = useMemo(() => {
    const q = plotSearch.trim().toLowerCase();
    return projectPlots.filter(
      (pl) => !q || pl.plot_number.toLowerCase().includes(q)
    );
  }, [projectPlots, plotSearch]);

  const handleSelectType = (key: string) => {
    setSelectedType(key);
    const cfg = REQUEST_TYPES.find((t) => t.key === key);
    if (cfg && cfg.options.length > 0) {
      setSelectedOption(cfg.options[0] || '');
    } else {
      setSelectedOption('Other');
    }
    setCustomInquiry('');
  };

  const showCustomInput =
    selectedType === 'other' || selectedOption === 'Other';

  const handleSubmit = async () => {
    const customTrim = customInquiry.trim();
    if (showCustomInput && !customTrim) {
      showAlert('Missing Inquiry Name', 'Please enter your custom inquiry name.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await propertyService.createBuyerRequest({
        project: chosenProject?.id ?? null,
        plot: chosenPlot?.id ?? null,
        request_type: selectedType,
        request_label:
          selectedType === 'other' ? customTrim : activeCfg.label,
        selected_option: showCustomInput ? customTrim : selectedOption,
        message: message.trim(),
      });
      setMessage('');
      setCustomInquiry('');
      onSubmitted?.(created);
      onClose();
    } catch (err: any) {
      showAlert('Request Failed', err?.message || 'Could not submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-black/55 p-4">
        <View className="max-h-[90%] w-full max-w-lg overflow-hidden rounded-2xl border border-[#dce3da] bg-white">
          <View className="flex-row items-center justify-between bg-[#15382f] px-5 py-4">
            <View>
              <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
                SUBMIT TO ADMIN
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-0.5 text-xl font-medium text-white"
              >
                New Buyer Request
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              className="rounded-lg border border-white/25 px-3 py-1.5"
            >
              <Text className="text-xs font-bold text-white">✕ Close</Text>
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="always"
            contentContainerStyle={{ padding: 20 }}
          >
            {missingFields.length > 0 ? (
              <View className="gap-3">
                <View className="rounded-xl border border-amber-300 bg-amber-50 p-4">
                  <Text className="text-sm font-bold text-amber-900">
                    Complete Your Account First
                  </Text>
                  <Text className="mt-1 text-xs leading-5 text-amber-800">
                    Before sending a request to admin, please update your
                    account details: {missingFields.join(' • ')}.
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    onClose();
                    router.push('/user/account');
                  }}
                  className="items-center rounded-xl bg-[#15382f] py-3"
                >
                  <Text className="text-sm font-bold text-white">
                    Update Account Details →
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View className="gap-3.5">
                {/* Auto-filled Account Summary */}
                <View className="gap-1 rounded-xl border border-[#dce3da] bg-[#f7f8f4] p-3.5">
                  <Text className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#b69d68]">
                    Auto-Filled From Your Account
                  </Text>
                  <View className="flex-row justify-between">
                    <Text className="text-xs text-[#5C6B62]">Name</Text>
                    <Text className="text-xs font-bold text-[#15382f]">
                      {accountFullName} (@{user?.username})
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-xs text-[#5C6B62]">
                      Phone • Email
                    </Text>
                    <Text className="text-xs font-bold text-[#15382f]">
                      {accountPhone} • {accountEmail}
                    </Text>
                  </View>
                </View>

                {/* Searchable Land / Layout Combobox */}
                <View>
                  <View className="mb-1 flex-row items-center justify-between">
                    <Text className="text-[11px] font-bold uppercase tracking-wider text-[#5C6B62]">
                      Select Land / Layout
                    </Text>
                    <View className="rounded-full bg-[#eaf0e8] px-2 py-0.5">
                      <Text className="text-[10px] font-bold text-[#2d6a4f]">
                        {chosenProject
                          ? `✓ ${chosenProject.name}`
                          : 'General Request'}
                      </Text>
                    </View>
                  </View>
                  <TextInput
                    value={landSearch}
                    onChangeText={(txt) => {
                      setLandSearch(txt);
                      setLandDropdownOpen(true);
                      if (!txt.trim()) {
                        setChosenProject(null);
                        setChosenPlot(null);
                        setPlotSearch('');
                      }
                    }}
                    onFocus={() => setLandDropdownOpen(true)}
                    onBlur={() =>
                      setTimeout(() => {
                        if (!selectingLandRef.current) {
                          setLandDropdownOpen(false);
                        }
                        selectingLandRef.current = false;
                      }, 200)
                    }
                    placeholder="Type land name, layout, or place (or leave blank for General)..."
                    placeholderTextColor="#8B968E"
                    className="rounded-xl border border-[#dce3da] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#15382f]"
                  />

                  {landDropdownOpen && (
                    <View className="mt-1 max-h-40 overflow-hidden rounded-xl border border-[#dce3da] bg-white">
                      <ScrollView
                        nestedScrollEnabled
                        keyboardShouldPersistTaps="always"
                      >
                        <Pressable
                          onPressIn={() => {
                            selectingLandRef.current = true;
                          }}
                          onPress={() => {
                            selectingLandRef.current = false;
                            setChosenProject(null);
                            setChosenPlot(null);
                            setLandSearch('');
                            setPlotSearch('');
                            setLandDropdownOpen(false);
                          }}
                          className="border-b border-[#f0ece1] bg-[#f7f8f4] px-3.5 py-2.5"
                        >
                          <Text className="text-xs font-bold text-[#15382f]">
                            General Request (No Specific Land)
                          </Text>
                        </Pressable>
                        {matchingProjects.map((p) => (
                          <Pressable
                            key={p.id}
                            onPressIn={() => {
                              selectingLandRef.current = true;
                            }}
                            onPress={() => {
                              selectingLandRef.current = false;
                              setChosenProject(p);
                              setChosenPlot(null);
                              setLandSearch(p.name);
                              setPlotSearch('');
                              setLandDropdownOpen(false);
                            }}
                            className="border-b border-[#f0ece1] px-3.5 py-2.5"
                          >
                            <Text className="text-xs font-bold text-[#15382f]">
                              {p.name}
                            </Text>
                            {!!p.location && (
                              <Text className="text-[11px] text-[#5C6B62]">
                                📍 {p.location}
                              </Text>
                            )}
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                  )}
                </View>

                {/* Cascading Searchable Plot Combobox */}
                {chosenProject && (
                  <View>
                    <View className="mb-1 flex-row items-center justify-between">
                      <Text className="text-[11px] font-bold uppercase tracking-wider text-[#5C6B62]">
                        Select Plot (Optional)
                      </Text>
                      <View className="rounded-full bg-[#eaf0e8] px-2 py-0.5">
                        <Text className="text-[10px] font-bold text-[#2d6a4f]">
                          {chosenPlot
                            ? chosenPlot.plot_number
                            : 'All Plots (Entire Land)'}
                        </Text>
                      </View>
                    </View>
                    <TextInput
                      value={plotSearch}
                      onChangeText={(txt) => {
                        setPlotSearch(txt);
                        setPlotDropdownOpen(true);
                        if (!txt.trim()) setChosenPlot(null);
                      }}
                      onFocus={() => setPlotDropdownOpen(true)}
                      onBlur={() =>
                        setTimeout(() => {
                          if (!selectingPlotRef.current) {
                            setPlotDropdownOpen(false);
                          }
                          selectingPlotRef.current = false;
                        }, 200)
                      }
                      placeholder="Type plot number or leave as All Plots..."
                      placeholderTextColor="#8B968E"
                      className="rounded-xl border border-[#dce3da] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#15382f]"
                    />
                    {plotDropdownOpen && (
                      <View className="mt-1 max-h-36 overflow-hidden rounded-xl border border-[#dce3da] bg-white">
                        <ScrollView
                          nestedScrollEnabled
                          keyboardShouldPersistTaps="always"
                        >
                          <Pressable
                            onPressIn={() => {
                              selectingPlotRef.current = true;
                            }}
                            onPress={() => {
                              selectingPlotRef.current = false;
                              setChosenPlot(null);
                              setPlotSearch('');
                              setPlotDropdownOpen(false);
                            }}
                            className="border-b border-[#f0ece1] bg-[#f7f8f4] px-3.5 py-2"
                          >
                            <Text className="text-xs font-bold text-[#15382f]">
                              All Plots (Entire Land)
                            </Text>
                          </Pressable>
                          {matchingPlots.map((pl) => (
                            <Pressable
                              key={pl.id}
                              onPressIn={() => {
                                selectingPlotRef.current = true;
                              }}
                              onPress={() => {
                                selectingPlotRef.current = false;
                                setChosenPlot(pl);
                                setPlotSearch(pl.plot_number);
                                setPlotDropdownOpen(false);
                              }}
                              className="border-b border-[#f0ece1] px-3.5 py-2"
                            >
                              <Text className="text-xs font-bold text-[#15382f]">
                                {pl.plot_number}
                              </Text>
                            </Pressable>
                          ))}
                        </ScrollView>
                      </View>
                    )}
                  </View>
                )}

                {/* Request Type Pills */}
                <View>
                  <Text className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5C6B62]">
                    Request Type
                  </Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {REQUEST_TYPES.map((t) => {
                      const active = t.key === selectedType;
                      return (
                        <Pressable
                          key={t.key}
                          onPress={() => handleSelectType(t.key)}
                          className={`rounded-lg px-2.5 py-1.5 ${
                            active
                              ? 'bg-[#15382f]'
                              : 'border border-[#dce3da] bg-[#f7f8f4]'
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold ${
                              active ? 'text-white' : 'text-[#15382f]'
                            }`}
                          >
                            {t.icon} {t.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Dynamic Options */}
                {activeCfg.options.length > 0 && (
                  <View>
                    <Text className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5C6B62]">
                      {activeCfg.fieldLabel}
                    </Text>
                    <View className="flex-row flex-wrap gap-1.5">
                      {[...activeCfg.options, 'Other'].map((opt) => {
                        const active = selectedOption === opt && !customSlot;
                        return (
                          <Pressable
                            key={opt}
                            onPress={() => {
                              setCustomSlot('');
                              setSelectedOption(opt);
                            }}
                            className={`rounded-lg border px-2.5 py-1.5 ${
                              active
                                ? 'border-[#15382f] bg-[#eaf0e8]'
                                : 'border-[#dce3da] bg-white'
                            }`}
                          >
                            <Text className="text-xs font-semibold text-[#15382f]">
                              {opt}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    {(selectedType === 'callback' ||
                      selectedType === 'site_visit') && (
                      <View className="mt-2 flex-row flex-wrap items-center gap-2">
                        <Pressable
                          onPress={() => setDatePickerOpen(true)}
                          className={`flex-row items-center gap-2 rounded-xl border px-3 py-2 ${
                            customSlot
                              ? 'border-[#15382f] bg-[#eaf0e8]'
                              : 'border-[#dce3da] bg-white'
                          }`}
                        >
                          <Calendar size={14} color="#b69d68" />
                          <Text className="text-xs font-bold text-[#15382f]">
                            {customSlot
                              ? `Custom: ${customSlot}`
                              : 'Pick Custom Date & Time'}
                          </Text>
                        </Pressable>
                        {!!customSlot && (
                          <Pressable
                            onPress={() => {
                              setCustomSlot('');
                              setSelectedOption(activeCfg.options[0] || '');
                            }}
                          >
                            <Text className="text-xs font-semibold text-rose-700">
                              ✕ Clear
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    )}
                  </View>
                )}

                {/* Custom Inquiry Name when Other is selected */}
                {showCustomInput && (
                  <View>
                    <Text className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#5C6B62]">
                      Custom Inquiry Name
                    </Text>
                    <TextInput
                      value={customInquiry}
                      onChangeText={setCustomInquiry}
                      placeholder="e.g., Request boundary survey or borewell status"
                      placeholderTextColor="#8B968E"
                      className="rounded-xl border border-[#15382f] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#15382f]"
                    />
                  </View>
                )}

                {/* Message / Details */}
                <View>
                  <Text className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#5C6B62]">
                    Message / Details
                  </Text>
                  <TextInput
                    value={message}
                    onChangeText={setMessage}
                    multiline
                    numberOfLines={3}
                    placeholder="Describe your question or request..."
                    placeholderTextColor="#8B968E"
                    className="min-h-[72px] rounded-xl border border-[#dce3da] bg-white px-3.5 py-2.5 text-xs text-[#15382f]"
                  />
                </View>

                <Pressable
                  disabled={submitting}
                  onPress={handleSubmit}
                  className="items-center rounded-xl bg-[#15382f] py-3"
                >
                  <Text className="text-sm font-bold text-white">
                    {submitting ? 'Submitting...' : 'Submit Request →'}
                  </Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>

      <DateTimePickerModal
        visible={datePickerOpen}
        title="PICK PREFERRED DATE & TIME"
        onClose={() => setDatePickerOpen(false)}
        onConfirm={(formatted) => {
          setCustomSlot(formatted);
          setSelectedOption(formatted);
          setDatePickerOpen(false);
        }}
      />
    </Modal>
  );
}
