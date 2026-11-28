import React, { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import {
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  LogOut,
  Wallet,
  X,
} from "lucide-react-native";
import { useApp } from "@/context/AppContext";

export function Navbar() {
  const {
    state,
    currentUser,
    logout,
    notice,
    setNotice,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const [notifOpen, setNotifOpen] = useState(false);

  const isAdmin =
    currentUser &&
    (currentUser.role === "admin" || currentUser.role === "manager");
  const isCustomer = currentUser && currentUser.role === "customer";

  const notifications = state.notifications || [];
  const unreadCount = notifications.filter((n) => !n.read).length;

  const goHome = () => {
    if (isAdmin) router.push("/admin");
    else if (isCustomer) router.push("/user");
    else router.push("/");
  };

  return (
    <View>
      <View className="border-b border-[#e8ece7] bg-white px-4 py-3.5">
        <View className="mx-auto w-full max-w-[1180px] flex-row flex-wrap items-center justify-between gap-3">
          <Pressable
            onPress={goHome}
            className="flex-row items-center gap-2.5"
          >
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-forest-mid">
              <Building2 size={20} color="#d5bd83" />
            </View>
            <View>
              <Text className="text-sm font-medium tracking-[1.4px] text-forest">
                TASHKENT <Text className="font-bold">REAL ESTATE</Text>
              </Text>
              <Text className="text-[8px] tracking-[2.2px] text-[#8b9a90]">
                INVEST WITH CLARITY
              </Text>
            </View>
          </Pressable>

          <View className="flex-row flex-wrap items-center gap-2">
            {!currentUser && (
              <>
                <Pressable
                  onPress={() => router.push("/")}
                  className="px-2.5 py-1.5"
                >
                  <Text className="text-xs font-medium text-[#52645c]">
                    Home
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/auth/register")}
                  className="px-2.5 py-1.5"
                >
                  <Text className="text-xs font-medium text-[#52645c]">
                    Register
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/auth/login?portal=user")}
                  className="rounded-lg border border-[#dce5dc] px-3.5 py-2"
                >
                  <Text className="text-xs font-semibold text-forest-mid">
                    User Sign In
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/auth/login?portal=admin")}
                  className="rounded-lg bg-forest-mid px-3.5 py-2"
                >
                  <Text className="text-xs font-semibold text-white">
                    Admin Sign In
                  </Text>
                </Pressable>
              </>
            )}

            {isCustomer && (
              <>
                <Pressable
                  onPress={() => router.push("/user")}
                  className="px-2.5 py-1.5"
                >
                  <Text
                    className={`text-xs ${
                      pathname === "/user"
                        ? "font-bold text-forest"
                        : "text-[#52645c]"
                    }`}
                  >
                    Explore Layouts
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/user/bookings")}
                  className="px-2.5 py-1.5"
                >
                  <Text
                    className={`text-xs ${
                      pathname === "/user/bookings"
                        ? "font-bold text-forest"
                        : "text-[#52645c]"
                    }`}
                  >
                    My Bookings
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/user/account")}
                  className="px-2.5 py-1.5"
                >
                  <Text
                    className={`text-xs ${
                      pathname === "/user/account"
                        ? "font-bold text-forest"
                        : "text-[#52645c]"
                    }`}
                  >
                    Account
                  </Text>
                </Pressable>
                <View className="rounded-full bg-[#edf3ea] px-2.5 py-1">
                  <Text className="text-[11px] font-semibold text-forest-mid">
                    {currentUser.first_name} ({currentUser.role})
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    logout();
                    router.replace("/");
                  }}
                  className="flex-row items-center gap-1 rounded-lg border border-[#dce5dc] px-3 py-1.5"
                >
                  <LogOut size={13} color="#173b31" />
                  <Text className="text-xs font-semibold text-forest-mid">
                    Logout
                  </Text>
                </Pressable>
              </>
            )}

            {isAdmin && (
              <>
                <Pressable
                  onPress={() => router.push("/admin")}
                  className="px-2.5 py-1.5"
                >
                  <Text
                    className={`text-xs ${
                      pathname === "/admin"
                        ? "font-bold text-forest"
                        : "text-[#52645c]"
                    }`}
                  >
                    Dashboard
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/admin/lands")}
                  className="px-2.5 py-1.5"
                >
                  <Text
                    className={`text-xs ${
                      pathname.startsWith("/admin/lands")
                        ? "font-bold text-forest"
                        : "text-[#52645c]"
                    }`}
                  >
                    Lands &amp; Plots
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/admin/bookings")}
                  className="px-2.5 py-1.5"
                >
                  <Text
                    className={`text-xs ${
                      pathname === "/admin/bookings"
                        ? "font-bold text-forest"
                        : "text-[#52645c]"
                    }`}
                  >
                    Bookings
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/admin/account")}
                  className="px-2.5 py-1.5"
                >
                  <Text
                    className={`text-xs ${
                      pathname === "/admin/account"
                        ? "font-bold text-forest"
                        : "text-[#52645c]"
                    }`}
                  >
                    Account
                  </Text>
                </Pressable>

                {/* Admin Notifications Bell */}
                <Pressable
                  onPress={() => setNotifOpen(true)}
                  className="relative rounded-lg border border-[#dce5dc] bg-[#f7f8f5] p-2"
                  accessibilityLabel="Notifications"
                >
                  <Bell size={16} color="#173b31" />
                  {unreadCount > 0 && (
                    <View className="absolute -right-1.5 -top-1.5 min-w-[18px] items-center justify-center rounded-full bg-[#b42318] px-1 py-0.5">
                      <Text className="text-[9px] font-bold text-white">
                        {unreadCount}
                      </Text>
                    </View>
                  )}
                </Pressable>

                <View className="rounded-full bg-[#edf3ea] px-2.5 py-1">
                  <Text className="text-[11px] font-semibold text-forest-mid">
                    {currentUser.first_name} ({currentUser.role})
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    logout();
                    router.replace("/");
                  }}
                  className="flex-row items-center gap-1 rounded-lg border border-[#dce5dc] px-3 py-1.5"
                >
                  <LogOut size={13} color="#173b31" />
                  <Text className="text-xs font-semibold text-forest-mid">
                    Logout
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </View>

      {!!notice && (
        <View className="mx-auto mt-3 w-[92%] max-w-[700px] flex-row items-center justify-between rounded-lg bg-[#e7f2e5] px-4 py-2.5">
          <View className="flex-1 flex-row items-center gap-2">
            <CheckCircle2 size={16} color="#355f3d" />
            <Text className="flex-1 text-xs font-medium text-[#355f3d]">
              {notice}
            </Text>
          </View>
          <Pressable onPress={() => setNotice("")} className="p-1">
            <X size={15} color="#355f3d" />
          </Pressable>
        </View>
      )}

      {/* Admin Notifications Modal */}
      <Modal
        visible={notifOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNotifOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/60 p-4">
          <View className="max-h-[82vh] w-full max-w-[540px] rounded-2xl bg-white p-6">
            <View className="mb-4 flex-row items-center justify-between">
              <View>
                <Text className="font-serif text-2xl text-forest-ink">
                  Notifications
                </Text>
                <Text className="text-xs text-[#849188]">
                  Payments &amp; buyer site visit requests
                </Text>
              </View>
              <View className="flex-row items-center gap-2">
                {unreadCount > 0 && (
                  <Pressable
                    onPress={markAllNotificationsRead}
                    className="rounded-lg border border-[#dce3da] px-2.5 py-1.5"
                  >
                    <Text className="text-[11px] font-semibold text-forest-ink">
                      Mark all read
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => setNotifOpen(false)}
                  className="h-8 w-8 items-center justify-center rounded-full bg-[#f1f4ef]"
                >
                  <X size={17} color="#18342e" />
                </Pressable>
              </View>
            </View>

            <ScrollView className="max-h-[60vh]">
              {notifications.length === 0 ? (
                <Text className="py-6 text-center text-xs text-[#849188]">
                  No notifications yet.
                </Text>
              ) : (
                <View className="gap-2.5">
                  {notifications.map((n) => (
                    <Pressable
                      key={n.id}
                      onPress={() => markNotificationRead(n.id)}
                      className={`rounded-xl border p-3.5 ${
                        n.read
                          ? "border-[#edf0eb] bg-white"
                          : "border-[#c6ad78] bg-[#f8f5ec]"
                      }`}
                    >
                      <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-row items-center gap-2">
                          {n.type === "payment" ? (
                            <Wallet size={15} color="#356947" />
                          ) : (
                            <Calendar size={15} color="#a47732" />
                          )}
                          <Text className="text-xs font-bold text-forest-ink">
                            {n.title}
                          </Text>
                        </View>
                        <Text className="text-[10px] text-[#849188]">
                          {n.date}
                        </Text>
                      </View>
                      <Text className="mt-1.5 text-xs leading-5 text-[#52645c]">
                        {n.message}
                      </Text>
                      {!!n.buyerPhone && (
                        <Text className="mt-1 text-[11px] font-semibold text-forest-soft">
                          Buyer Contact: {n.buyerName} · {n.buyerPhone}
                        </Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
