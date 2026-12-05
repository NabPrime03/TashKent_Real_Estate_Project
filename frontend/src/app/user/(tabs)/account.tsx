import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useSyncData } from '@/hooks/useSyncData';
import { bookingService } from '@/services/bookingService';
import { propertyService } from '@/services/propertyService';
import { verificationService } from '@/services/verificationService';
import {
  DocumentItem,
  MyDocAccessItem,
  Ownership,
  Payment,
  VerificationRecord,
} from '@/types';
import { showAlert } from '@/utils/alert';
import { formatCurrency, formatDate } from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';
import { CalendarDatePicker } from '@/components/common/CalendarDatePicker';
import { SmartAddressInput } from '@/components/common/SmartAddressInput';
import { SERIF_STYLE } from '@/constants/theme';

export default function UserAccountScreen() {
  const { user, updateProfile } = useAuth();
  const [ownerships, setOwnerships] = useState<Ownership[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [kycRecords, setKycRecords] = useState<VerificationRecord[]>([]);
  const [docAccessList, setDocAccessList] = useState<MyDocAccessItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [username, setUsername] = useState(user?.username || '');
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [alternatePhone, setAlternatePhone] = useState(user?.alternate_phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [dob, setDob] = useState(user?.date_of_birth || '');
  const [apartment, setApartment] = useState(user?.apartment || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || '');
  const [stateName, setStateName] = useState(user?.state || '');
  const [pincode, setPincode] = useState(user?.pincode || '');

  // Buyer KYC card state
  const [complianceOpen, setComplianceOpen] = useState(false);
  const [activeKyc, setActiveKyc] = useState<string | null>(null);
  const [kycSubmitting, setKycSubmitting] = useState(false);
  const [kycAddressInput, setKycAddressInput] = useState('');
  const [kycPanInput, setKycPanInput] = useState('');
  const [kycAadhaarInput, setKycAadhaarInput] = useState('');
  const [kycBankHolder, setKycBankHolder] = useState('');
  const [kycBankName, setKycBankName] = useState('');
  const [kycBankAccount, setKycBankAccount] = useState('');
  const [kycBankIfsc, setKycBankIfsc] = useState('');
  const [kycNomineeName, setKycNomineeName] = useState('');
  const [kycNomineeRel, setKycNomineeRel] = useState('');
  const [kycNomineePhone, setKycNomineePhone] = useState('');

  const loadAccount = useCallback(async () => {
    try {
      const [ownData, payData, docData, buyerKyc, myDocs] = await Promise.all([
        bookingService.getMyOwnerships(),
        bookingService.getMyPayments(),
        bookingService.getMyDocuments(),
        verificationService.getBuyerStatus().catch(() => ({ records: [] })),
        propertyService.getMyDocAccess().catch(() => []),
      ]);
      setOwnerships(ownData);
      setPayments(payData);
      setDocuments(docData);
      setKycRecords(buyerKyc.records || []);
      setDocAccessList(myDocs);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const handleSaveKyc = async (
    docType: string,
    payload: Record<string, unknown>
  ) => {
    setKycSubmitting(true);
    try {
      const res = await verificationService.submit('investor', docType, payload);
      setKycRecords((prev) => {
        const filtered = prev.filter((r) => r.doc_type !== docType);
        return [...filtered, res.record];
      });
      setActiveKyc(null);
      showAlert('KYC Updated', res.message || 'Verification record saved.');
    } catch (err: any) {
      showAlert('KYC Error', err?.message || 'Could not save verification.');
    } finally {
      setKycSubmitting(false);
    }
  };

  useSyncData(loadAccount, { intervalMs: 30_000 });

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#047857" />
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-4 py-6 sm:px-6 lg:px-8"
          contentContainerStyle={{ paddingBottom: 48 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadAccount();
              }}
            />
          }
        >
          <View className="mx-auto w-full max-w-[1440px] gap-6">
            {/* Editorial Profile Hero (matching Explore) + 4-Card Summary Strip */}
            <View className="gap-5">
              <View className="rounded-2xl bg-[#1d4d40] p-5 sm:p-7">
                <View className="flex-col justify-between gap-4 md:flex-row md:items-center">
                  <View className="flex-row items-center gap-4">
                    <View className="h-14 w-14 items-center justify-center rounded-full border border-[#c6ad78]/50 bg-white/10">
                      <Text
                        style={SERIF_STYLE}
                        className="text-xl font-bold text-[#c6ad78]"
                      >
                        {(
                          [user?.first_name, user?.last_name]
                            .filter(Boolean)
                            .map((s) => s?.[0]?.toUpperCase())
                            .join('') ||
                          user?.username?.[0]?.toUpperCase() ||
                          'U'
                        ).slice(0, 2)}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[10px] font-bold uppercase tracking-[2px] text-[#c6ad78]">
                        BUYER PROFILE &amp; PORTFOLIO
                      </Text>
                      <View className="mt-1 flex-row flex-wrap items-center gap-2.5">
                        <Text
                          style={SERIF_STYLE}
                          className="text-3xl font-semibold text-[#f7f8f4] sm:text-4xl"
                        >
                          {[user?.first_name, user?.last_name]
                            .filter(Boolean)
                            .join(' ') || user?.username}
                        </Text>
                        {!!user?.username && (
                          <View className="rounded-full border border-[#c6ad78]/40 bg-white/10 px-2.5 py-0.5">
                            <Text className="text-xs font-semibold text-[#c6ad78]">
                              @{user.username}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text className="mt-1 text-xs text-[#c4d0c9]">
                        {user?.email}
                        {user?.phone ? ` • ${user.phone}` : ''}
                        {user?.address ? ` • ${user.address}` : ''}
                      </Text>
                    </View>
                  </View>

                  <View className="w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap md:self-auto">
                    <Pressable
                      onPress={() => {
                        setUsername(user?.username || '');
                        setFirstName(user?.first_name || '');
                        setLastName(user?.last_name || '');
                        setPhone(user?.phone || '');
                        setAlternatePhone(user?.alternate_phone || '');
                        setEmail(user?.email || '');
                        setDob(user?.date_of_birth || '');
                        setApartment(user?.apartment || '');
                        setAddress(user?.address || '');
                        setCity(user?.city || '');
                        setStateName(user?.state || '');
                        setPincode(user?.pincode || '');
                        setEditing(true);
                      }}
                      className="w-full items-center justify-center rounded-lg bg-[#c6ad78] px-5 py-2.5 hover:opacity-95 active:opacity-85 sm:w-auto"
                    >
                      <Text className="text-xs font-bold text-[#1d4d40]">
                        Edit Profile
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => router.push('/user/requests')}
                      className="w-full items-center justify-center rounded-lg border border-white/25 px-5 py-2.5 hover:bg-white/10 active:opacity-85 sm:w-auto"
                    >
                      <Text className="text-xs font-semibold text-white">
                        My Requests →
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              {/* 4-Card Summary Strip */}
              <View className="flex-row flex-wrap gap-3">
                {[
                  {
                    title: 'OWNED PLOTS',
                    sub: `${ownerships.length} Active ${
                      ownerships.length === 1 ? 'Share' : 'Shares'
                    }`,
                  },
                  {
                    title: 'TOTAL INVESTED',
                    sub: formatCurrency(
                      ownerships.reduce(
                        (sum, o) => sum + Number(o.purchase_price || 0),
                        0
                      )
                    ),
                  },
                  {
                    title: 'PAYMENTS',
                    sub: `${payments.length} Recorded`,
                  },
                  {
                    title: 'DOCUMENTS',
                    sub: `${documents.length} Issued`,
                  },
                ].map((item) => (
                  <View
                    key={item.title}
                    className="w-[47%] rounded-xl border border-[#dce3da] bg-white p-4 sm:w-auto sm:flex-1"
                  >
                    <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                      {item.title}
                    </Text>
                    <Text
                      style={SERIF_STYLE}
                      className="mt-1 text-lg font-bold text-[#1d4d40]"
                    >
                      {item.sub}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Edit Profile Modal Form */}
            <Modal
              visible={editing}
              transparent
              animationType="fade"
              onRequestClose={() => setEditing(false)}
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
                        className="mt-0.5 text-xl font-bold text-white"
                      >
                        Edit Buyer Profile
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => setEditing(false)}
                      className="rounded-lg border border-white/25 px-3 py-1.5"
                    >
                      <Text className="text-xs font-bold text-white">✕ Close</Text>
                    </Pressable>
                  </View>

                  <ScrollView contentContainerStyle={{ padding: 20 }}>
                    <Input
                      label="Username"
                      value={username}
                      onChangeText={setUsername}
                      autoCapitalize="none"
                    />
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
                        label="Phone Number"
                        value={phone}
                        onChangeText={setPhone}
                        keyboardType="phone-pad"
                        containerClassName="flex-1"
                      />
                      <Input
                        label="Alternate / WhatsApp"
                        value={alternatePhone}
                        onChangeText={setAlternatePhone}
                        keyboardType="phone-pad"
                        containerClassName="flex-1"
                      />
                    </View>
                    <View className="flex-col gap-0 sm:flex-row sm:gap-3">
                      <Input
                        label="Email Address"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        containerClassName="flex-1"
                      />
                      <CalendarDatePicker
                        label="Date of Birth"
                        value={dob}
                        onChange={setDob}
                        placeholder="Select birth date"
                        containerClassName="flex-1"
                      />
                    </View>
                    <SmartAddressInput
                      apartment={apartment}
                      onChangeApartment={setApartment}
                      street={address}
                      onChangeStreet={setAddress}
                      onAutoFill={(fields) => {
                        if (fields.city) setCity(fields.city);
                        if (fields.state) setStateName(fields.state);
                        if (fields.pincode) setPincode(fields.pincode);
                      }}
                    />
                    <View className="flex-col gap-0 sm:flex-row sm:gap-3">
                      <Input
                        label="City"
                        value={city}
                        onChangeText={setCity}
                        containerClassName="flex-1"
                      />
                      <Input
                        label="State"
                        value={stateName}
                        onChangeText={setStateName}
                        containerClassName="flex-1"
                      />
                      <Input
                        label="Pincode"
                        value={pincode}
                        onChangeText={setPincode}
                        keyboardType="numeric"
                        containerClassName="flex-1"
                      />
                    </View>
                    <Button
                      title="Save Profile"
                      loading={savingProfile}
                      onPress={async () => {
                        setSavingProfile(true);
                        try {
                          await updateProfile({
                            username: username.trim(),
                            first_name: firstName.trim(),
                            last_name: lastName.trim(),
                            phone: phone.trim(),
                            alternate_phone: alternatePhone.trim(),
                            email: email.trim(),
                            date_of_birth: dob.trim() || null,
                            apartment: apartment.trim(),
                            address: address.trim(),
                            city: city.trim(),
                            state: stateName.trim(),
                            pincode: pincode.trim(),
                          });
                          setEditing(false);
                          showAlert(
                            'Profile Updated',
                            'Your buyer details have been saved.'
                          );
                        } catch (err: any) {
                          showAlert(
                            'Update Failed',
                            err?.message || 'Could not update profile.'
                          );
                        } finally {
                          setSavingProfile(false);
                        }
                      }}
                    />
                  </ScrollView>
                </View>
              </View>
            </Modal>

            {/* Buyer KYC & Verification Records (Collapsible Dropdown) */}
            <View className="mb-6 overflow-hidden rounded-2xl border border-[#dce3da] bg-white">
              <Pressable
                onPress={() => setComplianceOpen((v) => !v)}
                className="flex-row flex-wrap items-center justify-between gap-2 p-5 hover:bg-[#f7f8f4]/60"
              >
                <View>
                  <Text className="text-[10px] font-bold uppercase tracking-[1.6px] text-[#b69d68]">
                    COMPLIANCE CHECKLIST
                  </Text>
                  <Text
                    style={SERIF_STYLE}
                    className="text-xl font-bold text-[#1d4d40]"
                  >
                    Buyer KYC &amp; Verification Records
                  </Text>
                </View>
                <View className="flex-row items-center gap-3">
                  <Badge
                    label={`${kycRecords.filter((r) => r.status === 'verified').length}/5 Verified`}
                    variant="success"
                  />
                  <Text className="text-sm font-bold text-[#1d4d40]">
                    {complianceOpen ? '▴' : '▾'}
                  </Text>
                </View>
              </Pressable>

              {complianceOpen && (
              <View className="gap-3 border-t border-[#e7ebe4] bg-[#f7f8f4]/50 p-5">
                {[
                  {
                    key: 'registered_address',
                    step: '01 · RESIDENTIAL',
                    title: 'Permanent Address',
                    placeholder: 'Full residential address',
                  },
                  {
                    key: 'pan',
                    step: '02 · TAX IDENTITY',
                    title: 'PAN Card',
                    placeholder: 'ABCDE1234F',
                  },
                  {
                    key: 'aadhaar',
                    step: '03 · IDENTITY',
                    title: 'Aadhaar e-KYC',
                    placeholder: '12-digit Aadhaar number',
                  },
                  {
                    key: 'bank_account',
                    step: '04 · REFUNDS & EMI',
                    title: 'Bank Account',
                    placeholder: 'Account details',
                  },
                  {
                    key: 'nominee',
                    step: '05 · SUCCESSION',
                    title: 'Nominee Details',
                    placeholder: 'Nominee details',
                  },
                ].map((item) => {
                  const rec = kycRecords.find((r) => r.doc_type === item.key);
                  const isOpen = activeKyc === item.key;
                  const isVerified = rec?.status === 'verified';
                  return (
                    <Card key={item.key} className="border border-[#dce3da]">
                      <View className="flex-row items-center justify-between">
                        <View className="flex-row items-center gap-2">
                          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#b69d68]">
                            {item.step}
                          </Text>
                          <Badge
                            label={isVerified ? 'Verified' : rec?.status || 'Pending'}
                            variant={isVerified ? 'success' : 'warning'}
                          />
                        </View>
                        <Pressable
                          onPress={() => setActiveKyc(isOpen ? null : item.key)}
                          className="rounded-lg border border-[#dce3da] px-3 py-1 hover:bg-[#eaf0e8] active:opacity-80"
                        >
                          <Text className="text-xs font-bold text-[#1d4d40]">
                            {isOpen ? 'Cancel' : 'Update'}
                          </Text>
                        </Pressable>
                      </View>
                      <Text
                        style={SERIF_STYLE}
                        className="mt-1 text-base font-bold text-[#1d4d40]"
                      >
                        {item.title}
                      </Text>
                      <View className="mt-2 rounded-xl bg-[#f7f8f4] px-3.5 py-2.5">
                        <Text className="text-xs text-slate-600">
                          {rec?.masked_value || 'Not added yet'}
                        </Text>
                      </View>

                      {isOpen && (
                        <View className="mt-3 gap-2">
                          {item.key === 'registered_address' && (
                            <>
                              <Input
                                label="Full Address"
                                value={kycAddressInput}
                                onChangeText={setKycAddressInput}
                                placeholder={item.placeholder}
                              />
                              <Button
                                title="Verify & Save Address"
                                loading={kycSubmitting}
                                onPress={() =>
                                  handleSaveKyc('registered_address', {
                                    address: kycAddressInput,
                                  })
                                }
                              />
                            </>
                          )}
                          {item.key === 'pan' && (
                            <>
                              <Input
                                label="PAN Number"
                                value={kycPanInput}
                                onChangeText={setKycPanInput}
                                placeholder={item.placeholder}
                                autoCapitalize="characters"
                              />
                              <Button
                                title="Verify & Save PAN"
                                loading={kycSubmitting}
                                onPress={() =>
                                  handleSaveKyc('pan', { pan_number: kycPanInput })
                                }
                              />
                            </>
                          )}
                          {item.key === 'aadhaar' && (
                            <>
                              <Input
                                label="12-Digit Aadhaar Number"
                                value={kycAadhaarInput}
                                onChangeText={setKycAadhaarInput}
                                placeholder={item.placeholder}
                                keyboardType="numeric"
                              />
                              <Button
                                title="Verify Aadhaar"
                                loading={kycSubmitting}
                                onPress={() =>
                                  handleSaveKyc('aadhaar', {
                                    aadhaar_number: kycAadhaarInput,
                                    consent: true,
                                  })
                                }
                              />
                            </>
                          )}
                          {item.key === 'bank_account' && (
                            <>
                              <Input
                                label="Account Holder"
                                value={kycBankHolder}
                                onChangeText={setKycBankHolder}
                              />
                              <Input
                                label="Bank Name"
                                value={kycBankName}
                                onChangeText={setKycBankName}
                              />
                              <Input
                                label="Account Number"
                                value={kycBankAccount}
                                onChangeText={setKycBankAccount}
                                keyboardType="numeric"
                              />
                              <Input
                                label="IFSC Code"
                                value={kycBankIfsc}
                                onChangeText={setKycBankIfsc}
                                autoCapitalize="characters"
                              />
                              <Button
                                title="Save Bank Account"
                                loading={kycSubmitting}
                                onPress={() =>
                                  handleSaveKyc('bank_account', {
                                    account_holder: kycBankHolder,
                                    bank_name: kycBankName,
                                    account_number: kycBankAccount,
                                    ifsc: kycBankIfsc,
                                  })
                                }
                              />
                            </>
                          )}
                          {item.key === 'nominee' && (
                            <>
                              <Input
                                label="Nominee Name"
                                value={kycNomineeName}
                                onChangeText={setKycNomineeName}
                              />
                              <Input
                                label="Relationship"
                                value={kycNomineeRel}
                                onChangeText={setKycNomineeRel}
                              />
                              <Input
                                label="Nominee Phone"
                                value={kycNomineePhone}
                                onChangeText={setKycNomineePhone}
                                keyboardType="phone-pad"
                              />
                              <Button
                                title="Save Nominee"
                                loading={kycSubmitting}
                                onPress={() =>
                                  handleSaveKyc('nominee', {
                                    nominee_name: kycNomineeName,
                                    relationship: kycNomineeRel,
                                    phone: kycNomineePhone,
                                  })
                                }
                              />
                            </>
                          )}
                        </View>
                      )}
                    </Card>
                  );
                })}
              </View>
              )}
            </View>

            {/* Legal Document Access Unlocked */}
            <Text className="mt-2 mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              Legal Document Access Unlocked ({docAccessList.length})
            </Text>
            {docAccessList.length === 0 ? (
              <Card className="mb-4">
                <Text className="text-xs text-slate-500">
                  No land document requests submitted yet.
                </Text>
              </Card>
            ) : (
              docAccessList.map((item) => (
                <Card key={item.id} className="mb-2.5">
                  <View className="flex-row items-center justify-between">
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-[#1d4d40]">
                        {item.project_name}
                      </Text>
                      <Text className="mt-0.5 text-xs text-slate-500">
                        Unlocked {formatDate(item.created_at)}
                        {item.purpose ? ` • ${item.purpose}` : ''}
                      </Text>
                    </View>
                    <Badge label="Approved" variant="success" />
                  </View>
                </Card>
              ))
            )}

          {/* Payment History */}
          <Text className="mt-2 mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            Payment History ({payments.length})
          </Text>
          {payments.length === 0 ? (
            <Card className="mb-4">
              <Text className="text-xs text-slate-500">No payments recorded yet.</Text>
            </Card>
          ) : (
            payments.map((pay) => (
              <Card key={pay.id} className="mb-2.5">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-bold text-slate-900">
                    {formatCurrency(pay.amount)}
                  </Text>
                  <Badge label={pay.status} variant={getStatusVariant(pay.status)} />
                </View>
                <Text className="mt-1 text-xs text-slate-500">
                  Booking #{pay.booking} • {formatDate(pay.created_at)}
                </Text>
              </Card>
            ))
          )}

          {/* Documents */}
          <Text className="mt-2 mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            My Documents ({documents.length})
          </Text>
          {documents.length === 0 ? (
            <Card>
              <Text className="text-xs text-slate-500">No documents issued yet.</Text>
            </Card>
          ) : (
            documents.map((doc) => (
              <Card key={doc.id} className="mb-2.5">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-semibold text-slate-800">{doc.name}</Text>
                  <Badge label={doc.document_type} variant="info" />
                </View>
              </Card>
            ))
          )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
