from rest_framework import serializers
from .models import Project, Layout, Plot

class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model=Project
        fields='__all__'

class LayoutSerializer(serializers.ModelSerializer):
    class Meta:
        model=Layout
        fields='__all__'

class PlotSerializer(serializers.ModelSerializer):
    unit_price=serializers.ReadOnlyField()
    class Meta:
        model=Plot
        fields='__all__'
