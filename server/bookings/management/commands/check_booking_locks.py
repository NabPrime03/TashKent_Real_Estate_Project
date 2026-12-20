import json
from django.core.management.base import BaseCommand
from bookings.services import check_booking_locks


class Command(BaseCommand):
    help = "Send notifications for paid/confirmed bookings nearing or past lock_end_date."

    def add_arguments(self, parser):
        parser.add_argument("--notice-days", type=int, default=7)

    def handle(self, *args, **options):
        summary = check_booking_locks(notice_days=options["notice_days"])
        self.stdout.write(json.dumps(summary))
