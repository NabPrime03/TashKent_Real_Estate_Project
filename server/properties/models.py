from django.db import models
class Project(models.Model):
    STATUS=[('draft','Draft'),('active','Active'),('closed','Closed')]
    name=models.CharField(max_length=200); description=models.TextField(blank=True); location=models.CharField(max_length=255,blank=True); latitude=models.DecimalField(max_digits=9,decimal_places=6,null=True,blank=True); longitude=models.DecimalField(max_digits=9,decimal_places=6,null=True,blank=True); status=models.CharField(max_length=20,choices=STATUS,default='draft'); created_at=models.DateTimeField(auto_now_add=True)
    class Meta: db_table='projects'
    def __str__(self): return self.name
class Layout(models.Model):
    project=models.ForeignKey(Project,on_delete=models.CASCADE,related_name='layouts'); name=models.CharField(max_length=200); description=models.TextField(blank=True); layout_image=models.ImageField(upload_to='layouts/',blank=True)
    class Meta: db_table='layouts'
    def __str__(self): return f'{self.project.name} - {self.name}'
class Plot(models.Model):
    STATUS=[('available','Available'),('reserved','Reserved'),('sold','Sold'),('blocked','Blocked')]
    layout=models.ForeignKey(Layout,on_delete=models.CASCADE,related_name='plots'); plot_number=models.CharField(max_length=50); area_sqft=models.DecimalField(max_digits=12,decimal_places=2); total_price=models.DecimalField(max_digits=14,decimal_places=2); total_fraction_units=models.PositiveIntegerField(default=100); available_fraction_units=models.PositiveIntegerField(default=100); status=models.CharField(max_length=20,choices=STATUS,default='available'); latitude=models.DecimalField(max_digits=9,decimal_places=6,null=True,blank=True); longitude=models.DecimalField(max_digits=9,decimal_places=6,null=True,blank=True); image=models.ImageField(upload_to='plots/',blank=True)
    class Meta: db_table='plots'; unique_together=('layout','plot_number')
    def __str__(self): return self.plot_number
    @property
    def unit_price(self): return self.total_price / self.total_fraction_units if self.total_fraction_units else 0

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
