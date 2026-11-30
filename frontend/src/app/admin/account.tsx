import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import {
  DealerProfile,
  VerificationRecord,
} from '@/types';
import { DEFAULT_TERMS, TermsContent, termsService } from '@/services/termsService';
import { verificationService } from '@/services/verificationService';
import { showAlert } from '@/utils/alert';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

type AccountSection = 'profile' | 'pan_aadhaar' | 'bank_nominee' | 'terms';
type EditCardKey =
  | 'contact'
  | 'address'
  | 'pan'
  | 'aadhaar'
  | 'bank_account'
  | 'nominee'
  | null;

const SECTION_TABS: { key: AccountSection; label: string }[] = [
  { key: 'profile', label: 'Profile & Address' },
  { key: 'pan_aadhaar', label: 'PAN & Aadhaar' },
  { key: 'bank_nominee', label: 'Bank & Nominee' },
  { key: 'terms', label: 'Terms' },
];

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

const VERIFY_KEYS = ['address', 'pan', 'aadhaar', 'bank_account', 'nominee'];

function StatusPill({ record }: { record?: VerificationRecord }) {
  const status = record?.status || 'pending';
  if (status === 'verified') {
    return (
      <View className="rounded-full border border-[#5a9a76] bg-[#eaf0e8] px-2.5 py-0.5">
        <Text className="text-[11px] font-bold text-[#2d6a4f]">Verified ✓</Text>
      </View>
    );
  }
  if (status === 'skipped_unintegrated') {
    return (
      <View className="rounded-full border border-[#c6ad78] bg-[#f8efdf] px-2.5 py-0.5">
        <Text className="text-[11px] font-bold text-[#9a7139]">
          Skipped (Coming Soon)
        </Text>
      </View>
    );
  }
  return (
    <View className="rounded-full border border-[#dce3da] bg-[#f4f4ed] px-2.5 py-0.5">
      <Text className="text-[11px] font-bold text-[#5c6b62]">Pending</Text>
    </View>
  );
}

export default function AdminAccountScreen() {
  const { user, updateProfile } = useAuth();

  const [section, setSection] = useState<AccountSection>('profile');
  const [editingCard, setEditingCard] = useState<EditCardKey>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Profile fields (users table)
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Dealer verification pipeline fields
  const [dealerProfile, setDealerProfile] = useState<DealerProfile | null>(null);
  const [records, setRecords] = useState<Record<string, VerificationRecord>>({});
  const [unintegratedDoc, setUnintegratedDoc] = useState<string | null>(null);
  const [unintegratedMsg, setUnintegratedMsg] = useState('');
  const [submittingDoc, setSubmittingDoc] = useState<string | null>(null);

  const [address, setAddress] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [aadhaarLast4, setAadhaarLast4] = useState('');
  const [aadhaarConsent, setAadhaarConsent] = useState(false);

  const [bankHolder, setBankHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');

  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRel, setNomineeRel] = useState('');
  const [nomineePhone, setNomineePhone] = useState('');

  // Terms & Conditions modal
  const [terms, setTerms] = useState<TermsContent>(DEFAULT_TERMS);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [termsEditing, setTermsEditing] = useState(false);
  const [draftTerms, setDraftTerms] = useState<TermsContent>(DEFAULT_TERMS);

  const loadData = useCallback(async () => {
    try {
      const [dealerRes, termsDoc] = await Promise.all([
        verificationService.getDealerStatus(),
        termsService.getTerms(),
      ]);
      setDealerProfile(dealerRes.profile);
      setAddress(dealerRes.profile.address || '');
      setAadhaarLast4(dealerRes.profile.aadhaar_last4 || '');
      setAadhaarConsent(Boolean(dealerRes.profile.kyc_consent_at));
      setBankHolder(dealerRes.profile.bank_holder || '');
      setBankName(dealerRes.profile.bank_name || '');
      setBankIfsc(dealerRes.profile.bank_ifsc || '');
      setNomineeName(dealerRes.profile.nominee_name || '');
      setNomineeRel(dealerRes.profile.nominee_relationship || '');
      setNomineePhone(dealerRes.profile.nominee_phone || '');

      const map: Record<string, VerificationRecord> = {};
      dealerRes.records.forEach((r) => {
        map[r.doc_type] = r;
      });
      setRecords(map);

      setTerms(termsDoc);
      setDraftTerms(termsDoc);
    } catch (err: any) {
      showAlert('Error', err?.message || 'Could not load verification status.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const done = VERIFY_KEYS.filter(
      (k) => records[k]?.status === 'verified'
    ).length;
    const pct = Math.round((done / VERIFY_KEYS.length) * 100);
    return { done, total: VERIFY_KEYS.length, pct };
  }, [records]);

  const toggleEdit = (key: Exclude<EditCardKey, null>) => {
    setUnintegratedDoc(null);
    setEditingCard((prev) => (prev === key ? null : key));
  };

  const renderCornerButton = (key: Exclude<EditCardKey, null>) => {
    const isEditing = editingCard === key;
    return (
      <Pressable
        onPress={() => toggleEdit(key)}
        className="rounded-lg border border-[#e7ebe4] bg-[#f7f8f4] px-3 py-1.5"
      >
        <Text className="text-xs font-bold text-[#15382f]">
          {isEditing ? 'Cancel' : 'Update'}
        </Text>
      </Pressable>
    );
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      setEditingCard(null);
      showAlert('Saved', 'Admin profile updated.');
    } catch (err: any) {
      showAlert('Error', err?.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const submitDoc = async (
    docType: Exclude<EditCardKey, null | 'contact'>,
    payload: Record<string, unknown>,
    skip = false
  ) => {
    setSubmittingDoc(docType);
    try {
      const res = await verificationService.submit('dealer', docType, payload, skip);
      setRecords((prev) => ({ ...prev, [docType]: res.record }));
      if (!res.integrated && !skip) {
        setUnintegratedDoc(docType);
        setUnintegratedMsg(res.message);
      } else {
        setUnintegratedDoc(null);
        setUnintegratedMsg('');
        setEditingCard(null);
        showAlert(
          res.record.status === 'verified' ? 'Verified & Saved' : 'Skipped for Now',
          res.message || 'Saved successfully.'
        );
      }
      await loadData();
    } catch (err: any) {
      showAlert('Validation Error', err?.message || 'Could not submit verification.');
    } finally {
      setSubmittingDoc(null);
    }
  };

  const renderComingSoonBanner = (
    docType: Exclude<EditCardKey, null | 'contact'>,
    payload: Record<string, unknown>
  ) => {
    if (unintegratedDoc !== docType) return null;
    return (
      <View className="mt-3 flex-row flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e4d5ad] bg-[#fff8eb] p-3">
        <Text className="flex-1 text-xs font-medium text-[#8a6121]">
          {unintegratedMsg || 'Official verification API not yet integrated — coming soon.'}
        </Text>
        <Pressable
          onPress={() => submitDoc(docType, payload, true)}
          className="rounded-md border border-[#d6c18d] bg-white px-3 py-1.5"
        >
          <Text className="text-xs font-bold text-[#8a6121]">Skip for now</Text>
        </Pressable>
      </View>
    );
  };

  const fullName =
    [user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
    user?.username ||
    'Administrator';

  return (
    <ScrollView
      className="flex-1 bg-[#f7f8f4]"
      contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadData();
          }}
        />
      }
    >
      <View className="mx-auto w-full max-w-6xl gap-5">
        {/* Design 2: Progress Header Banner */}
        <View className="flex-col justify-between gap-4 rounded-2xl bg-[#15382f] p-6 sm:flex-row sm:items-center">
          <View>
            <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#c6ad78]">
              TASHKENT DEALER AUTHENTICITY
            </Text>
            <Text
              style={SERIF_STYLE}
              className="mt-1 text-3xl font-medium text-white"
            >
              Account &amp; Verification Hub
            </Text>
          </View>
          <View className="w-full gap-1.5 sm:w-60">
            <View className="flex-row justify-between">
              <Text className="text-xs text-[#c4d0c9]">
                Verified ({stats.done}/{stats.total})
              </Text>
              <Text className="text-xs font-bold text-[#c6ad78]">
                {stats.pct}%
              </Text>
            </View>
            <View className="h-2 overflow-hidden rounded-full bg-white/15">
              <View
                className="h-full bg-[#c6ad78]"
                style={{ width: `${stats.pct}%` }}
              />
            </View>
          </View>
        </View>

        {/* Section Tabs + Separate Registry Link */}
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          <View className="flex-row flex-wrap gap-2">
            {SECTION_TABS.map((t) => {
              const active = section === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => {
                    setSection(t.key);
                    setEditingCard(null);
                    setUnintegratedDoc(null);
                  }}
                  className={`rounded-xl border px-4 py-2 ${
                    active
                      ? 'border-[#15382f] bg-[#15382f]'
                      : 'border-[#e7ebe4] bg-white'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      active ? 'text-[#f7f8f4]' : 'text-[#15382f]'
                    }`}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable onPress={() => router.push('/admin/manage' as any)}>
            <Text className="text-xs font-bold text-[#15382f] underline">
              Open Registry (/admin/manage) →
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <View className="items-center py-16">
            <ActivityIndicator size="large" color="#15382f" />
          </View>
        ) : (
          <>
            {section === 'profile' && (
              <View className="gap-4">
                <Card accent="forest" className="pt-6">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                        ADMIN ACCOUNT
                      </Text>
                      <Text
                        style={SERIF_STYLE}
                        className="mt-1 text-2xl font-bold text-[#15382f]"
                      >
                        {fullName}
                      </Text>
                      <Text className="mt-1 text-xs text-[#5C6B62]">
                        Email: {user?.email || 'Not set'}
                      </Text>
                      <Text className="mt-0.5 text-xs text-[#5C6B62]">
                        Phone: {user?.phone || 'Not set'}
                      </Text>
                    </View>
                    {renderCornerButton('contact')}
                  </View>

                  {editingCard === 'contact' && (
                    <View className="mt-4 border-t border-[#EFEAE0] pt-4">
                      <View className="flex-col gap-0 sm:flex-row sm:gap-3">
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
                      <View className="flex-col gap-0 sm:flex-row sm:gap-3">
                        <Input
                          label="Email"
                          value={email}
                          onChangeText={setEmail}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          containerClassName="flex-1"
                        />
                        <Input
                          label="Phone Number"
                          value={phone}
                          onChangeText={setPhone}
                          keyboardType="phone-pad"
                          containerClassName="flex-1"
                        />
                      </View>
                      <Button
                        title="Save Contact Details"
                        loading={savingProfile}
                        onPress={handleSaveProfile}
                        className="self-start"
                      />
                    </View>
                  )}
                </Card>

                <Card className="pt-5">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1 gap-1.5">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text className="text-sm font-bold text-[#15382f]">
                          Registered Office Address
                        </Text>
                        <StatusPill record={records.address} />
                      </View>
                      <Text className="text-xs text-[#5C6B62]">
                        {dealerProfile?.address || 'Not added yet'}
                      </Text>
                    </View>
                    {renderCornerButton('address')}
                  </View>

                  {editingCard === 'address' && (
                    <View className="mt-4 border-t border-[#EFEAE0] pt-4">
                      <Input
                        label="Office Address (Saved in Database)"
                        placeholder="Full registered office address"
                        value={address}
                        onChangeText={setAddress}
                      />
                      <Button
                        title="Verify & Save Address"
                        loading={submittingDoc === 'address'}
                        onPress={() => submitDoc('address', { address })}
                        className="self-start"
                      />
                    </View>
                  )}
                </Card>
              </View>
            )}

            {section === 'pan_aadhaar' && (
              <View className="gap-4">
                <Card className="pt-5">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1 gap-1.5">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text className="text-sm font-bold text-[#15382f]">
                          PAN Card Verification
                        </Text>
                        <StatusPill record={records.pan} />
                      </View>
                      <Text className="text-xs text-[#5C6B62]">
                        {dealerProfile?.pan_masked || 'Not added yet'}
                      </Text>
                    </View>
                    {renderCornerButton('pan')}
                  </View>

                  {editingCard === 'pan' && (
                    <View className="mt-4 border-t border-[#EFEAE0] pt-4">
                      <Input
                        label="PAN Number"
                        placeholder="ABCDE1234F"
                        autoCapitalize="characters"
                        value={panNumber}
                        onChangeText={setPanNumber}
                      />
                      <Button
                        title="Verify & Save PAN"
                        loading={submittingDoc === 'pan'}
                        onPress={() => submitDoc('pan', { pan_number: panNumber })}
                        className="self-start"
                      />
                      {renderComingSoonBanner('pan', { pan_number: panNumber })}
                    </View>
                  )}
                </Card>

                <Card className="pt-5">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1 gap-1.5">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text className="text-sm font-bold text-[#15382f]">
                          Aadhaar e-KYC
                        </Text>
                        <StatusPill record={records.aadhaar} />
                      </View>
                      <Text className="text-xs text-[#5C6B62]">
                        {dealerProfile?.aadhaar_last4
                          ? `XXXX-XXXX-${dealerProfile.aadhaar_last4}`
                          : 'Not added yet'}
                      </Text>
                    </View>
                    {renderCornerButton('aadhaar')}
                  </View>

                  {editingCard === 'aadhaar' && (
                    <View className="mt-4 border-t border-[#EFEAE0] pt-4">
                      <Input
                        label="Last 4 Digits Only (Never store full 12 digits)"
                        placeholder="4821"
                        keyboardType="number-pad"
                        maxLength={4}
                        value={aadhaarLast4}
                        onChangeText={setAadhaarLast4}
                      />
                      <Pressable
                        onPress={() => setAadhaarConsent((v) => !v)}
                        className="mb-3 flex-row items-center gap-2"
                      >
                        <View
                          className={`h-4 w-4 items-center justify-center rounded border ${
                            aadhaarConsent
                              ? 'border-[#15382f] bg-[#15382f]'
                              : 'border-[#dce3da] bg-white'
                          }`}
                        >
                          {aadhaarConsent ? (
                            <Text className="text-[10px] font-bold text-white">
                              ✓
                            </Text>
                          ) : null}
                        </View>
                        <Text className="flex-1 text-xs text-[#5C6B62]">
                          I consent to UIDAI-compliant e-KYC verification and
                          audit retention logging.
                        </Text>
                      </Pressable>
                      <Button
                        title="Verify & Save Aadhaar"
                        loading={submittingDoc === 'aadhaar'}
                        onPress={() =>
                          submitDoc('aadhaar', {
                            aadhaar_last4: aadhaarLast4,
                            consent: aadhaarConsent,
                          })
                        }
                        className="self-start"
                      />
                      {renderComingSoonBanner('aadhaar', {
                        aadhaar_last4: aadhaarLast4,
                        consent: aadhaarConsent,
                      })}
                    </View>
                  )}
                </Card>
              </View>
            )}

            {section === 'bank_nominee' && (
              <View className="gap-4">
                <Card className="pt-5">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1 gap-1.5">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text className="text-sm font-bold text-[#15382f]">
                          Settlement Bank Account
                        </Text>
                        <StatusPill record={records.bank_account} />
                      </View>
                      <Text className="text-xs text-[#5C6B62]">
                        {dealerProfile?.bank_account_last4
                          ? `${dealerProfile.bank_holder} · ${dealerProfile.bank_name} · ****${dealerProfile.bank_account_last4} (${dealerProfile.bank_ifsc})`
                          : 'Not added yet'}
                      </Text>
                    </View>
                    {renderCornerButton('bank_account')}
                  </View>

                  {editingCard === 'bank_account' && (
                    <View className="mt-4 border-t border-[#EFEAE0] pt-4">
                      <View className="flex-col gap-0 sm:flex-row sm:gap-3">
                        <Input
                          label="Account Holder Name"
                          placeholder="TashKent Real Estate"
                          value={bankHolder}
                          onChangeText={setBankHolder}
                          containerClassName="flex-1"
                        />
                        <Input
                          label="Bank Name"
                          placeholder="HDFC Bank"
                          value={bankName}
                          onChangeText={setBankName}
                          containerClassName="flex-1"
                        />
                      </View>
                      <View className="flex-col gap-0 sm:flex-row sm:gap-3">
                        <Input
                          label="Account Number"
                          placeholder="Enter account number"
                          keyboardType="number-pad"
                          value={accountNumber}
                          onChangeText={setAccountNumber}
                          containerClassName="flex-1"
                        />
                        <Input
                          label="IFSC Code"
                          placeholder="HDFC0000123"
                          autoCapitalize="characters"
                          value={bankIfsc}
                          onChangeText={setBankIfsc}
                          containerClassName="flex-1"
                        />
                      </View>
                      <Button
                        title="Verify & Save Bank Account"
                        loading={submittingDoc === 'bank_account'}
                        onPress={() =>
                          submitDoc('bank_account', {
                            bank_holder: bankHolder,
                            bank_name: bankName,
                            account_number: accountNumber,
                            bank_ifsc: bankIfsc,
                          })
                        }
                        className="self-start"
                      />
                      {renderComingSoonBanner('bank_account', {
                        bank_holder: bankHolder,
                        bank_name: bankName,
                        account_number: accountNumber,
                        bank_ifsc: bankIfsc,
                      })}
                    </View>
                  )}
                </Card>

                <Card className="pt-5">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1 gap-1.5">
                      <View className="flex-row flex-wrap items-center gap-2">
                        <Text className="text-sm font-bold text-[#15382f]">
                          Nominee Details
                        </Text>
                        <StatusPill record={records.nominee} />
                      </View>
                      <Text className="text-xs text-[#5C6B62]">
                        {dealerProfile?.nominee_name
                          ? `${dealerProfile.nominee_name} (${dealerProfile.nominee_relationship})${
                              dealerProfile.nominee_phone
                                ? ` · ${dealerProfile.nominee_phone}`
                                : ''
                            }`
                          : 'Not added yet'}
                      </Text>
                    </View>
                    {renderCornerButton('nominee')}
                  </View>

                  {editingCard === 'nominee' && (
                    <View className="mt-4 border-t border-[#EFEAE0] pt-4">
                      <View className="flex-col gap-0 sm:flex-row sm:gap-3">
                        <Input
                          label="Nominee Full Name"
                          placeholder="Full name"
                          value={nomineeName}
                          onChangeText={setNomineeName}
                          containerClassName="flex-1"
                        />
                        <Input
                          label="Relationship"
                          placeholder="Spouse / Partner / Director"
                          value={nomineeRel}
                          onChangeText={setNomineeRel}
                          containerClassName="flex-1"
                        />
                      </View>
                      <Input
                        label="Nominee Phone (Optional)"
                        placeholder="+91 9876543210"
                        keyboardType="phone-pad"
                        value={nomineePhone}
                        onChangeText={setNomineePhone}
                      />
                      <Button
                        title="Save Nominee Details"
                        loading={submittingDoc === 'nominee'}
                        onPress={() =>
                          submitDoc('nominee', {
                            nominee_name: nomineeName,
                            nominee_relationship: nomineeRel,
                            nominee_phone: nomineePhone,
                          })
                        }
                        className="self-start"
                      />
                    </View>
                  )}
                </Card>
              </View>
            )}

            {section === 'terms' && (
              <Card accent="copper" className="pt-6">
                <View className="mb-3 flex-row flex-wrap items-center justify-between gap-2">
                  <View>
                    <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                      COVENANT &amp; POLICY
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-1 text-2xl font-bold text-[#15382f]"
                    >
                      {terms.title}
                    </Text>
                  </View>
                  <Button
                    title="Open & Edit Terms"
                    variant="outline"
                    onPress={() => {
                      setDraftTerms(terms);
                      setTermsEditing(false);
                      setTermsModalOpen(true);
                    }}
                  />
                </View>
                <Text className="mb-4 text-xs text-[#5C6B62]">
                  {terms.subtitle}
                </Text>
                {terms.sections.map((sec) => (
                  <View
                    key={sec.number}
                    className="mb-3 rounded-lg border border-[#dce3da] bg-[#f7f8f4] p-3"
                  >
                    <Text className="text-xs font-bold text-[#15382f]">
                      {sec.number}. {sec.heading}
                    </Text>
                    <Text className="mt-1 text-xs leading-5 text-[#5C6B62]">
                      {sec.body}
                    </Text>
                  </View>
                ))}
              </Card>
            )}
          </>
        )}

        {/* Terms Edit Modal */}
        <Modal
          visible={termsModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setTermsModalOpen(false)}
        >
          <View className="flex-1 items-center justify-center bg-black/50 p-4">
            <View className="max-h-[90%] w-full max-w-3xl rounded-2xl border border-[#e7ebe4] bg-[#f7f8f4] p-6">
              <View className="mb-4 flex-row items-center justify-between border-b border-[#EFEAE0] pb-3">
                <Text
                  style={SERIF_STYLE}
                  className="text-2xl font-bold text-[#15382f]"
                >
                  {terms.title}
                </Text>
                <View className="flex-row items-center gap-2">
                  <Pressable
                    onPress={() => {
                      setDraftTerms(terms);
                      setTermsEditing((v) => !v);
                    }}
                    className="rounded-lg border border-[#e7ebe4] bg-white px-3 py-1.5"
                  >
                    <Text className="text-xs font-bold text-[#15382f]">
                      {termsEditing ? 'Preview' : 'Edit Terms'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setTermsModalOpen(false)}
                    className="rounded-lg border border-[#e7ebe4] bg-white px-3 py-1.5"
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
                      multiline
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
                          label="Content"
                          value={sec.body}
                          multiline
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
                        <Text className="text-sm font-bold text-[#15382f]">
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
      </View>
    </ScrollView>
  );
}
