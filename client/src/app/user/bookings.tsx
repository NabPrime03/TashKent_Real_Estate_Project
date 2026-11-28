import React from "react";
import { ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useApp } from "@/context/AppContext";
import { money } from "@/utils/format";
import { Badge } from "@/components/common/Badge";
import { Card } from "@/components/common/Card";
import { Button } from "@/components/common/Button";

export default function UserBookingsScreen() {
  const { state, currentUser, completeBookingPayment } = useApp();
  const router = useRouter();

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
          Track reservation approvals and complete pending payments.
        </Text>

        {myBookings.length === 0 ? (
          <Card className="items-center py-8 gap-4">
            <Text className="text-sm text-[#849188]">
              You have no bookings yet.
            </Text>
            <Button
              title="Browse Listed Layouts"
              onPress={() => router.push("/user")}
            />
          </Card>
        ) : (
          myBookings.map((b) => (
            <Card key={b.id}>
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <View>
                  <Text className="text-xs font-bold text-[#849188]">
                    {b.id} · {b.date}
                  </Text>
                  <Text className="mt-1 font-serif text-xl text-forest-ink">
                    {b.landName} · Plot {b.plotNumber}
                  </Text>
                  <Text className="mt-1 text-xs text-[#52645a]">
                    {b.units}% Share ({b.area_sqft} sq.ft) ·{" "}
                    {money(b.quoted_amount)}
                  </Text>
                </View>
                <View className="items-end gap-2">
                  <Badge label={b.status} />
                  {b.status === "payment_pending" && (
                    <Button
                      title="Complete Payment"
                      variant="secondary"
                      onPress={() => completeBookingPayment(b.id)}
                    />
                  )}
                </View>
              </View>
            </Card>
          ))
        )}
      </View>
    </ScrollView>
  );
}
