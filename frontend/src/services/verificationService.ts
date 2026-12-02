import {
  DealerVerificationResponse,
  VerificationRecord,
  VerificationSubmitResponse,
} from '@/types';
import { apiRequest } from './api';

export const verificationService = {
  getDealerStatus(): Promise<DealerVerificationResponse> {
    return apiRequest<DealerVerificationResponse>('/verification/dealer/');
  },

  getBuyerStatus(): Promise<{ records: VerificationRecord[] }> {
    return apiRequest<{ records: VerificationRecord[] }>('/verification/buyer/');
  },

  submit(
    subjectType: 'dealer' | 'investor' | 'land',
    docType: string,
    payload: Record<string, unknown>,
    skip = false
  ): Promise<VerificationSubmitResponse> {
    return apiRequest<VerificationSubmitResponse>('/verification/submit/', {
      method: 'POST',
      body: JSON.stringify({
        subject_type: subjectType,
        doc_type: docType,
        payload,
        skip,
      }),
    });
  },
};
