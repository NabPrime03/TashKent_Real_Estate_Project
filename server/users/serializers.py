import logging
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from .models import User

logger = logging.getLogger(__name__)


class UserSerializer(serializers.ModelSerializer):
    date_of_birth = serializers.DateField(required=False, allow_null=True)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "phone",
            "alternate_phone",
            "date_of_birth",
            "apartment",
            "address",
            "city",
            "state",
            "pincode",
            "first_name",
            "last_name",
            "role",
        ]
        read_only_fields = ["id", "role"]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    email = serializers.EmailField(required=False, allow_blank=True, allow_null=True)

    class Meta:
        model = User
        fields = ["username", "email", "password", "phone", "first_name", "last_name"]

    def validate_email(self, value):
        cleaned = (value or "").strip()
        if not cleaned:
            return None
        if User.objects.filter(email=cleaned).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return cleaned

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        # Public registration is strictly buyer-only; admins are provisioned directly.
        validated_data["role"] = "customer"
        user = User.objects.create_user(**validated_data)
        logger.info(
            "Registered user id=%s username=%s role=%s",
            user.id,
            user.username,
            user.role,
        )
        return user
