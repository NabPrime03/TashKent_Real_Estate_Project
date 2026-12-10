from decimal import Decimal
from django.db import models
class Project(models.Model):
    STATUS=[('draft','Draft'),('active','Active'),('closed','Closed')]
    name=models.CharField(max_length=200); description=models.TextField(blank=True); location=models.CharField(max_length=255,blank=True); zone=models.CharField(max_length=80,blank=True,default=''); road_width=models.CharField(max_length=60,blank=True,default=''); latitude=models.DecimalField(max_digits=9,decimal_places=6,null=True,blank=True); longitude=models.DecimalField(max_digits=9,decimal_places=6,null=True,blank=True); price_per_sqft=models.DecimalField(max_digits=12,decimal_places=2,null=True,blank=True); total_area_sqft=models.DecimalField(max_digits=14,decimal_places=2,null=True,blank=True); status=models.CharField(max_length=20,choices=STATUS,default='draft'); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: db_table='projects'
    def __str__(self): return self.name


class LandDocument(models.Model):
    DOC_KEYS = [
        ('ownership_record', 'Ownership Record / Title Deed'),
        ('ec', 'Encumbrance Certificate (EC)'),
        ('noc', 'No Objection Certificate (NOC)'),
    ]
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='land_documents')
    doc_key = models.CharField(max_length=40, choices=DOC_KEYS)
    label = models.CharField(max_length=160)
    reference_number = models.CharField(max_length=120, blank=True)
    file = models.FileField(upload_to='land_docs/')
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'land_documents'
        unique_together = ('project', 'doc_key')
        ordering = ['id']

    def __str__(self):
        return f'{self.project.name} - {self.doc_key}'


class LandDocumentAccessLog(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='doc_access_logs')
    user = models.ForeignKey('users.User', on_delete=models.CASCADE, related_name='doc_access_logs')
    full_name = models.CharField(max_length=200)
    phone = models.CharField(max_length=30)
    email = models.EmailField()
    city = models.CharField(max_length=120, blank=True, default='')
    purpose = models.CharField(max_length=255, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'land_document_access_logs'
        unique_together = ('project', 'user')
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.project.name} - {self.user.username}'
class Layout(models.Model):
    project=models.ForeignKey(Project,on_delete=models.CASCADE,related_name='layouts'); name=models.CharField(max_length=200); description=models.TextField(blank=True); layout_image=models.ImageField(upload_to='layouts/',blank=True)
    class Meta: db_table='layouts'
    def __str__(self): return f'{self.project.name} - {self.name}'
class Plot(models.Model):
    STATUS=[('available','Available'),('reserved','Reserved'),('sold','Sold'),('blocked','Blocked')]
    layout=models.ForeignKey(Layout,on_delete=models.CASCADE,related_name='plots'); plot_number=models.CharField(max_length=50); facing=models.CharField(max_length=60,blank=True,default=''); area_sqft=models.DecimalField(max_digits=12,decimal_places=2); available_area_sqft=models.DecimalField(max_digits=12,decimal_places=2,default=0); total_price=models.DecimalField(max_digits=14,decimal_places=2); available_price=models.DecimalField(max_digits=14,decimal_places=2,default=0); total_fraction_units=models.PositiveIntegerField(default=100); available_fraction_units=models.PositiveIntegerField(default=100); status=models.CharField(max_length=20,choices=STATUS,default='available'); latitude=models.DecimalField(max_digits=9,decimal_places=6,null=True,blank=True); longitude=models.DecimalField(max_digits=9,decimal_places=6,null=True,blank=True); image=models.ImageField(upload_to='plots/',blank=True); layout_polygon=models.JSONField(default=list,blank=True); layout_centroid=models.JSONField(default=list,blank=True)
    class Meta: db_table='plots'; unique_together=('layout','plot_number')
    def __str__(self): return self.plot_number
    @property
    def unit_price(self): return self.total_price / self.total_fraction_units if self.total_fraction_units else 0

    def sync_availability(self):
        if not self.total_fraction_units or self.status in ('sold', 'blocked'):
            self.available_area_sqft = Decimal('0.00')
            self.available_price = Decimal('0.00')
            return
        ratio = Decimal(self.available_fraction_units) / Decimal(self.total_fraction_units)
        self.available_area_sqft = (Decimal(str(self.area_sqft or 0)) * ratio).quantize(Decimal('0.01'))
        self.available_price = (Decimal(str(self.total_price or 0)) * ratio).quantize(Decimal('0.01'))

    def save(self, *args, **kwargs):
        self.sync_availability()
        update_fields = kwargs.get('update_fields')
        if update_fields is not None:
            fields_set = set(update_fields)
            if fields_set & {'area_sqft', 'total_price', 'total_fraction_units', 'available_fraction_units', 'status'}:
                fields_set.update({'available_area_sqft', 'available_price'})
                kwargs['update_fields'] = list(fields_set)
        super().save(*args, **kwargs)

class PlotTourPhoto(models.Model):
    plot = models.ForeignKey(Plot, on_delete=models.CASCADE, related_name='tour_photos')
    label = models.CharField(max_length=120, blank=True)
    image = models.ImageField(upload_to='plot_tours/')
    is_360 = models.BooleanField(default=True)
    sort_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'plot_tour_photos'
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f'{self.plot.plot_number} - {self.label or self.id}'

class PlotTourSpot(models.Model):
    plot = models.ForeignKey(Plot, on_delete=models.CASCADE, related_name='tour_spots')
    photo = models.ForeignKey(PlotTourPhoto, null=True, blank=True, on_delete=models.SET_NULL, related_name='spots')
    label = models.CharField(max_length=120)
    is_entry = models.BooleanField(default=False)
    links = models.JSONField(default=dict, blank=True)
    sort_order = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'plot_tour_spots'
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f'{self.plot.plot_number} - {self.label}'


class BuyerRequest(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('in_progress', 'In Progress'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]

    user = models.ForeignKey(
        'users.User', on_delete=models.CASCADE, related_name='buyer_requests'
    )
    project = models.ForeignKey(
        Project,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='buyer_requests',
    )
    plot = models.ForeignKey(
        Plot,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='buyer_requests',
    )
    request_type = models.CharField(max_length=40)
    request_label = models.CharField(max_length=120)
    selected_option = models.CharField(max_length=200, blank=True, default='')
    message = models.TextField(blank=True, default='')
    full_name = models.CharField(max_length=200)
    phone = models.CharField(max_length=30)
    email = models.EmailField()
    city = models.CharField(max_length=120, blank=True, default='')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    admin_reply = models.TextField(blank=True, default='')
    proposed_slot = models.CharField(max_length=120, blank=True, default='')
    attached_land_docs = models.ManyToManyField(
        LandDocument, blank=True, related_name='buyer_requests'
    )
    admin_attachment = models.FileField(
        upload_to='buyer_request_docs/', null=True, blank=True
    )
    metadata = models.JSONField(default=dict, blank=True)
    buyer_acknowledged = models.BooleanField(default=False)
    buyer_acknowledged_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'buyer_requests'
        ordering = ['-created_at']

    def __str__(self):
        target = self.project.name if self.project else 'General Request'
        return f'{self.user.username} - {self.request_label} ({target})'
