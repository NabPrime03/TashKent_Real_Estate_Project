import json
from django.core.management.base import BaseCommand
from payments.services import process_emi_installments


class Command(BaseCommand):
    help = "Transition EMI installments (upcoming -> pending -> overdue) and complete finished plans."

    def add_arguments(self, parser):
        parser.add_argument("--window-days", type=int, default=5)

    def handle(self, *args, **options):
        summary = process_emi_installments(upcoming_window_days=options["window_days"])
        self.stdout.write(json.dumps(summary))
