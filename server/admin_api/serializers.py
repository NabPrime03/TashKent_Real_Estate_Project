from rest_framework import serializers
from users.models import User
from properties.models import Project, LandDocumentAccessLog, Layout, Plot
from properties.serializers import LandDocumentSerializer, PlotTourPhotoSerializer, PlotTourSpotSerializer
from bookings.models import Booking
from payments.models import Payment
from ownership.models import Ownership
from documents.models import Document
from notifications.models import Notification

class AdminUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, min_length=8)
    class Meta:
        model = User
        fields = ['id','username','email','password','phone','first_name','last_name','role','is_active','date_joined','last_login']
        read_only_fields = ['id','date_joined','last_login']

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        user = User(**validated_data)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        instance = super().update(instance, validated_data)
        if password:
            instance.set_password(password)
            instance.save(update_fields=['password'])
        return instance

class AdminProjectSerializer(serializers.ModelSerializer):
    land_documents = LandDocumentSerializer(many=True, read_only=True)
    class Meta:
        model = Project
        fields = '__all__'
        read_only_fields = ['created_at']

class AdminLayoutSerializer(serializers.ModelSerializer):
    class Meta:
        model = Layout
        fields = '__all__'

class AdminPlotSerializer(serializers.ModelSerializer):
    tour_photos = PlotTourPhotoSerializer(many=True, read_only=True)
    tour_spots = PlotTourSpotSerializer(many=True, read_only=True)
    class Meta:
        model = Plot
        fields = '__all__'
        read_only_fields = ['available_fraction_units']

class AdminBookingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Booking
        fields = '__all__'
        read_only_fields = ['created_at','updated_at','quoted_amount','user']

class AdminPaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = '__all__'
        read_only_fields = ['created_at','updated_at','amount','user','provider_order_id','provider_payment_id']

class AdminOwnershipSerializer(serializers.ModelSerializer):
    class Meta:
        model = Ownership
        fields = '__all__'
        read_only_fields = ['purchased_at']

class AdminDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Document
        fields = '__all__'
        read_only_fields = ['created_at']

class AdminNotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = '__all__'
        read_only_fields = ['created_at']


class AdminDocAccessLogSerializer(serializers.ModelSerializer):
    project_name = serializers.CharField(source='project.name', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    user_joined_at = serializers.DateTimeField(source='user.date_joined', read_only=True)
    is_existing_buyer = serializers.BooleanField(read_only=True)

    class Meta:
        model = LandDocumentAccessLog
        fields = [
            'id',
            'project',
            'project_name',
            'user',
            'username',
            'full_name',
            'phone',
            'email',
            'city',
            'purpose',
            'is_existing_buyer',
            'user_joined_at',
            'created_at',
        ]
