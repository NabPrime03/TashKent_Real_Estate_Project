import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AdminBuyerRequestItem,
  AdminDashboardStats,
  AdminDocAccessLog,
  AdminUser,
  Booking,
  BuyerRequestStatus,
  DocumentItem,
  LandVerificationDoc,
  Layout,
  NotificationItem,
  Ownership,
  Payment,
  Plot,
  PlotTourPhoto,
  PlotTourSpot,
  Project,
  TourDirection,
  UserRole,
} from '@/types';
import { apiRequest, PaginatedResponse, unwrapList } from './api';

const LAND_DOCS_STORAGE_KEY = 'tashkent_land_verification_docs';

export interface CreateProjectPayload {
  name: string;
  location: string;
  description?: string;
  latitude?: string | null;
  longitude?: string | null;
  price_per_sqft?: string | null;
  total_area_sqft?: string | null;
  status?: 'draft' | 'active' | 'closed';
}

export interface CreateLayoutPayload {
  project: number;
  name: string;
  description?: string;
  layout_image?: any;
}

export interface CreatePlotPayload {
  layout: number;
  plot_number: string;
  area_sqft: string;
  total_price: string;
  total_fraction_units?: number;
  status?: 'available' | 'reserved' | 'sold' | 'blocked';
  latitude?: string | null;
  longitude?: string | null;
  layout_polygon?: [number, number][];
  layout_centroid?: [number, number];
}

export const adminService = {
  async getDashboard(): Promise<AdminDashboardStats> {
    return apiRequest<AdminDashboardStats>('/admin/dashboard/');
  },

  async getDocAccessLogs(): Promise<AdminDocAccessLog[]> {
    const res = await apiRequest<
      AdminDocAccessLog[] | PaginatedResponse<AdminDocAccessLog>
    >('/admin/doc-access-logs/');
    return unwrapList(res);
  },

  async getBuyerRequests(): Promise<AdminBuyerRequestItem[]> {
    const res = await apiRequest<
      AdminBuyerRequestItem[] | PaginatedResponse<AdminBuyerRequestItem>
    >('/admin/buyer-requests/');
    return unwrapList(res);
  },

  async updateBuyerRequest(
    id: number,
    payload: {
      status?: BuyerRequestStatus;
      admin_reply?: string;
      proposed_slot?: string;
      attached_land_doc_ids?: number[];
      admin_attachment?: any;
    }
  ): Promise<AdminBuyerRequestItem> {
    if (payload.admin_attachment) {
      const form = new FormData();
      if (payload.status) form.append('status', payload.status);
      if (payload.admin_reply !== undefined) {
        form.append('admin_reply', payload.admin_reply);
      }
      if (payload.proposed_slot !== undefined) {
        form.append('proposed_slot', payload.proposed_slot);
      }
      if (payload.attached_land_doc_ids !== undefined) {
        form.append(
          'attached_land_doc_ids',
          JSON.stringify(payload.attached_land_doc_ids)
        );
      }
      form.append('admin_attachment', payload.admin_attachment);
      return apiRequest<AdminBuyerRequestItem>(
        `/admin/buyer-requests/${id}/`,
        {
          method: 'PATCH',
          body: form,
        }
      );
    }
    return apiRequest<AdminBuyerRequestItem>(`/admin/buyer-requests/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async createProject(payload: CreateProjectPayload): Promise<Project> {
    return apiRequest<Project>('/admin/projects/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async uploadLandDocument(
    projectId: number,
    doc: LandVerificationDoc
  ): Promise<any> {
    if (!doc.fileObj) return null;
    const form = new FormData();
    form.append('doc_key', doc.key);
    form.append('label', doc.label);
    form.append('reference_number', doc.referenceNumber || '');
    form.append('file', doc.fileObj);
    return apiRequest(`/admin/projects/${projectId}/documents/`, {
      method: 'POST',
      body: form,
    });
  },

  async createLayout(payload: CreateLayoutPayload): Promise<Layout> {
    if (payload.layout_image) {
      const form = new FormData();
      form.append('project', String(payload.project));
      form.append('name', payload.name);
      if (payload.description) form.append('description', payload.description);
      form.append('layout_image', payload.layout_image);
      return apiRequest<Layout>('/admin/layouts/', {
        method: 'POST',
        body: form,
      });
    }
    return apiRequest<Layout>('/admin/layouts/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async uploadPlotTourPhoto(
    plotId: number,
    file: any,
    options?: { label?: string; is_360?: boolean; sort_order?: number }
  ): Promise<PlotTourPhoto> {
    const form = new FormData();
    form.append('image', file);
    if (options?.label) form.append('label', options.label);
    if (options?.is_360 !== undefined) form.append('is_360', String(options.is_360));
    if (options?.sort_order !== undefined) form.append('sort_order', String(options.sort_order));
    const created = await apiRequest<PlotTourPhoto[]>(`/admin/plots/${plotId}/tour-photos/`, {
      method: 'POST',
      body: form,
    });
    return created[0];
  },

  async savePlotTourSpots(
    plotId: number,
    spots: Array<{
      client_id: string | number;
      label: string;
      photo_id: number | null;
      is_entry: boolean;
      sort_order: number;
      links: Partial<Record<TourDirection, string | number>>;
    }>
  ): Promise<PlotTourSpot[]> {
    return apiRequest<PlotTourSpot[]>(`/admin/plots/${plotId}/tour-spots/`, {
      method: 'PUT',
      body: JSON.stringify({ spots }),
    });
  },

  async createPlot(payload: CreatePlotPayload): Promise<Plot> {
    return apiRequest<Plot>('/admin/plots/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateProject(
    id: number,
    payload: Partial<CreateProjectPayload>
  ): Promise<Project> {
    return apiRequest<Project>(`/admin/projects/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteProject(id: number): Promise<void> {
    await apiRequest(`/admin/projects/${id}/`, { method: 'DELETE' });
  },

  async updateLayout(
    id: number,
    payload: Partial<CreateLayoutPayload>
  ): Promise<Layout> {
    if (payload.layout_image) {
      const form = new FormData();
      if (payload.project !== undefined) form.append('project', String(payload.project));
      if (payload.name !== undefined) form.append('name', payload.name);
      if (payload.description !== undefined) form.append('description', payload.description);
      form.append('layout_image', payload.layout_image);
      return apiRequest<Layout>(`/admin/layouts/${id}/`, {
        method: 'PATCH',
        body: form,
      });
    }
    return apiRequest<Layout>(`/admin/layouts/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async updatePlotTourPhoto(
    plotId: number,
    photoId: number,
    patch: { label?: string; is_360?: boolean; sort_order?: number }
  ): Promise<PlotTourPhoto> {
    return apiRequest<PlotTourPhoto>(`/admin/plots/${plotId}/tour-photos/${photoId}/`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async deletePlotTourPhoto(plotId: number, photoId: number): Promise<void> {
    await apiRequest(`/admin/plots/${plotId}/tour-photos/${photoId}/`, {
      method: 'DELETE',
    });
  },

  async deleteLayout(id: number): Promise<void> {
    await apiRequest(`/admin/layouts/${id}/`, { method: 'DELETE' });
  },

  async updatePlot(
    id: number,
    payload: Partial<CreatePlotPayload>
  ): Promise<Plot> {
    return apiRequest<Plot>(`/admin/plots/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deletePlot(id: number): Promise<void> {
    await apiRequest(`/admin/plots/${id}/`, { method: 'DELETE' });
  },

  async getUsers(): Promise<AdminUser[]> {
    const res = await apiRequest<AdminUser[] | PaginatedResponse<AdminUser>>(
      '/admin/users/'
    );
    return unwrapList(res);
  },

  async createUser(payload: {
    username: string;
    email: string;
    password?: string;
    phone?: string;
    first_name?: string;
    last_name?: string;
    role: UserRole;
  }): Promise<AdminUser> {
    return apiRequest<AdminUser>('/admin/users/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateUser(
    id: number,
    payload: Partial<AdminUser>
  ): Promise<AdminUser> {
    return apiRequest<AdminUser>(`/admin/users/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async getPayments(): Promise<Payment[]> {
    const res = await apiRequest<Payment[] | PaginatedResponse<Payment>>(
      '/admin/payments/'
    );
    return unwrapList(res);
  },

  async updatePaymentStatus(
    id: number,
    status: Payment['status']
  ): Promise<Payment> {
    return apiRequest<Payment>(`/admin/payments/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async getOwnerships(): Promise<Ownership[]> {
    const res = await apiRequest<Ownership[] | PaginatedResponse<Ownership>>(
      '/admin/ownership/'
    );
    return unwrapList(res);
  },

  async updateOwnershipStatus(
    id: number,
    status: Ownership['status']
  ): Promise<Ownership> {
    return apiRequest<Ownership>(`/admin/ownership/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async getDocuments(): Promise<DocumentItem[]> {
    const res = await apiRequest<
      DocumentItem[] | PaginatedResponse<DocumentItem>
    >('/admin/documents/');
    return unwrapList(res);
  },

  async uploadDocument(formData: FormData): Promise<DocumentItem> {
    return apiRequest<DocumentItem>('/admin/documents/', {
      method: 'POST',
      body: formData,
    });
  },

  async getNotifications(): Promise<NotificationItem[]> {
    const res = await apiRequest<
      NotificationItem[] | PaginatedResponse<NotificationItem>
    >('/admin/notifications/');
    return unwrapList(res);
  },

  async sendNotification(payload: {
    user: number;
    title: string;
    message: string;
  }): Promise<NotificationItem> {
    return apiRequest<NotificationItem>('/admin/notifications/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getBookings(): Promise<Booking[]> {
    const res = await apiRequest<Booking[] | PaginatedResponse<Booking>>(
      '/admin/bookings/'
    );
    return unwrapList(res);
  },

  async approveBooking(id: number): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${id}/approve/`, {
      method: 'POST',
    });
  },

  async approveBookingPayment(id: number): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${id}/approve_payment/`, {
      method: 'POST',
    });
  },

  async rejectBookingPayment(id: number): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${id}/reject_payment/`, {
      method: 'POST',
    });
  },

  async cancelBooking(id: number): Promise<Booking> {
    return apiRequest<Booking>(`/admin/bookings/${id}/cancel/`, {
      method: 'POST',
    });
  },

  async saveLandVerificationDocs(
    projectId: number,
    docs: LandVerificationDoc[]
  ): Promise<void> {
    const existing = await adminService.getAllLandVerificationDocs();
    existing[String(projectId)] = docs;
    await AsyncStorage.setItem(LAND_DOCS_STORAGE_KEY, JSON.stringify(existing));
  },

  async getAllLandVerificationDocs(): Promise<
    Record<string, LandVerificationDoc[]>
  > {
    const raw = await AsyncStorage.getItem(LAND_DOCS_STORAGE_KEY);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, LandVerificationDoc[]>;
    } catch {
      return {};
    }
  },
};

