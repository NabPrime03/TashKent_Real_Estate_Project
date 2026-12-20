from datetime import timedelta
from django.utils import timezone
from notifications.models import Notification
from notifications.utils import notify_admins, notify_user
from .models import Booking


def check_booking_locks(*, notice_days=7):
    """Send idempotent notifications when paid/confirmed booking lock-in periods are ending."""
    today = timezone.localdate()
    cutoff = today + timedelta(days=notice_days)

    bookings = Booking.objects.select_related('user', 'plot').filter(
        status__in=('paid', 'confirmed'),
        lock_end_date__isnull=False,
        lock_end_date__lte=cutoff,
    )

    sent = 0
    for b in bookings:
        already_notified = Notification.objects.filter(
            user=b.user,
            target_type='booking',
            target_id=b.id,
            title__startswith='Lock-in Period',
        ).exists()
        if already_notified:
            continue

        ref = b.booking_ref or f'BK-{b.id}'
        if b.lock_end_date <= today:
            title = f'Lock-in Period Ended ({ref})'
            msg = f'The 3-year lock-in period for Plot #{b.plot.plot_number} ended on {b.lock_end_date.isoformat()}.'
        else:
            title = f'Lock-in Period Ending Soon ({ref})'
            msg = f'The 3-year lock-in period for Plot #{b.plot.plot_number} ends on {b.lock_end_date.isoformat()}.'

        notify_user(
            b.user,
            category='booking',
            target_page='bookings',
            target_type='booking',
            target_id=b.id,
            title=title,
            message=msg,
        )
        notify_admins(
            category='booking',
            target_page='bookings',
            target_type='booking',
            target_id=b.id,
            title=title,
            message=f'{b.user.username}: {msg}',
        )
        sent += 1

    return {'lock_notifications_sent': sent}
