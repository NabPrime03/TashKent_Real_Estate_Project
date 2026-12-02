from pathlib import Path
from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand
from common.storage import SupabaseStorage, ensure_supabase_bucket


class Command(BaseCommand):
    help = "Upload all existing local files from server/media/ to the Supabase Storage media bucket."

    def handle(self, *args, **options):
        ensure_supabase_bucket()
        media_root = Path(settings.MEDIA_ROOT)
        if not media_root.exists():
            self.stdout.write(self.style.WARNING("No local media directory found."))
            return

        storage = SupabaseStorage()
        files = sorted(p for p in media_root.rglob("*") if p.is_file())
        if not files:
            self.stdout.write(self.style.WARNING("No local media files to upload."))
            return

        uploaded = 0
        for file_path in files:
            rel_path = file_path.relative_to(media_root).as_posix()
            with file_path.open("rb") as fp:
                storage.save(rel_path, File(fp, name=rel_path))
            uploaded += 1
            self.stdout.write(f"Uploaded: {rel_path}")

        self.stdout.write(
            self.style.SUCCESS(
                f"Successfully synced {uploaded} media file(s) to Supabase Storage."
            )
        )
