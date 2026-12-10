from django.db import transaction
from django.db.models.signals import post_delete
from django.dispatch import receiver

from .models import BuyerRequest, LandDocument, Layout, Plot, PlotTourPhoto


def _schedule_storage_delete(field_file):
    """Delete an orphaned storage object after the DB transaction commits."""
    if not field_file or not getattr(field_file, 'name', ''):
        return
    storage = field_file.storage
    name = field_file.name

    def _remove():
        try:
            storage.delete(name)
        except Exception:
            pass

    transaction.on_commit(_remove)


@receiver(post_delete, sender=Layout)
def delete_layout_image(sender, instance, **kwargs):
    _schedule_storage_delete(instance.layout_image)


@receiver(post_delete, sender=Plot)
def delete_plot_image(sender, instance, **kwargs):
    _schedule_storage_delete(instance.image)


@receiver(post_delete, sender=PlotTourPhoto)
def delete_plot_tour_photo(sender, instance, **kwargs):
    _schedule_storage_delete(instance.image)


@receiver(post_delete, sender=LandDocument)
def delete_land_document_file(sender, instance, **kwargs):
    _schedule_storage_delete(instance.file)


@receiver(post_delete, sender=BuyerRequest)
def delete_buyer_request_attachment(sender, instance, **kwargs):
    _schedule_storage_delete(instance.admin_attachment)
