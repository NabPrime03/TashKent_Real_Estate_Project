from rest_framework import serializers
from .models import Project, LandDocument, Layout, Plot, PlotTourPhoto, PlotTourSpot

class LandDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = LandDocument
        fields = ['id', 'project', 'doc_key', 'label', 'reference_number', 'file', 'uploaded_at']
        read_only_fields = ['id', 'project', 'uploaded_at']

class ProjectSerializer(serializers.ModelSerializer):
    land_documents = LandDocumentSerializer(many=True, read_only=True)
    class Meta:
        model=Project
        fields='__all__'

class LayoutSerializer(serializers.ModelSerializer):
    class Meta:
        model=Layout
        fields='__all__'

class PlotTourPhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlotTourPhoto
        fields = ['id', 'plot', 'label', 'image', 'is_360', 'sort_order', 'created_at']
        read_only_fields = ['id', 'plot', 'created_at']

class PlotTourSpotSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlotTourSpot
        fields = ['id', 'plot', 'photo', 'label', 'is_entry', 'links', 'sort_order']
        read_only_fields = ['id', 'plot']

class PlotSerializer(serializers.ModelSerializer):
    unit_price=serializers.ReadOnlyField()
    tour_photos = PlotTourPhotoSerializer(many=True, read_only=True)
    tour_spots = PlotTourSpotSerializer(many=True, read_only=True)
    class Meta:
        model=Plot
        fields='__all__'
