import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import {
  Clock3,
  Edit3,
  FileText,
  LayoutGrid,
  Lock,
  Wallet,
} from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { money } from "@/utils/format";
import { Badge } from "@/components/common/Badge";
import { Card } from "@/components/common/Card";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";

export default function UserAccountScreen() {
  const { state, currentUser, updateProfile } = useApp();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    first_name: currentUser?.first_name || "",
    last_name: currentUser?.last_name || "",
    email: currentUser?.email || "",
    phone: currentUser?.phone || "",
    address: currentUser?.address || "",
  });

  if (!currentUser) return null;

  const myOwnerships = state.ownerships.filter(
    (o) => o.userId === currentUser.id
  );
  const myPayments = state.payments.filter((p) => p.userId === currentUser.id);
  const myDocs = state.documents.filter((d) => d.userId === currentUser.id);
  const totalInvested = myOwnerships.reduce(
    (sum, o) => sum + Number(o.value || 0),
    0
  );

  const initials = `${currentUser.first_name?.[0] || ""}${
    currentUser.last_name?.[0] || ""
  }`.toUpperCase();

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px]">
        <Card className="flex-row flex-wrap items-center justify-between gap-4">
          <View className="flex-row items-center gap-4">
            <View className="h-14 w-14 items-center justify-center rounded-full bg-forest">
              <Text className="font-serif text-xl font-semibold text-gold-light">
                {initials || "U"}
              </Text>
            </View>
            <View>
              <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
                BUYER ACCOUNT
              </Text>
              <Text className="font-serif text-2xl font-medium text-forest-ink">
                {currentUser.first_name} {currentUser.last_name}
              </Text>
              <Text className="text-xs text-[#849188]">
                {currentUser.email} · {currentUser.phone}
              </Text>
              <Text className="text-xs text-[#849188]">
                {currentUser.address || "No address on file"}
              </Text>
            </View>
          </View>
          <Button
            title={editing ? "Cancel" : "Edit Profile"}
            variant="outline"
            icon={<Edit3 size={14} color="#18342e" />}
            onPress={() => setEditing((v) => !v)}
          />
        </Card>

        {editing && (
          <Card className="gap-3.5">
            <View className="flex-row flex-wrap gap-3">
              <Input
                label="First name"
                value={form.first_name}
                onChangeText={(first_name) => setForm({ ...form, first_name })}
                className="min-w-[140px] flex-1"
              />
              <Input
                label="Last name"
                value={form.last_name}
                onChangeText={(last_name) => setForm({ ...form, last_name })}
                className="min-w-[140px] flex-1"
              />
            </View>
            <View className="flex-row flex-wrap gap-3">
              <Input
                label="Email"
                value={form.email}
                onChangeText={(email) => setForm({ ...form, email })}
                className="min-w-[140px] flex-1"
              />
              <Input
                label="Phone"
                value={form.phone}
                onChangeText={(phone) => setForm({ ...form, phone })}
                className="min-w-[140px] flex-1"
              />
            </View>
            <Input
              label="Address"
              value={form.address}
              onChangeText={(address) => setForm({ ...form, address })}
            />
            <Button
              title="Save Profile"
              onPress={() => {
                updateProfile(currentUser.id, form);
                setEditing(false);
              }}
            />
          </Card>
        )}

        <View className="mb-4 flex-row flex-wrap gap-3">
          {[
            {
              icon: <LayoutGrid size={18} color="#789274" />,
              label: "Owned Plots",
              value: String(myOwnerships.length),
            },
            {
              icon: <Wallet size={18} color="#789274" />,
              label: "Total Invested",
              value: money(totalInvested),
            },
            {
              icon: <Clock3 size={18} color="#789274" />,
              label: "Payments",
              value: String(myPayments.length),
            },
            {
              icon: <FileText size={18} color="#789274" />,
              label: "Documents",
              value: String(myDocs.length),
            },
          ].map((m) => (
            <Card key={m.label} className="mb-0 min-w-[150px] flex-1 gap-1.5">
              {m.icon}
              <Text className="text-[11px] text-[#839087]">{m.label}</Text>
              <Text className="font-serif text-2xl text-forest-ink">
                {m.value}
              </Text>
            </Card>
          ))}
        </View>

        <Card>
          <Text className="text-sm font-bold text-forest-ink">
            Owned Plots &amp; Trusted Agreements
          </Text>
          <Text className="mb-4 text-xs text-[#8b988f]">
            Active fractional &amp; full ownership records
          </Text>
          {myOwnerships.length === 0 ? (
            <Text className="text-xs text-[#849188]">No owned plots yet.</Text>
          ) : (
            <View className="gap-3">
              {myOwnerships.map((o) => (
                <View
                  key={o.id}
                  className="flex-row flex-wrap items-center justify-between gap-3 rounded-lg border border-[#edf0eb] bg-[#fbfcfa] p-3.5"
                >
                  <View>
                    <Text className="text-sm font-bold text-forest-ink">
                      {o.landName} · Plot {o.plotNumber}
                    </Text>
                    <Text className="mt-0.5 text-xs text-[#68776e]">
                      {o.units}% Share · {o.area_sqft.toLocaleString("en-IN")}{" "}
                      sq.ft · Value: {money(o.value)}
                    </Text>
                    {o.paymentMode === "emi" && (
                      <Text className="mt-0.5 text-xs text-[#68776e]">
                        EMI Plan: {o.emiMonths} months · {money(o.monthlyEmi)}
                        /mo
                      </Text>
                    )}
                  </View>
                  <View className="flex-row items-center gap-1.5 rounded-full bg-[#e8f2e7] px-3 py-1.5">
                    <Lock size={12} color="#356947" />
                    <Text className="text-[11px] font-bold text-[#356947]">
                      Trusted Agreement · {o.agreementEndDate}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>

        <Card>
          <Text className="text-sm font-bold text-forest-ink">
            Payment History
          </Text>
          <Text className="mb-3 text-xs text-[#8b988f]">
            All recorded transactions
          </Text>
          {myPayments.map((p) => (
            <View
              key={p.id}
              className="flex-row flex-wrap items-center justify-between border-b border-[#eff1ed] py-3"
            >
              <View>
                <Text className="text-xs font-bold text-forest-ink">
                  {p.id} · Plot {p.plotNumber}
                </Text>
                <Text className="text-[11px] text-[#849188]">
                  {p.method} · {p.date}
                </Text>
              </View>
              <View className="flex-row items-center gap-3">
                <Text className="text-xs font-bold text-forest-ink">
                  {money(p.amount)}
                </Text>
                <Badge label={p.status} />
              </View>
            </View>
          ))}
        </Card>

        <Card>
          <Text className="text-sm font-bold text-forest-ink">
            My Documents
          </Text>
          <Text className="mb-3 text-xs text-[#8b988f]">
            Certificates and legal extracts issued to you
          </Text>
          {myDocs.length === 0 ? (
            <Text className="text-xs text-[#849188]">
              No documents issued yet.
            </Text>
          ) : (
            myDocs.map((d) => (
              <View
                key={d.id}
                className="flex-row flex-wrap items-center justify-between border-b border-[#f0f2ee] py-2.5"
              >
                <View className="flex-row items-center gap-2">
                  <FileText size={16} color="#73936e" />
                  <View>
                    <Text className="text-xs font-bold text-forest-ink">
                      {d.name}
                    </Text>
                    <Text className="text-[10px] text-[#849188]">
                      {d.document_type} · {d.fileName}
                    </Text>
                  </View>
                </View>
                <Text className="text-[10px] text-[#9aa49d]">
                  Issued {d.issuedDate}
                </Text>
              </View>
            ))
          )}
        </Card>
      </View>
    </ScrollView>
  );
}
