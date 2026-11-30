import {
  DealerVerificationResponse,
  VerificationSubmitResponse,
} from '@/types';
import { apiRequest } from './api';

export const verificationService = {
  getDealerStatus(): Promise<DealerVerificationResponse> {
    return apiRequest<DealerVerificationResponse>('/verification/dealer/');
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
