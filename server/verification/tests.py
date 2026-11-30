import io
import json
import os
from datetime import timedelta
from unittest.mock import patch
from django.contrib.auth.hashers import make_password
from django.core.cache import cache
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from verification.models import OtpVerification
from verification.whatsapp import normalize_phone


class _FakeHttpResponse:
    def __init__(self, payload: dict):
        self._buf = io.BytesIO(json.dumps(payload).encode('utf-8'))

    def read(self):
        return self._buf.read()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


class WhatsAppOtpTests(APITestCase):
    def setUp(self):
        cache.clear()

    def test_phone_normalization(self):
        self.assertEqual(normalize_phone('9876543210'), '+919876543210')
        self.assertEqual(normalize_phone('919876543210'), '+919876543210')
        self.assertEqual(normalize_phone('+91 98765-43210'), '+919876543210')

    @patch.dict(os.environ, {'WHATSAPP_PHONE_NUMBER_ID': '', 'WHATSAPP_ACCESS_TOKEN': ''})
    def test_send_otp_when_unintegrated_never_leaks_code(self):
        res = self.client.post('/api/verification/otp/send/', {
            'phone': '9876543210',
            'purpose': 'register',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data['sent'])
        self.assertFalse(res.data['integrated'])
        self.assertNotIn('otp', res.data)
        record = OtpVerification.objects.get(phone='+919876543210', purpose='register')
        self.assertNotEqual(len(record.otp_hash), 6)  # Stored hashed, never plain 6 digits

    @patch('verification.whatsapp.urllib.request.urlopen')
    @patch.dict(os.environ, {
        'WHATSAPP_PHONE_NUMBER_ID': '123456789',
        'WHATSAPP_ACCESS_TOKEN': 'test_meta_token',
    })
    def test_send_and_verify_otp_with_mock_meta_api(self, mock_urlopen):
        mock_urlopen.return_value = _FakeHttpResponse({'messages': [{'id': 'wamid.TEST123'}]})

        send_res = self.client.post('/api/verification/otp/send/', {
            'phone': '+919876543210',
            'purpose': 'register',
        }, format='json')
        self.assertEqual(send_res.status_code, status.HTTP_200_OK)
        self.assertTrue(send_res.data['sent'])
        self.assertTrue(send_res.data['integrated'])

        # Extract the OTP sent in the mocked Meta Graph API request payload
        req_obj = mock_urlopen.call_args[0][0]
        sent_payload = json.loads(req_obj.data.decode('utf-8'))
        self.assertEqual(sent_payload['recipient_type'], 'individual')
        self.assertEqual(sent_payload['template']['name'], 'otp_verification')
        self.assertEqual(sent_payload['template']['language']['code'], 'en')
        sent_otp = sent_payload['template']['components'][0]['parameters'][0]['text']
        self.assertRegex(sent_otp, r'^\d{6}$')

        # Wrong OTP increments attempts
        bad_res = self.client.post('/api/verification/otp/verify/', {
            'phone': '+919876543210',
            'otp': '000000' if sent_otp != '000000' else '111111',
            'purpose': 'register',
        }, format='json')
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid OTP succeeds and returns signed verification_token
        ok_res = self.client.post('/api/verification/otp/verify/', {
            'phone': '+919876543210',
            'otp': sent_otp,
            'purpose': 'register',
        }, format='json')
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.assertTrue(ok_res.data['verified'])
        self.assertIn('verification_token', ok_res.data)

        # Reusing same OTP is rejected
        reuse_res = self.client.post('/api/verification/otp/verify/', {
            'phone': '+919876543210',
            'otp': sent_otp,
            'purpose': 'register',
        }, format='json')
        self.assertEqual(reuse_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_expired_otp_is_rejected(self):
        OtpVerification.objects.create(
            phone='+919876543211',
            purpose='register',
            otp_hash=make_password('654321'),
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        res = self.client.post('/api/verification/otp/verify/', {
            'phone': '+919876543211',
            'otp': '654321',
            'purpose': 'register',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
