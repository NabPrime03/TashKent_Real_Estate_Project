import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AppState,
  LandDocs,
  PaymentMode,
  TermsConfig,
  User,
  UserRole,
} from "@/types";
import {
  createInitialData,
  STORAGE_KEY,
  streetViewPoints,
} from "@/services/mockData";
import { todayISO } from "@/utils/format";

interface LoginInput {
  portal: "user" | "admin";
  username: string;
  password: string;
  address?: string;
}

interface RegisterInput {
  first_name: string;
  last_name: string;
  username: string;
  phone: string;
  email: string;
  address?: string;
  password: string;
}

interface PurchaseInput {
  plotId: string;
  units: number;
  ownedArea: number;
  payableAmount: number;
  paymentMode: PaymentMode;
  emiMonths: number | null;
  monthlyEmi: number;
  agreementEndDate: string;
  userId: string;
}

interface AppContextValue {
  state: AppState;
  hydrated: boolean;
  currentUser: User | null;
  notice: string;
  setNotice: (msg: string) => void;
  login: (input: LoginInput) => { ok: boolean; error?: string; role?: UserRole };
  register: (input: RegisterInput) => { ok: boolean; error?: string };
  logout: () => void;
  confirmPurchase: (input: PurchaseInput) => void;
  completeBookingPayment: (bookingId: string) => void;
  updateProfile: (userId: string, fields: Partial<User>) => void;
  toggleLandStatus: (landId: string) => void;
  deleteLand: (landId: string) => void;
  addQuickPlot: (
    landId: string,
    input: { plot_number: string; area_sqft: number; total_price: number }
  ) => void;
  togglePlotBlock: (plotId: string) => void;
  deletePlot: (plotId: string) => void;
  createLand: (input: {
    land: {
      name: string;
      address: string;
      lat: string;
      lng: string;
      description: string;
    };
    docs: LandDocs;
    plots: Array<{
      number: string;
      length_ft: string;
      width_ft: string;
      price: string;
    }>;
  }) => void;
  approveBooking: (bookingId: string) => void;
  cancelBooking: (bookingId: string) => void;
  updateTerms: (terms: TermsConfig) => void;
  createUser: (input: {
    first_name: string;
    last_name: string;
    username: string;
    email: string;
    phone: string;
    role: UserRole;
    password: string;
  }) => void;
  toggleUserActive: (userId: string) => void;
  issueDocument: (input: {
    userId: string;
    name: string;
    document_type: string;
    fileName: string;
  }) => void;
  requestVisit: (input: {
    plotId: string;
    preferredDate: string;
    note: string;
  }) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => createInitialData());
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        const parsed = JSON.parse(raw) as AppState;
        if (parsed && Array.isArray(parsed.lands) && Array.isArray(parsed.plots)) {
          setState({
            ...parsed,
            notifications: Array.isArray(parsed.notifications)
              ? parsed.notifications
              : [],
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, hydrated]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.sessionUserId) || null,
    [state.users, state.sessionUserId]
  );

  const login = ({ portal, username, password, address }: LoginInput) => {
    const found = state.users.find(
      (u) => u.username.toLowerCase() === username.trim().toLowerCase()
    );
    if (!found || found.password !== password) {
      return { ok: false, error: "Invalid username or password." };
    }
    if (!found.active) {
      return { ok: false, error: "This account is currently deactivated." };
    }
    if (portal === "admin" && found.role === "customer") {
      return {
        ok: false,
        error: "Customer accounts cannot enter the Admin portal.",
      };
    }
    if (portal === "user" && found.role !== "customer") {
      return {
        ok: false,
        error: "Please use the Admin Sign In tab for administrator accounts.",
      };
    }

    setState((prev) => ({
      ...prev,
      sessionUserId: found.id,
      users:
        portal === "admin" && address?.trim()
          ? prev.users.map((u) =>
              u.id === found.id ? { ...u, address: address.trim() } : u
            )
          : prev.users,
    }));
    setNotice(`Welcome back, ${found.first_name}!`);
    return { ok: true, role: found.role };
  };

  const register = (form: RegisterInput) => {
    const exists = state.users.some(
      (u) => u.username.toLowerCase() === form.username.trim().toLowerCase()
    );
    if (exists) {
      return { ok: false, error: "Username is already taken." };
    }
    const newUser: User = {
      id: `USR-${Date.now().toString().slice(-5)}`,
      username: form.username.trim(),
      password: form.password,
      role: "customer",
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address?.trim() || "",
      active: true,
    };
    setState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      sessionUserId: newUser.id,
    }));
    setNotice("Account created! Welcome to TashKent Real Estate.");
    return { ok: true };
  };

  const logout = () => {
    setState((prev) => ({ ...prev, sessionUserId: null }));
    setNotice("Signed out successfully.");
  };

  const confirmPurchase = (input: PurchaseInput) => {
    const plot = state.plots.find((p) => p.id === input.plotId);
    const land = state.lands.find((l) => l.id === plot?.landId);
    const buyer = state.users.find((u) => u.id === input.userId);
    if (!plot || !buyer) return;

    const today = todayISO();
    const bookingId = `BKG-${Math.floor(1000 + Math.random() * 9000)}`;
    const paymentId = `PAY-${Math.floor(1000 + Math.random() * 9000)}`;
    const ownershipId = `OWN-${Math.floor(1000 + Math.random() * 9000)}`;

    const remainingUnits = Math.max(0, plot.available_units - input.units);
    const nextPlotStatus = remainingUnits === 0 ? "sold" : "reserved";

    setState((prev) => ({
      ...prev,
      plots: prev.plots.map((p) =>
        p.id === plot.id
          ? { ...p, available_units: remainingUnits, status: nextPlotStatus }
          : p
      ),
      bookings: [
        ...prev.bookings,
        {
          id: bookingId,
          plotId: plot.id,
          plotNumber: plot.number,
          layoutId: plot.layoutId,
          landName: land?.name || "Land Project",
          userId: buyer.id,
          userName: `${buyer.first_name} ${buyer.last_name}`,
          units: input.units,
          area_sqft: input.ownedArea,
          quoted_amount: input.payableAmount,
          payment_mode: input.paymentMode,
          emi_months: input.emiMonths,
          monthly_emi: input.monthlyEmi,
          date: today,
          status: input.paymentMode === "full" ? "paid" : "confirmed",
        },
      ],
      payments: [
        ...prev.payments,
        {
          id: paymentId,
          bookingId,
          userId: buyer.id,
          plotNumber: plot.number,
          amount:
            input.paymentMode === "emi" ? input.monthlyEmi : input.payableAmount,
          date: today,
          method:
            input.paymentMode === "emi"
              ? `EMI Installment (1 / ${input.emiMonths} mo)`
              : "Full Payment",
          status: "paid",
          reference: `TXN-TK-${Math.floor(100000 + Math.random() * 900000)}`,
        },
      ],
      ownerships: [
        ...prev.ownerships,
        {
          id: ownershipId,
          userId: buyer.id,
          plotId: plot.id,
          plotNumber: plot.number,
          layoutId: plot.layoutId,
          landName: land?.name || "Land Project",
          units: input.units,
          area_sqft: input.ownedArea,
          value: input.payableAmount,
          purchaseDate: today,
          agreementEndDate: input.agreementEndDate,
          paymentMode: input.paymentMode,
          emiMonths: input.emiMonths,
          monthlyEmi: input.monthlyEmi,
          status: "active",
        },
      ],
      notifications: [
        {
          id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
          type: "payment",
          title: `Payment Received — Plot ${plot.number}`,
          message: `${buyer.first_name} ${buyer.last_name} paid ${
            input.paymentMode === "emi"
              ? `EMI installment ₹${input.monthlyEmi.toLocaleString("en-IN")}`
              : `₹${input.payableAmount.toLocaleString("en-IN")}`
          } for ${input.units}% of Plot ${plot.number}.`,
          buyerName: `${buyer.first_name} ${buyer.last_name}`,
          buyerPhone: buyer.phone,
          plotNumber: plot.number,
          landName: land?.name || "Land Project",
          date: today,
          read: false,
        },
        ...(prev.notifications || []),
      ],
    }));

    setNotice(
      `Purchase confirmed! ${input.units}% of Plot ${plot.number} is now in your account.`
    );
  };

  const completeBookingPayment = (bookingId: string) => {
    const b = state.bookings.find((x) => x.id === bookingId);
    if (!b) return;
    const paymentId = `PAY-${Math.floor(1000 + Math.random() * 9000)}`;
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((x) =>
        x.id === bookingId ? { ...x, status: "paid" } : x
      ),
      payments: [
        ...prev.payments.map((p) =>
          p.bookingId === bookingId ? { ...p, status: "paid" as const } : p
        ),
        ...(prev.payments.some((p) => p.bookingId === bookingId)
          ? []
          : [
              {
                id: paymentId,
                bookingId,
                userId: b.userId,
                plotNumber: b.plotNumber,
                amount: b.quoted_amount,
                date: todayISO(),
                method: "Full Payment",
                status: "paid" as const,
                reference: `TXN-TK-${Math.floor(100000 + Math.random() * 900000)}`,
              },
            ]),
      ],
      notifications: [
        {
          id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
          type: "payment",
          title: `Booking Payment Completed — Plot ${b.plotNumber}`,
          message: `${b.userName} completed pending payment of ₹${b.quoted_amount.toLocaleString("en-IN")} (${b.id}).`,
          buyerName: b.userName,
          buyerPhone:
            prev.users.find((u) => u.id === b.userId)?.phone || "",
          plotNumber: b.plotNumber,
          landName: b.landName,
          date: todayISO(),
          read: false,
        },
        ...(prev.notifications || []),
      ],
    }));
    setNotice(`Payment completed for booking ${bookingId}.`);
  };

  const updateProfile = (userId: string, fields: Partial<User>) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, ...fields } : u)),
    }));
    setNotice("Profile updated.");
  };

  const toggleLandStatus = (landId: string) => {
    setState((prev) => ({
      ...prev,
      lands: prev.lands.map((l) =>
        l.id === landId
          ? { ...l, status: l.status === "active" ? "closed" : "active" }
          : l
      ),
    }));
  };

  const deleteLand = (landId: string) => {
    setState((prev) => ({
      ...prev,
      lands: prev.lands.filter((l) => l.id !== landId),
      layouts: prev.layouts.filter((lay) => lay.landId !== landId),
      plots: prev.plots.filter((p) => p.landId !== landId),
    }));
    setNotice("Land project removed.");
  };

  const addQuickPlot = (
    landId: string,
    {
      plot_number,
      area_sqft,
      total_price,
    }: { plot_number: string; area_sqft: number; total_price: number }
  ) => {
    let layout = state.layouts.find((l) => l.landId === landId);
    const land = state.lands.find((l) => l.id === landId);
    let newLayout = null;
    if (!layout && land) {
      newLayout = {
        id: `LAY-${Date.now().toString().slice(-4)}`,
        landId,
        name: `${land.name} — Phase I`,
        location: land.address,
        description: land.description,
        coverPlotNumber: "A1",
      };
      layout = newLayout;
    }
    if (!layout) return;

    const side = Math.max(10, Math.round(Math.sqrt(area_sqft)));
    const newPlot = {
      id: `PLT-${plot_number}-${Date.now().toString().slice(-3)}`,
      layoutId: layout.id,
      landId,
      number: plot_number.trim(),
      length_ft: side,
      width_ft: Math.max(10, Math.round(area_sqft / side)),
      area_sqft,
      total_price,
      total_units: 100,
      available_units: 100,
      status: "available" as const,
      lat: land?.lat || 17.335,
      lng: land?.lng || 76.825,
    };

    setState((prev) => ({
      ...prev,
      layouts: newLayout ? [...prev.layouts, newLayout] : prev.layouts,
      plots: [...prev.plots, newPlot],
    }));
    setNotice(`Plot ${plot_number} added.`);
  };

  const togglePlotBlock = (plotId: string) => {
    setState((prev) => ({
      ...prev,
      plots: prev.plots.map((p) => {
        if (p.id !== plotId) return p;
        const nextStatus =
          p.status === "blocked"
            ? p.available_units === 0
              ? "sold"
              : p.available_units < 100
              ? "reserved"
              : "available"
            : "blocked";
        return { ...p, status: nextStatus };
      }),
    }));
  };

  const deletePlot = (plotId: string) => {
    setState((prev) => ({
      ...prev,
      plots: prev.plots.filter((p) => p.id !== plotId),
    }));
    setNotice("Plot deleted.");
  };

  const createLand: AppContextValue["createLand"] = ({ land, docs, plots }) => {
    const landId = `LND-${Date.now().toString().slice(-4)}`;
    const layoutId = `LAY-${Date.now().toString().slice(-4)}`;
    const lat = Number(land.lat) || 17.34;
    const lng = Number(land.lng) || 76.83;

    const newLand = {
      id: landId,
      name: land.name.trim(),
      address: land.address.trim(),
      lat,
      lng,
      description: land.description.trim(),
      status: "active" as const,
      docs,
    };

    const newLayout = {
      id: layoutId,
      landId,
      name: `${land.name.trim()} — Layout`,
      location: land.address.trim(),
      description: land.description.trim(),
      coverPlotNumber: "A3",
    };

    const newPlots = plots.map((row, idx) => {
      const length_ft = Number(row.length_ft) || 40;
      const width_ft = Number(row.width_ft) || 30;
      const pt = streetViewPoints[row.number] || [
        lat + idx * 0.001,
        lng + idx * 0.001,
      ];
      return {
        id: `PLT-${row.number}-${Date.now().toString().slice(-3)}-${idx}`,
        layoutId,
        landId,
        number: row.number.trim(),
        length_ft,
        width_ft,
        area_sqft: length_ft * width_ft,
        total_price: Number(row.price) || 1500000,
        total_units: 100,
        available_units: 100,
        status: "available" as const,
        lat: pt[0],
        lng: pt[1],
      };
    });

    setState((prev) => ({
      ...prev,
      lands: [...prev.lands, newLand],
      layouts: [...prev.layouts, newLayout],
      plots: [...prev.plots, ...newPlots],
    }));
    setNotice(`Published ${newLand.name} with ${newPlots.length} plots.`);
  };

  const approveBooking = (bookingId: string) => {
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId ? { ...b, status: "confirmed" } : b
      ),
    }));
    setNotice(`Booking ${bookingId} approved.`);
  };

  const cancelBooking = (bookingId: string) => {
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId ? { ...b, status: "cancelled" } : b
      ),
    }));
    setNotice(`Booking ${bookingId} cancelled.`);
  };

  const updateTerms = (terms: TermsConfig) => {
    setState((prev) => ({ ...prev, terms }));
    setNotice("Trusted Agreement terms updated.");
  };

  const createUser: AppContextValue["createUser"] = (userForm) => {
    const newUser: User = {
      id: `USR-${Date.now().toString().slice(-4)}`,
      ...userForm,
      active: true,
    };
    setState((prev) => ({ ...prev, users: [...prev.users, newUser] }));
    setNotice(`Created ${newUser.role} account for ${newUser.username}.`);
  };

  const toggleUserActive = (userId: string) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, active: !u.active } : u
      ),
    }));
  };

  const issueDocument: AppContextValue["issueDocument"] = (doc) => {
    setState((prev) => ({
      ...prev,
      documents: [
        ...prev.documents,
        {
          id: `DOC-${Date.now().toString().slice(-4)}`,
          ...doc,
          issuedDate: todayISO(),
        },
      ],
    }));
    setNotice(`Issued document "${doc.name}".`);
  };

  const requestVisit: AppContextValue["requestVisit"] = ({
    plotId,
    preferredDate,
    note,
  }) => {
    const plot = state.plots.find((p) => p.id === plotId);
    const land = state.lands.find((l) => l.id === plot?.landId);
    if (!currentUser || !plot) return;

    const buyerName = `${currentUser.first_name} ${currentUser.last_name}`;
    setState((prev) => ({
      ...prev,
      notifications: [
        {
          id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
          type: "visit_request",
          title: `Site Visit Requested — Plot ${plot.number}`,
          message: `${buyerName} is interested in visiting Plot ${plot.number} (${
            land?.name || "Land Project"
          })${preferredDate ? ` on ${preferredDate}` : ""}.${
            note.trim() ? ` Note: "${note.trim()}"` : ""
          }`,
          userId: currentUser.id,
          buyerName,
          buyerPhone: currentUser.phone,
          plotId: plot.id,
          plotNumber: plot.number,
          landName: land?.name || "Land Project",
          date: todayISO(),
          read: false,
        },
        ...(prev.notifications || []),
      ],
    }));
    setNotice(`Visit request for Plot ${plot.number} sent to Admin!`);
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).map((n) => ({
        ...n,
        read: true,
      })),
    }));
  };

  return (
    <AppContext.Provider
      value={{
        state,
        hydrated,
        currentUser,
        notice,
        setNotice,
        login,
        register,
        logout,
        confirmPurchase,
        completeBookingPayment,
        updateProfile,
        toggleLandStatus,
        deleteLand,
        addQuickPlot,
        togglePlotBlock,
        deletePlot,
        createLand,
        approveBooking,
        cancelBooking,
        updateTerms,
        createUser,
        toggleUserActive,
        issueDocument,
        requestVisit,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
