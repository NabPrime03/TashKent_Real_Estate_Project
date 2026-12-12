export type UserRole = 'customer' | 'admin' | 'manager';

export interface User {
  id: number;
  username: string;
  email: string;
  phone: string;
  alternate_phone?: string;
  date_of_birth?: string | null;
  first_name: string;
  last_name: string;
  role: UserRole;
  apartment?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface MyDocAccessItem {
  id: number;
  project: number;
  project_name: string;
  purpose: string;
  created_at: string;
}

export interface ServerLandDocument {
  id: number;
  project: number;
  doc_key: LandDocKey;
  label: string;
  reference_number: string;
  file: string;
  uploaded_at: string;
}

export interface DocAccessResponse {
  has_access: boolean;
  documents: ServerLandDocument[];
}

export interface AdminDocAccessLog {
  id: number;
  project: number;
  project_name: string;
  user: number;
  username: string;
  full_name: string;
  phone: string;
  email: string;
  city?: string;
  purpose?: string;
  is_existing_buyer: boolean;
  user_joined_at: string;
  created_at: string;
}

export type BuyerRequestStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface AttachedRequestDoc {
  id: string;
  land_doc_id: number | null;
  title: string;
  doc_type: string;
  file_url: string;
  source: 'land_doc' | 'admin_upload';
}

export interface BuyerRequestItem {
  id: number;
  user: number;
  username: string;
  project: number | null;
  project_name: string;
  plot: number | null;
  plot_number: string;
  request_type: string;
  request_label: string;
  selected_option: string;
  message: string;
  metadata?: Record<string, any>;
  full_name: string;
  phone: string;
  email: string;
  city: string;
  status: BuyerRequestStatus;
  admin_reply: string;
  proposed_slot?: string;
  attached_docs?: AttachedRequestDoc[];
  buyer_acknowledged?: boolean;
  buyer_acknowledged_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminBuyerRequestItem extends BuyerRequestItem {
  is_existing_buyer: boolean;
  buyer_portfolio?: string;
}

export interface CreateBuyerRequestPayload {
  project?: number | null;
  plot?: number | null;
  request_type: string;
  request_label: string;
  selected_option?: string;
  message?: string;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  location: string;
  zone?: string;
  road_width?: string;
  latitude: string | null;
  longitude: string | null;
  price_per_sqft?: string | null;
  total_area_sqft?: string | null;
  status: 'draft' | 'active' | 'closed';
  created_at: string;
  land_documents?: ServerLandDocument[];
  verified_doc_keys?: LandDocKey[];
}

export interface PublicPlotSummary {
  id: number;
  plot_number: string;
  facing: string;
  area_sqft: string;
  total_price: string;
  total_fraction_units: number;
  available_fraction_units: number;
  available_pct: number;
  share_price_1pct: number;
  tour_photo_count: number;
  status: 'available' | 'reserved' | 'sold' | 'blocked';
}

export interface PublicExploreProject {
  id: number;
  name: string;
  description: string;
  location: string;
  zone: string;
  road_width: string;
  latitude: string | null;
  longitude: string | null;
  total_area_sqft: string | null;
  price_per_sqft: string | null;
  verified_doc_keys: LandDocKey[];
  total_plots: number;
  available_plots: number;
  min_share_price: number;
  plots: PublicPlotSummary[];
}

export type TourDirection = 'nw' | 'n' | 'ne' | 'w' | 'e' | 'sw' | 's' | 'se';

export interface PlotTourPhoto {
  id: number;
  plot: number;
  label: string;
  image: string;
  is_360: boolean;
  sort_order: number;
  created_at: string;
}

export interface PlotTourSpot {
  id: number;
  plot: number;
  photo: number | null;
  label: string;
  is_entry: boolean;
  links: Partial<Record<TourDirection, number>>;
  sort_order: number;
}

export interface Layout {
  id: number;
  project: number;
  name: string;
  description: string;
  layout_image?: string | null;
}

export interface Plot {
  id: number;
  layout: number;
  plot_number: string;
  facing?: string;
  area_sqft: string;
  total_price: string;
  total_fraction_units: number;
  tour_photo_count?: number;
  available_fraction_units: number;
  status: 'available' | 'reserved' | 'sold' | 'blocked';
  latitude: string | null;
  longitude: string | null;
  image: string | null;
  unit_price: number;
  available_area_sqft?: string | number;
  available_price?: string | number;
  layout_polygon?: [number, number][];
  layout_centroid?: [number, number];
  tour_photos?: PlotTourPhoto[];
  tour_spots?: PlotTourSpot[];
}

export interface EnrichedPlot extends Plot {
  layout_obj?: Layout;
  project_obj?: Project;
}

export interface EnrichedLayout extends Layout {
  project_obj?: Project;
  plots: EnrichedPlot[];
  available_plots_count: number;
  cover_image?: string | null;
}

export interface EmiPlanSummary {
  total_months: number;
  monthly_amount: string;
  total_paid_amount: string;
  paid_installments_count: number;
  autopay_enabled: boolean;
  status: 'active' | 'completed' | 'defaulted' | 'cancelled';
  start_date: string;
  end_date: string;
  next_due_date: string | null;
  overdue_count: number;
}

export interface Booking {
  id: number;
  user: number;
  username?: string;
  user_email?: string;
  user_phone?: string;
  plot: number;
  plot_number?: string;
  layout_name?: string;
  project_name?: string;
  plot_area_sqft?: string;
  total_fraction_units?: number;
  fraction_units: number;
  quoted_amount: string;
  booking_ref?: string | null;
  agreement_accepted_at?: string | null;
  lock_end_date?: string | null;
  invoice_id?: string | null;
  payment_status?: Payment['status'] | null;
  payment_mode?: PaymentMode;
  payment_method?: string | null;
  reference_number?: string | null;
  emi_months?: number | null;
  emi_plan?: EmiPlanSummary | null;
  status: 'pending' | 'payment_pending' | 'paid' | 'confirmed' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: number;
  booking: number;
  user: number;
  amount: string;
  provider: string;
  payment_method?: string;
  payment_mode?: PaymentMode;
  emi_months?: number | null;
  autopay_enabled?: boolean;
  provider_order_id: string;
  provider_payment_id: string;
  invoice_id?: string | null;
  status: 'created' | 'pending' | 'paid' | 'failed' | 'refunded';
  created_at: string;
  updated_at: string;
}

export interface GatewayResult {
  gateway_connected: boolean;
  status: 'paid' | 'pending' | 'failed';
  code: string;
  message: string;
  provider_order_id?: string;
  provider_payment_id?: string;
  key_id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
}

export interface PaymentWithGateway extends Payment {
  gateway?: GatewayResult;
}

export interface SavedPaymentMethod {
  id: number;
  method_type: 'upi' | 'card' | 'netbanking' | 'bank';
  title: string;
  badge: string;
  label: string;
  expiry: string;
  bank_name: string;
  is_default: boolean;
  created_at: string;
}

export interface Ownership {
  id: number;
  user: number;
  username?: string;
  user_email?: string;
  plot: number;
  plot_number?: string;
  plot_area_sqft?: string;
  total_fraction_units?: number;
  project_id?: number | null;
  booking?: number | null;
  payment?: number | null;
  booking_ref?: string | null;
  invoice_id?: string | null;
  fraction_units: number;
  purchase_price: string;
  status: 'active' | 'transferred' | 'cancelled';
  purchased_at: string;
}

export interface DocumentItem {
  id: number;
  user: number;
  booking: number | null;
  name: string;
  document_type: 'receipt' | 'ownership' | 'agreement' | 'other';
  file: string;
  created_at: string;
}

export type NotificationCategory =
  | 'booking'
  | 'payment'
  | 'request'
  | 'document'
  | 'property';

export interface NotificationItem {
  id: number;
  user: number;
  category?: NotificationCategory;
  target_page?: string;
  target_type?: string;
  target_id?: number | null;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationSummary {
  counts: Record<string, number>;
  total_unread: number;
  items: NotificationItem[];
}

export interface AdminUser extends User {
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export type LandDocKey = 'ownership_record' | 'ec' | 'noc';

export interface LandVerificationDoc {
  key: LandDocKey;
  label: string;
  referenceNumber: string;
  verified: boolean;
  fileName?: string;
  fileUrl?: string;
  fileObj?: any;
}

export type PaymentMode = 'full' | 'emi';

export interface AdminDashboardStats {
  users: {
    total: number;
    customers: number;
    admins: number;
    managers: number;
    active: number;
  };
  properties: {
    projects: number;
    active_projects: number;
    layouts: number;
    plots: number;
    available_plots: number;
    partially_booked_plots?: number;
    reserved_plots: number;
    sold_plots: number;
    total_area_sqft?: number;
    available_area_sqft?: number;
    sold_area_sqft?: number;
    reserved_area_sqft?: number;
  };
  bookings: {
    total: number;
    pending: number;
    payment_pending: number;
    paid: number;
    confirmed: number;
    cancelled: number;
  };
  payments: {
    total: number;
    paid_count: number;
    pending_count: number;
    failed_count: number;
    paid_amount: number | string;
  };
  ownership: {
    active: number;
    transferred: number;
    cancelled: number;
  };
}


export type VerificationStatus =
  | 'pending'
  | 'verified'
  | 'failed'
  | 'skipped_unintegrated';

export interface DealerProfile {
  address: string;
  pan_masked: string;
  aadhaar_last4: string;
  kyc_consent_at: string | null;
  bank_holder: string;
  bank_name: string;
  bank_account_last4: string;
  bank_ifsc: string;
  nominee_name: string;
  nominee_relationship: string;
  nominee_phone: string;
  updated_at: string;
}

export interface VerificationRecord {
  id: number;
  subject_type: 'dealer' | 'investor' | 'land';
  doc_type: string;
  masked_value: string;
  status: VerificationStatus;
  provider_ref: string;
  note: string;
  verified_at: string | null;
  updated_at: string;
}

export interface DealerVerificationResponse {
  profile: DealerProfile;
  records: VerificationRecord[];
  missing_fields?: string[];
  is_complete?: boolean;
}

export interface VerificationSubmitResponse {
  record: VerificationRecord;
  integrated: boolean;
  message: string;
}
