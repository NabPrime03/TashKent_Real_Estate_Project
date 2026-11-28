import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Booking,
  DocumentItem,
  NotificationItem,
  Ownership,
  Payment,
  PaymentMode,
} from '@/types';
import { apiRequest, PaginatedResponse, unwrapList } from './api';

const AGREEMENTS_STORAGE_KEY = 'tashkent_local_agreements';

export interface LocalAgreementRecord {
  bookingId: number;
  plotId: number;
  acceptedAt: string;
  lockYears: number;
  paymentMode: PaymentMode;
  emiMonths?: number;
  monthlyEmi?: number;
}

export const bookingService = {
  async createBooking(plotId: number, fractionUnits: number): Promise<Booking> {
    return apiRequest<Booking>('/bookings/', {
      method: 'POST',
      body: JSON.stringify({
        plot: plotId,
        fraction_units: fractionUnits,
      }),
    });
  },

  async getMyBookings(): Promise<Booking[]> {
    const res = await apiRequest<Booking[] | PaginatedResponse<Booking>>(
      '/bookings/'
    );
    return unwrapList(res);
  },

  async createPayment(bookingId: number): Promise<Payment> {
    return apiRequest<Payment>('/payments/', {
      method: 'POST',
      body: JSON.stringify({ booking: bookingId }),
    });
  },

  async confirmDemoPayment(paymentId: number): Promise<Payment> {
    return apiRequest<Payment>(`/payments/${paymentId}/demo_confirm/`, {
      method: 'POST',
    });
  },

  async getMyPayments(): Promise<Payment[]> {
    const res = await apiRequest<Payment[] | PaginatedResponse<Payment>>(
      '/payments/'
    );
    return unwrapList(res);
  },

  async getMyOwnerships(): Promise<Ownership[]> {
    const res = await apiRequest<Ownership[] | PaginatedResponse<Ownership>>(
      '/ownership/my/'
    );
    return unwrapList(res);
  },

  async getMyDocuments(): Promise<DocumentItem[]> {
    const res = await apiRequest<
      DocumentItem[] | PaginatedResponse<DocumentItem>
    >('/documents/');
    return unwrapList(res);
  },

  async getMyNotifications(): Promise<NotificationItem[]> {
    const res = await apiRequest<
      NotificationItem[] | PaginatedResponse<NotificationItem>
    >('/notifications/');
    return unwrapList(res);
  },

  async markNotificationRead(id: number): Promise<NotificationItem> {
    return apiRequest<NotificationItem>(`/notifications/${id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ is_read: true }),
    });
  },

  async saveLocalAgreement(record: LocalAgreementRecord): Promise<void> {
    const list = await bookingService.getLocalAgreements();
    const filtered = list.filter((item) => item.bookingId !== record.bookingId);
    filtered.unshift(record);
    await AsyncStorage.setItem(
      AGREEMENTS_STORAGE_KEY,
      JSON.stringify(filtered)
    );
  },

  async getLocalAgreements(): Promise<LocalAgreementRecord[]> {
    const raw = await AsyncStorage.getItem(AGREEMENTS_STORAGE_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw) as LocalAgreementRecord[];
    } catch {
      return [];
    }
  },
};

