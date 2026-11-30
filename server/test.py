"""
Interactive WhatsApp OTP test runner.

Usage:
  ./venv/bin/python test.py                  # Interactive: enter phone -> send OTP -> enter OTP -> verify
  ./venv/bin/python test.py --phone +91...   # Non-prompt phone input -> send OTP -> enter OTP -> verify
  ./venv/bin/python test.py --unit           # Run automated Django unit/API tests
"""
import argparse
import os
import secrets
import sys
from datetime import timedelta

import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()


def run_automated_tests():
    from django.core.management import call_command

    call_command('test', 'verification', verbosity=2)


def run_interactive_otp(raw_phone: str | None = None):
    from django.contrib.auth.hashers import check_password, make_password
    from django.utils import timezone
    from rest_framework.exceptions import ValidationError
    from verification.models import OtpVerification
    from verification.whatsapp import normalize_phone, send_whatsapp_otp

    if not raw_phone:
        raw_phone = input('Enter WhatsApp phone number (e.g. +919876543210): ').strip()

    try:
        phone = normalize_phone(raw_phone)
    except ValidationError as exc:
        print(f'Invalid phone number: {exc.detail}')
        sys.exit(1)

    otp = f'{secrets.randbelow(900000) + 100000}'
    now = timezone.now()
    OtpVerification.objects.filter(
        phone=phone,
        purpose='phone_verify',
        is_used=False,
    ).update(is_used=True)

    record = OtpVerification.objects.create(
        phone=phone,
        purpose='phone_verify',
        otp_hash=make_password(otp),
        expires_at=now + timedelta(minutes=5),
    )

    print(f'Sending WhatsApp OTP to {phone}...')
    result = send_whatsapp_otp(phone, otp, purpose='phone_verify')
    if result['message_id']:
        record.provider_message_id = result['message_id']
        record.save(update_fields=['provider_message_id'])

    print('[Send Result]', result['message'])
    if not result['integrated']:
        print('Note: Set WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN in server/.env to deliver real WhatsApp messages.')
        return

    while record.attempts < record.max_attempts:
        entered = input('Enter the 6-digit OTP received on WhatsApp: ').strip()
        if timezone.now() > record.expires_at:
            record.is_used = True
            record.save(update_fields=['is_used'])
            print('FAILED: OTP expired.')
            sys.exit(1)

        if check_password(entered, record.otp_hash):
            record.is_used = True
            record.verified_at = timezone.now()
            record.save(update_fields=['is_used', 'verified_at'])
            print(f'SUCCESS: WhatsApp OTP verified for {phone}!')
            return

        record.attempts += 1
        remaining = record.max_attempts - record.attempts
        if remaining <= 0:
            record.is_used = True
            record.save(update_fields=['attempts', 'is_used'])
            print('FAILED: Too many invalid attempts.')
            sys.exit(1)
        record.save(update_fields=['attempts'])
        print(f'Incorrect OTP. {remaining} attempt(s) left.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--phone', help='Phone number (e.g. +919876543210)')
    parser.add_argument('--unit', action='store_true', help='Run automated unit tests')
    args = parser.parse_args()

    if args.unit:
        run_automated_tests()
    else:
        run_interactive_otp(args.phone)
