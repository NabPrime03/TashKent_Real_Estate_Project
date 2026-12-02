import re
from django.utils import timezone
from rest_framework import serializers


def _result(masked_value, status='pending', integrated=True, message='', profile_updates=None):
    return {
        'masked_value': masked_value,
        'status': status,
        'integrated': integrated,
        'message': message,
        'profile_updates': profile_updates or {},
        'verified_at': timezone.now() if status == 'verified' else None,
    }


def verify_address(payload, skip=False):
    address = (payload.get('address') or '').strip()
    if len(address) < 5:
        raise serializers.ValidationError({'address': 'Please enter a complete office address.'})
    return _result(
        masked_value=address[:120],
        status='verified',
        integrated=True,
        message='Office address saved.',
        profile_updates={'address': address},
    )


def verify_pan(payload, skip=False):
    pan = (payload.get('pan_number') or '').strip().upper()
    if not re.match(r'^[A-Z]{5}[0-9]{4}[A-Z]$', pan):
        raise serializers.ValidationError({'pan_number': 'Enter a valid 10-character PAN (e.g. ABCDE1234F).'})
    masked = f'{pan[:5]}****{pan[-1]}'
    status = 'skipped_unintegrated' if skip else 'pending'
    return _result(
        masked_value=masked,
        status=status,
        integrated=False,
        message='Official PAN verification API not yet integrated — coming soon.',
        profile_updates={'pan_masked': masked},
    )


def verify_aadhaar(payload, skip=False):
    raw_full = re.sub(r'[\s-]+', '', str(payload.get('aadhaar_number') or '').strip())
    raw_last4 = (payload.get('aadhaar_last4') or '').strip()
    consent = bool(payload.get('consent'))

    if raw_full:
        if not re.match(r'^\d{12}$', raw_full):
            raise serializers.ValidationError({'aadhaar_number': 'Enter a valid 12-digit Aadhaar number.'})
        last4 = raw_full[-4:]
    elif re.match(r'^\d{4}$', raw_last4):
        last4 = raw_last4
    else:
        raise serializers.ValidationError({'aadhaar_number': 'Enter a valid 12-digit Aadhaar number.'})

    if not consent:
        raise serializers.ValidationError({'consent': 'Explicit e-KYC consent is required.'})
    masked = f'XXXX-XXXX-{last4}'
    status = 'skipped_unintegrated' if skip else 'pending'
    return _result(
        masked_value=masked,
        status=status,
        integrated=False,
        message='UIDAI e-KYC verification not yet integrated — coming soon.',
        profile_updates={'aadhaar_last4': last4, 'kyc_consent_at': timezone.now()},
    )


def verify_bank_account(payload, skip=False):
    holder = (payload.get('bank_holder') or '').strip()
    bank_name = (payload.get('bank_name') or '').strip()
    account = (payload.get('account_number') or '').strip()
    ifsc = (payload.get('bank_ifsc') or '').strip().upper()
    if not holder or not bank_name:
        raise serializers.ValidationError({'bank_name': 'Account holder name and bank name are required.'})
    if not re.match(r'^\d{6,20}$', account):
        raise serializers.ValidationError({'account_number': 'Enter a valid bank account number (6-20 digits).'})
    if not re.match(r'^[A-Z]{4}0[A-Z0-9]{6}$', ifsc):
        raise serializers.ValidationError({'bank_ifsc': 'Enter a valid 11-character IFSC code.'})
    last4 = account[-4:]
    masked = f'{bank_name} · ****{last4} · {ifsc}'
    status = 'skipped_unintegrated' if skip else 'pending'
    return _result(
        masked_value=masked,
        status=status,
        integrated=False,
        message='Bank penny-drop verification not yet integrated — coming soon.',
        profile_updates={
            'bank_holder': holder,
            'bank_name': bank_name,
            'bank_account_last4': last4,
            'bank_ifsc': ifsc,
        },
    )


def verify_nominee(payload, skip=False):
    name = (payload.get('nominee_name') or '').strip()
    rel = (payload.get('nominee_relationship') or '').strip()
    phone = (payload.get('nominee_phone') or '').strip()
    if not name or not rel:
        raise serializers.ValidationError({'nominee_name': 'Nominee name and relationship are required.'})
    masked = f'{name} ({rel})' + (f' · {phone}' if phone else '')
    return _result(
        masked_value=masked,
        status='verified',
        integrated=True,
        message='Nominee details saved.',
        profile_updates={
            'nominee_name': name,
            'nominee_relationship': rel,
            'nominee_phone': phone,
        },
    )


VERIFIERS = {
    'address': verify_address,
    'pan': verify_pan,
    'aadhaar': verify_aadhaar,
    'bank_account': verify_bank_account,
    'nominee': verify_nominee,
}
