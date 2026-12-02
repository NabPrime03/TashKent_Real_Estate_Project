import logging
import secrets
from datetime import timedelta
from django.contrib.auth.hashers import check_password, make_password
from django.core.signing import TimestampSigner
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from admin_api.permissions import IsAdminOrManager
from .models import DealerProfile, OtpVerification, VerificationRecord
from .utils import get_missing_dealer_fields
from .serializers import (
    DealerProfileSerializer,
    OtpSendSerializer,
    OtpVerifySerializer,
    VerificationRecordSerializer,
    VerificationSubmitSerializer,
)
from .verifiers import VERIFIERS
from .whatsapp import normalize_phone, send_whatsapp_otp

logger = logging.getLogger(__name__)


class DealerVerificationStatusView(APIView):
    permission_classes = [IsAdminOrManager]

    def get(self, request):
        profile, _ = DealerProfile.objects.get_or_create(user=request.user)
        records = VerificationRecord.objects.filter(
            user=request.user,
            subject_type='dealer',
        ).order_by('doc_type')
        missing = get_missing_dealer_fields(request.user)
        return Response({
            'profile': DealerProfileSerializer(profile).data,
            'records': VerificationRecordSerializer(records, many=True).data,
            'missing_fields': missing,
            'is_complete': len(missing) == 0,
        })


class BuyerVerificationStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        records = VerificationRecord.objects.filter(
            user=request.user,
            subject_type='investor',
        ).order_by('doc_type')
        return Response({
            'records': VerificationRecordSerializer(records, many=True).data,
        })


class VerificationSubmitView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'verification'

    def post(self, request):
        ser = VerificationSubmitSerializer(data=request.data)
        ser.is_valid(raise_exception=True)

        subject_type = ser.validated_data['subject_type']
        doc_type = ser.validated_data['doc_type']
        payload = ser.validated_data['payload']
        skip = ser.validated_data['skip']

        if subject_type in ('dealer', 'land') and request.user.role not in ('admin', 'manager'):
            return Response(
                {'detail': 'Admin access required for dealer/land verification.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        verifier = VERIFIERS[doc_type]
        outcome = verifier(payload, skip=skip)

        if subject_type == 'dealer' and outcome['profile_updates']:
            profile, _ = DealerProfile.objects.get_or_create(user=request.user)
            for field, val in outcome['profile_updates'].items():
                setattr(profile, field, val)
            profile.save()
        elif subject_type == 'investor' and outcome['profile_updates'].get('address'):
            request.user.address = outcome['profile_updates']['address']
            request.user.save(update_fields=['address'])

        record, _ = VerificationRecord.objects.update_or_create(
            user=request.user,
            subject_type=subject_type,
            doc_type=doc_type,
            defaults={
                'masked_value': outcome['masked_value'],
                'status': outcome['status'],
                'note': outcome['message'],
                'verified_at': outcome['verified_at'],
            },
        )
        logger.info(
            'Verification %s/%s user=%s status=%s',
            subject_type,
            doc_type,
            request.user.id,
            record.status,
        )

        return Response({
            'record': VerificationRecordSerializer(record).data,
            'integrated': outcome['integrated'],
            'message': outcome['message'],
        })


class OtpSendView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'otp_send'

    def post(self, request):
        ser = OtpSendSerializer(data=request.data)
        ser.is_valid(raise_exception=True)

        phone = normalize_phone(ser.validated_data['phone'])
        purpose = ser.validated_data['purpose']

        otp = f'{secrets.randbelow(900000) + 100000}'
        now = timezone.now()

        # Invalidate previous unused OTPs for this phone + purpose.
        OtpVerification.objects.filter(
            phone=phone,
            purpose=purpose,
            is_used=False,
        ).update(is_used=True)

        record = OtpVerification.objects.create(
            phone=phone,
            purpose=purpose,
            otp_hash=make_password(otp),
            expires_at=now + timedelta(minutes=5),
        )

        result = send_whatsapp_otp(phone, otp, purpose)
        if result['message_id']:
            record.provider_message_id = result['message_id']
            record.save(update_fields=['provider_message_id'])

        return Response({
            'phone': phone,
            'sent': result['sent'],
            'integrated': result['integrated'],
            'message': result['message'],
            'expires_in_seconds': 300,
        })


class OtpVerifyView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'otp_verify'

    def post(self, request):
        ser = OtpVerifySerializer(data=request.data)
        ser.is_valid(raise_exception=True)

        phone = normalize_phone(ser.validated_data['phone'])
        otp = ser.validated_data['otp']
        purpose = ser.validated_data['purpose']

        record = (
            OtpVerification.objects.filter(
                phone=phone,
                purpose=purpose,
                is_used=False,
            )
            .order_by('-created_at')
            .first()
        )
        if not record:
            return Response(
                {'detail': 'No active OTP found. Please request a new code.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        if record.expires_at < now:
            record.is_used = True
            record.save(update_fields=['is_used'])
            return Response(
                {'detail': 'OTP has expired. Please request a new code.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if record.attempts >= record.max_attempts:
            record.is_used = True
            record.save(update_fields=['is_used'])
            return Response(
                {'detail': 'Too many failed attempts. Please request a new code.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        if not check_password(otp, record.otp_hash):
            record.attempts += 1
            if record.attempts >= record.max_attempts:
                record.is_used = True
                record.save(update_fields=['attempts', 'is_used'])
            else:
                record.save(update_fields=['attempts'])
            return Response(
                {'detail': 'Invalid OTP code.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        record.is_used = True
        record.verified_at = now
        record.save(update_fields=['is_used', 'verified_at'])

        signer = TimestampSigner(salt=f'whatsapp-otp:{purpose}')
        token = signer.sign(phone)

        return Response({
            'verified': True,
            'phone': phone,
            'purpose': purpose,
            'verification_token': token,
        })
