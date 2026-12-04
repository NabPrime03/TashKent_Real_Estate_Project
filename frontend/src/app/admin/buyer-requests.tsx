import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  FileText,
  Mail,
  MapPin,
  Phone,
  Reply,
  Upload,
  X,
} from 'lucide-react-native';
import { useSyncData } from '@/hooks/useSyncData';
import { adminService } from '@/services/adminService';
import { propertyService } from '@/services/propertyService';
import {
  AdminBuyerRequestItem,
  BuyerRequestStatus,
  Project,
  ServerLandDocument,
} from '@/types';
import { PageAlertBanner } from '@/components/common/PageAlertBanner';
import { DateTimePickerModal } from '@/components/common/DateTimePickerModal';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { showAlert } from '@/utils/alert';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

const CONTEXT_LABELS: Record<string, string> = {
  callback: 'PREFERRED CALL TIME',
  site_visit: 'PREFERRED VISIT SLOT',
  extra_details: 'DETAIL NEEDED',
  emi_quote: 'PREFERRED TENURE',
  plot_hold: 'HOLD DURATION',
  signed_docs: 'DOCUMENT NEEDED',
  support: 'TOPIC',
  other: 'INQUIRY TYPE',
};

function getStatusBadge(status: BuyerRequestStatus) {
  if (status === 'completed') {
    return { label: '✓ Completed', variant: 'success' as const };
  }
  if (status === 'cancelled') {
    return { label: '✕ Cancelled', variant: 'danger' as const };
  }
  return { label: '○ Pending', variant: 'info' as const };
}

function isDocRequestType(requestType: string): boolean {
  return requestType === 'signed_docs' || requestType === 'extra_details';
}

export default function AdminBuyerRequestsScreen() {
  const [requests, setRequests] = useState<AdminBuyerRequestItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BuyerRequestStatus>(
    'all'
  );

  // Open Request Drawer state
  const [openReq, setOpenReq] = useState<AdminBuyerRequestItem | null>(null);
  const [showReplyBox, setShowReplyBox] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');
  const [proposedSlotDraft, setProposedSlotDraft] = useState('');
  const [selectedLandDocIds, setSelectedLandDocIds] = useState<number[]>([]);
  const [uploadedFile, setUploadedFile] = useState<any>(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [saving, setSaving] = useState(false);

  const listRef = useRef<FlatList<AdminBuyerRequestItem>>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [reqs, projs] = await Promise.all([
        adminService.getBuyerRequests(),
        propertyService.getProjects().catch(() => [] as Project[]),
      ]);
      setRequests(reqs);
      setProjects(projs);
      setOpenReq((prev) =>
        prev ? reqs.find((r) => r.id === prev.id) || prev : null
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useSyncData(loadData, { intervalMs: 30_000, enabled: !openReq });

  const openRequestDrawer = (item: AdminBuyerRequestItem) => {
    setOpenReq(item);
    setShowReplyBox(false);
    setReplyDraft(item.admin_reply || '');
    setProposedSlotDraft(item.proposed_slot || '');
    setSelectedLandDocIds(
      (item.attached_docs || [])
        .map((d) => d.land_doc_id)
        .filter((id): id is number => typeof id === 'number')
    );
    setUploadedFile(null);
    setUploadedFileName('');
    setCopiedPhone(false);
  };

  const closeRequestDrawer = () => {
    if (saving) return;
    setOpenReq(null);
    setShowReplyBox(false);
  };

  const projectDocsForOpenReq: ServerLandDocument[] = useMemo(() => {
    if (!openReq) return [];
    if (openReq.project) {
      const proj = projects.find((p) => p.id === openReq.project);
      return proj?.land_documents || [];
    }
    return projects.flatMap((p) => p.land_documents || []).slice(0, 6);
  }, [openReq, projects]);

  const toggleLandDoc = (docId: number) => {
    setSelectedLandDocIds((prev) =>
      prev.includes(docId)
        ? prev.filter((id) => id !== docId)
        : [...prev, docId]
    );
  };

  const handleCopyPhone = async (phone: string) => {
    try {
      if (
        Platform.OS === 'web' &&
        typeof navigator !== 'undefined' &&
        navigator.clipboard
      ) {
        await navigator.clipboard.writeText(phone);
      }
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 1500);
    } catch {
      showAlert('Phone Number', phone);
    }
  };

  const handleWebFilePick = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      showAlert(
        'Select Land Doc',
        'Choose from the project Land Documents list above.'
      );
      return;
    }
    if (!fileInputRef.current) {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.pdf,image/*';
      inp.onchange = () => {
        const f = inp.files?.[0];
        if (f) {
          setUploadedFile(f);
          setUploadedFileName(f.name);
        }
      };
      fileInputRef.current = inp;
    }
    fileInputRef.current.value = '';
    fileInputRef.current.click();
  };

  const handleSave = async (nextStatus?: BuyerRequestStatus) => {
    if (!openReq) return;
    setSaving(true);
    try {
      const payload: {
        status?: BuyerRequestStatus;
        admin_reply?: string;
        proposed_slot?: string;
        attached_land_doc_ids?: number[];
        admin_attachment?: any;
      } = {};

      if (nextStatus) {
        payload.status = nextStatus;
      }
      if (showReplyBox) {
        let finalReply = replyDraft.trim();
        if (!finalReply && proposedSlotDraft) {
          finalReply = `Proposed new time: ${proposedSlotDraft}.`;
        } else if (
          !finalReply &&
          (selectedLandDocIds.length > 0 || uploadedFile)
        ) {
          finalReply = 'Shared documents for your review.';
        }
        payload.admin_reply = finalReply;
        payload.proposed_slot = proposedSlotDraft;
        payload.attached_land_doc_ids = selectedLandDocIds;
        if (uploadedFile) {
          payload.admin_attachment = uploadedFile;
        }
      }

      const updated = await adminService.updateBuyerRequest(
        openReq.id,
        payload
      );
      setRequests((prev) =>
        prev.map((r) => (r.id === openReq.id ? { ...r, ...updated } : r))
      );
      setOpenReq((prev) => (prev ? { ...prev, ...updated } : null));
      setShowReplyBox(false);
      setUploadedFile(null);
      setUploadedFileName('');
    } catch (err: any) {
      showAlert('Update Failed', err?.message || 'Could not update request.');
    } finally {
      setSaving(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = requests.filter((item) => {
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (!q) return true;
    const hay =
      `${item.full_name} ${item.username} ${item.phone} ${item.email} ${item.project_name} ${item.plot_number} ${item.request_label} ${item.selected_option} ${item.message}`.toLowerCase();
    return hay.includes(q);
  });

  const renderDrawer = () => {
    if (!openReq) return null;
    const st = getStatusBadge(openReq.status);
    const target = openReq.project_name
      ? `${openReq.project_name} • ${
          openReq.plot_number || 'All Plots (Entire Land)'
        }`
      : 'General Request';
    const contextLabel =
      CONTEXT_LABELS[openReq.request_type] || 'SELECTED OPTION';
    const hasReplyOrMeta =
      !!openReq.admin_reply ||
      !!openReq.proposed_slot ||
      (openReq.attached_docs && openReq.attached_docs.length > 0);
    const isDocReq = isDocRequestType(openReq.request_type);

    return (
      <Modal
        visible={!!openReq}
        transparent
        animationType="fade"
        onRequestClose={closeRequestDrawer}
      >
        <Pressable
          onPress={closeRequestDrawer}
          className="flex-1 items-center justify-end bg-[#0d1f1a]/55 sm:justify-center sm:p-4"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-t-3xl border border-[#dce3da] bg-white sm:rounded-3xl"
          >
            {/* Header */}
            <View className="flex-row items-start justify-between gap-3 border-b border-[#dce3da] bg-[#15382f] px-6 py-4">
              <View className="flex-1">
                <View className="flex-row flex-wrap items-center gap-2">
                  <View className="rounded bg-[#c6ad78] px-2 py-0.5">
                    <Text className="text-[10px] font-bold uppercase tracking-wider text-[#15382f]">
                      {openReq.request_label}
                    </Text>
                  </View>
                  <Text className="text-xs text-white/75">
                    Request #{openReq.id} •{' '}
                    {new Date(openReq.created_at).toLocaleDateString()}
                  </Text>
                </View>
                <Text
                  style={SERIF_STYLE}
                  className="mt-1.5 text-xl font-semibold text-white"
                >
                  {openReq.full_name} (@{openReq.username})
                </Text>
                <Text className="mt-0.5 text-xs text-white/80">{target}</Text>
              </View>
              <View className="flex-row items-center gap-2">
                <Badge label={st.label} variant={st.variant} />
                <Pressable
                  onPress={closeRequestDrawer}
                  className="rounded-full bg-white/10 p-2"
                >
                  <X size={16} color="#ffffff" />
                </Pressable>
              </View>
            </View>

            <ScrollView
              className="max-h-[75vh]"
              contentContainerStyle={{ padding: 24, gap: 16 }}
            >
              {/* Contextual Slot / Option + Buyer Portfolio */}
              <View className="flex-row flex-wrap gap-3">
                <View className="min-w-[200px] flex-1 rounded-2xl border border-[#dce3da] bg-[#f7f8f4] p-3.5">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-[#b69d68]">
                    {contextLabel}
                  </Text>
                  <View className="mt-1 flex-row items-center gap-1.5">
                    <Clock size={14} color="#b69d68" />
                    <Text className="flex-1 text-xs font-bold text-[#15382f]">
                      {openReq.selected_option || 'General Inquiry'}
                    </Text>
                  </View>
                </View>

                <View className="min-w-[200px] flex-1 rounded-2xl border border-[#dce3da] bg-[#f7f8f4] p-3.5">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-[#b69d68]">
                    BUYER ACCOUNT
                  </Text>
                  <Text className="mt-1 text-xs font-bold text-[#15382f]">
                    {openReq.buyer_portfolio ||
                      (openReq.is_existing_buyer
                        ? 'Existing Buyer'
                        : 'New Lead')}
                  </Text>
                </View>
              </View>

              {/* Prominent User Message Card */}
              <View className="rounded-2xl border border-[#dce3da] bg-white p-4">
                <Text className="text-[11px] font-bold uppercase tracking-wider text-[#b69d68]">
                  USER'S MESSAGE
                </Text>
                <Text className="mt-2 text-sm leading-5 text-[#15382f]">
                  {openReq.message ||
                    'No additional message provided by the buyer.'}
                </Text>
              </View>

              {/* Contact Bar + 1-Click Call / Email / Copy */}
              <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#dce3da] bg-[#f7f8f4] px-4 py-3">
                <View className="gap-0.5">
                  <Text className="text-xs font-bold text-[#15382f]">
                    {openReq.phone} • {openReq.email}
                  </Text>
                  {!!openReq.city && (
                    <View className="flex-row items-center gap-1">
                      <MapPin size={12} color="#b69d68" />
                      <Text className="text-xs text-[#5C6B62]">
                        {openReq.city}
                      </Text>
                    </View>
                  )}
                </View>

                <View className="flex-row flex-wrap gap-1.5">
                  <Pressable
                    onPress={() =>
                      Linking.openURL(`tel:${openReq.phone}`).catch(() => {})
                    }
                    className="flex-row items-center gap-1 rounded-lg bg-[#15382f] px-3 py-1.5"
                  >
                    <Phone size={12} color="#ffffff" />
                    <Text className="text-xs font-bold text-white">Call</Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      Linking.openURL(`mailto:${openReq.email}`).catch(() => {})
                    }
                    className="flex-row items-center gap-1 rounded-lg border border-[#dce3da] bg-white px-3 py-1.5"
                  >
                    <Mail size={12} color="#15382f" />
                    <Text className="text-xs font-bold text-[#15382f]">
                      Email
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleCopyPhone(openReq.phone)}
                    className="flex-row items-center gap-1 rounded-lg border border-[#dce3da] bg-white px-3 py-1.5"
                  >
                    <Copy size={12} color="#15382f" />
                    <Text className="text-xs font-bold text-[#15382f]">
                      {copiedPhone ? 'Copied!' : 'Copy'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Reply Composer (Hidden until Reply to Buyer is clicked) */}
              {showReplyBox ? (
                <View className="gap-3 rounded-2xl border border-[#dce3da] bg-[#f7f8f4] p-4">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-bold text-[#15382f]">
                      Write Reply to Buyer
                    </Text>
                    <Pressable onPress={() => setShowReplyBox(false)}>
                      <Text className="text-xs font-semibold text-[#5C6B62]">
                        Cancel
                      </Text>
                    </Pressable>
                  </View>

                  <TextInput
                    value={replyDraft}
                    onChangeText={setReplyDraft}
                    multiline
                    numberOfLines={3}
                    placeholder={`Type message for ${openReq.full_name}...`}
                    placeholderTextColor="#8B968E"
                    className="min-h-[76px] rounded-xl border border-[#dce3da] bg-white p-3 text-xs text-[#15382f]"
                  />

                  {isDocReq ? (
                    <View className="gap-2 rounded-xl border border-[#dce3da] bg-white p-3">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="text-[11px] font-bold uppercase tracking-wider text-[#b69d68]">
                          📎 ATTACH / LINK LAND DOCUMENTS
                        </Text>
                        <Pressable
                          onPress={handleWebFilePick}
                          className="flex-row items-center gap-1 rounded-lg border border-[#15382f] px-2.5 py-1"
                        >
                          <Upload size={11} color="#15382f" />
                          <Text className="text-[11px] font-bold text-[#15382f]">
                            Upload PDF
                          </Text>
                        </Pressable>
                      </View>

                      {projectDocsForOpenReq.length > 0 ? (
                        <View className="flex-row flex-wrap gap-1.5">
                          {projectDocsForOpenReq.map((doc) => {
                            const active = selectedLandDocIds.includes(doc.id);
                            return (
                              <Pressable
                                key={doc.id}
                                onPress={() => toggleLandDoc(doc.id)}
                                className={`rounded-lg border px-2.5 py-1 ${
                                  active
                                    ? 'border-[#15382f] bg-[#15382f]'
                                    : 'border-[#dce3da] bg-[#f7f8f4]'
                                }`}
                              >
                                <Text
                                  className={`text-[11px] font-semibold ${
                                    active ? 'text-white' : 'text-[#15382f]'
                                  }`}
                                >
                                  {active ? '✓ ' : '+ '}
                                  {doc.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : (
                        <Text className="text-[11px] text-[#5C6B62]">
                          No existing Land Docs found for this project—use Upload
                          PDF to attach a file directly.
                        </Text>
                      )}

                      {!!uploadedFileName && (
                        <View className="flex-row items-center justify-between rounded-lg bg-emerald-50 px-2.5 py-1.5">
                          <Text className="text-[11px] font-bold text-emerald-800">
                            📄 {uploadedFileName}
                          </Text>
                          <Pressable
                            onPress={() => {
                              setUploadedFile(null);
                              setUploadedFileName('');
                            }}
                          >
                            <Text className="text-[11px] font-bold text-emerald-900">
                              ✕
                            </Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  ) : (
                    <View className="flex-row flex-wrap items-center gap-2">
                      <Pressable
                        onPress={() => setDatePickerOpen(true)}
                        className={`flex-row items-center gap-2 rounded-xl border px-3 py-2 ${
                          proposedSlotDraft
                            ? 'border-[#15382f] bg-[#eaf0e8]'
                            : 'border-[#dce3da] bg-white'
                        }`}
                      >
                        <Calendar size={14} color="#b69d68" />
                        <Text className="text-xs font-bold text-[#15382f]">
                          {proposedSlotDraft
                            ? `New Time: ${proposedSlotDraft}`
                            : 'Suggest Another Date & Time'}
                        </Text>
                      </Pressable>
                      {!!proposedSlotDraft && (
                        <Pressable onPress={() => setProposedSlotDraft('')}>
                          <Text className="text-xs font-semibold text-rose-700">
                            ✕ Clear
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  )}

                  <View className="flex-row gap-2">
                    <Pressable
                      disabled={saving}
                      onPress={() => handleSave()}
                      className="flex-1 items-center rounded-xl border border-[#15382f] bg-white py-2.5"
                    >
                      <Text className="text-xs font-bold text-[#15382f]">
                        {saving ? 'Saving...' : 'Send Reply Only'}
                      </Text>
                    </Pressable>
                    {openReq.status === 'pending' && (
                      <Pressable
                        disabled={saving}
                        onPress={() => handleSave('completed')}
                        className="flex-1 items-center rounded-xl bg-[#15382f] py-2.5"
                      >
                        <Text className="text-xs font-bold text-white">
                          Send Reply & Complete
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ) : (
                <>
                  {hasReplyOrMeta && (
                    <View className="gap-2 rounded-2xl border border-[#dce3da] bg-[#f7f8f4] p-4">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="text-xs font-bold text-[#2d6a4f]">
                          Admin Reply
                        </Text>
                        <Badge
                          label={
                            openReq.buyer_acknowledged
                              ? '✓ Received by Buyer'
                              : 'Awaiting Buyer Ack'
                          }
                          variant={
                            openReq.buyer_acknowledged ? 'success' : 'info'
                          }
                        />
                      </View>
                      {!!openReq.admin_reply && (
                        <Text className="text-xs text-[#15382f]">
                          {openReq.admin_reply}
                        </Text>
                      )}
                      {!!openReq.proposed_slot && (
                        <View className="flex-row items-center gap-1.5 self-start rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1">
                          <Calendar size={12} color="#92400e" />
                          <Text className="text-[11px] font-bold text-amber-900">
                            Proposed New Time: {openReq.proposed_slot}
                          </Text>
                        </View>
                      )}
                      {!!openReq.attached_docs &&
                        openReq.attached_docs.length > 0 && (
                          <View className="flex-row flex-wrap gap-1.5">
                            {openReq.attached_docs.map((doc) => (
                              <View
                                key={doc.id}
                                className="flex-row items-center gap-1 rounded-lg border border-[#dce3da] bg-white px-2.5 py-1"
                              >
                                <FileText size={12} color="#15382f" />
                                <Text className="text-[11px] font-bold text-[#15382f]">
                                  {doc.title}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}
                    </View>
                  )}

                  <View className="flex-row flex-wrap gap-2.5">
                    <Pressable
                      disabled={saving}
                      onPress={() => setShowReplyBox(true)}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-[#15382f] bg-white px-4 py-2.5"
                    >
                      <Reply size={14} color="#15382f" />
                      <Text className="text-xs font-bold text-[#15382f]">
                        {hasReplyOrMeta ? 'Edit Reply' : 'Reply to Buyer'}
                      </Text>
                    </Pressable>
                    {openReq.status === 'pending' && (
                      <Pressable
                        disabled={saving}
                        onPress={() => handleSave('completed')}
                        className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-[#15382f] px-4 py-2.5"
                      >
                        <Check size={14} color="#ffffff" />
                        <Text className="text-xs font-bold text-white">
                          Mark Completed
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    );
  };

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#15382f" />
        </View>
      ) : (
        <FlatList
          ref={listRef}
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
                loadData();
              }}
            />
          }
          ListHeaderComponent={
            <View className="mb-5 gap-3">
              <Pressable
                onPress={() => router.back()}
                className="self-start rounded-full border border-[#e7ebe4] bg-white px-4 py-2"
              >
                <Text className="text-xs font-bold text-[#15382f]">← Back</Text>
              </Pressable>

              <View>
                <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#b69d68]">
                  ADMIN SUPPORT INBOX
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="mt-1 text-3xl font-semibold text-[#15382f]"
                >
                  Buyer Inquiries &amp; Requests
                </Text>
                <Text className="mt-0.5 text-xs text-[#5C6B62]">
                  {requests.length} total •{' '}
                  {requests.filter((r) => r.status === 'pending').length}{' '}
                  Pending •{' '}
                  {requests.filter((r) => r.status === 'completed').length}{' '}
                  Completed
                </Text>
              </View>

              <PageAlertBanner
                page="requests"
                onJumpToTarget={(targetId) => {
                  if (!targetId) return;
                  const idx = filtered.findIndex((r) => r.id === targetId);
                  if (idx >= 0) {
                    listRef.current?.scrollToIndex({
                      index: idx,
                      animated: true,
                      viewPosition: 0.2,
                    });
                  }
                }}
              />

              <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dce3da] bg-white p-3">
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search by buyer, land, plot, or inquiry..."
                  placeholderTextColor="#8B968E"
                  className="min-w-[200px] flex-1 rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-2 text-xs text-[#15382f]"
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
                        className={`rounded-lg border px-3 py-1.5 ${
                          active
                            ? 'border-[#15382f] bg-[#15382f]'
                            : 'border-[#dce3da] bg-white'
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
            const st = getStatusBadge(item.status);
            const target = item.project_name
              ? `${item.project_name} • ${
                  item.plot_number || 'All Plots (Entire Land)'
                }`
              : 'General Request';
            const hasReplyOrMeta =
              !!item.admin_reply ||
              !!item.proposed_slot ||
              (item.attached_docs && item.attached_docs.length > 0);

            return (
              <Pressable onPress={() => openRequestDrawer(item)}>
                <Card className="mb-3 border border-[#dce3da]">
                  <View className="flex-row flex-wrap items-center justify-between gap-3">
                    <View className="min-w-[220px] flex-1">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text className="text-base font-bold text-[#15382f]">
                          {item.full_name}
                        </Text>
                        <Text className="text-xs text-[#5C6B62]">
                          @{item.username}
                        </Text>
                        <Badge
                          label={
                            item.is_existing_buyer
                              ? 'Existing Buyer'
                              : 'New User'
                          }
                          variant={
                            item.is_existing_buyer ? 'success' : 'warning'
                          }
                        />
                        <View className="rounded-lg bg-[#15382f] px-2 py-0.5">
                          <Text className="text-[10px] font-bold text-white">
                            {item.request_label}
                          </Text>
                        </View>
                      </View>
                      <Text className="mt-1 text-xs font-semibold text-[#2d6a4f]">
                        {target}
                        {item.selected_option
                          ? ` • ${item.selected_option}`
                          : ''}
                      </Text>
                      <Text
                        numberOfLines={2}
                        className="mt-1 text-xs text-[#5C6B62]"
                      >
                        {item.message ||
                          `📞 ${item.phone} • ✉️ ${item.email}`}
                      </Text>
                    </View>

                    <View className="items-end gap-2">
                      <View className="flex-row flex-wrap items-center gap-1.5">
                        {hasReplyOrMeta && (
                          <Badge
                            label={item.buyer_acknowledged ? '✓ Ack' : 'Replied'}
                            variant={
                              item.buyer_acknowledged ? 'success' : 'info'
                            }
                          />
                        )}
                        <Badge label={st.label} variant={st.variant} />
                      </View>
                      <View className="flex-row items-center gap-2">
                        <Text className="text-[11px] text-[#5C6B62]">
                          {new Date(item.created_at).toLocaleDateString()}
                        </Text>
                        <View className="rounded-xl bg-[#15382f] px-3 py-1.5">
                          <Text className="text-xs font-bold text-white">
                            Open Request →
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </Card>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View className="mt-12 items-center px-6">
              <Text className="text-base font-bold text-[#15382f]">
                No buyer requests yet
              </Text>
              <Text className="mt-1 text-center text-xs text-[#5C6B62]">
                Requests submitted by buyers appear here.
              </Text>
            </View>
          }
        />
      )}

      {renderDrawer()}

      <DateTimePickerModal
        visible={datePickerOpen}
        title="SUGGEST DATE & TIME"
        onClose={() => setDatePickerOpen(false)}
        onConfirm={(formatted) => {
          setProposedSlotDraft(formatted);
          setDatePickerOpen(false);
        }}
      />
    </View>
  );
}
