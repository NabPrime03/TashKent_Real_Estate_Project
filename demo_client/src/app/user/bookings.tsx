import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Lock,
  Wallet,
} from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { money } from "@/utils/format";
import { Badge } from "@/components/common/Badge";
import { Button } from "@/components/common/Button";
import { Card } from "@/components/common/Card";

export default function UserBookingsScreen() {
  const { state, currentUser, completeBookingPayment } = useApp();
  const router = useRouter();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const myBookings = state.bookings.filter(
    (b) => b.userId === currentUser?.id
  );

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px]">
        <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
          RESERVATIONS &amp; PAYMENTS
        </Text>
        <Text className="mt-1.5 font-serif text-4xl font-medium text-forest-ink">
          My Bookings
        </Text>
        <Text className="mt-1 mb-6 text-sm text-[#748278]">
          Tap any booking card to inspect dates, payment history, and verified
          documents.
        </Text>

        {myBookings.length === 0 ? (
          <Card className="items-center gap-4 py-8">
            <Text className="text-sm text-[#849188]">
              You have no bookings yet.
            </Text>
            <Button
              title="Explore Layouts"
              onPress={() => router.push("/user")}
            />
          </Card>
        ) : (
          myBookings.map((b) => {
            const isOpen = expandedId === b.id;
            const plot = state.plots.find((p) => p.id === b.plotId);
            const land = state.lands.find((l) => l.id === plot?.landId);
            const ownership = state.ownerships.find(
              (o) => o.userId === b.userId && o.plotId === b.plotId
            );
            const bookingPayments = state.payments.filter(
              (p) => p.bookingId === b.id
            );
            const paidAmount = bookingPayments
              .filter((p) => p.status === "paid")
              .reduce((sum, p) => sum + Number(p.amount || 0), 0);
            const remainingAmount = Math.max(
              0,
              Number(b.quoted_amount || 0) - paidAmount
            );
            const userDocs = state.documents.filter(
              (d) => d.userId === b.userId
            );

            return (
              <Card key={b.id} className="overflow-hidden p-0">
                <Pressable
                  onPress={() => setExpandedId(isOpen ? null : b.id)}
                  className="p-5 active:bg-[#fbfcfa]"
                >
                  <View className="flex-row flex-wrap items-center justify-between gap-3">
                    <View className="min-w-[240px] flex-1">
                      <View className="flex-row items-center gap-2">
                        <Text className="text-xs font-bold text-forest-soft">
                          {b.id}
                        </Text>
                        <Text className="text-xs text-[#849188]">
                          · {b.date}
                        </Text>
                      </View>
                      <Text className="mt-1 font-serif text-2xl font-medium text-forest-ink">
                        {b.landName} · Plot {b.plotNumber}
                      </Text>
                      <Text className="mt-1 text-xs text-[#52645a]">
                        {b.units}% Share ({b.area_sqft.toLocaleString("en-IN")}{" "}
                        sq.ft) · {money(b.quoted_amount)} ·{" "}
                        {b.payment_mode === "emi"
                          ? `EMI (${b.emi_months} mo · ${money(
                              b.monthly_emi
                            )}/mo)`
                          : "Full Payment"}
                      </Text>
                    </View>

                    <View className="flex-row items-center gap-3">
                      <Badge label={b.status} />
                      <View className="flex-row items-center gap-1 rounded-lg border border-[#dce3da] bg-[#f7f8f5] px-3 py-1.5">
                        <Text className="text-[11px] font-semibold text-forest-ink">
                          {isOpen ? "Hide Details" : "View Details"}
                        </Text>
                        {isOpen ? (
                          <ChevronUp size={14} color="#18342e" />
                        ) : (
                          <ChevronDown size={14} color="#18342e" />
                        )}
                      </View>
                    </View>
                  </View>
                </Pressable>

                {isOpen && (
                  <View className="border-t border-[#edf0eb] bg-[#fbfcfa] p-5 gap-5">
                    {/* Dates & Agreement Metadata */}
                    <View className="flex-row flex-wrap gap-4 rounded-xl border border-[#e8ece6] bg-white p-4">
                      <View className="min-w-[140px] flex-1 gap-1">
                        <View className="flex-row items-center gap-1.5">
                          <Calendar size={13} color="#789274" />
                          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#849188]">
                            Booking Date
                          </Text>
                        </View>
                        <Text className="text-sm font-bold text-forest-ink">
                          {b.date}
                        </Text>
                      </View>

                      <View className="min-w-[140px] flex-1 gap-1">
                        <View className="flex-row items-center gap-1.5">
                          <Wallet size={13} color="#789274" />
                          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#849188]">
                            Quoted Amount
                          </Text>
                        </View>
                        <Text className="text-sm font-bold text-forest-ink">
                          {money(b.quoted_amount)}
                        </Text>
                      </View>

                      {b.payment_mode === "emi" && (
                        <View className="min-w-[160px] flex-1 gap-1">
                          <View className="flex-row items-center gap-1.5">
                            <Wallet size={13} color="#a47732" />
                            <Text className="text-[10px] font-bold uppercase tracking-wider text-[#a47732]">
                              Remaining to Pay (EMI)
                            </Text>
                          </View>
                          <Text className="text-sm font-bold text-[#a47732]">
                            {money(remainingAmount)}
                          </Text>
                          <Text className="text-[10px] text-[#849188]">
                            Paid {money(paidAmount)} · {money(b.monthly_emi)}/mo
                          </Text>
                        </View>
                      )}

                      <View className="min-w-[160px] flex-1 gap-1">
                        <View className="flex-row items-center gap-1.5">
                          <Lock size={13} color="#789274" />
                          <Text className="text-[10px] font-bold uppercase tracking-wider text-[#849188]">
                            Trusted Agreement
                          </Text>
                        </View>
                        <Text className="text-sm font-bold text-forest-ink">
                          {ownership
                            ? `Active until ${ownership.agreementEndDate}`
                            : "Pending confirmation"}
                        </Text>
                      </View>
                    </View>

                    {/* Payment History */}
                    <View className="rounded-xl border border-[#e8ece6] bg-white p-4">
                      <Text className="mb-2.5 text-xs font-bold uppercase tracking-wider text-forest-ink">
                        Payment History
                      </Text>
                      {bookingPayments.length === 0 ? (
                        <Text className="text-xs text-[#849188]">
                          No payment records recorded yet.
                        </Text>
                      ) : (
                        bookingPayments.map((p) => (
                          <View
                            key={p.id}
                            className="flex-row flex-wrap items-center justify-between gap-2 border-t border-[#f0f2ee] py-2.5"
                          >
                            <View>
                              <Text className="text-xs font-bold text-forest-ink">
                                {p.id} · {p.method}
                              </Text>
                              <Text className="text-[11px] text-[#849188]">
                                Date: {p.date} · Ref: {p.reference}
                              </Text>
                            </View>
                            <View className="flex-row items-center gap-3">
                              <Text className="text-xs font-bold text-forest-ink">
                                {money(p.amount)}
                              </Text>
                              <Badge label={p.status} />
                            </View>
                          </View>
                        ))
                      )}
                    </View>

                    {/* Legal & Issued Documents */}
                    <View className="rounded-xl border border-[#e8ece6] bg-white p-4">
                      <Text className="mb-2.5 text-xs font-bold uppercase tracking-wider text-forest-ink">
                        Documents &amp; Verification
                      </Text>
                      {land && (
                        <View className="mb-3 gap-2">
                          {[
                            ["Ownership Record / Title Deed", land.docs.ownership.ref],
                            ["Encumbrance Certificate (EC)", land.docs.ec.ref],
                            ["No Objection Certificate (NOC)", land.docs.noc.ref],
                          ].map(([lbl, ref]) => (
                            <View
                              key={lbl}
                              className="flex-row items-center justify-between border-b border-[#f0f2ee] pb-2"
                            >
                              <View className="flex-row items-center gap-2">
                                <CheckCircle2 size={15} color="#356947" />
                                <Text className="text-xs text-forest-ink">
                                  {lbl}
                                </Text>
                              </View>
                              <Text className="text-[11px] text-[#849188]">
                                {ref}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}

                      {userDocs.length > 0 && (
                        <View className="gap-2 pt-1">
                          <Text className="text-[11px] font-semibold text-[#68776e]">
                            Issued Buyer Documents
                          </Text>
                          {userDocs.map((d) => (
                            <View
                              key={d.id}
                              className="flex-row flex-wrap items-center justify-between gap-2 rounded-lg bg-[#f5f7f2] px-3 py-2"
                            >
                              <View className="flex-row items-center gap-2">
                                <FileText size={14} color="#356947" />
                                <View>
                                  <Text className="text-xs font-bold text-forest-ink">
                                    {d.name}
                                  </Text>
                                  <Text className="text-[10px] text-[#849188]">
                                    {d.document_type} · {d.fileName}
                                  </Text>
                                </View>
                              </View>
                              <Text className="text-[10px] text-[#849188]">
                                Issued {d.issuedDate}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>

                    {/* Actions */}
                    <View className="flex-row flex-wrap items-center justify-between gap-3">
                      <Button
                        title={`View Plot ${b.plotNumber}`}
                        variant="outline"
                        icon={<ExternalLink size={14} color="#18342e" />}
                        onPress={() => router.push(`/user/plot/${b.plotId}`)}
                      />
                      {b.status === "payment_pending" && (
                        <Button
                          title="Complete Payment"
                          onPress={() => completeBookingPayment(b.id)}
                        />
                      )}
                    </View>
                  </View>
                )}
              </Card>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}
