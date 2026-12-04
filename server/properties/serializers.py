from rest_framework import serializers
from .models import Project, LandDocument, Layout, Plot, PlotTourPhoto, PlotTourSpot, BuyerRequest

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


def serialize_buyer_request_docs(obj, request=None):
    """Return a unified list of LandDocument links and direct admin file uploads."""
    docs = []
    for ld in obj.attached_land_docs.all():
        raw_url = ld.file.url if ld.file else ''
        file_url = request.build_absolute_uri(raw_url) if (request and raw_url) else raw_url
        docs.append({
            'id': f'land-{ld.id}',
            'land_doc_id': ld.id,
            'title': ld.label,
            'doc_type': ld.doc_key,
            'file_url': file_url,
            'source': 'land_doc',
        })
    if obj.admin_attachment:
        raw_url = obj.admin_attachment.url
        file_url = request.build_absolute_uri(raw_url) if request else raw_url
        filename = obj.admin_attachment.name.split('/')[-1]
        docs.append({
            'id': f'upload-{obj.id}',
            'land_doc_id': None,
            'title': filename,
            'doc_type': 'Attachment',
            'file_url': file_url,
            'source': 'admin_upload',
        })
    return docs


class BuyerRequestSerializer(serializers.ModelSerializer):
    project_name = serializers.CharField(source='project.name', read_only=True, default='')
    plot_number = serializers.CharField(source='plot.plot_number', read_only=True, default='')
    username = serializers.CharField(source='user.username', read_only=True)
    attached_docs = serializers.SerializerMethodField()

    class Meta:
        model = BuyerRequest
        fields = [
            'id',
            'user',
            'username',
            'project',
            'project_name',
            'plot',
            'plot_number',
            'request_type',
            'request_label',
            'selected_option',
            'message',
            'metadata',
            'full_name',
            'phone',
            'email',
            'city',
            'status',
            'admin_reply',
            'proposed_slot',
            'attached_docs',
            'buyer_acknowledged',
            'buyer_acknowledged_at',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'user',
            'full_name',
            'phone',
            'email',
            'city',
            'status',
            'admin_reply',
            'proposed_slot',
            'attached_docs',
            'buyer_acknowledged',
            'buyer_acknowledged_at',
            'created_at',
            'updated_at',
        ]

    def get_attached_docs(self, obj):
        return serialize_buyer_request_docs(obj, self.context.get('request'))
