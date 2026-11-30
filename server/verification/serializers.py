from rest_framework import serializers
from .models import DealerProfile, VerificationRecord
from .verifiers import VERIFIERS


class DealerProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = DealerProfile
        fields = [
            'address',
            'pan_masked',
            'aadhaar_last4',
            'kyc_consent_at',
            'bank_holder',
            'bank_name',
            'bank_account_last4',
            'bank_ifsc',
            'nominee_name',
            'nominee_relationship',
            'nominee_phone',
            'updated_at',
        ]


class VerificationRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = VerificationRecord
        fields = [
            'id',
            'subject_type',
            'doc_type',
            'masked_value',
            'status',
            'provider_ref',
            'note',
            'verified_at',
            'updated_at',
        ]


class VerificationSubmitSerializer(serializers.Serializer):
    subject_type = serializers.ChoiceField(choices=['dealer', 'investor', 'land'], default='dealer')
    doc_type = serializers.ChoiceField(choices=list(VERIFIERS.keys()))
    payload = serializers.DictField(default=dict)
    skip = serializers.BooleanField(default=False)


class OtpSendSerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=25)
    purpose = serializers.ChoiceField(
        choices=['register', 'login_2fa', 'phone_verify'],
        default='register',
    )


class OtpVerifySerializer(serializers.Serializer):
    phone = serializers.CharField(max_length=25)
    otp = serializers.RegexField(regex=r'^\d{6}$', error_messages={'invalid': 'Enter a 6-digit OTP.'})
    purpose = serializers.ChoiceField(
        choices=['register', 'login_2fa', 'phone_verify'],
        default='register',
    )
