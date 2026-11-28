import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import {
  AdminUser,
  DocumentItem,
  UserRole,
} from '@/types';
import { adminService } from '@/services/adminService';
import {
  DEFAULT_TERMS,
  TermsContent,
  termsService,
} from '@/services/termsService';
import { showAlert } from '@/utils/alert';
import { formatDate } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge } from '@/components/common/Badge';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

type TabKey = 'users' | 'documents';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'users', label: 'Manage Users' },
  { key: 'documents', label: 'Documents' },
];

export default function AdminAccountScreen() {
  const { user, updateProfile } = useAuth();
  const [tab, setTab] = useState<TabKey>('users');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Admin Profile Edit
  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');

  // Management Data
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);

  // Create user state
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('customer');

  // Upload document state (Web)
  const [docUserId, setDocUserId] = useState('');
  const [docName, setDocName] = useState('');
  const [docType, setDocType] =
    useState<DocumentItem['document_type']>('agreement');
  const [docFile, setDocFile] = useState<File | null>(null);

  // Terms & Conditions Modal
  const [termsOpen, setTermsOpen] = useState(false);
  const [termsEditing, setTermsEditing] = useState(false);
  const [terms, setTerms] = useState<TermsContent>(DEFAULT_TERMS);
  const [draftTerms, setDraftTerms] = useState<TermsContent>(DEFAULT_TERMS);

  const loadAll = useCallback(async () => {
    try {
      const [u, d, t] = await Promise.all([
        adminService.getUsers(),
        adminService.getDocuments(),
        termsService.getTerms(),
      ]);
      setUsers(u);
      setDocuments(d);
      setTerms(t);
      setDraftTerms(t);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: phone.trim(),
        address: address.trim(),
      });
      setEditing(false);
      showAlert('Profile Updated', 'Admin details have been saved.');
    } catch (err: any) {
      showAlert('Update Failed', err?.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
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

  const handleUploadDocument = async () => {
    const uid = Number(docUserId);
    if (!uid || !docName.trim() || !docFile) {
      showAlert(
        'Missing Fields',
        'User ID, Document Name, and File are required.'
      );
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
      className="flex-1 bg-[#FCFBF7]"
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
        <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#C9825B]">
          ADMINISTRATION ACCOUNT
        </Text>
        <Text
          style={SERIF_STYLE}
          className="mt-1 mb-5 text-3xl font-semibold text-[#154F47]"
        >
          Admin Account & User Management
        </Text>

        {/* 1. Admin Details + Terms & Conditions Row */}
        <View className="mb-6 flex-col gap-4 md:flex-row">
          <Card accent="forest" className="flex-1 pt-6">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-2">
                <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#C9825B]">
                  ADMIN DETAILS
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="mt-1 text-2xl font-bold text-[#154F47]"
                >
                  {[user?.first_name, user?.last_name]
                    .filter(Boolean)
                    .join(' ') || user?.username}
                </Text>
                <Text className="mt-1 text-xs text-[#5C6B62]">
                  {user?.email}
                </Text>
                {user?.phone ? (
                  <Text className="mt-0.5 text-xs text-[#5C6B62]">
                    {user.phone}
                  </Text>
                ) : null}
                {user?.address ? (
                  <Text className="mt-0.5 text-xs text-[#5C6B62]">
                    {user.address}
                  </Text>
                ) : null}
              </View>
              <Pressable
                onPress={() => {
                  setFirstName(user?.first_name || '');
                  setLastName(user?.last_name || '');
                  setPhone(user?.phone || '');
                  setAddress(user?.address || '');
                  setEditing((v) => !v);
                }}
                className="rounded-lg border border-[#E2DCD0] bg-[#FCFBF7] px-3 py-1.5"
              >
                <Text className="text-xs font-bold text-[#154F47]">
                  {editing ? 'Cancel' : 'Edit'}
                </Text>
              </Pressable>
            </View>

            {editing && (
              <View className="mt-4 border-t border-[#EFEAE0] pt-4">
                <View className="flex-row gap-3">
                  <Input
                    label="First Name"
                    value={firstName}
                    onChangeText={setFirstName}
                    containerClassName="flex-1"
                  />
                  <Input
                    label="Last Name"
                    value={lastName}
                    onChangeText={setLastName}
                    containerClassName="flex-1"
                  />
                </View>
                <Input
                  label="Phone"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
                <Input
                  label="Office / Address"
                  value={address}
                  onChangeText={setAddress}
                />
                <Button
                  title="Save Admin Details"
                  loading={savingProfile}
                  onPress={handleSaveProfile}
                />
              </View>
            )}
          </Card>

          <Card accent="copper" className="flex-1 justify-between pt-6">
            <View>
              <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#C9825B]">
                COVENANT & POLICY
              </Text>
              <Text
                style={SERIF_STYLE}
                className="mt-1 text-2xl font-bold text-[#154F47]"
              >
                Terms & Conditions
              </Text>
              <Text className="mt-2 text-xs leading-5 text-[#5C6B62]">
                Review the mandatory 3-Year Non-Sale Lock-In Agreement between
                Admin and Buyer, verified document requirements (Ownership
                Record, EC, NOC), and Full/EMI settlement terms.
              </Text>
            </View>

            <Button
              title="Open & Edit Terms"
              variant="outline"
              onPress={() => {
                setDraftTerms(terms);
                setTermsEditing(false);
                setTermsOpen(true);
              }}
              className="mt-4 self-start px-4 py-2"
            />
          </Card>
        </View>

        {/* Terms & Conditions Modal Popup */}
        <Modal
          visible={termsOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setTermsOpen(false)}
        >
          <View className="flex-1 items-center justify-center bg-black/50 p-4">
            <View className="max-h-[90%] w-full max-w-3xl rounded-2xl border border-[#E2DCD0] bg-[#FCFBF7] p-6">
              <View className="mb-4 flex-row items-center justify-between border-b border-[#EFEAE0] pb-3">
                <View className="flex-1 pr-3">
                  <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#C9825B]">
                    LEGAL COVENANT
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="mt-0.5 text-2xl font-bold text-[#154F47]"
                  >
                    {terms.title}
                  </Text>
                </View>
                <View className="flex-row items-center gap-2">
                  <Pressable
                    onPress={() => {
                      setDraftTerms(terms);
                      setTermsEditing((v) => !v);
                    }}
                    className="rounded-lg border border-[#E2DCD0] bg-white px-3 py-1.5"
                  >
                    <Text className="text-xs font-bold text-[#154F47]">
                      {termsEditing ? 'Preview' : 'Edit Terms'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setTermsOpen(false)}
                    className="rounded-lg border border-[#E2DCD0] bg-white px-3 py-1.5"
                  >
                    <Text className="text-xs font-bold text-slate-700">✕</Text>
                  </Pressable>
                </View>
              </View>

              <ScrollView className="max-h-[65vh]">
                {termsEditing ? (
                  <View>
                    <Input
                      label="Agreement Title"
                      value={draftTerms.title}
                      onChangeText={(v) =>
                        setDraftTerms((prev) => ({ ...prev, title: v }))
                      }
                    />
                    <Input
                      label="Subtitle"
                      value={draftTerms.subtitle}
                      onChangeText={(v) =>
                        setDraftTerms((prev) => ({ ...prev, subtitle: v }))
                      }
                    />
                    {draftTerms.sections.map((sec, idx) => (
                      <Card key={sec.number} className="mb-3">
                        <Input
                          label={`Section ${sec.number} Heading`}
                          value={sec.heading}
                          onChangeText={(v) =>
                            setDraftTerms((prev) => ({
                              ...prev,
                              sections: prev.sections.map((s, i) =>
                                i === idx ? { ...s, heading: v } : s
                              ),
                            }))
                          }
                        />
                        <Input
                          label={`Section ${sec.number} Body`}
                          multiline
                          value={sec.body}
                          onChangeText={(v) =>
                            setDraftTerms((prev) => ({
                              ...prev,
                              sections: prev.sections.map((s, i) =>
                                i === idx ? { ...s, body: v } : s
                              ),
                            }))
                          }
                        />
                      </Card>
                    ))}
                    <View className="mt-2 flex-row gap-3">
                      <Button
                        title="Save Terms"
                        onPress={async () => {
                          await termsService.saveTerms(draftTerms);
                          setTerms(draftTerms);
                          setTermsEditing(false);
                          showAlert('Saved', 'Terms & Conditions updated.');
                        }}
                        className="flex-1"
                      />
                      <Button
                        title="Reset Default"
                        variant="outline"
                        onPress={async () => {
                          const def = await termsService.resetTerms();
                          setTerms(def);
                          setDraftTerms(def);
                          setTermsEditing(false);
                        }}
                      />
                    </View>
                  </View>
                ) : (
                  <View>
                    <Text className="mb-4 text-xs text-[#5C6B62]">
                      {terms.subtitle}
                    </Text>
                    {terms.sections.map((sec) => (
                      <View key={sec.number} className="mb-4">
                        <Text className="text-sm font-bold text-[#154F47]">
                          {sec.number}. {sec.heading}
                        </Text>
                        <Text className="mt-1 text-xs leading-5 text-[#5C6B62]">
                          {sec.body}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* 2. Manage Users, Payments, Ownerships, Documents, Notifications */}
        <Text
          style={SERIF_STYLE}
          className="mb-3 text-2xl font-bold text-[#154F47]"
        >
          Registry Management
        </Text>

        <View className="mb-5 flex-row flex-wrap gap-2">
          {TABS.map((t) => (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              className={`rounded-xl border px-4 py-2 ${
                tab === t.key
                  ? 'border-[#154F47] bg-[#154F47]'
                  : 'border-[#E2DCD0] bg-white'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  tab === t.key ? 'text-[#FCFBF7]' : 'text-[#154F47]'
                }`}
              >
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {loading ? (
          <View className="py-16 items-center">
            <ActivityIndicator size="large" color="#154F47" />
          </View>
        ) : (
          <>
            {tab === 'users' && (
              <View className="gap-4">
                <Card>
                  <Text className="mb-3 text-sm font-bold text-[#154F47]">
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
                    {(['customer', 'admin', 'manager'] as UserRole[]).map(
                      (r) => (
                        <Pressable
                          key={r}
                          onPress={() => setNewRole(r)}
                          className={`rounded-lg border px-3 py-1.5 ${
                            newRole === r
                              ? 'border-[#154F47] bg-[#154F47]'
                              : 'border-[#E2DCD0] bg-[#FCFBF7]'
                          }`}
                        >
                          <Text
                            className={`text-xs font-bold uppercase ${
                              newRole === r
                                ? 'text-[#FCFBF7]'
                                : 'text-[#154F47]'
                            }`}
                          >
                            {r}
                          </Text>
                        </Pressable>
                      )
                    )}
                  </View>
                  <Button title="Create User" onPress={handleCreateUser} />
                </Card>

                {users.map((u) => (
                  <Card key={u.id}>
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <View>
                        <Text className="text-sm font-bold text-[#154F47]">
                          #{u.id} • {u.username} ({u.email})
                        </Text>
                        <Text className="text-xs text-[#5C6B62]">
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
                          className="rounded-lg border border-[#E2DCD0] bg-[#FCFBF7] px-2.5 py-1"
                        >
                          <Text className="text-xs font-bold text-[#154F47]">
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            )}

            {tab === 'documents' && (
              <View className="gap-4">
                <Card>
                  <Text className="mb-3 text-sm font-bold text-[#154F47]">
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
                      [
                        'agreement',
                        'ownership',
                        'receipt',
                        'other',
                      ] as DocumentItem['document_type'][]
                    ).map((dt) => (
                      <Pressable
                        key={dt}
                        onPress={() => setDocType(dt)}
                        className={`rounded-lg border px-3 py-1.5 ${
                          docType === dt
                            ? 'border-[#154F47] bg-[#154F47]'
                            : 'border-[#E2DCD0] bg-[#FCFBF7]'
                        }`}
                      >
                        <Text
                          className={`text-xs font-bold uppercase ${
                            docType === dt
                              ? 'text-[#FCFBF7]'
                              : 'text-[#154F47]'
                          }`}
                        >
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
                  <Button
                    title="Upload Document"
                    onPress={handleUploadDocument}
                  />
                </Card>

                {documents.map((d) => (
                  <Card key={d.id}>
                    <View className="flex-row items-center justify-between">
                      <View>
                        <Text className="text-sm font-bold text-[#154F47]">
                          {d.name}
                        </Text>
                        <Text className="text-xs text-[#5C6B62]">
                          User #{d.user} • {formatDate(d.created_at)}
                        </Text>
                      </View>
                      <Badge label={d.document_type} variant="info" />
                    </View>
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
