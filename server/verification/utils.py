from .models import DealerProfile


def get_missing_dealer_fields(user) -> list[str]:
    """Return human-readable list of required dealer profile fields not yet provided."""
    missing: list[str] = []
    if not user or not getattr(user, 'is_authenticated', False):
        return ['Authentication']

    if not (getattr(user, 'email', '') or '').strip() or not (getattr(user, 'phone', '') or '').strip():
        missing.append('Contact Information (Email & Phone)')

    profile, _ = DealerProfile.objects.get_or_create(user=user)
    if not (profile.address or '').strip():
        missing.append('Registered Address')
    if not (profile.pan_masked or '').strip():
        missing.append('PAN Card')
    if not (profile.aadhaar_last4 or '').strip():
        missing.append('Aadhaar e-KYC')
    if not (
        (profile.bank_holder or '').strip()
        and (profile.bank_name or '').strip()
        and (profile.bank_account_last4 or '').strip()
        and (profile.bank_ifsc or '').strip()
    ):
        missing.append('Bank Account')
    if not ((profile.nominee_name or '').strip() and (profile.nominee_relationship or '').strip()):
        missing.append('Nominee Details')

    return missing
