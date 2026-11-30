import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, CheckSquare, Lock, Square } from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { addYearsISO, money, todayISO } from "@/utils/format";
import { PaymentMode } from "@/types";
import { Badge } from "@/components/common/Badge";
import { Card } from "@/components/common/Card";
import { Button } from "@/components/common/Button";

export default function CheckoutScreen() {
  const params = useLocalSearchParams<{ plotId?: string; units?: string }>();
  const router = useRouter();
  const { state, currentUser, confirmPurchase } = useApp();

  const plot = state.plots.find((p) => p.id === params.plotId);
  const land = state.lands.find((l) => l.id === plot?.landId);

  const [paymentMode, setPaymentMode] = useState<PaymentMode>("full");
  const [emiMonths, setEmiMonths] = useState(12);
  const [accepted, setAccepted] = useState(false);

  if (!plot || !currentUser) {
    return (
      <ScrollView className="flex-1 bg-cream px-4 py-6">
        <Pressable
          onPress={() => router.push("/user")}
          className="mb-4 flex-row items-center gap-1.5"
        >
          <ArrowLeft size={16} color="#60776b" />
          <Text className="text-xs text-[#60776b]">Back to Listed Layouts</Text>
        </Pressable>
        <Card>
          <Text className="text-sm text-forest-ink">
            Selected plot not found.
          </Text>
        </Card>
      </ScrollView>
    );
  }

  const units = Math.max(
    1,
    Math.min(plot.available_units || 1, Number(params.units) || 10)
  );
  const ownedArea = Math.round((plot.area_sqft * units) / 100);
  const payableAmount = Math.round((plot.total_price * units) / 100);
  const monthlyEmi = Math.round(payableAmount / emiMonths);
  const agreementDate = addYearsISO(todayISO(), 3);

  const handleConfirm = () => {
    if (!accepted) return;
    confirmPurchase({
      plotId: plot.id,
      units,
      ownedArea,
      payableAmount,
      paymentMode,
      emiMonths: paymentMode === "emi" ? emiMonths : null,
      monthlyEmi: paymentMode === "emi" ? monthlyEmi : 0,
      agreementEndDate: agreementDate,
      userId: currentUser.id,
    });
    router.replace("/user/account");
  };

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[850px]">
        <Pressable
          onPress={() => router.push(`/user/plot/${plot.id}`)}
          className="mb-4 flex-row items-center gap-1.5"
        >
          <ArrowLeft size={16} color="#60776b" />
          <Text className="text-xs text-[#60776b]">
            Back to Plot {plot.number}
          </Text>
        </Pressable>

        <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
          TRUSTED AGREEMENT &amp; CHECKOUT
        </Text>
        <Text className="mt-1.5 font-serif text-4xl font-medium text-forest-ink">
          Confirm Plot {plot.number} Ownership
        </Text>
        <Text className="mt-1 mb-6 text-sm text-[#748278]">
          {land?.name} · {land?.address}
        </Text>

        <Card>
          <View className="mb-4 flex-row items-center justify-between">
            <View>
              <Text className="text-sm font-bold text-forest-ink">
                Ownership Summary
              </Text>
              <Text className="text-xs text-[#8b988f]">
                Verified fractional allocation
              </Text>
            </View>
            <Badge label={`${units}% SHARE`} variant="paid" />
          </View>
          <View className="flex-row flex-wrap justify-between gap-3">
            <View>
              <Text className="text-[10px] text-[#87938b]">
                Plot &amp; Units
              </Text>
              <Text className="mt-1 text-sm font-bold text-forest-ink">
                Plot {plot.number} · {units} / 100 units
              </Text>
            </View>
            <View>
              <Text className="text-[10px] text-[#87938b]">
                Exact Owned Area
              </Text>
              <Text className="mt-1 text-sm font-bold text-forest-ink">
                {ownedArea.toLocaleString("en-IN")} sq.ft
              </Text>
            </View>
            <View>
              <Text className="text-[10px] text-[#87938b]">
                Total Payable Amount
              </Text>
              <Text className="mt-1 text-sm font-bold text-forest-ink">
                {money(payableAmount)}
              </Text>
            </View>
          </View>
        </Card>

        <Card>
          <Text className="text-sm font-bold text-forest-ink">
            Payment Option
          </Text>
          <Text className="mt-0.5 text-xs text-[#8b988f]">
            Choose Full Payment or a structured EMI Plan
          </Text>

          <View className="my-4 flex-row gap-2 rounded-lg bg-[#f1f4ef] p-1">
            <Pressable
              onPress={() => setPaymentMode("full")}
              className={`flex-1 items-center rounded-md py-2.5 ${
                paymentMode === "full" ? "bg-forest" : ""
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  paymentMode === "full" ? "text-white" : "text-[#52645c]"
                }`}
              >
                Full Payment ({money(payableAmount)})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setPaymentMode("emi")}
              className={`flex-1 items-center rounded-md py-2.5 ${
                paymentMode === "emi" ? "bg-forest" : ""
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  paymentMode === "emi" ? "text-white" : "text-[#52645c]"
                }`}
              >
                EMI Plan
              </Text>
            </Pressable>
          </View>

          {paymentMode === "full" ? (
            <Text className="text-xs text-[#68776e]">
              One-time settlement of {money(payableAmount)}. Immediate ownership
              confirmation upon checkout.
            </Text>
          ) : (
            <View className="gap-3">
              <View className="flex-row flex-wrap gap-2">
                {[6, 12, 24, 36].map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => setEmiMonths(m)}
                    className={`rounded-lg border px-3 py-2 ${
                      emiMonths === m
                        ? "border-forest bg-forest"
                        : "border-[#dce3da] bg-white"
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        emiMonths === m ? "text-white" : "text-forest-ink"
                      }`}
                    >
                      {m} Months
                    </Text>
                  </Pressable>
                ))}
              </View>
              <View className="flex-row items-center justify-between rounded-lg border border-[#e5ebe2] bg-[#f5f7f2] p-3.5">
                <Text className="text-xs text-[#52645c]">
                  Monthly Installment ({emiMonths} mo)
                </Text>
                <Text className="font-serif text-xl text-forest">
                  {money(monthlyEmi)} / month
                </Text>
              </View>
            </View>
          )}
        </Card>

        <Card>
          <View className="mb-3 flex-row items-center justify-between">
            <View>
              <Text className="text-sm font-bold text-forest-ink">
                Trusted Agreement
              </Text>
              <Text className="text-xs text-[#8b988f]">
                Standard ownership covenant
              </Text>
            </View>
            <Lock size={18} color="#173b31" />
          </View>
          <View className="rounded-lg border border-[#eadfc5] bg-[#f8f5ec] p-3.5">
            <Text className="text-xs leading-5 text-[#5a4d32]">
              By confirming this purchase, your {units}% ownership share in Plot{" "}
              {plot.number} is recorded under the TashKent Trusted Ownership
              Agreement.
            </Text>
            <Text className="mt-2 text-xs font-bold text-[#5a4d32]">
              Agreement Validity Date: {agreementDate}
            </Text>
          </View>
          <Pressable
            onPress={() => setAccepted((v) => !v)}
            className="mt-4 flex-row items-center gap-2.5"
          >
            {accepted ? (
              <CheckSquare size={18} color="#173b31" />
            ) : (
              <Square size={18} color="#8b9a90" />
            )}
            <Text className="flex-1 text-xs font-semibold text-[#294a39]">
              I accept the Trusted Ownership Agreement and confirm purchase.
            </Text>
          </Pressable>
        </Card>

        <Button
          title={`Confirm Purchase (${money(payableAmount)})`}
          onPress={handleConfirm}
          disabled={!accepted}
          fullWidth
        />
      </View>
    </ScrollView>
  );
}
