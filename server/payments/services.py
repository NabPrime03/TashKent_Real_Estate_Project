import calendar
import logging
from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from bookings.models import Booking
from notifications.utils import notify_admins, notify_user
from ownership.services import cancel_ownership_for_booking, sync_ownership_for_payment
from properties.models import Plot
from .gateway import check_gateway_payment_status
from .models import EmiInstallment, EmiPlan, Payment

logger = logging.getLogger('payments')


def add_months(source_date, months):
    month = source_date.month - 1 + months
    year = source_date.year + month // 12
    month = month % 12 + 1
    day = min(source_date.day, calendar.monthrange(year, month)[1])
    return source_date.replace(year=year, month=month, day=day)


def calculate_monthly_emi(principal, months, annual_rate=Decimal('9.50')):
    principal_d = Decimal(str(principal))
    if months <= 0:
        return principal_d
    monthly_rate = (annual_rate / Decimal('12')) / Decimal('100')
    if monthly_rate == 0:
        return (principal_d / Decimal(months)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    factor = (Decimal('1') + monthly_rate) ** months
    emi = (principal_d * monthly_rate * factor) / (factor - Decimal('1'))
    return emi.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def create_emi_plan_for_booking(
    booking,
    total_months,
    *,
    autopay_enabled=False,
    saved_payment_method=None,
    initial_payment=None,
):
    start_date = timezone.localdate()
    end_date = add_months(start_date, total_months)
    monthly_amount = calculate_monthly_emi(booking.quoted_amount, total_months)

    plan, _ = EmiPlan.objects.update_or_create(
        booking=booking,
        defaults={
            'user': booking.user,
            'total_months': total_months,
            'principal_amount': booking.quoted_amount,
            'monthly_amount': monthly_amount,
            'autopay_enabled': autopay_enabled,
            'saved_payment_method': saved_payment_method,
            'status': 'active',
            'start_date': start_date,
            'end_date': end_date,
        },
    )

    if not plan.installments.exists():
        rows = []
        for idx in range(1, total_months + 1):
            is_first = idx == 1 and initial_payment is not None
            rows.append(
                EmiInstallment(
                    plan=plan,
                    installment_number=idx,
                    due_date=add_months(start_date, idx - 1),
                    amount=monthly_amount,
                    status='pending' if is_first else 'upcoming',
                    payment=initial_payment if is_first else None,
                )
            )
        EmiInstallment.objects.bulk_create(rows)
    return plan


def mark_payment_paid(payment, provider_payment_id=''):
    if payment.status != 'paid':
        payment.status = 'paid'
        if provider_payment_id:
            payment.provider_payment_id = provider_payment_id
        payment.save()

    booking = payment.booking
    if booking.status in ('pending', 'payment_pending'):
        booking.status = 'paid'
        booking.save(update_fields=['status', 'updated_at'])

    # Update linked EMI installment & running total on EmiPlan
    installment = payment.emi_installments.select_related('plan').first()
    if installment and installment.status != 'paid':
        installment.status = 'paid'
        installment.paid_at = timezone.now()
        installment.save(update_fields=['status', 'paid_at'])

        plan = installment.plan
        paid_qs = plan.installments.filter(status='paid')
        plan.paid_installments_count = paid_qs.count()
        plan.total_paid_amount = sum(
            (inst.amount for inst in paid_qs), Decimal('0.00')
        )
        if plan.paid_installments_count >= plan.total_months:
            plan.status = 'completed'
        plan.save(update_fields=['paid_installments_count', 'total_paid_amount', 'status'])

    sync_ownership_for_payment(payment)

    notify_user(
        payment.user,
        category='payment',
        target_page='bookings',
        target_type='booking',
        target_id=booking.id,
        title=f'Payment Confirmed ({booking.booking_ref or f"BK-{booking.id}"})',
        message=f'Invoice {payment.invoice_id} issued for Plot #{booking.plot.plot_number}.',
    )


def cancel_booking_and_release_units(booking):
    """Cancel a booking, release plot units back to inventory, and cancel active ownership/EMI."""
    if booking.status == 'cancelled':
        return False

    booking.status = 'cancelled'
    booking.save(update_fields=['status', 'updated_at'])

    cancel_ownership_for_booking(booking)

    if hasattr(booking, 'emi_plan'):
        plan = booking.emi_plan
        if plan.status != 'cancelled':
            plan.status = 'cancelled'
            plan.save(update_fields=['status'])
        plan.installments.exclude(status='paid').update(status='cancelled')

    plot = Plot.objects.select_for_update().get(pk=booking.plot_id)
    plot.available_fraction_units = min(
        plot.total_fraction_units,
        plot.available_fraction_units + booking.fraction_units,
    )
    if plot.available_fraction_units > 0 and plot.status == 'reserved':
        plot.status = 'available'
    plot.save(
        update_fields=[
            'available_fraction_units',
            'available_area_sqft',
            'available_price',
            'status',
        ]
    )
    return True


def mark_payment_failed(payment):
    if payment.status != 'failed':
        payment.status = 'failed'
        payment.save(update_fields=['status', 'updated_at'])

    booking = payment.booking
    today = timezone.localdate()

    # Detach failed payment from any pending/overdue EMI installment so it can be retried
    for inst in payment.emi_installments.select_related('plan').all():
        if inst.status != 'paid':
            inst.payment = None
            inst.status = 'overdue' if inst.due_date < today else 'pending'
            inst.save(update_fields=['payment', 'status'])

    # Only cancel booking & release plot shares if no paid payment exists on this booking
    if not booking.payments.filter(status='paid').exists() and booking.status in (
        'pending',
        'payment_pending',
    ):
        cancel_booking_and_release_units(booking)

    notify_user(
        payment.user,
        category='payment',
        target_page='bookings',
        target_type='booking',
        target_id=booking.id,
        title=f'Payment Failed ({booking.booking_ref or f"BK-{booking.id}"})',
        message='Payment was declined or expired. Any unpaid booking hold has been released.',
    )


def reconcile_pending_payments(*, pending_grace_minutes=2, timeout_minutes=30):
    """Check Razorpay status for pending payments and expire abandoned payment_pending bookings."""
    now = timezone.now()
    grace_cutoff = now - timedelta(minutes=pending_grace_minutes)
    timeout_cutoff = now - timedelta(minutes=timeout_minutes)

    summary = {
        'checked_payments': 0,
        'confirmed_paid': 0,
        'marked_failed': 0,
        'timed_out_payments': 0,
        'expired_bookings': 0,
        'errors': 0,
    }

    pending_ids = list(
        Payment.objects.filter(
            status='pending',
            provider='razorpay',
            created_at__lte=grace_cutoff,
        ).values_list('id', flat=True)
    )

    for pid in pending_ids:
        payment_snapshot = Payment.objects.filter(pk=pid, status='pending').first()
        if not payment_snapshot:
            continue
        summary['checked_payments'] += 1
        try:
            gateway_result = check_gateway_payment_status(payment_snapshot)
        except Exception as exc:
            summary['errors'] += 1
            logger.warning('Pending payment check failed for payment=%s: %s', pid, exc)
            continue

        gateway_status = gateway_result.get('status', 'pending')
        with transaction.atomic():
            locked = (
                Payment.objects.select_for_update()
                .select_related('booking', 'user')
                .filter(pk=pid, status='pending')
                .first()
            )
            if not locked:
                continue
            if gateway_status == 'paid':
                mark_payment_paid(locked, gateway_result.get('provider_payment_id', ''))
                summary['confirmed_paid'] += 1
            elif gateway_status == 'failed':
                mark_payment_failed(locked)
                summary['marked_failed'] += 1
            elif locked.created_at <= timeout_cutoff:
                mark_payment_failed(locked)
                summary['timed_out_payments'] += 1

    # Release bookings stuck in payment_pending with no Payment created within timeout
    stale_booking_ids = list(
        Booking.objects.filter(
            status='payment_pending',
            created_at__lte=timeout_cutoff,
            payments__isnull=True,
        ).values_list('id', flat=True)
    )
    for bid in stale_booking_ids:
        with transaction.atomic():
            booking = (
                Booking.objects.select_for_update()
                .select_related('user', 'plot')
                .filter(pk=bid, status='payment_pending')
                .first()
            )
            if not booking or booking.payments.exists():
                continue
            if cancel_booking_and_release_units(booking):
                summary['expired_bookings'] += 1
                notify_user(
                    booking.user,
                    category='booking',
                    target_page='bookings',
                    target_type='booking',
                    target_id=booking.id,
                    title=f'Booking Hold Expired ({booking.booking_ref or f"BK-{booking.id}"})',
                    message='Payment was not started in time, so the reserved plot units have been released.',
                )

    return summary


def process_emi_installments(*, upcoming_window_days=5):
    """Transition EMI installments (upcoming -> pending -> overdue) and verify completed plans."""
    now = timezone.now()
    today = timezone.localdate()
    pending_cutoff = today + timedelta(days=upcoming_window_days)
    active_checkout_cutoff = now - timedelta(minutes=30)

    summary = {
        'cancelled_plans': 0,
        'moved_to_pending': 0,
        'moved_to_overdue': 0,
        'completed_plans': 0,
    }

    # 1. Cancel any active plans whose booking was cancelled
    with transaction.atomic():
        stale_plans = list(
            EmiPlan.objects.select_for_update()
            .filter(status='active', booking__status='cancelled')
        )
        for plan in stale_plans:
            plan.status = 'cancelled'
            plan.save(update_fields=['status'])
            plan.installments.exclude(status='paid').update(status='cancelled')
            summary['cancelled_plans'] += 1

    # 2. upcoming -> pending when entering the monthly due window
    due_upcoming_ids = list(
        EmiInstallment.objects.filter(
            status='upcoming',
            plan__status='active',
            plan__booking__status__in=('paid', 'confirmed'),
            due_date__lte=pending_cutoff,
        ).values_list('id', flat=True)
    )
    for inst_id in due_upcoming_ids:
        with transaction.atomic():
            inst = (
                EmiInstallment.objects.select_for_update()
                .select_related('plan', 'plan__user', 'plan__booking', 'plan__booking__plot')
                .filter(pk=inst_id, status='upcoming', plan__status='active')
                .first()
            )
            if not inst:
                continue
            inst.status = 'pending'
            inst.reminder_count = F('reminder_count') + 1
            inst.save(update_fields=['status', 'reminder_count'])
            summary['moved_to_pending'] += 1

            booking = inst.plan.booking
            notify_user(
                inst.plan.user,
                category='payment',
                target_page='bookings',
                target_type='booking',
                target_id=booking.id,
                title=f'EMI #{inst.installment_number}/{inst.plan.total_months} Due ({booking.booking_ref or f"BK-{booking.id}"})',
                message=(
                    f'Installment #{inst.installment_number} of ₹{inst.amount:,.2f} '
                    f'for Plot #{booking.plot.plot_number} is due on {inst.due_date.isoformat()}.'
                ),
            )

    # 3. pending -> overdue once due_date has passed (unless checkout was just initiated)
    overdue_ids = list(
        EmiInstallment.objects.filter(
            status='pending',
            plan__status='active',
            plan__booking__status__in=('paid', 'confirmed'),
            due_date__lt=today,
        ).values_list('id', flat=True)
    )
    for inst_id in overdue_ids:
        with transaction.atomic():
            inst = (
                EmiInstallment.objects.select_for_update()
                .select_related('plan', 'plan__user', 'plan__booking', 'plan__booking__plot')
                .filter(pk=inst_id, status='pending', plan__status='active')
                .first()
            )
            if not inst:
                continue
            if inst.payment and inst.payment.status == 'paid':
                continue
            if inst.payment and inst.payment.status == 'pending' and inst.payment.created_at > active_checkout_cutoff:
                continue

            inst.status = 'overdue'
            inst.reminder_count = F('reminder_count') + 1
            inst.save(update_fields=['status', 'reminder_count'])
            summary['moved_to_overdue'] += 1

            booking = inst.plan.booking
            notify_user(
                inst.plan.user,
                category='payment',
                target_page='bookings',
                target_type='booking',
                target_id=booking.id,
                title=f'EMI Overdue: #{inst.installment_number} ({booking.booking_ref or f"BK-{booking.id}"})',
                message=(
                    f'Installment #{inst.installment_number} of ₹{inst.amount:,.2f} '
                    f'for Plot #{booking.plot.plot_number} was due on {inst.due_date.isoformat()}. Please pay promptly.'
                ),
            )
            notify_admins(
                category='payment',
                target_page='bookings',
                target_type='booking',
                target_id=booking.id,
                title=f'EMI Overdue on {booking.booking_ref or f"BK-{booking.id}"}',
                message=(
                    f'{inst.plan.user.username} missed EMI #{inst.installment_number} '
                    f'(₹{inst.amount:,.2f}, due {inst.due_date.isoformat()}).'
                ),
            )

    # 4. Sync active plan totals & transition finished plans to completed
    active_plan_ids = list(
        EmiPlan.objects.filter(status='active').values_list('id', flat=True)
    )
    for plan_id in active_plan_ids:
        with transaction.atomic():
            plan = (
                EmiPlan.objects.select_for_update()
                .select_related('user', 'booking', 'booking__plot')
                .filter(pk=plan_id, status='active')
                .first()
            )
            if not plan:
                continue
            paid_qs = plan.installments.filter(status='paid')
            paid_count = paid_qs.count()
            paid_sum = sum((inst.amount for inst in paid_qs), Decimal('0.00'))

            is_done = paid_count >= plan.total_months and plan.total_months > 0
            update_fields = []
            if plan.paid_installments_count != paid_count:
                plan.paid_installments_count = paid_count
                update_fields.append('paid_installments_count')
            if plan.total_paid_amount != paid_sum:
                plan.total_paid_amount = paid_sum
                update_fields.append('total_paid_amount')
            if is_done:
                plan.status = 'completed'
                update_fields.append('status')

            if update_fields:
                plan.save(update_fields=update_fields)

            if is_done:
                summary['completed_plans'] += 1
                booking = plan.booking
                notify_user(
                    plan.user,
                    category='payment',
                    target_page='bookings',
                    target_type='booking',
                    target_id=booking.id,
                    title=f'EMI Plan Completed ({booking.booking_ref or f"BK-{booking.id}"})',
                    message=f'All {plan.total_months} installments for Plot #{booking.plot.plot_number} are paid in full.',
                )

    return summary
