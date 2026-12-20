import json
from django.core.management.base import BaseCommand
from payments.services import reconcile_pending_payments


class Command(BaseCommand):
    help = "Reconcile pending Razorpay payments and expire abandoned payment_pending bookings."

    def add_arguments(self, parser):
        parser.add_argument("--grace-minutes", type=int, default=2)
        parser.add_argument("--timeout-minutes", type=int, default=30)

    def handle(self, *args, **options):
        summary = reconcile_pending_payments(
            pending_grace_minutes=options["grace_minutes"],
            timeout_minutes=options["timeout_minutes"],
        )
        self.stdout.write(json.dumps(summary))
