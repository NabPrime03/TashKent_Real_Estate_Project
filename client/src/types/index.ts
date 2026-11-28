export type UserRole = "admin" | "manager" | "customer";

export interface User {
  id: string;
  username: string;
  password: string;
  role: UserRole;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  address?: string;
  active: boolean;
}

export interface LegalDocRef {
  ref: string;
  verified: boolean;
}

export interface LandDocs {
  ownership: LegalDocRef;
  ec: LegalDocRef;
  noc: LegalDocRef;
}

export type LandStatus = "active" | "draft" | "closed";

export interface Land {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  description: string;
  status: LandStatus;
  docs: LandDocs;
}

export interface Layout {
  id: string;
  landId: string;
  name: string;
  location: string;
  description: string;
  coverPlotNumber?: string;
}

export type PlotStatus =
  | "available"
  | "reserved"
  | "sold"
  | "transferred"
  | "blocked";

export interface Plot {
  id: string;
  layoutId: string;
  landId: string;
  number: string;
  length_ft: number;
  width_ft: number;
  area_sqft: number;
  total_price: number;
  total_units: number;
  available_units: number;
  status: PlotStatus;
  lat: number;
  lng: number;
}

export type BookingStatus =
  | "pending"
  | "payment_pending"
  | "paid"
  | "confirmed"
  | "cancelled";

export type PaymentMode = "full" | "emi";

export interface Booking {
  id: string;
  plotId: string;
  plotNumber: string;
  layoutId: string;
  landName: string;
  userId: string;
  userName: string;
  units: number;
  area_sqft: number;
  quoted_amount: number;
  payment_mode: PaymentMode;
  emi_months: number | null;
  monthly_emi: number;
  date: string;
  status: BookingStatus;
}

export type PaymentStatus = "paid" | "pending" | "failed";

export interface Payment {
  id: string;
  bookingId: string;
  userId: string;
  plotNumber: string;
  amount: number;
  date: string;
  method: string;
  status: PaymentStatus;
  reference: string;
}

export interface Ownership {
  id: string;
  userId: string;
  plotId: string;
  plotNumber: string;
  layoutId: string;
  landName: string;
  units: number;
  area_sqft: number;
  value: number;
  purchaseDate: string;
  agreementEndDate: string;
  paymentMode: PaymentMode;
  emiMonths: number | null;
  monthlyEmi: number;
  status: "active" | "transferred";
}

export interface IssuedDocument {
  id: string;
  userId: string;
  name: string;
  document_type: string;
  fileName: string;
  issuedDate: string;
}

export interface TermsSection {
  id: string;
  heading: string;
  body: string;
}

export interface TermsConfig {
  title: string;
  subtitle: string;
  sections: TermsSection[];
}

export type NotificationType = "payment" | "visit_request";

export interface AdminNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  userId?: string;
  buyerName: string;
  buyerPhone: string;
  plotId?: string;
  plotNumber?: string;
  landName?: string;
  date: string;
  read: boolean;
}

export interface AppState {
  users: User[];
  lands: Land[];
  layouts: Layout[];
  plots: Plot[];
  bookings: Booking[];
  payments: Payment[];
  ownerships: Ownership[];
  documents: IssuedDocument[];
  notifications: AdminNotification[];
  terms: TermsConfig;
  sessionUserId: string | null;
}
