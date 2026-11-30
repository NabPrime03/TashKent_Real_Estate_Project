from django.db import models


class DealerProfile(models.Model):
    user = models.OneToOneField('users.User', on_delete=models.CASCADE, related_name='dealer_profile')
    address = models.TextField(blank=True, default='')
    pan_masked = models.CharField(max_length=20, blank=True, default='')
    aadhaar_last4 = models.CharField(max_length=4, blank=True, default='')
    kyc_consent_at = models.DateTimeField(null=True, blank=True)
    bank_holder = models.CharField(max_length=150, blank=True, default='')
    bank_name = models.CharField(max_length=120, blank=True, default='')
    bank_account_last4 = models.CharField(max_length=4, blank=True, default='')
    bank_ifsc = models.CharField(max_length=20, blank=True, default='')
    nominee_name = models.CharField(max_length=150, blank=True, default='')
    nominee_relationship = models.CharField(max_length=60, blank=True, default='')
    nominee_phone = models.CharField(max_length=20, blank=True, default='')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'dealer_profiles'


class VerificationRecord(models.Model):
    SUBJECT_TYPES = [('dealer', 'Dealer'), ('investor', 'Investor'), ('land', 'Land')]
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('verified', 'Verified'),
        ('failed', 'Failed'),
        ('skipped_unintegrated', 'Skipped (Coming Soon)'),
    ]

    user = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='verification_records')
    subject_type = models.CharField(max_length=20, choices=SUBJECT_TYPES, default='dealer')
    doc_type = models.CharField(max_length=40)
    masked_value = models.CharField(max_length=255, blank=True, default='')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='pending')
    provider_ref = models.CharField(max_length=120, blank=True, default='')
    note = models.TextField(blank=True, default='')
    verified_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'verification_records'
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'subject_type', 'doc_type'],
                name='uq_verification_user_subject_doc',
            )
        ]


class OtpVerification(models.Model):
    PURPOSE_CHOICES = [
        ('register', 'Register'),
        ('login_2fa', 'Login 2FA'),
        ('phone_verify', 'Phone Verify'),
    ]

    phone = models.CharField(max_length=20, db_index=True)
    purpose = models.CharField(max_length=20, choices=PURPOSE_CHOICES, default='register')
    otp_hash = models.CharField(max_length=128)
    attempts = models.PositiveIntegerField(default=0)
    max_attempts = models.PositiveIntegerField(default=5)
    is_used = models.BooleanField(default=False)
    expires_at = models.DateTimeField()
    verified_at = models.DateTimeField(null=True, blank=True)
    provider_message_id = models.CharField(max_length=120, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'otp_verifications'
        indexes = [
            models.Index(fields=['phone', 'purpose', '-created_at']),
        ]
