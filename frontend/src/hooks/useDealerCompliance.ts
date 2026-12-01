import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { DealerProfile } from '@/types';
import { verificationService } from '@/services/verificationService';
import { showAlert } from '@/utils/alert';

export function computeMissingDealerFields(
  user: { email?: string; phone?: string } | null | undefined,
  profile: DealerProfile | null | undefined
): string[] {
  const missing: string[] = [];
  if (!user?.email?.trim() || !user?.phone?.trim()) {
    missing.push('Contact Information (Email & Phone)');
  }
  if (!profile?.address?.trim()) {
    missing.push('Registered Address');
  }
  if (!profile?.pan_masked?.trim()) {
    missing.push('PAN Card');
  }
  if (!profile?.aadhaar_last4?.trim()) {
    missing.push('Aadhaar e-KYC');
  }
  if (
    !profile?.bank_holder?.trim() ||
    !profile?.bank_name?.trim() ||
    !profile?.bank_account_last4?.trim() ||
    !profile?.bank_ifsc?.trim()
  ) {
    missing.push('Bank Account');
  }
  if (!profile?.nominee_name?.trim() || !profile?.nominee_relationship?.trim()) {
    missing.push('Nominee Details');
  }
  return missing;
}

export function useDealerCompliance() {
  const { user } = useAuth();
  const [loadingCompliance, setLoadingCompliance] = useState(true);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  const refreshCompliance = useCallback(async () => {
    try {
      const res = await verificationService.getDealerStatus();
      const missing =
        Array.isArray(res.missing_fields)
          ? res.missing_fields
          : computeMissingDealerFields(user, res.profile);
      setMissingFields(missing);
    } catch {
      setMissingFields(computeMissingDealerFields(user, null));
    } finally {
      setLoadingCompliance(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      refreshCompliance();
    }, [refreshCompliance])
  );

  const isComplete = !loadingCompliance && missingFields.length === 0;

  const guardAction = useCallback(
    (actionLabel = 'perform this action'): boolean => {
      if (loadingCompliance) {
        showAlert(
          'Checking Account Status',
          'Please wait a moment while we verify your Admin Account details.'
        );
        return false;
      }
      if (missingFields.length > 0) {
        showAlert(
          'Complete Admin Account Required',
          `Please fill in all required Admin Account details before you can ${actionLabel}.\n\nMissing:\n• ${missingFields.join(
            '\n• '
          )}`
        );
        router.push('/admin/account' as any);
        return false;
      }
      return true;
    },
    [loadingCompliance, missingFields]
  );

  return {
    loadingCompliance,
    missingFields,
    isComplete,
    refreshCompliance,
    guardAction,
  };
}
