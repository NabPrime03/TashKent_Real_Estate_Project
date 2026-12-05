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
import { useAuth } from '@/context/AuthContext';
import { DealerProfile, VerificationRecord } from '@/types';
import {
  DEFAULT_TERMS,
  TermsContent,
  termsService,
} from '@/services/termsService';
import { verificationService } from '@/services/verificationService';
import { showAlert } from '@/utils/alert';
import { computeMissingDealerFields } from '@/hooks/useDealerCompliance';
import { Card } from '@/components/common/Card';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

type EditCardKey =
  | 'contact'
  | 'address'
  | 'pan'
  | 'aadhaar'
  | 'bank_account'
  | 'nominee'
  | null;

import { SERIF_STYLE } from '@/constants/theme';

const VERIFY_KEYS = ['address', 'pan', 'aadhaar', 'bank_account', 'nominee'];

function StatusPill({ record }: { record?: VerificationRecord }) {
  const status = record?.status || 'pending';
  if (status === 'verified') {
    return (
      <View className="rounded-full border border-[#5a9a76] bg-[#eaf0e8] px-2.5 py-0.5">
        <Text className="text-[10px] font-bold text-[#2d6a4f]">Verified ✓</Text>
      </View>
    );
  }
  if (status === 'skipped_unintegrated') {
    return (
      <View className="rounded-full border border-[#c6ad78] bg-[#f8efdf] px-2.5 py-0.5">
        <Text className="text-[10px] font-bold text-[#9a7139]">
          Coming Soon
        </Text>
      </View>
    );
  }
  return (
    <View className="rounded-full border border-[#dce3da] bg-[#f4f4ed] px-2.5 py-0.5">
      <Text className="text-[10px] font-bold text-[#5c6b62]">Pending</Text>
    </View>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function AdminAccountScreen() {
  const { user, updateProfile } = useAuth();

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
  const [aadhaarNumber, setAadhaarNumber] = useState('');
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
        className="rounded-lg border border-[#dce3da] bg-[#f7f8f4] px-3 py-1"
      >
        <Text className="text-[11px] font-bold text-[#1d4d40]">
          {isEditing ? 'Cancel' : 'Update'}
        </Text>
      </Pressable>
    );
  };

  const handleSaveProfile = async () => {
    if (!email.trim() || !phone.trim()) {
      showAlert(
        'Required Fields',
        'Email and Phone Number are required for your Admin Account.'
      );
      return;
    }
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
      const res = await verificationService.submit(
        'dealer',
        docType,
        payload,
        skip
      );
      setRecords((prev) => ({ ...prev, [docType]: res.record }));
      if (!res.integrated && !skip) {
        setUnintegratedDoc(docType);
        setUnintegratedMsg(res.message);
      } else {
        setUnintegratedDoc(null);
        setUnintegratedMsg('');
        setEditingCard(null);
        showAlert(
          res.record.status === 'verified'
            ? 'Verified & Saved'
            : 'Skipped for Now',
          res.message || 'Saved successfully.'
        );
      }
      await loadData();
    } catch (err: any) {
      showAlert(
        'Validation Error',
        err?.message || 'Could not submit verification.'
      );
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
          {unintegratedMsg ||
            'Official verification API not yet integrated — coming soon.'}
        </Text>
        <Pressable
          onPress={() => submitDoc(docType, payload, true)}
          className="rounded-md border border-[#d6c18d] bg-white px-3 py-1.5"
        >
          <Text className="text-xs font-bold text-[#8a6121]">
            Skip for now
          </Text>
        </Pressable>
      </View>
    );
  };

  const fullName =
    [user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
    user?.username ||
    'Administrator';
  const initials = getInitials(fullName);
  const missingFields = useMemo(
    () => computeMissingDealerFields(user, dealerProfile),
    [user, dealerProfile]
  );

  return (
    <ScrollView
      className="flex-1 bg-[#f7f8f4] px-4 sm:px-6 lg:px-8"
      contentContainerStyle={{ paddingTop: 24, paddingBottom: 48 }}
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
      <View className="mx-auto w-full max-w-[1440px]">
        {loading ? (
          <View className="items-center py-20">
            <ActivityIndicator size="large" color="#1d4d40" />
          </View>
        ) : (
          <View className="flex-col items-start gap-5 lg:flex-row">
            {/* Left Profile Rail */}
            <View className="w-full gap-4 lg:w-[340px]">
              <View className="gap-4 rounded-2xl bg-[#1d4d40] p-5 shadow-sm">
                <View className="flex-row items-center gap-3.5">
                  <View className="h-12 w-12 items-center justify-center rounded-2xl bg-[#c6ad78]">
                    <Text className="text-lg font-extrabold text-[#1d4d40]">
                      {initials}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#c6ad78]">
                      VERIFIED DEALER
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="text-2xl font-medium text-white"
                      numberOfLines={1}
                    >
                      {fullName}
                    </Text>
                    <Text className="text-xs text-[#c4d0c9]" numberOfLines={1}>
                      {user?.email || 'Email not set'}
                    </Text>
                  </View>
                </View>

                {/* Authenticity Progress Box */}
                <View className="gap-2 rounded-xl border border-white/15 bg-white/10 p-3.5">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-bold text-white">
                      {stats.done} of {stats.total} Checks Complete
                    </Text>
                    <View className="rounded-full bg-[#c6ad78] px-2.5 py-0.5">
                      <Text className="text-xs font-extrabold text-[#1d4d40]">
                        {stats.pct}%
                      </Text>
                    </View>
                  </View>
                  <View className="h-2 overflow-hidden rounded-full bg-white/15">
                    <View
                      className="h-full rounded-full bg-[#c6ad78]"
                      style={{ width: `${stats.pct}%` }}
                    />
                  </View>
                  <Text className="text-[11px] text-[#c4d0c9]">
                    {stats.done === stats.total
                      ? 'All dealer authenticity checks verified.'
                      : 'Complete remaining verification cards to reach 100%.'}
                  </Text>
                </View>

                <View className="gap-2 border-t border-white/15 pt-3">
                  <View className="flex-row justify-between">
                    <Text className="text-xs text-[#c4d0c9]">Phone</Text>
                    <Text className="text-xs font-semibold text-white">
                      {user?.phone || 'Not set'}
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="text-xs text-[#c4d0c9]">Role</Text>
                    <Text className="text-xs font-semibold text-[#c6ad78]">
                      Platform Admin
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => toggleEdit('contact')}
                  className="items-center rounded-xl border border-white/20 bg-white/15 py-2.5 active:opacity-85"
                >
                  <Text className="text-xs font-bold text-white">
                    {editingCard === 'contact'
                      ? 'Close Contact Editor'
                      : 'Edit Contact Profile'}
                  </Text>
                </Pressable>
              </View>

              {/* Governance Card */}
              <View className="gap-2.5 rounded-2xl border border-[#dce3da] bg-white p-4 shadow-sm">
                <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#b69d68]">
                  GOVERNANCE
                </Text>
                <Pressable
                  onPress={() => {
                    setDraftTerms(terms);
                    setTermsEditing(false);
                    setTermsModalOpen(true);
                  }}
                  className="flex-row items-center justify-between rounded-xl border border-[#dce3da] bg-[#f7f8f4] px-3.5 py-2.5 active:opacity-85"
                >
                  <Text className="text-xs font-bold text-[#1d4d40]">
                    📜 Platform Terms &amp; Clauses
                  </Text>
                  <Text className="text-xs font-bold text-[#1d4d40]">
                    Edit →
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Right Verification Bento Cards */}
            <View className="w-full flex-1 gap-4">
              {missingFields.length > 0 && (
                <View className="rounded-2xl border border-[#e2c28d] bg-[#fdf3e3] p-4">
                  <Text className="text-xs font-extrabold uppercase tracking-wider text-[#9a6521]">
                    Required Details Incomplete ({missingFields.length} remaining)
                  </Text>
                  <Text className="mt-1 text-xs text-[#6d4512]">
                    Fill in all required fields below before posting lands to
                    clients: {missingFields.join(' • ')}
                  </Text>
                </View>
              )}

              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <View>
                  <Text className="text-[10px] font-bold uppercase tracking-[1.8px] text-[#b69d68]">
                    COMPLIANCE CHECKLIST
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="text-2xl font-semibold text-[#1d4d40]"
                  >
                    Dealer Verification Records
                  </Text>
                </View>
                <View className="rounded-full bg-[#eaf0e8] px-3 py-1">
                  <Text className="text-xs font-bold text-[#2d6a4f]">
                    {stats.done}/{stats.total} Verified
                  </Text>
                </View>
              </View>

              <View className="-mx-2 flex-row flex-wrap items-start">
                {/* 01 Registered Address */}
                <View className="mb-4 w-full px-2 md:w-1/2">
                  <View
                    className={`gap-3 rounded-2xl border bg-white p-4 shadow-sm ${
                      editingCard === 'address'
                        ? 'border-[#1d4d40]'
                        : 'border-[#dce3da]'
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-1">
                        <View className="flex-row flex-wrap items-center gap-2">
                          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#b69d68]">
                            01 • OFFICE / RESIDENTIAL
                          </Text>
                          <StatusPill record={records.address} />
                        </View>
                        <Text
                          style={SERIF_STYLE}
                          className="mt-0.5 text-xl font-bold text-[#1d4d40]"
                        >
                          Registered Address
                        </Text>
                      </View>
                      {renderCornerButton('address')}
                    </View>

                    <View className="rounded-xl bg-[#f7f8f4] px-3 py-2.5">
                      <Text className="text-xs font-medium text-[#52645c]">
                        {dealerProfile?.address || 'Not added yet'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 02 PAN Card */}
                <View className="mb-4 w-full px-2 md:w-1/2">
                  <View
                    className={`gap-3 rounded-2xl border bg-white p-4 shadow-sm ${
                      editingCard === 'pan'
                        ? 'border-[#1d4d40]'
                        : 'border-[#dce3da]'
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-1">
                        <View className="flex-row flex-wrap items-center gap-2">
                          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#b69d68]">
                            02 • TAX IDENTITY
                          </Text>
                          <StatusPill record={records.pan} />
                        </View>
                        <Text
                          style={SERIF_STYLE}
                          className="mt-0.5 text-xl font-bold text-[#1d4d40]"
                        >
                          PAN Card
                        </Text>
                      </View>
                      {renderCornerButton('pan')}
                    </View>

                    <View className="rounded-xl bg-[#f7f8f4] px-3 py-2.5">
                      <Text className="text-xs font-medium text-[#52645c]">
                        {dealerProfile?.pan_masked || 'Not added yet'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 03 Aadhaar e-KYC */}
                <View className="mb-4 w-full px-2 md:w-1/2">
                  <View
                    className={`gap-3 rounded-2xl border bg-white p-4 shadow-sm ${
                      editingCard === 'aadhaar'
                        ? 'border-[#1d4d40]'
                        : 'border-[#dce3da]'
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-1">
                        <View className="flex-row flex-wrap items-center gap-2">
                          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#b69d68]">
                            03 • IDENTITY
                          </Text>
                          <StatusPill record={records.aadhaar} />
                        </View>
                        <Text
                          style={SERIF_STYLE}
                          className="mt-0.5 text-xl font-bold text-[#1d4d40]"
                        >
                          Aadhaar e-KYC
                        </Text>
                      </View>
                      {renderCornerButton('aadhaar')}
                    </View>

                    <View className="rounded-xl bg-[#f7f8f4] px-3 py-2.5">
                      <Text className="text-xs font-medium text-[#52645c]">
                        {dealerProfile?.aadhaar_last4
                          ? `XXXX-XXXX-${dealerProfile.aadhaar_last4}`
                          : 'Not added yet'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 04 Bank Account */}
                <View className="mb-4 w-full px-2 md:w-1/2">
                  <View
                    className={`gap-3 rounded-2xl border bg-white p-4 shadow-sm ${
                      editingCard === 'bank_account'
                        ? 'border-[#1d4d40]'
                        : 'border-[#dce3da]'
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-1">
                        <View className="flex-row flex-wrap items-center gap-2">
                          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#b69d68]">
                            04 • SETTLEMENT
                          </Text>
                          <StatusPill record={records.bank_account} />
                        </View>
                        <Text
                          style={SERIF_STYLE}
                          className="mt-0.5 text-xl font-bold text-[#1d4d40]"
                        >
                          Bank Account
                        </Text>
                      </View>
                      {renderCornerButton('bank_account')}
                    </View>

                    <View className="rounded-xl bg-[#f7f8f4] px-3 py-2.5">
                      <Text className="text-xs font-medium text-[#52645c]">
                        {dealerProfile?.bank_account_last4
                          ? `${dealerProfile.bank_holder} · ${dealerProfile.bank_name} · ****${dealerProfile.bank_account_last4} (${dealerProfile.bank_ifsc})`
                          : 'Not added yet'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* 05 Nominee Details */}
                <View className="mb-4 w-full px-2 md:w-1/2">
                  <View
                    className={`gap-3 rounded-2xl border bg-white p-4 shadow-sm ${
                      editingCard === 'nominee'
                        ? 'border-[#1d4d40]'
                        : 'border-[#dce3da]'
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="flex-1">
                        <View className="flex-row flex-wrap items-center gap-2">
                          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#b69d68]">
                            05 • SUCCESSION
                          </Text>
                          <StatusPill record={records.nominee} />
                        </View>
                        <Text
                          style={SERIF_STYLE}
                          className="mt-0.5 text-xl font-bold text-[#1d4d40]"
                        >
                          Nominee Details
                        </Text>
                      </View>
                      {renderCornerButton('nominee')}
                    </View>

                    <View className="rounded-xl bg-[#f7f8f4] px-3 py-2.5">
                      <Text className="text-xs font-medium text-[#52645c]">
                        {dealerProfile?.nominee_name
                          ? `${dealerProfile.nominee_name} (${dealerProfile.nominee_relationship})${
                              dealerProfile.nominee_phone
                                ? ` · ${dealerProfile.nominee_phone}`
                                : ''
                            }`
                          : 'Not added yet'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Update Popup Modal */}
        <Modal
          visible={editingCard !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setEditingCard(null)}
        >
          <View className="flex-1 items-center justify-center bg-black/50 p-4">
            <View className="max-h-[90%] w-full max-w-lg overflow-hidden rounded-2xl border border-[#dce3da] bg-white">
              <View className="flex-row items-center justify-between bg-[#1d4d40] px-5 py-4">
                <View>
                  <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#c6ad78]">
                    UPDATE DETAILS
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="mt-0.5 text-xl font-semibold text-white"
                  >
                    {editingCard === 'contact'
                      ? 'Contact Information'
                      : editingCard === 'address'
                        ? 'Registered Address'
                        : editingCard === 'pan'
                          ? 'PAN Card'
                          : editingCard === 'aadhaar'
                            ? 'Aadhaar e-KYC'
                            : editingCard === 'bank_account'
                              ? 'Bank Account'
                              : 'Nominee Details'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setEditingCard(null)}
                  className="rounded-lg border border-white/25 px-3 py-1.5 hover:bg-white/10 active:opacity-80"
                >
                  <Text className="text-xs font-bold text-white">✕ Close</Text>
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={{ padding: 20 }}
                keyboardShouldPersistTaps="handled"
              >
                {editingCard === 'contact' && (
                  <View className="gap-1">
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
                    <View className="mt-2 flex-row gap-2">
                      <Button
                        title="Save Changes"
                        loading={savingProfile}
                        onPress={handleSaveProfile}
                        className="flex-1"
                      />
                      <Button
                        title="Cancel"
                        variant="outline"
                        onPress={() => setEditingCard(null)}
                      />
                    </View>
                  </View>
                )}

                {editingCard === 'address' && (
                  <View className="gap-1">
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
                    />
                  </View>
                )}

                {editingCard === 'pan' && (
                  <View className="gap-1">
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
                      onPress={() =>
                        submitDoc('pan', { pan_number: panNumber })
                      }
                    />
                    {renderComingSoonBanner('pan', {
                      pan_number: panNumber,
                    })}
                  </View>
                )}

                {editingCard === 'aadhaar' && (
                  <View className="gap-1">
                    <Input
                      label="Full 12-Digit Aadhaar Number"
                      placeholder="2345 6789 0123"
                      keyboardType="number-pad"
                      maxLength={14}
                      value={aadhaarNumber}
                      onChangeText={(v) =>
                        setAadhaarNumber(v.replace(/[^0-9\s-]/g, ''))
                      }
                    />
                    <Pressable
                      onPress={() => setAadhaarConsent((v) => !v)}
                      className="mb-3 flex-row items-center gap-2"
                    >
                      <View
                        className={`h-4 w-4 items-center justify-center rounded border ${
                          aadhaarConsent
                            ? 'border-[#1d4d40] bg-[#1d4d40]'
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
                          aadhaar_number: aadhaarNumber,
                          consent: aadhaarConsent,
                        })
                      }
                    />
                    {renderComingSoonBanner('aadhaar', {
                      aadhaar_number: aadhaarNumber,
                      consent: aadhaarConsent,
                    })}
                  </View>
                )}

                {editingCard === 'bank_account' && (
                  <View className="gap-1">
                    <Input
                      label="Account Holder Name"
                      placeholder="MabRealities Real Estate"
                      value={bankHolder}
                      onChangeText={setBankHolder}
                    />
                    <Input
                      label="Bank Name"
                      placeholder="HDFC Bank"
                      value={bankName}
                      onChangeText={setBankName}
                    />
                    <Input
                      label="Account Number"
                      placeholder="Enter account number"
                      keyboardType="number-pad"
                      value={accountNumber}
                      onChangeText={setAccountNumber}
                    />
                    <Input
                      label="IFSC Code"
                      placeholder="HDFC0000123"
                      autoCapitalize="characters"
                      value={bankIfsc}
                      onChangeText={setBankIfsc}
                    />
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
                    />
                    {renderComingSoonBanner('bank_account', {
                      bank_holder: bankHolder,
                      bank_name: bankName,
                      account_number: accountNumber,
                      bank_ifsc: bankIfsc,
                    })}
                  </View>
                )}

                {editingCard === 'nominee' && (
                  <View className="gap-1">
                    <Input
                      label="Nominee Full Name"
                      placeholder="Full name"
                      value={nomineeName}
                      onChangeText={setNomineeName}
                    />
                    <Input
                      label="Relationship"
                      placeholder="Spouse / Partner / Director"
                      value={nomineeRel}
                      onChangeText={setNomineeRel}
                    />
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
                    />
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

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
                  className="text-2xl font-bold text-[#1d4d40]"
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
                    <Text className="text-xs font-bold text-[#1d4d40]">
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
                      <Card key={`${sec.number}-${idx}`} className="mb-3">
                        <View className="mb-2 flex-row items-center justify-between">
                          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#b69d68]">
                            Term {sec.number}
                          </Text>
                          {draftTerms.sections.length > 1 && (
                            <Pressable
                              onPress={() =>
                                setDraftTerms((prev) => ({
                                  ...prev,
                                  sections: prev.sections
                                    .filter((_, i) => i !== idx)
                                    .map((s, i) => ({
                                      ...s,
                                      number: String(i + 1),
                                    })),
                                }))
                              }
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 hover:bg-rose-100 active:opacity-80"
                            >
                              <Text className="text-[10px] font-bold text-rose-700">
                                Remove
                              </Text>
                            </Pressable>
                          )}
                        </View>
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
                    <Pressable
                      onPress={() =>
                        setDraftTerms((prev) => ({
                          ...prev,
                          sections: [
                            ...prev.sections,
                            {
                              number: String(prev.sections.length + 1),
                              heading: '',
                              body: '',
                            },
                          ],
                        }))
                      }
                      className="mb-3 items-center justify-center rounded-xl border border-dashed border-[#1d4d40] bg-white py-2.5 hover:bg-[#eaf0e8] active:opacity-80"
                    >
                      <Text className="text-xs font-bold text-[#1d4d40]">
                        + Add Term
                      </Text>
                    </Pressable>
                    <View className="mt-2 flex-row gap-3">
                      <Button
                        title="Save Terms"
                        onPress={async () => {
                          const cleaned = {
                            ...draftTerms,
                            sections: draftTerms.sections
                              .filter(
                                (s) => s.heading.trim() || s.body.trim()
                              )
                              .map((s, i) => ({
                                ...s,
                                number: String(i + 1),
                              })),
                          };
                          await termsService.saveTerms(cleaned);
                          setTerms(cleaned);
                          setDraftTerms(cleaned);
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
                        <Text className="text-sm font-bold text-[#1d4d40]">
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
