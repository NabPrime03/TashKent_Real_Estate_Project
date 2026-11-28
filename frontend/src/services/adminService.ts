import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AdminDashboardStats,
  AdminUser,
  Booking,
  DocumentItem,
  LandVerificationDoc,
  Layout,
  NotificationItem,
  Ownership,
  Payment,
  Plot,
  Project,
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
  status?: 'draft' | 'active' | 'closed';
}

export interface CreateLayoutPayload {
  project: number;
  name: string;
  description?: string;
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
}

export const adminService = {
  async getDashboard(): Promise<AdminDashboardStats> {
    return apiRequest<AdminDashboardStats>('/admin/dashboard/');
  },

  async createProject(payload: CreateProjectPayload): Promise<Project> {
    return apiRequest<Project>('/admin/projects/', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async createLayout(payload: CreateLayoutPayload): Promise<Layout> {
    return apiRequest<Layout>('/admin/layouts/', {
      method: 'POST',
      body: JSON.stringify(payload),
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
    return apiRequest<Layout>(`/admin/layouts/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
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

