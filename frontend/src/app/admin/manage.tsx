import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { SERIF_STYLE } from '@/constants/theme';
import {
  AdminUser,
  Booking,
  DocumentItem,
  NotificationItem,
  Ownership,
  Payment,
  UserRole,
} from '@/types';
import { adminService } from '@/services/adminService';
import { showAlert } from '@/utils/alert';
import {
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
  formatDate,
} from '@/utils/format';
import { printBookingInvoice } from '@/utils/invoice';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

type TabKey = 'users' | 'payments' | 'ownership' | 'documents' | 'notifications';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'users', label: 'Users' },
  { key: 'payments', label: 'Payments' },
  { key: 'ownership', label: 'Ownerships' },
  { key: 'documents', label: 'Documents' },
  { key: 'notifications', label: 'Notifications' },
];

export default function AdminManageScreen() {
  const [tab, setTab] = useState<TabKey>('users');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [ownerships, setOwnerships] = useState<Ownership[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);

  // Create user state
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('customer');

  // Send notification state
  const [notifUserId, setNotifUserId] = useState('');
  const [notifBuyerQuery, setNotifBuyerQuery] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');

  // Upload document state (Web file picker)
  const [docUserId, setDocUserId] = useState('');
  const [docBuyerQuery, setDocBuyerQuery] = useState('');
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState<DocumentItem['document_type']>('agreement');
  const [docFile, setDocFile] = useState<File | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [u, b, p, o, d, n] = await Promise.all([
        adminService.getUsers(),
        adminService.getBookings().catch(() => [] as Booking[]),
        adminService.getPayments(),
        adminService.getOwnerships(),
        adminService.getDocuments(),
        adminService.getNotifications(),
      ]);
      setUsers(u);
      setBookings(b);
      setPayments(p);
      setOwnerships(o);
      setDocuments(d);
      setNotifications(n);
      setSelectedUser((prev) =>
        prev ? u.find((item) => item.id === prev.id) || prev : null
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const usersById = useMemo(() => {
    const map: Record<number, AdminUser> = {};
    users.forEach((u) => {
      map[u.id] = u;
    });
    return map;
  }, [users]);

  const bookingsById = useMemo(() => {
    const map: Record<number, Booking> = {};
    bookings.forEach((b) => {
      map[b.id] = b;
    });
    return map;
  }, [bookings]);

  const customerUsers = useMemo(
    () => users.filter((u) => u.role === 'customer'),
    [users]
  );

  const getUserLabel = (userId: number, fallbackUsername?: string) => {
    const u = usersById[userId];
    if (u) return `@${u.username}`;
    if (fallbackUsername) return `@${fallbackUsername}`;
    return `User #${userId}`;
  };

  const openDocumentFile = (fileUrl?: string | null) => {
    if (!fileUrl) {
      showAlert('Unavailable', 'No file attached to this document.');
      return;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(fileUrl, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(fileUrl).catch(() =>
        showAlert('Error', 'Could not open document.')
      );
    }
  };

  const renderBuyerSelector = (
    selectedId: string,
    onSelect: (id: string) => void,
    query: string,
    onQueryChange: (val: string) => void
  ) => {
    const q = query.trim().toLowerCase();
    const matches = customerUsers
      .filter((u) => {
        if (!q) return true;
        return (
          u.username.toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q) ||
          String(u.id).includes(q)
        );
      })
      .slice(0, 8);
    const chosen = selectedId ? usersById[Number(selectedId)] : null;

    return (
      <View className="mb-3">
        <Text className="mb-1 text-xs font-bold text-[#1d4d40]">
          Select Buyer
        </Text>
        <View className="flex-row flex-wrap items-center gap-2 rounded-xl border border-[#dce3da] bg-[#f7f8f4] px-3 py-2">
          <TextInput
            value={query}
            onChangeText={onQueryChange}
            placeholder="Search buyer by @username, email, or ID..."
            placeholderTextColor="#8B968F"
            style={
              Platform.OS === 'web'
                ? ({ outlineStyle: 'none', outlineWidth: 0 } as any)
                : undefined
            }
            className="min-w-[180px] flex-1 text-xs text-[#1d4d40]"
          />
          {chosen ? (
            <View className="flex-row items-center gap-1.5 rounded-full bg-[#1d4d40] px-2.5 py-1">
              <Text className="text-[11px] font-bold text-white">
                Selected: @{chosen.username}
              </Text>
              <Pressable onPress={() => onSelect('')}>
                <Text className="text-[11px] font-bold text-[#c6ad78]">✕</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
        <View className="mt-2 flex-row flex-wrap gap-1.5">
          {matches.map((u) => {
            const active = selectedId === String(u.id);
            return (
              <Pressable
                key={u.id}
                onPress={() => onSelect(String(u.id))}
                className={`rounded-full border px-2.5 py-1 ${
                  active
                    ? 'border-[#1d4d40] bg-[#1d4d40]'
                    : 'border-[#dce3da] bg-white'
                }`}
              >
                <Text
                  className={`text-[11px] font-semibold ${
                    active ? 'text-white' : 'text-[#1d4d40]'
                  }`}
                >
                  @{u.username} ({u.email || `#${u.id}`})
                </Text>
              </Pressable>
            );
          })}
          {matches.length === 0 && (
            <Text className="text-[11px] text-[#5C6B62]">
              No matching buyers found.
            </Text>
          )}
        </View>
      </View>
    );
  };

  const handleCreateUser = async () => {
    if (!newUsername.trim() || !newEmail.trim()) {
      showAlert('Missing Fields', 'Username and Email are required.');
      return;
    }
    try {
      await adminService.createUser({
        username: newUsername.trim(),
        email: newEmail.trim(),
        password: newPassword || undefined,
        role: newRole,
      });
      setNewUsername('');
      setNewEmail('');
      setNewPassword('');
      showAlert('User Created', 'Account has been added.');
      loadAll();
    } catch (err: any) {
      showAlert('Error', err?.message || 'Could not create user.');
    }
  };

  const handleSendNotification = async () => {
    const uid = Number(notifUserId);
    if (!uid || !notifTitle.trim() || !notifMessage.trim()) {
      showAlert('Missing Fields', 'User ID, Title, and Message are required.');
      return;
    }
    try {
      await adminService.sendNotification({
        user: uid,
        title: notifTitle.trim(),
        message: notifMessage.trim(),
      });
      setNotifTitle('');
      setNotifMessage('');
      showAlert('Sent', 'Notification delivered to user.');
      loadAll();
    } catch (err: any) {
      showAlert('Error', err?.message || 'Could not send notification.');
    }
  };

  const handleUploadDocument = async () => {
    const uid = Number(docUserId);
    if (!uid || !docName.trim() || !docFile) {
      showAlert('Missing Fields', 'User ID, Document Name, and File are required.');
      return;
    }
    try {
      const form = new FormData();
      form.append('user', String(uid));
      form.append('name', docName.trim());
      form.append('document_type', docType);
      form.append('file', docFile);
      await adminService.uploadDocument(form);
      setDocName('');
      setDocFile(null);
      showAlert('Uploaded', 'Document issued to user.');
      loadAll();
    } catch (err: any) {
      showAlert('Upload Failed', err?.message || 'Could not upload document.');
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-[#f7f8f4] px-4 sm:px-6 lg:px-8"
      contentContainerStyle={{ paddingTop: 24, paddingBottom: 48 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAll();
          }}
        />
      }
    >
      <View className="mx-auto w-full max-w-[1440px]">
        <Text className="text-xs font-bold uppercase tracking-[2px] text-[#b69d68]">
          REGISTRY &amp; CONSOLE
        </Text>
        <Text
          style={SERIF_STYLE}
          className="mt-1 text-3xl font-semibold text-[#1d4d40]"
        >
          Admin Management Console
        </Text>
        <Text className="mb-5 mt-1 text-xs text-[#5C6B62]">
          Manage users, payments, ownerships, documents &amp; notifications
        </Text>

        {/* Tabs with Counts */}
        <View className="mb-5 flex-row flex-wrap gap-2">
          {TABS.map((t) => {
            const count =
              t.key === 'users'
                ? customerUsers.length
                : t.key === 'payments'
                  ? payments.length
                  : t.key === 'ownership'
                    ? ownerships.length
                    : t.key === 'documents'
                      ? documents.length
                      : notifications.length;
            return (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                className={`rounded-xl border px-4 py-2 ${
                  tab === t.key
                    ? 'border-[#1d4d40] bg-[#1d4d40]'
                    : 'border-[#dce3da] bg-white'
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    tab === t.key ? 'text-white' : 'text-[#1d4d40]'
                  }`}
                >
                  {t.label} ({count})
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <View className="py-20 items-center">
            <ActivityIndicator size="large" color="#047857" />
          </View>
        ) : (
          <>
            {/* USERS TAB */}
            {tab === 'users' && (
              <View className="gap-4">
                <Card>
                  <Text className="mb-3 text-sm font-bold text-slate-900">
                    Create User / Admin
                  </Text>
                  <View className="flex-col gap-2 sm:flex-row">
                    <Input
                      label="Username"
                      value={newUsername}
                      onChangeText={setNewUsername}
                      containerClassName="flex-1"
                    />
                    <Input
                      label="Email"
                      value={newEmail}
                      onChangeText={setNewEmail}
                      containerClassName="flex-1"
                    />
                    <Input
                      label="Password (min 8)"
                      secureTextEntry
                      value={newPassword}
                      onChangeText={setNewPassword}
                      containerClassName="flex-1"
                    />
                  </View>
                  <Button title="Create Customer" onPress={handleCreateUser} />
                </Card>

                {customerUsers.map((u) => {
                  const fullName = [u.first_name, u.last_name]
                    .filter(Boolean)
                    .join(' ');
                  const userShares = ownerships.filter(
                    (o) => o.user === u.id && o.status === 'active'
                  );
                  const userPaidTotal = payments
                    .filter((p) => p.user === u.id && p.status === 'paid')
                    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

                  return (
                    <Pressable key={u.id} onPress={() => setSelectedUser(u)}>
                      <Card>
                        <View className="flex-row flex-wrap items-center justify-between gap-2">
                          <View className="flex-1">
                            <View className="flex-row flex-wrap items-center gap-2">
                              <Text className="text-sm font-bold text-[#1d4d40]">
                                @{u.username}
                              </Text>
                              {fullName ? (
                                <Text className="text-xs font-semibold text-[#5C6B62]">
                                  ({fullName})
                                </Text>
                              ) : null}
                              <Text className="text-[11px] text-[#5C6B62]">
                                • ID #{u.id}
                              </Text>
                            </View>
                            <Text className="mt-0.5 text-xs text-[#5C6B62]">
                              {u.email} • {u.phone || 'No phone'} •{' '}
                              {userShares.length} active share(s) •{' '}
                              {formatCurrency(userPaidTotal)} paid
                            </Text>
                          </View>
                          <View className="flex-row items-center gap-2">
                            <Badge
                              label={u.is_active ? 'active' : 'blocked'}
                              variant={u.is_active ? 'success' : 'danger'}
                            />
                            <Pressable
                              onPress={() => setSelectedUser(u)}
                              className="rounded-lg border border-[#1d4d40] bg-white px-2.5 py-1"
                            >
                              <Text className="text-xs font-bold text-[#1d4d40]">
                                View Profile
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={async (e) => {
                                e.stopPropagation?.();
                                await adminService.updateUser(u.id, {
                                  is_active: !u.is_active,
                                });
                                loadAll();
                              }}
                              className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-2.5 py-1"
                            >
                              <Text className="text-xs font-bold text-[#5C6B62]">
                                {u.is_active ? 'Deactivate' : 'Activate'}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      </Card>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* PAYMENTS TAB */}
            {tab === 'payments' && (
              <View className="gap-3">
                {payments.map((p) => {
                  const u = usersById[p.user];
                  const linkedBooking = bookingsById[p.booking];
                  const propertyLabel = linkedBooking
                    ? `${linkedBooking.project_name || 'Land'} · ${
                        linkedBooking.plot_number
                          ? `Plot ${linkedBooking.plot_number}`
                          : `Plot #${linkedBooking.plot}`
                      }`
                    : `Booking #${p.booking}`;
                  const methodLabel = (p.payment_method || 'online').toUpperCase();
                  const modeLabel =
                    p.payment_mode === 'emi'
                      ? `EMI (${p.emi_months || 12}m)`
                      : 'Full';

                  return (
                    <Card key={p.id}>
                      <View className="flex-row flex-wrap items-center justify-between gap-2">
                        <View className="flex-1">
                          <View className="flex-row flex-wrap items-center gap-2">
                            <Text className="text-sm font-bold text-[#1d4d40]">
                              {formatCurrency(p.amount)} • {propertyLabel}
                            </Text>
                            {p.invoice_id ? (
                              <View className="rounded bg-emerald-50 px-2 py-0.5">
                                <Text className="text-[11px] font-semibold text-emerald-700">
                                  {p.invoice_id}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text className="mt-0.5 text-xs text-[#5C6B62]">
                            {getUserLabel(p.user)}
                            {u?.email ? ` (${u.email})` : ''} • {methodLabel} (
                            {modeLabel})
                            {linkedBooking?.booking_ref
                              ? ` • ${linkedBooking.booking_ref}`
                              : ''}
                            {linkedBooking?.reference_number
                              ? ` • UTR: ${linkedBooking.reference_number}`
                              : ''}{' '}
                            • {formatDate(p.created_at)}
                          </Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                          <Badge
                            label={p.status}
                            variant={getStatusVariant(p.status)}
                          />
                          {linkedBooking && p.invoice_id && (
                            <Pressable
                              onPress={() => printBookingInvoice(linkedBooking)}
                              className="rounded-lg border border-[#1d4d40] bg-white px-2.5 py-1"
                            >
                              <Text className="text-xs font-bold text-[#1d4d40]">
                                Invoice PDF
                              </Text>
                            </Pressable>
                          )}
                          {p.status !== 'paid' && (
                            <Pressable
                              onPress={async () => {
                                await adminService.updatePaymentStatus(p.id, 'paid');
                                loadAll();
                              }}
                              className="rounded-lg bg-[#1d4d40] px-2.5 py-1"
                            >
                              <Text className="text-xs font-bold text-white">
                                Mark Paid
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    </Card>
                  );
                })}
              </View>
            )}

            {/* OWNERSHIP TAB */}
            {tab === 'ownership' && (
              <View className="gap-3">
                {ownerships.map((o) => {
                  const linkedBooking = o.booking ? bookingsById[o.booking] : undefined;
                  const plotLabel = o.plot_number
                    ? `Plot ${o.plot_number}`
                    : `Plot #${o.plot}`;
                  const projectLabel = linkedBooking?.project_name
                    ? `${linkedBooking.project_name} · `
                    : '';
                  const totalUnits = o.total_fraction_units || 100;
                  const sharePct = calculateSharePercentage(
                    o.fraction_units,
                    totalUnits
                  );
                  const ownedArea = o.plot_area_sqft
                    ? calculateOwnedArea(
                        o.plot_area_sqft,
                        o.fraction_units,
                        totalUnits
                      )
                    : null;

                  return (
                    <Card key={o.id}>
                      <View className="flex-row flex-wrap items-center justify-between gap-2">
                        <View className="flex-1">
                          <View className="flex-row flex-wrap items-center gap-2">
                            <Text className="text-sm font-bold text-[#1d4d40]">
                              {projectLabel}
                              {plotLabel} • {o.fraction_units} units ({sharePct}%)
                              {ownedArea !== null
                                ? ` • ${formatArea(ownedArea)}`
                                : ''}
                            </Text>
                            {o.booking_ref ? (
                              <View className="rounded bg-[#f0f3ee] px-2 py-0.5">
                                <Text className="text-[11px] font-semibold text-[#5C6B62]">
                                  {o.booking_ref}
                                </Text>
                              </View>
                            ) : null}
                            {o.invoice_id ? (
                              <View className="rounded bg-emerald-50 px-2 py-0.5">
                                <Text className="text-[11px] font-semibold text-emerald-700">
                                  {o.invoice_id}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <Text className="mt-0.5 text-xs text-[#5C6B62]">
                            {getUserLabel(o.user, o.username)}
                            {o.user_email ? ` (${o.user_email})` : ''} •{' '}
                            {formatCurrency(o.purchase_price)} •{' '}
                            {formatDate(o.purchased_at)}
                          </Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                          <Badge
                            label={o.status}
                            variant={getStatusVariant(o.status)}
                          />
                          {o.status === 'active' && (
                            <Pressable
                              onPress={async () => {
                                await adminService.updateOwnershipStatus(
                                  o.id,
                                  'transferred'
                                );
                                loadAll();
                              }}
                              className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-2.5 py-1"
                            >
                              <Text className="text-xs font-bold text-[#1d4d40]">
                                Mark Transferred
                              </Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    </Card>
                  );
                })}
              </View>
            )}

            {/* DOCUMENTS TAB */}
            {tab === 'documents' && (
              <View className="gap-4">
                <Card>
                  <Text className="mb-3 text-sm font-bold text-[#1d4d40]">
                    Issue Document to Buyer
                  </Text>
                  {renderBuyerSelector(
                    docUserId,
                    setDocUserId,
                    docBuyerQuery,
                    setDocBuyerQuery
                  )}
                  <Input
                    label="Document Name"
                    value={docName}
                    onChangeText={setDocName}
                  />
                  <View className="mb-3 flex-row flex-wrap gap-2">
                    {(
                      ['agreement', 'ownership', 'receipt', 'other'] as DocumentItem['document_type'][]
                    ).map((dt) => (
                      <Pressable
                        key={dt}
                        onPress={() => setDocType(dt)}
                        className={`rounded-lg border px-3 py-1.5 ${
                          docType === dt
                            ? 'border-[#1d4d40] bg-[#eef4ed]'
                            : 'border-[#dce3da] bg-[#f7f8f4]'
                        }`}
                      >
                        <Text className="text-xs font-bold uppercase text-[#1d4d40]">
                          {dt}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  {Platform.OS === 'web' ? (
                    <View className="mb-3">
                      <input
                        type="file"
                        onChange={(e) =>
                          setDocFile(e.target.files?.[0] ?? null)
                        }
                      />
                    </View>
                  ) : (
                    <Text className="mb-3 text-xs text-[#5C6B62]">
                      File upload is available on the web admin portal.
                    </Text>
                  )}
                  <Button title="Upload Document" onPress={handleUploadDocument} />
                </Card>

                {documents.map((d) => {
                  const u = usersById[d.user];
                  return (
                    <Card key={d.id}>
                      <View className="flex-row flex-wrap items-center justify-between gap-2">
                        <View className="flex-1">
                          <Text className="text-sm font-bold text-[#1d4d40]">
                            {d.name}
                          </Text>
                          <Text className="mt-0.5 text-xs text-[#5C6B62]">
                            {getUserLabel(d.user)}
                            {u?.email ? ` (${u.email})` : ''} •{' '}
                            {formatDate(d.created_at)}
                          </Text>
                        </View>
                        <View className="flex-row items-center gap-2">
                          <Badge label={d.document_type} variant="info" />
                          {d.file ? (
                            <Pressable
                              onPress={() => openDocumentFile(d.file)}
                              className="rounded-lg border border-[#1d4d40] bg-white px-2.5 py-1"
                            >
                              <Text className="text-xs font-bold text-[#1d4d40]">
                                Open File
                              </Text>
                            </Pressable>
                          ) : null}
                        </View>
                      </View>
                    </Card>
                  );
                })}
              </View>
            )}

            {/* NOTIFICATIONS TAB */}
            {tab === 'notifications' && (
              <View className="gap-4">
                <Card>
                  <Text className="mb-3 text-sm font-bold text-[#1d4d40]">
                    Send Notification to Buyer
                  </Text>
                  {renderBuyerSelector(
                    notifUserId,
                    setNotifUserId,
                    notifBuyerQuery,
                    setNotifBuyerQuery
                  )}
                  <Input
                    label="Title"
                    value={notifTitle}
                    onChangeText={setNotifTitle}
                  />
                  <Input
                    label="Message"
                    multiline
                    value={notifMessage}
                    onChangeText={setNotifMessage}
                  />
                  <Button
                    title="Send Notification"
                    onPress={handleSendNotification}
                  />
                </Card>

                {notifications.map((n) => (
                  <Card key={n.id}>
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <Text className="text-sm font-bold text-[#1d4d40]">
                        {n.title} • {getUserLabel(n.user)}
                      </Text>
                      <Badge
                        label={n.is_read ? 'read' : 'unread'}
                        variant={n.is_read ? 'neutral' : 'warning'}
                      />
                    </View>
                    <Text className="mt-1 text-xs text-[#5C6B62]">
                      {n.message}
                    </Text>
                  </Card>
                ))}
              </View>
            )}
          </>
        )}
      </View>

      {/* Buyer Profile Modal */}
      <Modal
        visible={Boolean(selectedUser)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedUser(null)}
      >
        <Pressable
          onPress={() => setSelectedUser(null)}
          className="flex-1 items-center justify-center bg-[#0d1f1a]/60 p-4"
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-[#dce3da] bg-[#f7f8f4]"
          >
            {selectedUser && (() => {
              const u = selectedUser;
              const fullName = [u.first_name, u.last_name]
                .filter(Boolean)
                .join(' ');
              const uOwnerships = ownerships.filter((o) => o.user === u.id);
              const uPayments = payments.filter((p) => p.user === u.id);
              const uDocs = documents.filter((d) => d.user === u.id);
              const totalPaid = uPayments
                .filter((p) => p.status === 'paid')
                .reduce((sum, p) => sum + Number(p.amount || 0), 0);
              const activeSqft = uOwnerships
                .filter((o) => o.status === 'active')
                .reduce((sum, o) => {
                  const totalUnits = o.total_fraction_units || 100;
                  return (
                    sum +
                    (o.plot_area_sqft
                      ? calculateOwnedArea(
                          o.plot_area_sqft,
                          o.fraction_units,
                          totalUnits
                        )
                      : 0)
                  );
                }, 0);

              return (
                <>
                  <View className="flex-row items-start justify-between bg-[#1d4d40] px-6 py-4">
                    <View className="flex-1 pr-3">
                      <Text className="text-[10px] font-bold uppercase tracking-[1.5px] text-[#c6ad78]">
                        BUYER PROFILE · ID #{u.id}
                      </Text>
                      <Text className="mt-1 text-xl font-bold text-white">
                        @{u.username}
                        {fullName ? ` (${fullName})` : ''}
                      </Text>
                      <Text className="mt-0.5 text-xs text-white/80">
                        {u.email} • {u.phone || 'No phone'}
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <Badge
                        label={u.is_active ? 'active' : 'blocked'}
                        variant={u.is_active ? 'success' : 'danger'}
                      />
                      <Pressable
                        onPress={() => setSelectedUser(null)}
                        className="rounded-full bg-white/10 p-2"
                      >
                        <Text className="text-xs font-bold text-white">✕</Text>
                      </Pressable>
                    </View>
                  </View>

                  <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
                    {/* Summary Strip */}
                    <View className="flex-row flex-wrap gap-2.5">
                      <View className="min-w-[130px] flex-1 rounded-xl border border-[#dce3da] bg-white p-3">
                        <Text className="text-[10px] font-bold uppercase text-[#5C6B62]">
                          Total Paid
                        </Text>
                        <Text className="mt-1 text-base font-bold text-[#1d4d40]">
                          {formatCurrency(totalPaid)}
                        </Text>
                      </View>
                      <View className="min-w-[130px] flex-1 rounded-xl border border-[#dce3da] bg-white p-3">
                        <Text className="text-[10px] font-bold uppercase text-[#5C6B62]">
                          Active Shares
                        </Text>
                        <Text className="mt-1 text-base font-bold text-[#1d4d40]">
                          {uOwnerships.filter((o) => o.status === 'active').length}{' '}
                          ({formatArea(activeSqft)})
                        </Text>
                      </View>
                      <View className="min-w-[110px] flex-1 rounded-xl border border-[#dce3da] bg-white p-3">
                        <Text className="text-[10px] font-bold uppercase text-[#5C6B62]">
                          Payments
                        </Text>
                        <Text className="mt-1 text-base font-bold text-[#1d4d40]">
                          {uPayments.length}
                        </Text>
                      </View>
                      <View className="min-w-[110px] flex-1 rounded-xl border border-[#dce3da] bg-white p-3">
                        <Text className="text-[10px] font-bold uppercase text-[#5C6B62]">
                          Documents
                        </Text>
                        <Text className="mt-1 text-base font-bold text-[#1d4d40]">
                          {uDocs.length}
                        </Text>
                      </View>
                    </View>

                    {/* Ownerships */}
                    <Card>
                      <Text className="mb-2 text-xs font-bold uppercase tracking-[0.8px] text-[#1d4d40]">
                        Ownerships ({uOwnerships.length})
                      </Text>
                      {uOwnerships.length === 0 ? (
                        <Text className="text-xs text-[#5C6B62]">
                          No fractional ownerships recorded.
                        </Text>
                      ) : (
                        <View className="gap-2">
                          {uOwnerships.map((o) => {
                            const b = o.booking ? bookingsById[o.booking] : undefined;
                            const totalUnits = o.total_fraction_units || 100;
                            const pct = calculateSharePercentage(
                              o.fraction_units,
                              totalUnits
                            );
                            return (
                              <View
                                key={o.id}
                                className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] px-3 py-2"
                              >
                                <View>
                                  <Text className="text-xs font-bold text-[#1d4d40]">
                                    {b?.project_name ? `${b.project_name} · ` : ''}
                                    {o.plot_number
                                      ? `Plot ${o.plot_number}`
                                      : `Plot #${o.plot}`}{' '}
                                    • {o.fraction_units} units ({pct}%)
                                  </Text>
                                  <Text className="text-[11px] text-[#5C6B62]">
                                    {formatCurrency(o.purchase_price)} •{' '}
                                    {formatDate(o.purchased_at)}
                                    {o.booking_ref ? ` • ${o.booking_ref}` : ''}
                                  </Text>
                                </View>
                                <Badge
                                  label={o.status}
                                  variant={getStatusVariant(o.status)}
                                />
                              </View>
                            );
                          })}
                        </View>
                      )}
                    </Card>

                    {/* Payments */}
                    <Card>
                      <Text className="mb-2 text-xs font-bold uppercase tracking-[0.8px] text-[#1d4d40]">
                        Payments ({uPayments.length})
                      </Text>
                      {uPayments.length === 0 ? (
                        <Text className="text-xs text-[#5C6B62]">
                          No payment records yet.
                        </Text>
                      ) : (
                        <View className="gap-2">
                          {uPayments.map((p) => (
                            <View
                              key={p.id}
                              className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] px-3 py-2"
                            >
                              <View>
                                <Text className="text-xs font-bold text-[#1d4d40]">
                                  {formatCurrency(p.amount)} •{' '}
                                  {(p.payment_method || 'online').toUpperCase()}
                                  {p.invoice_id ? ` • ${p.invoice_id}` : ''}
                                </Text>
                                <Text className="text-[11px] text-[#5C6B62]">
                                  {formatDate(p.created_at)}
                                </Text>
                              </View>
                              <Badge
                                label={p.status}
                                variant={getStatusVariant(p.status)}
                              />
                            </View>
                          ))}
                        </View>
                      )}
                    </Card>

                    {/* Issued Documents */}
                    <Card>
                      <Text className="mb-2 text-xs font-bold uppercase tracking-[0.8px] text-[#1d4d40]">
                        Issued Documents ({uDocs.length})
                      </Text>
                      {uDocs.length === 0 ? (
                        <Text className="text-xs text-[#5C6B62]">
                          No documents issued to this buyer.
                        </Text>
                      ) : (
                        <View className="gap-2">
                          {uDocs.map((d) => (
                            <View
                              key={d.id}
                              className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e7ebe4] bg-[#f7f8f4] px-3 py-2"
                            >
                              <View>
                                <Text className="text-xs font-bold text-[#1d4d40]">
                                  {d.name}
                                </Text>
                                <Text className="text-[11px] text-[#5C6B62]">
                                  {d.document_type.toUpperCase()} •{' '}
                                  {formatDate(d.created_at)}
                                </Text>
                              </View>
                              {d.file ? (
                                <Pressable
                                  onPress={() => openDocumentFile(d.file)}
                                  className="rounded-lg border border-[#1d4d40] bg-white px-2.5 py-1"
                                >
                                  <Text className="text-[11px] font-bold text-[#1d4d40]">
                                    Open
                                  </Text>
                                </Pressable>
                              ) : null}
                            </View>
                          ))}
                        </View>
                      )}
                    </Card>
                  </ScrollView>
                </>
              );
            })()}
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
