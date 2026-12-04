import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileText,
} from 'lucide-react-native';
import { useSyncData } from '@/hooks/useSyncData';
import { propertyService } from '@/services/propertyService';
import { BuyerRequestItem, BuyerRequestStatus } from '@/types';
import { BuyerRequestModal } from '@/components/buyer/BuyerRequestModal';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { showAlert } from '@/utils/alert';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

function getRequestStatusBadge(status: BuyerRequestStatus) {
  if (status === 'completed') {
    return { label: '✓ Completed', variant: 'success' as const };
  }
  if (status === 'in_progress') {
    return { label: '● In Progress', variant: 'warning' as const };
  }
  if (status === 'cancelled') {
    return { label: '✕ Cancelled', variant: 'danger' as const };
  }
  return { label: '○ Pending', variant: 'info' as const };
}

export default function BuyerRequestsScreen() {
  const [requests, setRequests] = useState<BuyerRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BuyerRequestStatus>(
    'all'
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [expandedReplies, setExpandedReplies] = useState<
    Record<number, boolean>
  >({});

  const toggleReplyExpanded = (id: number) => {
    setExpandedReplies((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openDocumentUrl = (url: string) => {
    if (!url) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    Linking.openURL(url).catch(() =>
      showAlert('Error', 'Unable to open document.')
    );
  };

  const loadRequests = useCallback(async () => {
    try {
      const data = await propertyService.getMyBuyerRequests();
      setRequests(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useSyncData(loadRequests, { intervalMs: 30_000, enabled: !modalOpen });

  const handleCancel = async (id: number) => {
    try {
      const updated = await propertyService.cancelBuyerRequest(id);
      setRequests((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err: any) {
      showAlert('Error', err?.message || 'Could not cancel request.');
    }
  };

  const handleResend = async (id: number) => {
    try {
      const updated = await propertyService.resendBuyerRequest(id);
      setRequests((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err: any) {
      showAlert('Error', err?.message || 'Could not resend request.');
    }
  };

  const handleAcknowledge = async (id: number) => {
    try {
      const updated = await propertyService.acknowledgeBuyerRequest(id);
      setRequests((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err: any) {
      showAlert('Error', err?.message || 'Could not mark as received.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await propertyService.deleteBuyerRequest(id);
      setRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (err: any) {
      showAlert('Error', err?.message || 'Could not delete request.');
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const progressCount = requests.filter(
    (r) => r.status === 'in_progress'
  ).length;
  const completedCount = requests.filter((r) => r.status === 'completed').length;

  const q = search.trim().toLowerCase();
  const filtered = requests.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (!q) return true;
    return `${r.request_label} ${r.project_name} ${r.plot_number} ${r.selected_option} ${r.message}`
      .toLowerCase()
      .includes(q);
  });

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#15382f" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{
            padding: 20,
            paddingBottom: 48,
            maxWidth: 1024,
            width: '100%',
            alignSelf: 'center',
          }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadRequests();
              }}
            />
          }
          ListHeaderComponent={
            <View className="mb-5 gap-4">
              <Pressable
                onPress={() => router.back()}
                className="self-start rounded-full border border-[#e7ebe4] bg-white px-4 py-2"
              >
                <Text className="text-xs font-bold text-[#15382f]">← Back</Text>
              </Pressable>

              {/* Hero Banner */}
              <View className="flex-col justify-between gap-4 rounded-2xl bg-[#15382f] p-6 sm:flex-row sm:items-center">
                <View className="flex-1">
                  <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#c6ad78]">
                    BUYER SUPPORT &amp; INQUIRIES
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="mt-1 text-3xl font-semibold text-white"
                  >
                    My Requests
                  </Text>
                  <Text className="mt-1 text-xs text-[#D2E0D7]">
                    Track pending and completed requests, or send a new inquiry
                    to the admin team.
                  </Text>
                </View>
                <Pressable
                  onPress={() => setModalOpen(true)}
                  className="self-start rounded-xl bg-[#c6ad78] px-5 py-3 sm:self-auto"
                >
                  <Text className="text-xs font-extrabold text-[#15382f]">
                    + New Request
                  </Text>
                </Pressable>
              </View>

              {/* 4-Card Summary Strip */}
              <View className="flex-row flex-wrap gap-3">
                {[
                  { label: 'TOTAL', value: requests.length },
                  { label: 'PENDING', value: pendingCount },
                  { label: 'IN PROGRESS', value: progressCount },
                  { label: 'COMPLETED', value: completedCount },
                ].map((s) => (
                  <View
                    key={s.label}
                    className="min-w-[130px] flex-1 rounded-xl border border-[#e7ebe4] bg-white p-4"
                  >
                    <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                      {s.label}
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-1 text-2xl font-bold text-[#15382f]"
                    >
                      {s.value}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Search & Filter Bar */}
              <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#dce3da] bg-white p-3.5">
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search by land, request type, or note..."
                  placeholderTextColor="#8B968E"
                  className="min-w-[180px] flex-1 rounded-xl border border-[#dce3da] bg-[#f7f8f4] px-3.5 py-2 text-xs text-[#15382f]"
                />
                <View className="flex-row flex-wrap gap-1.5">
                  {(
                    [
                      { key: 'all', label: 'All' },
                      { key: 'pending', label: 'Pending' },
                      { key: 'completed', label: 'Completed' },
                      { key: 'cancelled', label: 'Cancelled' },
                    ] as const
                  ).map((f) => {
                    const active = statusFilter === f.key;
                    return (
                      <Pressable
                        key={f.key}
                        onPress={() => setStatusFilter(f.key)}
                        className={`rounded-lg px-3 py-1.5 ${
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
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const st = getRequestStatusBadge(item.status);
            const canCancel =
              item.status === 'pending' || item.status === 'in_progress';
            const isCancelled = item.status === 'cancelled';
            const targetLabel = item.project_name
              ? `${item.project_name} • ${
                  item.plot_number || 'All Plots (Entire Land)'
                }`
              : 'General Request';

            return (
              <Card className="mb-3 border border-[#dce3da]">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <View className="flex-row flex-wrap items-center gap-2">
                    <View className="rounded-lg bg-[#15382f] px-2.5 py-1">
                      <Text className="text-xs font-bold text-white">
                        {item.request_label}
                      </Text>
                    </View>
                    <Text className="text-sm font-bold text-[#15382f]">
                      {targetLabel}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <Badge label={st.label} variant={st.variant} />
                    <Text className="text-[11px] text-[#5C6B62]">
                      {new Date(item.created_at).toLocaleDateString()}
                    </Text>
                  </View>
                </View>

                {!!item.selected_option && (
                  <Text className="mt-2 text-xs font-semibold text-[#15382f]">
                    {item.selected_option}
                  </Text>
                )}
                {!!item.message && (
                  <Text className="mt-1 text-xs text-[#5C6B62]">
                    {item.message}
                  </Text>
                )}
                {(!!item.admin_reply ||
                  !!item.proposed_slot ||
                  (item.attached_docs && item.attached_docs.length > 0)) && (() => {
                  const isOpen = !!expandedReplies[item.id];
                  const docCount = item.attached_docs?.length || 0;
                  const summaryParts = ['Admin Response'];
                  if (item.proposed_slot) summaryParts.push('New Time');
                  if (docCount > 0) {
                    summaryParts.push(
                      `${docCount} ${docCount === 1 ? 'Doc' : 'Docs'}`
                    );
                  }
                  return (
                    <View className="mt-2.5 overflow-hidden rounded-xl border border-[#dce3da] bg-[#f7f8f4]">
                      <Pressable
                        onPress={() => toggleReplyExpanded(item.id)}
                        className="flex-row items-center justify-between gap-2 px-3.5 py-2.5"
                      >
                        <View className="flex-1 flex-row flex-wrap items-center gap-2">
                          <Text className="text-xs font-bold text-[#15382f]">
                            💬 {summaryParts.join(' • ')}
                          </Text>
                          <View
                            className={`rounded-full px-2 py-0.5 ${
                              item.buyer_acknowledged
                                ? 'bg-emerald-100'
                                : 'bg-amber-100'
                            }`}
                          >
                            <Text
                              className={`text-[10px] font-bold ${
                                item.buyer_acknowledged
                                  ? 'text-emerald-800'
                                  : 'text-amber-800'
                              }`}
                            >
                              {item.buyer_acknowledged
                                ? '✓ Received'
                                : 'New Update'}
                            </Text>
                          </View>
                        </View>
                        <View className="flex-row items-center gap-1">
                          <Text className="text-xs font-bold text-[#5C6B62]">
                            {isOpen ? 'Hide' : 'View'}
                          </Text>
                          {isOpen ? (
                            <ChevronUp size={14} color="#5C6B62" />
                          ) : (
                            <ChevronDown size={14} color="#5C6B62" />
                          )}
                        </View>
                      </Pressable>

                      {isOpen && (
                        <View className="gap-2.5 border-t border-[#dce3da] px-3.5 py-3">
                          {!!item.admin_reply && (
                            <Text className="text-xs font-semibold text-[#2d6a4f]">
                              {item.admin_reply}
                            </Text>
                          )}

                          {!!item.proposed_slot && (
                            <View className="flex-row items-center gap-1.5 self-start rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1">
                              <Calendar size={12} color="#92400e" />
                              <Text className="text-[11px] font-bold text-amber-900">
                                Proposed New Time: {item.proposed_slot}
                              </Text>
                            </View>
                          )}

                          {!!item.attached_docs &&
                            item.attached_docs.length > 0 && (
                              <View className="gap-1.5 pt-0.5">
                                {item.attached_docs.map((doc) => (
                                  <View
                                    key={doc.id}
                                    className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce3da] bg-white px-3 py-2"
                                  >
                                    <View className="flex-1 flex-row items-center gap-2">
                                      <View className="h-7 w-7 items-center justify-center rounded-lg bg-[#eaf0e8]">
                                        <FileText size={14} color="#15382f" />
                                      </View>
                                      <View className="flex-1">
                                        <Text className="text-xs font-bold text-[#15382f]">
                                          {doc.title}
                                        </Text>
                                        <Text className="text-[10px] text-[#5C6B62]">
                                          {doc.doc_type} • Sent by Admin
                                        </Text>
                                      </View>
                                    </View>
                                    <View className="flex-row items-center gap-1.5">
                                      <Pressable
                                        onPress={() =>
                                          openDocumentUrl(doc.file_url)
                                        }
                                        className="flex-row items-center gap-1 rounded-lg border border-[#15382f] bg-white px-2.5 py-1"
                                      >
                                        <Eye size={12} color="#15382f" />
                                        <Text className="text-[11px] font-bold text-[#15382f]">
                                          View
                                        </Text>
                                      </Pressable>
                                      <Pressable
                                        onPress={() =>
                                          openDocumentUrl(doc.file_url)
                                        }
                                        className="flex-row items-center gap-1 rounded-lg bg-[#15382f] px-2.5 py-1"
                                      >
                                        <Download size={12} color="#ffffff" />
                                        <Text className="text-[11px] font-bold text-white">
                                          Download
                                        </Text>
                                      </Pressable>
                                    </View>
                                  </View>
                                ))}
                              </View>
                            )}

                          <View className="flex-row items-center justify-end pt-1">
                            {item.buyer_acknowledged ? (
                              <Badge
                                label="✓ Message Received"
                                variant="success"
                              />
                            ) : (
                              <Pressable
                                onPress={() => handleAcknowledge(item.id)}
                                className="rounded-lg bg-[#15382f] px-3 py-1.5"
                              >
                                <Text className="text-xs font-bold text-white">
                                  ✓ Mark as Received
                                </Text>
                              </Pressable>
                            )}
                          </View>
                        </View>
                      )}
                    </View>
                  );
                })()}

                <View className="mt-3 flex-row justify-end gap-2 border-t border-[#f0ece1] pt-3">
                  {canCancel && (
                    <Pressable
                      onPress={() => handleCancel(item.id)}
                      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5"
                    >
                      <Text className="text-xs font-bold text-amber-800">
                        Cancel Request
                      </Text>
                    </Pressable>
                  )}
                  {isCancelled && (
                    <Pressable
                      onPress={() => handleResend(item.id)}
                      className="rounded-lg bg-[#15382f] px-3 py-1.5"
                    >
                      <Text className="text-xs font-bold text-white">
                        ↻ Resend Request
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => handleDelete(item.id)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5"
                  >
                    <Text className="text-xs font-bold text-rose-700">
                      Delete
                    </Text>
                  </Pressable>
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <View className="mt-10 items-center px-6">
              <Text className="text-base font-bold text-[#15382f]">
                No requests yet
              </Text>
              <Text className="mt-1 text-center text-xs text-[#5C6B62]">
                Tap &quot;+ New Request&quot; above to ask about a land, plot,
                callback, or site visit.
              </Text>
            </View>
          }
        />
      )}

      <BuyerRequestModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmitted={(created) => setRequests((prev) => [created, ...prev])}
      />
    </View>
  );
}
