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

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;
import { useAuth } from '@/context/AuthContext';
import { bookingService, LocalAgreementRecord } from '@/services/bookingService';
import { propertyService } from '@/services/propertyService';
import { DocumentItem, EnrichedPlot, Ownership, Payment } from '@/types';
import { showAlert } from '@/utils/alert';
import {
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
  formatDate,
  getThreeYearLockEndDate,
} from '@/utils/format';
import { Card } from '@/components/common/Card';
import { Badge, getStatusVariant } from '@/components/common/Badge';
import { Input } from '@/components/common/Input';
import { Button } from '@/components/common/Button';

export default function UserAccountScreen() {
  const { user, updateProfile } = useAuth();
  const [ownerships, setOwnerships] = useState<Ownership[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [agreements, setAgreements] = useState<LocalAgreementRecord[]>([]);
  const [plotMap, setPlotMap] = useState<Map<number, EnrichedPlot>>(new Map());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');

  const loadAccount = useCallback(async () => {
    try {
      const [ownData, payData, docData, agrData, plots] = await Promise.all([
        bookingService.getMyOwnerships(),
        bookingService.getMyPayments(),
        bookingService.getMyDocuments(),
        bookingService.getLocalAgreements(),
        propertyService.getEnrichedPlots(),
      ]);
      setOwnerships(ownData);
      setPayments(payData);
      setDocuments(docData);
      setAgreements(agrData);
      setPlotMap(new Map(plots.map((p) => [p.id, p])));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  return (
    <View className="flex-1 bg-[#f7f8f4]">
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#047857" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 48 }}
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
          <View className="mx-auto w-full max-w-5xl">
            {/* Editorial Profile Hero + Overlapping 4-Column Strip */}
            <View className="mb-7">
              <View className="rounded-xl bg-[#15382f] p-7 pb-12">
                <View className="flex-col justify-between gap-4 md:flex-row md:items-center">
                  <View className="flex-row items-center gap-4">
                    <View className="h-14 w-14 items-center justify-center rounded-full border border-[#c6ad78]/50 bg-[#1B5E54]">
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
                        BUYER PROFILE & PORTFOLIO
                      </Text>
                      <Text
                        style={SERIF_STYLE}
                        className="mt-1 text-3xl font-semibold text-[#f7f8f4]"
                      >
                        {[user?.first_name, user?.last_name]
                          .filter(Boolean)
                          .join(' ') || user?.username}
                      </Text>
                      <Text className="mt-1 text-xs text-[#D2E0D7]">
                        {user?.email}
                        {user?.phone ? ` • ${user.phone}` : ''}
                        {user?.address ? ` • ${user.address}` : ''}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => {
                      setFirstName(user?.first_name || '');
                      setLastName(user?.last_name || '');
                      setPhone(user?.phone || '');
                      setAddress(user?.address || '');
                      setEditing((v) => !v);
                    }}
                    className="self-start rounded-lg bg-[#f7f8f4] px-4 py-2.5 md:self-auto"
                  >
                    <Text className="text-xs font-bold text-[#15382f]">
                      {editing ? 'Cancel Edit' : 'Edit Profile'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {/* Overlapping 4-Column Summary Strip */}
              <View className="mx-3 -mt-6 flex-row flex-wrap rounded-xl border border-[#e7ebe4] bg-white">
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
                ].map((item, idx) => (
                  <View
                    key={item.title}
                    className={`min-w-[140px] flex-1 px-4 py-3 ${
                      idx < 3
                        ? 'border-b border-[#EAE5DA] sm:border-b-0 sm:border-r'
                        : ''
                    }`}
                  >
                    <Text className="text-[9px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                      {item.title}
                    </Text>
                    <Text className="mt-0.5 text-xs font-semibold text-[#15382f]">
                      {item.sub}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Inline Edit Profile Drawer */}
            {editing && (
              <Card accent="copper" className="mb-6 pt-6">
                <Text className="text-[10px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
                  UPDATE DETAILS
                </Text>
                <Text
                  style={SERIF_STYLE}
                  className="mt-1 mb-4 text-xl font-bold text-[#15382f]"
                >
                  Edit Your Profile
                </Text>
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
                <Input
                  label="Phone"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                />
                <Input
                  label="Address"
                  value={address}
                  onChangeText={setAddress}
                />
                <Button
                  title="Save Profile"
                  loading={savingProfile}
                  onPress={async () => {
                    setSavingProfile(true);
                    try {
                      await updateProfile({
                        first_name: firstName.trim(),
                        last_name: lastName.trim(),
                        phone: phone.trim(),
                        address: address.trim(),
                      });
                      setEditing(false);
                      showAlert(
                        'Profile Updated',
                        'Your details have been saved.'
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
              </Card>
            )}

          {/* Owned Plots & 3-Year Lock-In */}
          <Text className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            Owned Plots ({ownerships.length})
          </Text>
          {ownerships.length === 0 ? (
            <Card className="mb-4">
              <Text className="text-xs text-slate-500">
                You do not own any plot shares yet.
              </Text>
            </Card>
          ) : (
            ownerships.map((own) => {
              const plot = plotMap.get(own.plot);
              const totalUnits = plot?.total_fraction_units || 100;
              const pct = calculateSharePercentage(own.fraction_units, totalUnits);
              const ownedArea = plot
                ? calculateOwnedArea(plot.area_sqft, own.fraction_units, totalUnits)
                : 0;
              const lockEnd = getThreeYearLockEndDate(own.purchased_at);
              const agr = agreements.find((a) => a.plotId === own.plot);

              return (
                <Card key={own.id} className="mb-3">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-sm font-bold text-slate-900">
                      Plot #{plot?.plot_number || own.plot}{' '}
                      {plot?.project_obj?.name ? `• ${plot.project_obj.name}` : ''}
                    </Text>
                    <Badge label={own.status} variant={getStatusVariant(own.status)} />
                  </View>
                  <View className="mt-2.5 flex-row justify-between">
                    <View>
                      <Text className="text-[11px] uppercase text-slate-400">Share</Text>
                      <Text className="text-sm font-bold text-slate-800">
                        {pct.toFixed(0)}%
                      </Text>
                    </View>
                    <View>
                      <Text className="text-[11px] uppercase text-slate-400">
                        Owned Area
                      </Text>
                      <Text className="text-sm font-bold text-emerald-700">
                        {plot ? formatArea(ownedArea) : `${own.fraction_units} units`}
                      </Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-[11px] uppercase text-slate-400">Value</Text>
                      <Text className="text-sm font-bold text-slate-900">
                        {formatCurrency(own.purchase_price)}
                      </Text>
                    </View>
                  </View>
                  <View className="mt-2.5 rounded-xl bg-amber-50 px-3 py-2">
                    <Text className="text-[11px] font-semibold text-amber-800">
                      3-Year Non-Sale Lock-In active until {lockEnd}
                      {agr?.paymentMode === 'emi' && agr.emiMonths
                        ? ` • EMI: ${agr.emiMonths} mos (${formatCurrency(
                            agr.monthlyEmi
                          )}/mo)`
                        : ''}
                    </Text>
                  </View>
                </Card>
              );
            })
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
