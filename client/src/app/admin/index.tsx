import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Building2,
  Clock3,
  LayoutGrid,
  Plus,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react-native";
import { useApp } from "@/context/AppContext";
import { money } from "@/utils/format";
import { Badge } from "@/components/common/Badge";
import { Button } from "@/components/common/Button";
import { Card } from "@/components/common/Card";

export default function AdminDashboardScreen() {
  const { state, currentUser } = useApp();
  const router = useRouter();

  if (!currentUser) return null;

  const activeLands = state.lands.filter((l) => l.status === "active").length;
  const totalPlots = state.plots.length;
  const availablePlots = state.plots.filter(
    (p) => p.status === "available"
  ).length;
  const reservedPlots = state.plots.filter(
    (p) => p.status === "reserved"
  ).length;
  const soldPlots = state.plots.filter((p) => p.status === "sold").length;
  const transferredPlots = state.plots.filter(
    (p) => p.status === "transferred"
  ).length;

  const totalBookings = state.bookings.length;
  const pendingPaymentBookings = state.bookings.filter(
    (b) => b.status === "payment_pending" || b.status === "pending"
  ).length;

  const paidOrders = state.payments.filter((p) => p.status === "paid");
  const totalRevenue = paidOrders.reduce(
    (s, p) => s + Number(p.amount || 0),
    0
  );

  const buyers = state.users.filter((u) => u.role === "customer");
  const activeBuyers = buyers.filter((u) => u.active).length;
  const activeOwnerships = state.ownerships.filter(
    (o) => o.status === "active"
  ).length;

  const pct = (n: number) =>
    totalPlots > 0 ? Math.round((n / totalPlots) * 100) : 0;

  const recentBookings = [...state.bookings].slice(-5).reverse();

  return (
    <ScrollView className="flex-1 bg-cream px-4 py-6">
      <View className="mx-auto w-full max-w-[1180px]">
        <View className="mb-5 flex-row flex-wrap items-center justify-between gap-4 rounded-2xl bg-forest p-7">
          <View className="flex-1 min-w-[240px]">
            <Text className="text-[10px] font-bold tracking-[2.2px] text-gold-muted">
              ADMINISTRATION CONTROL CENTRE
            </Text>
            <Text className="mt-2 font-serif text-3xl font-medium text-white">
              Welcome, {currentUser.first_name} {currentUser.last_name}
            </Text>
            <Text className="mt-1.5 text-xs text-[#c4d0c9]">
              {currentUser.email} · {currentUser.phone} ·{" "}
              {currentUser.address || "Corporate Office"}
            </Text>
          </View>
          <Button
            title="Create Land & Plots"
            icon={<Plus size={16} color="#18342e" />}
            onPress={() => router.push("/admin/create-land")}
          />
        </View>

        <View className="mb-4 flex-row flex-wrap gap-3">
          {[
            {
              icon: <Building2 size={18} color="#789274" />,
              label: "Active Lands / Projects",
              value: `${activeLands} / ${state.lands.length} (${state.layouts.length} layouts)`,
            },
            {
              icon: <LayoutGrid size={18} color="#789274" />,
              label: "Total / Available Plots",
              value: `${totalPlots} / ${availablePlots}`,
            },
            {
              icon: <Clock3 size={18} color="#789274" />,
              label: "Bookings / Pending Payment",
              value: `${totalBookings} / ${pendingPaymentBookings}`,
            },
            {
              icon: <Wallet size={18} color="#789274" />,
              label: `Revenue (${paidOrders.length} Paid)`,
              value: money(totalRevenue),
            },
          ].map((m) => (
            <Card key={m.label} className="mb-0 min-w-[190px] flex-1 gap-1.5">
              {m.icon}
              <Text className="text-[11px] text-[#839087]">{m.label}</Text>
              <Text className="font-serif text-xl text-forest-ink">
                {m.value}
              </Text>
            </Card>
          ))}
        </View>

        <View className="mb-4 flex-row flex-wrap gap-3">
          <Card className="mb-0 min-w-[220px] flex-1 gap-1.5">
            <Users size={18} color="#789274" />
            <Text className="text-[11px] text-[#839087]">
              Registered Buyers (Total / Active)
            </Text>
            <Text className="font-serif text-2xl text-forest-ink">
              {buyers.length} / {activeBuyers}
            </Text>
          </Card>
          <Card className="mb-0 min-w-[220px] flex-1 gap-1.5">
            <ShieldCheck size={18} color="#789274" />
            <Text className="text-[11px] text-[#839087]">
              Active Ownerships
            </Text>
            <Text className="font-serif text-2xl text-forest-ink">
              {activeOwnerships}
            </Text>
          </Card>
        </View>

        <Card>
          <Text className="text-sm font-bold text-forest-ink">
            Plot Distribution
          </Text>
          <Text className="mb-3 text-xs text-[#8b988f]">
            Inventory breakdown across all projects
          </Text>
          <View className="h-3.5 w-full flex-row overflow-hidden rounded-full bg-[#edf0eb]">
            <View
              style={{ width: `${pct(availablePlots)}%` }}
              className="h-full bg-[#91b58b]"
            />
            <View
              style={{ width: `${pct(reservedPlots)}%` }}
              className="h-full bg-[#d8ae6f]"
            />
            <View
              style={{ width: `${pct(soldPlots)}%` }}
              className="h-full bg-[#7b8580]"
            />
            <View
              style={{ width: `${pct(transferredPlots)}%` }}
              className="h-full bg-forest-soft"
            />
          </View>
          <View className="mt-3.5 flex-row flex-wrap gap-4">
            <View className="flex-row items-center gap-1.5">
              <View className="h-2.5 w-2.5 rounded-full bg-[#91b58b]" />
              <Text className="text-xs text-[#738078]">
                Available ({availablePlots})
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <View className="h-2.5 w-2.5 rounded-full bg-[#d8ae6f]" />
              <Text className="text-xs text-[#738078]">
                Reserved ({reservedPlots})
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <View className="h-2.5 w-2.5 rounded-full bg-[#7b8580]" />
              <Text className="text-xs text-[#738078]">Sold ({soldPlots})</Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <View className="h-2.5 w-2.5 rounded-full bg-forest-soft" />
              <Text className="text-xs text-[#738078]">
                Transferred ({transferredPlots})
              </Text>
            </View>
          </View>
        </Card>

        <View className="flex-row flex-wrap gap-4">
          <Card className="min-w-[280px] flex-1">
            <Text className="mb-3 text-sm font-bold text-forest-ink">
              Settlement Pipeline — Bookings
            </Text>
            {[
              [
                "Confirmed",
                state.bookings.filter((b) => b.status === "confirmed").length,
              ],
              ["Paid", state.bookings.filter((b) => b.status === "paid").length],
              ["Pending / Payment Pending", pendingPaymentBookings],
              [
                "Cancelled",
                state.bookings.filter((b) => b.status === "cancelled").length,
              ],
            ].map(([label, count]) => (
              <View
                key={String(label)}
                className="flex-row justify-between border-t border-[#edf0ec] py-2.5"
              >
                <Text className="text-xs text-[#7d8b82]">{label}</Text>
                <Text className="text-xs font-bold text-[#294a39]">
                  {count}
                </Text>
              </View>
            ))}
          </Card>

          <Card className="min-w-[280px] flex-1">
            <Text className="mb-3 text-sm font-bold text-forest-ink">
              Settlement Pipeline — Payments
            </Text>
            {[
              ["Paid", state.payments.filter((p) => p.status === "paid").length],
              [
                "Pending",
                state.payments.filter((p) => p.status === "pending").length,
              ],
              [
                "Failed",
                state.payments.filter((p) => p.status === "failed").length,
              ],
            ].map(([label, count]) => (
              <View
                key={String(label)}
                className="flex-row justify-between border-t border-[#edf0ec] py-2.5"
              >
                <Text className="text-xs text-[#7d8b82]">{label}</Text>
                <Text className="text-xs font-bold text-[#294a39]">
                  {count}
                </Text>
              </View>
            ))}
          </Card>
        </View>

        <Card>
          <View className="mb-3 flex-row items-center justify-between">
            <View>
              <Text className="text-sm font-bold text-forest-ink">
                Recent Bookings
              </Text>
              <Text className="text-xs text-[#8b988f]">
                Latest 5 reservations
              </Text>
            </View>
            <Pressable onPress={() => router.push("/admin/bookings")}>
              <Text className="text-xs font-bold text-forest-soft">
                View All →
              </Text>
            </Pressable>
          </View>
          {recentBookings.map((b) => (
            <View
              key={b.id}
              className="flex-row flex-wrap items-center justify-between border-t border-[#eff1ed] py-3"
            >
              <View>
                <Text className="text-xs font-bold text-forest-ink">
                  {b.id} · {b.userName}
                </Text>
                <Text className="text-[11px] text-[#849188]">
                  {b.landName} · Plot {b.plotNumber} · {b.units}%
                </Text>
              </View>
              <View className="flex-row items-center gap-3">
                <Text className="text-xs font-bold text-forest-ink">
                  {money(b.quoted_amount)}
                </Text>
                <Badge label={b.status} />
              </View>
            </View>
          ))}
        </Card>
      </View>
    </ScrollView>
  );
}
