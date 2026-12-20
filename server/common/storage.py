import json
import mimetypes
import urllib.error
import urllib.parse
import urllib.request
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible


def _supabase_headers(extra=None):
    key = settings.SUPABASE_SERVICE_ROLE_KEY
    headers = {
        "Authorization": f"Bearer {key}",
        "apikey": key,
    }
    if extra:
        headers.update(extra)
    return headers


def ensure_supabase_bucket():
    """Create the configured Supabase Storage bucket as public if it does not exist."""
    base_url = settings.SUPABASE_URL.rstrip("/")
    bucket = settings.SUPABASE_STORAGE_BUCKET
    if not base_url or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.")

    # Check if bucket already exists
    req = urllib.request.Request(
        f"{base_url}/storage/v1/bucket/{urllib.parse.quote(bucket)}",
        headers=_supabase_headers(),
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=15):
            return False  # Already exists
    except urllib.error.HTTPError as err:
        if err.code not in (400, 404):
            raise RuntimeError(
                f"Failed to check bucket: {err.code} {err.read().decode()}"
            )

    payload = json.dumps({"id": bucket, "name": bucket, "public": False}).encode("utf-8")
    create_req = urllib.request.Request(
        f"{base_url}/storage/v1/bucket",
        data=payload,
        headers=_supabase_headers({"Content-Type": "application/json"}),
        method="POST",
    )
    try:
        with urllib.request.urlopen(create_req, timeout=15):
            return True  # Created
    except urllib.error.HTTPError as err:
        raise RuntimeError(f"Failed to create bucket: {err.code} {err.read().decode()}")


@deconstructible
class SupabaseStorage(Storage):
    """Django Storage backend that uploads media files directly to Supabase Storage."""

    def __init__(self):
        self.base_url = settings.SUPABASE_URL.rstrip("/")
        self.bucket = settings.SUPABASE_STORAGE_BUCKET

    def _clean_name(self, name: str) -> str:
        return str(name).lstrip("/").replace("\\", "/")

    def _encode_path(self, name: str) -> str:
        return urllib.parse.quote(self._clean_name(name), safe="/")

    def _open(self, name, mode="rb"):
        req = urllib.request.Request(self.url(name), method="GET")
        with urllib.request.urlopen(req, timeout=30) as resp:
            return ContentFile(resp.read(), name=name)

    def _save(self, name, content):
        clean_name = self._clean_name(name)
        encoded = self._encode_path(clean_name)
        content.seek(0)
        data = content.read()
        content_type, _ = mimetypes.guess_type(clean_name)
        headers = _supabase_headers(
            {
                "Content-Type": content_type or "application/octet-stream",
                "x-upsert": "true",
            }
        )
        req = urllib.request.Request(
            f"{self.base_url}/storage/v1/object/{urllib.parse.quote(self.bucket)}/{encoded}",
            data=data,
            headers=headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60):
                return clean_name
        except urllib.error.HTTPError as err:
            raise RuntimeError(
                f"Supabase upload failed ({err.code}): {err.read().decode()}"
            )

    def delete(self, name):
        encoded = self._encode_path(name)
        req = urllib.request.Request(
            f"{self.base_url}/storage/v1/object/{urllib.parse.quote(self.bucket)}/{encoded}",
            headers=_supabase_headers(),
            method="DELETE",
        )
        try:
            with urllib.request.urlopen(req, timeout=15):
                return
        except urllib.error.HTTPError:
            return

    def exists(self, name):
        # Rely on x-upsert: true so Django does not rename files unnecessarily
        return False

    def url(self, name):
        encoded = self._encode_path(name)
        req = urllib.request.Request(
            f"{self.base_url}/storage/v1/object/sign/"
            f"{urllib.parse.quote(self.bucket)}/{encoded}",
            data=json.dumps({"expiresIn": 300}).encode("utf-8"),
            headers=_supabase_headers({"Content-Type": "application/json"}),
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=15) as response:
                payload = json.load(response)
        except urllib.error.HTTPError as err:
            raise RuntimeError(
                f"Supabase signed URL request failed "
                f"({err.code}): {err.read().decode()}"
            )

        signed_url = payload.get("signedURL")
        if not signed_url:
            raise RuntimeError("Supabase did not return a signed URL.")

        if signed_url.startswith("https://") or signed_url.startswith("http://"):
            return signed_url
        if signed_url.startswith("/storage/v1/"):
            return f"{self.base_url}{signed_url}"
        return f"{self.base_url}/storage/v1/{signed_url.lstrip('/')}"
