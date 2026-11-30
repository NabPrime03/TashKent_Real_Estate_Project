import React, { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { Building2, CheckCircle2, LogOut, X } from "lucide-react-native";
import { useApp } from "@/context/AppContext";

export function Navbar() {
  const { currentUser, logout, notice, setNotice } = useApp();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);

  const isAdmin =
    currentUser &&
    (currentUser.role === "admin" || currentUser.role === "manager");
  const isCustomer = currentUser && currentUser.role === "customer";

  const goHome = () => {
    if (isAdmin) router.push("/admin");
    else if (isCustomer) router.push("/user");
    else router.push("/");
  };

  return (
    <View className="relative z-50">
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
                    Explore
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => router.push("/user/layouts")}
                  className="px-2.5 py-1.5"
                >
                  <Text
                    className={`text-xs ${
                      pathname === "/user/layouts" ||
                      pathname.startsWith("/user/layout/") ||
                      pathname.startsWith("/user/plot/")
                        ? "font-bold text-forest"
                        : "text-[#52645c]"
                    }`}
                  >
                    Layouts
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
        <View
          pointerEvents="box-none"
          className="absolute left-0 right-0 top-full z-50 mt-2 items-center px-4"
        >
          <View className="w-full max-w-[520px] flex-row items-center justify-between rounded-xl border border-[#c6dec1] bg-[#e7f2e5] px-4 py-2.5 shadow-lg">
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
        </View>
      )}
    </View>
  );
}
