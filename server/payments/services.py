import calendar
from decimal import Decimal, ROUND_HALF_UP
from django.utils import timezone
from notifications.utils import notify_user
from ownership.services import cancel_ownership_for_booking, sync_ownership_for_payment
from properties.models import Plot
from .models import EmiInstallment, EmiPlan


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


def mark_payment_failed(payment):
    if payment.status != 'failed':
        payment.status = 'failed'
        payment.save(update_fields=['status', 'updated_at'])

    booking = payment.booking
    # Only cancel booking & release plot shares if no paid payment exists on this booking
    if not booking.payments.filter(status='paid').exists() and booking.status in (
        'pending',
        'payment_pending',
    ):
        booking.status = 'cancelled'
        booking.save(update_fields=['status', 'updated_at'])

        cancel_ownership_for_booking(booking)

        if hasattr(booking, 'emi_plan'):
            plan = booking.emi_plan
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

    notify_user(
        payment.user,
        category='payment',
        target_page='bookings',
        target_type='booking',
        target_id=booking.id,
        title=f'Payment Failed ({booking.booking_ref or f"BK-{booking.id}"})',
        message='Payment was declined or rejected. Held shares have been released.',
    )
