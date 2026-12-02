from django.core.management.base import BaseCommand
from common.storage import ensure_supabase_bucket


class Command(BaseCommand):
    help = 'Ensure the Supabase Storage media bucket exists and is public.'

    def handle(self, *args, **options):
        created = ensure_supabase_bucket()
        if created:
            self.stdout.write(self.style.SUCCESS('Created public Supabase Storage bucket.'))
        else:
            self.stdout.write(self.style.SUCCESS('Supabase Storage bucket already exists.'))
