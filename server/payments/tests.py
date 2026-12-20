from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from bookings.models import Booking
from bookings.services import check_booking_locks
from notifications.models import Notification
from ownership.models import Ownership
from payments.models import EmiInstallment, EmiPlan, Payment
from payments.services import (
    create_emi_plan_for_booking,
    mark_payment_failed,
    mark_payment_paid,
    process_emi_installments,
    reconcile_pending_payments,
)
from properties.models import Layout, Plot, Project
from users.models import User


@override_settings(
    CRON_SECRET='test-cron-secret-123',
    RAZORPAY_KEY_ID='rzp_test_key',
    RAZORPAY_KEY_SECRET='rzp_test_secret',
)
class CronAndEmiWorkflowTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='buyer_cron',
            password='Password123!',
            role='customer',
        )
        self.admin = User.objects.create_user(
            username='admin_cron',
            password='Password123!',
            role='admin',
            is_staff=True,
        )
        self.project = Project.objects.create(
            name='Cron Test Land',
            description='Test',
            location='Test Location',
            status='active',
        )
        self.layout = Layout.objects.create(
            project=self.project,
            name='Phase 1',
            description='Test Layout',
        )
        self.plot = Plot.objects.create(
            layout=self.layout,
            plot_number='Plot 1',
            area_sqft=Decimal('1200.00'),
            total_price=Decimal('1200000.00'),
            total_fraction_units=100,
            available_fraction_units=80,
            status='available',
        )

    def _create_booking(self, *, units=20, status='payment_pending', minutes_ago=0):
        booking = Booking.objects.create(
            user=self.user,
            plot=self.plot,
            fraction_units=units,
            quoted_amount=Decimal('240000.00'),
            status=status,
            lock_end_date=timezone.localdate() + timedelta(days=365 * 3),
        )
        if minutes_ago:
            Booking.objects.filter(pk=booking.pk).update(
                created_at=timezone.now() - timedelta(minutes=minutes_ago)
            )
            booking.refresh_from_db()
        return booking

    def test_health_and_cron_secret_auth(self):
        health = self.client.get('/api/health/')
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()['status'], 'ok')

        res_no_hdr = self.client.post('/api/payments/cron/process-emi/')
        self.assertEqual(res_no_hdr.status_code, 403)

        res_bad = self.client.post(
            '/api/payments/cron/process-emi/',
            HTTP_X_CRON_SECRET='wrong',
        )
        self.assertEqual(res_bad.status_code, 403)

        res_ok = self.client.post(
            '/api/payments/cron/process-emi/',
            HTTP_X_CRON_SECRET='test-cron-secret-123',
        )
        self.assertEqual(res_ok.status_code, 200)
        self.assertTrue(res_ok.json()['ok'])

        with override_settings(CRON_SECRET=''):
            res_unconfigured = self.client.post(
                '/api/payments/cron/process-emi/',
                HTTP_X_CRON_SECRET='test-cron-secret-123',
            )
            self.assertEqual(res_unconfigured.status_code, 503)

    def test_reconcile_pending_confirms_captured_and_expires_abandoned(self):
        # 1) Pending Razorpay payment that turns out captured
        b1 = self._create_booking(units=20, status='payment_pending', minutes_ago=10)
        p1 = Payment.objects.create(
            booking=b1,
            user=self.user,
            amount=b1.quoted_amount,
            provider='razorpay',
            provider_order_id='order_captured_1',
            status='pending',
        )
        Payment.objects.filter(pk=p1.pk).update(created_at=timezone.now() - timedelta(minutes=10))

        # 2) Pending Razorpay payment that timed out (> 30 min) without capture
        self.plot.available_fraction_units = 0
        self.plot.status = 'reserved'
        self.plot.save()
        b2 = self._create_booking(units=40, status='payment_pending', minutes_ago=45)
        p2 = Payment.objects.create(
            booking=b2,
            user=self.user,
            amount=b2.quoted_amount,
            provider='razorpay',
            provider_order_id='order_stale_2',
            status='pending',
        )
        Payment.objects.filter(pk=p2.pk).update(created_at=timezone.now() - timedelta(minutes=45))

        # 3) Abandoned booking with no Payment created at all (> 30 min)
        b3 = self._create_booking(units=20, status='payment_pending', minutes_ago=45)

        def fake_gateway_check(pay):
            if pay.pk == p1.pk:
                return {'status': 'paid', 'provider_payment_id': 'pay_rzp_111'}
            return {'status': 'pending'}

        with patch('payments.services.check_gateway_payment_status', side_effect=fake_gateway_check):
            summary = reconcile_pending_payments(pending_grace_minutes=2, timeout_minutes=30)

        self.assertEqual(summary['confirmed_paid'], 1)
        self.assertEqual(summary['timed_out_payments'], 1)
        self.assertEqual(summary['expired_bookings'], 1)

        p1.refresh_from_db()
        b1.refresh_from_db()
        self.assertEqual(p1.status, 'paid')
        self.assertEqual(b1.status, 'paid')
        self.assertTrue(Ownership.objects.filter(booking=b1, status='active').exists())

        b2.refresh_from_db()
        b3.refresh_from_db()
        self.plot.refresh_from_db()
        self.assertEqual(b2.status, 'cancelled')
        self.assertEqual(b3.status, 'cancelled')
        self.assertEqual(self.plot.available_fraction_units, 60)
        self.assertEqual(self.plot.status, 'available')

    def test_emi_lifecycle_monthly_installments_and_pay_installment(self):
        booking = self._create_booking(units=20, status='payment_pending')
        p1 = Payment.objects.create(
            booking=booking,
            user=self.user,
            amount=Decimal('80000.00'),
            provider='razorpay',
            provider_order_id='order_emi_1',
            payment_mode='emi',
            emi_months=3,
            status='pending',
        )
        plan = create_emi_plan_for_booking(booking, 3, initial_payment=p1)
        mark_payment_paid(p1, 'pay_emi_1')

        plan.refresh_from_db()
        booking.refresh_from_db()
        self.assertEqual(booking.status, 'paid')
        self.assertEqual(plan.status, 'active')
        self.assertEqual(plan.paid_installments_count, 1)

        inst2 = plan.installments.get(installment_number=2)
        inst3 = plan.installments.get(installment_number=3)
        self.assertEqual(inst2.status, 'upcoming')

        # Move inst2 into upcoming window (today + 2 days)
        today = timezone.localdate()
        inst2.due_date = today + timedelta(days=2)
        inst2.save(update_fields=['due_date'])

        res1 = process_emi_installments(upcoming_window_days=5)
        self.assertEqual(res1['moved_to_pending'], 1)
        inst2.refresh_from_db()
        self.assertEqual(inst2.status, 'pending')
        self.assertEqual(inst2.reminder_count, 1)

        # Running again on same day is idempotent
        res1_repeat = process_emi_installments(upcoming_window_days=5)
        self.assertEqual(res1_repeat['moved_to_pending'], 0)

        # Move inst2 past due_date -> becomes overdue
        inst2.due_date = today - timedelta(days=1)
        inst2.save(update_fields=['due_date'])
        res2 = process_emi_installments(upcoming_window_days=5)
        self.assertEqual(res2['moved_to_overdue'], 1)
        inst2.refresh_from_db()
        self.assertEqual(inst2.status, 'overdue')
        self.assertEqual(inst2.reminder_count, 2)

        # Buyer pays inst2 via pay-installment endpoint; simulate failure first then retry
        self.client.force_authenticate(user=self.user)
        with patch(
            'payments.views.process_gateway_payment',
            return_value={'gateway_connected': True, 'status': 'pending', 'order_id': 'order_emi_2'},
        ):
            r_init = self.client.post(
                '/api/payments/pay-installment/',
                {'booking': booking.id},
                format='json',
            )
        self.assertEqual(r_init.status_code, 201)
        p2_id = r_init.json()['id']
        p2 = Payment.objects.get(pk=p2_id)
        p2.provider_order_id = 'order_emi_2'
        p2.save(update_fields=['provider_order_id'])

        # Failed installment #2 must NOT cancel the active booking/ownership
        mark_payment_failed(p2)
        booking.refresh_from_db()
        inst2.refresh_from_db()
        self.assertEqual(booking.status, 'paid')
        self.assertEqual(inst2.status, 'overdue')
        self.assertIsNone(inst2.payment)

        # Retry installment #2 and pay #2 + #3 -> plan completes
        with patch(
            'payments.views.process_gateway_payment',
            return_value={'gateway_connected': True, 'status': 'pending', 'order_id': 'order_emi_2b'},
        ):
            r_retry = self.client.post(
                '/api/payments/pay-installment/',
                {'installment_id': inst2.id},
                format='json',
            )
        self.assertEqual(r_retry.status_code, 201)
        p2b = Payment.objects.get(pk=r_retry.json()['id'])
        mark_payment_paid(p2b, 'pay_emi_2b')

        inst3.status = 'pending'
        inst3.save(update_fields=['status'])
        with patch(
            'payments.views.process_gateway_payment',
            return_value={'gateway_connected': True, 'status': 'pending', 'order_id': 'order_emi_3'},
        ):
            r_3 = self.client.post(
                '/api/payments/pay-installment/',
                {'installment_id': inst3.id},
                format='json',
            )
        self.assertEqual(r_3.status_code, 201)
        p3 = Payment.objects.get(pk=r_3.json()['id'])
        mark_payment_paid(p3, 'pay_emi_3')

        plan.refresh_from_db()
        self.assertEqual(plan.status, 'completed')
        self.assertEqual(plan.paid_installments_count, 3)

    def test_check_booking_locks_is_idempotent(self):
        booking = self._create_booking(units=10, status='paid')
        booking.lock_end_date = timezone.localdate() + timedelta(days=3)
        booking.save(update_fields=['lock_end_date'])

        first = check_booking_locks(notice_days=7)
        second = check_booking_locks(notice_days=7)
        self.assertEqual(first['lock_notifications_sent'], 1)
        self.assertEqual(second['lock_notifications_sent'], 0)
        self.assertEqual(
            Notification.objects.filter(
                user=self.user, target_type='booking', target_id=booking.id
            ).count(),
            1,
        )
