import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Booking,
  DocumentItem,
  NotificationItem,
  Ownership,
  Payment,
  PaymentMode,
  PaymentWithGateway,
  SavedPaymentMethod,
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

  async createPayment(
    bookingId: number,
    options?: {
      payment_method?: string;
      payment_mode?: PaymentMode;
      emi_months?: number;
      autopay_enabled?: boolean;
      saved_method_id?: number;
      reference_number?: string;
      save_method?: boolean;
      saved_method?: {
        method_type: 'upi' | 'card' | 'netbanking' | 'bank';
        title: string;
        badge: string;
        label: string;
        expiry?: string;
        bank_name?: string;
      };
    }
  ): Promise<PaymentWithGateway> {
    return apiRequest<PaymentWithGateway>('/payments/', {
      method: 'POST',
      body: JSON.stringify({
        booking: bookingId,
        ...(options || {}),
      }),
    });
  },

  async getPaymentGatewayConfig(): Promise<{
    provider: string;
    enabled: boolean;
    key_id: string;
  }> {
    return apiRequest('/payments/gateway-config/');
  },

  async verifyPayment(
    paymentId: number,
    details: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }
  ): Promise<Payment> {
    return apiRequest<Payment>(`/payments/${paymentId}/verify/`, {
      method: 'POST',
      body: JSON.stringify(details),
    });
  },

  async checkPaymentStatus(paymentId: number): Promise<Payment> {
    return apiRequest<Payment>(`/payments/${paymentId}/check_status/`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async getSavedPaymentMethods(): Promise<SavedPaymentMethod[]> {
    const res = await apiRequest<
      SavedPaymentMethod[] | PaginatedResponse<SavedPaymentMethod>
    >('/payments/saved-methods/');
    return unwrapList(res);
  },

  async deleteSavedPaymentMethod(id: number): Promise<void> {
    await apiRequest(`/payments/saved-methods/${id}/`, {
      method: 'DELETE',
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

  /**
   * Reconciles locally cached agreement/payment metadata with live backend bookings
   * so stale localStorage entries never override authoritative server state.
   */
  async syncLocalAgreementsWithBackend(
    bookings: Booking[]
  ): Promise<LocalAgreementRecord[]> {
    const existingList = await bookingService.getLocalAgreements().catch(() => []);
    const existingById = new Map<number, LocalAgreementRecord>();
    existingList.forEach((rec) => existingById.set(rec.bookingId, rec));

    const reconciled: LocalAgreementRecord[] = bookings.map((b) => {
      const prev = existingById.get(b.id);
      const backendMode: PaymentMode = b.emi_plan
        ? 'emi'
        : b.payment_mode || 'full';
      const backendMonths =
        b.emi_plan?.total_months ?? b.emi_months ?? undefined;
      const backendMonthlyEmi = b.emi_plan?.monthly_amount
        ? Number(b.emi_plan.monthly_amount)
        : backendMode === 'emi'
          ? prev?.monthlyEmi
          : undefined;

      return {
        bookingId: b.id,
        plotId: b.plot,
        acceptedAt: b.agreement_accepted_at || prev?.acceptedAt || b.created_at,
        lockYears: prev?.lockYears ?? 3,
        paymentMode: backendMode,
        emiMonths: backendMode === 'emi' ? backendMonths : undefined,
        monthlyEmi: backendMonthlyEmi,
      };
    });

    await AsyncStorage.setItem(
      AGREEMENTS_STORAGE_KEY,
      JSON.stringify(reconciled)
    );
    return reconciled;
  },
};

