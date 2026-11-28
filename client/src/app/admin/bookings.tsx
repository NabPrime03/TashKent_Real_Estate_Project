import React from "react";
import { ScrollView, Text, View } from "react-native";
import { useApp } from "@/context/AppContext";
import { money } from "@/utils/format";
import { Badge } from "@/components/common/Badge";
import { Button } from "@/components/common/Button";
import { Card } from "@/components/common/Card";

export default function AdminBookingsScreen() {
  const { state, approveBooking, cancelBooking } = useApp();

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px]">
        <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
          RESERVATIONS
        </Text>
        <Text className="mt-1.5 font-serif text-4xl font-medium text-forest-ink">
          Manage Bookings
        </Text>
        <Text className="mt-1 mb-6 text-sm text-[#748278]">
          Approve or cancel buyer reservations across all projects.
        </Text>

        {state.bookings.map((b) => {
          const isOpen =
            b.status === "pending" ||
            b.status === "payment_pending" ||
            b.status === "paid";
          return (
            <Card key={b.id}>
              <View className="flex-row flex-wrap items-center justify-between gap-3">
                <View>
                  <Text className="text-xs font-bold text-[#849188]">
                    {b.id} · {b.date}
                  </Text>
                  <Text className="mt-1 font-serif text-xl text-forest-ink">
                    {b.landName} · Plot {b.plotNumber}
                  </Text>
                  <Text className="mt-0.5 text-xs text-[#52645a]">
                    Buyer: {b.userName} ({b.userId}) · {b.units}% Share ·{" "}
                    {money(b.quoted_amount)}
                  </Text>
                </View>

                <View className="flex-row flex-wrap items-center gap-2">
                  <Badge label={b.status} />
                  {isOpen && (
                    <>
                      <Button
                        title="Approve"
                        variant="secondary"
                        onPress={() => approveBooking(b.id)}
                      />
                      <Button
                        title="Cancel"
                        variant="danger"
                        onPress={() => cancelBooking(b.id)}
                      />
                    </>
                  )}
                </View>
              </View>
            </Card>
          );
        })}
      </View>
    </ScrollView>
  );
}
