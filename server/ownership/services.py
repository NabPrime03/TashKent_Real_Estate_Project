from django.db.models import Sum
from rest_framework.exceptions import ValidationError
from properties.models import Plot
from .models import Ownership


def sync_ownership_for_payment(payment):
    """Create or update the single active Ownership linked to a paid booking/payment."""
    booking = payment.booking
    if payment.status != 'paid':
        raise ValidationError('Ownership can only be updated after payment is paid.')
    if booking.status not in ('paid', 'confirmed'):
        raise ValidationError('Booking must be paid or confirmed before granting ownership.')

    plot = Plot.objects.select_for_update().get(pk=booking.plot_id)
    existing_units = (
        Ownership.objects.filter(plot=plot, status='active')
        .exclude(booking=booking)
        .aggregate(total=Sum('fraction_units'))['total']
        or 0
    )
    if existing_units + booking.fraction_units > plot.total_fraction_units:
        raise ValidationError('Confirmed ownership shares exceed total plot units.')

    ownership, _ = Ownership.objects.update_or_create(
        booking=booking,
        defaults={
            'payment': payment,
            'user': booking.user,
            'plot': plot,
            'fraction_units': booking.fraction_units,
            'purchase_price': booking.quoted_amount,
            'status': 'active',
        },
    )
    return ownership


def cancel_ownership_for_booking(booking):
    """Mark any linked active Ownership as cancelled when a booking/payment is cancelled/refunded."""
    Ownership.objects.filter(booking=booking, status='active').update(status='cancelled')
