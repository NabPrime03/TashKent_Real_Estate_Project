import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {
  AdminUser,
  DocumentItem,
  NotificationItem,
  Ownership,
  Payment,
  UserRole,
} from '@/types';
import { adminService } from '@/services/adminService';
import { showAlert } from '@/utils/alert';
import { formatCurrency, formatDate } from '@/utils/format';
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
  const [payments, setPayments] = useState<Payment[]>([]);
  const [ownerships, setOwnerships] = useState<Ownership[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Create user state
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('customer');

  // Send notification state
  const [notifUserId, setNotifUserId] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');

  // Upload document state (Web file picker)
  const [docUserId, setDocUserId] = useState('');
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState<DocumentItem['document_type']>('agreement');
  const [docFile, setDocFile] = useState<File | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [u, p, o, d, n] = await Promise.all([
        adminService.getUsers(),
        adminService.getPayments(),
        adminService.getOwnerships(),
        adminService.getDocuments(),
        adminService.getNotifications(),
      ]);
      setUsers(u);
      setPayments(p);
      setOwnerships(o);
      setDocuments(d);
      setNotifications(n);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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
      className="flex-1 bg-[#F8F8F5]"
      contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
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
      <View className="mx-auto w-full max-w-6xl">
        <Text className="mb-1 text-2xl font-extrabold text-slate-900">
          Admin Management Console
        </Text>
        <Text className="mb-5 text-xs text-slate-500">
          Manage users, payments, ownerships, documents & notifications
        </Text>

        {/* Tabs */}
        <View className="mb-5 flex-row flex-wrap gap-2">
          {TABS.map((t) => (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              className={`rounded-xl border px-4 py-2 ${
                tab === t.key
                  ? 'border-[#1B4332] bg-[#1B4332]'
                  : 'border-[#DFD8C8] bg-white'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  tab === t.key ? 'text-white' : 'text-slate-700'
                }`}
              >
                {t.label}
              </Text>
            </Pressable>
          ))}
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
                  <View className="mb-3 flex-row gap-2">
                    {(['customer', 'admin', 'manager'] as UserRole[]).map((r) => (
                      <Pressable
                        key={r}
                        onPress={() => setNewRole(r)}
                        className={`rounded-lg border px-3 py-1.5 ${
                          newRole === r
                            ? 'border-emerald-700 bg-emerald-50'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <Text className="text-xs font-bold uppercase text-slate-700">
                          {r}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <Button title="Create User" onPress={handleCreateUser} />
                </Card>

                {users.map((u) => (
                  <Card key={u.id}>
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <View>
                        <Text className="text-sm font-bold text-slate-900">
                          #{u.id} • {u.username} ({u.email})
                        </Text>
                        <Text className="text-xs text-slate-500">
                          Role: {u.role} • Phone: {u.phone || '—'}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-2">
                        <Badge
                          label={u.is_active ? 'active' : 'blocked'}
                          variant={u.is_active ? 'success' : 'danger'}
                        />
                        <Pressable
                          onPress={async () => {
                            await adminService.updateUser(u.id, {
                              is_active: !u.is_active,
                            });
                            loadAll();
                          }}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1"
                        >
                          <Text className="text-xs font-bold text-slate-700">
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            )}

            {/* PAYMENTS TAB */}
            {tab === 'payments' && (
              <View className="gap-3">
                {payments.map((p) => (
                  <Card key={p.id}>
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <View>
                        <Text className="text-sm font-bold text-slate-900">
                          Payment #{p.id} • {formatCurrency(p.amount)}
                        </Text>
                        <Text className="text-xs text-slate-500">
                          User #{p.user} • Booking #{p.booking} •{' '}
                          {formatDate(p.created_at)}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-2">
                        <Badge
                          label={p.status}
                          variant={getStatusVariant(p.status)}
                        />
                        {p.status !== 'paid' && (
                          <Pressable
                            onPress={async () => {
                              await adminService.updatePaymentStatus(p.id, 'paid');
                              loadAll();
                            }}
                            className="rounded-lg bg-emerald-700 px-2.5 py-1"
                          >
                            <Text className="text-xs font-bold text-white">
                              Mark Paid
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            )}

            {/* OWNERSHIP TAB */}
            {tab === 'ownership' && (
              <View className="gap-3">
                {ownerships.map((o) => (
                  <Card key={o.id}>
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <View>
                        <Text className="text-sm font-bold text-slate-900">
                          Ownership #{o.id} • Plot #{o.plot} ({o.fraction_units} units)
                        </Text>
                        <Text className="text-xs text-slate-500">
                          User #{o.user} • {formatCurrency(o.purchase_price)} •{' '}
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
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1"
                          >
                            <Text className="text-xs font-bold text-slate-700">
                              Mark Transferred
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            )}

            {/* DOCUMENTS TAB */}
            {tab === 'documents' && (
              <View className="gap-4">
                <Card>
                  <Text className="mb-3 text-sm font-bold text-slate-900">
                    Issue Document to User
                  </Text>
                  <View className="flex-col gap-2 sm:flex-row">
                    <Input
                      label="User ID"
                      keyboardType="numeric"
                      value={docUserId}
                      onChangeText={setDocUserId}
                      containerClassName="flex-1"
                    />
                    <Input
                      label="Document Name"
                      value={docName}
                      onChangeText={setDocName}
                      containerClassName="flex-1"
                    />
                  </View>
                  <View className="mb-3 flex-row flex-wrap gap-2">
                    {(
                      ['agreement', 'ownership', 'receipt', 'other'] as DocumentItem['document_type'][]
                    ).map((dt) => (
                      <Pressable
                        key={dt}
                        onPress={() => setDocType(dt)}
                        className={`rounded-lg border px-3 py-1.5 ${
                          docType === dt
                            ? 'border-emerald-700 bg-emerald-50'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <Text className="text-xs font-bold uppercase text-slate-700">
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
                    <Text className="mb-3 text-xs text-slate-500">
                      File upload is available on the web admin portal.
                    </Text>
                  )}
                  <Button title="Upload Document" onPress={handleUploadDocument} />
                </Card>

                {documents.map((d) => (
                  <Card key={d.id}>
                    <View className="flex-row items-center justify-between">
                      <View>
                        <Text className="text-sm font-bold text-slate-900">
                          {d.name}
                        </Text>
                        <Text className="text-xs text-slate-500">
                          User #{d.user} • {formatDate(d.created_at)}
                        </Text>
                      </View>
                      <Badge label={d.document_type} variant="info" />
                    </View>
                  </Card>
                ))}
              </View>
            )}

            {/* NOTIFICATIONS TAB */}
            {tab === 'notifications' && (
              <View className="gap-4">
                <Card>
                  <Text className="mb-3 text-sm font-bold text-slate-900">
                    Send Notification to User
                  </Text>
                  <View className="flex-col gap-2 sm:flex-row">
                    <Input
                      label="User ID"
                      keyboardType="numeric"
                      value={notifUserId}
                      onChangeText={setNotifUserId}
                      containerClassName="w-32"
                    />
                    <Input
                      label="Title"
                      value={notifTitle}
                      onChangeText={setNotifTitle}
                      containerClassName="flex-1"
                    />
                  </View>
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
                    <View className="flex-row items-center justify-between">
                      <Text className="text-sm font-bold text-slate-900">
                        {n.title} (User #{n.user})
                      </Text>
                      <Badge
                        label={n.is_read ? 'read' : 'unread'}
                        variant={n.is_read ? 'neutral' : 'warning'}
                      />
                    </View>
                    <Text className="mt-1 text-xs text-slate-600">
                      {n.message}
                    </Text>
                  </Card>
                ))}
              </View>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}
