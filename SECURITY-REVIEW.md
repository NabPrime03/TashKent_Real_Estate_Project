# Security Review

## Summary

- **Open High:** 1
- **Open Medium:** 1
- **Resolved:** 1
- **Low:** 0
- **Critical:** 0

| # | Severity | Status | File | Lines | Vulnerability | Confidence |
|---|----------|--------|------|-------|---------------|------------|
| 1 | 🟠 HIGH | Resolved | `server/common/storage.py` | 24-45, 123 | Public Supabase storage bucket and public object URLs exposed uploaded files | 9/10 |
| 2 | 🟡 MEDIUM | Open | `server/config/settings.py` | 8-15 | Unsafe Django defaults use a known development secret key and enable debug mode when environment variables are omitted | 8/10 |
| 3 | 🟠 HIGH | Open | `server/properties/serializers.py` | 22-27 | Land-document records and signed URLs are included for any authenticated user, bypassing the document-access check | 9/10 |

## Finding 1: Public uploaded-file storage

**Original issue:** `ensure_supabase_bucket()` created the Supabase bucket with `"public": True`, and `SupabaseStorage.url()` returned a URL under `/storage/v1/object/public/<bucket>/<path>`.

**Risk:** Anyone who obtains or predicts an uploaded document URL can access it without Django authentication or authorization. Documents may include land records, buyer requests, identity documents, and other personal or legal information.

**Resolution:** The bucket is now private, and the backend generates short-lived signed URLs. Supabase logs showed signed image requests succeeding and old public requests failing. The remaining land-document authorization gap is tracked separately in Finding 3.

## Finding 2: Unsafe Django secret-key and debug defaults

**Affected code:** `SECRET_KEY` defaults to `dev-only-change-me`, and `DEBUG` defaults to `True`.

**Risk:** A deployment that omits or miscopies these variables uses a known Django signing key and exposes detailed debug responses or stack traces. The known key may enable forgery of Django-signed tokens, including password-reset tokens.

**Recommended fix:** Require `SECRET_KEY` in every environment and default `DEBUG` to `False`. Add startup validation that rejects the development key in production. Configure HTTPS redirects, secure cookies, and HSTS.

## Finding 3: Land documents exposed to any authenticated user

**Affected code:** `ProjectSerializer.get_land_documents()` in `server/properties/serializers.py:22-27` returns every land document whenever the request user is authenticated. `ProjectViewSet` exposes active projects to non-staff users in `server/properties/views.py:53-57`. The separate `doc-access` action checks staff status or an access-log entry in `server/properties/views.py:132-149`, but the project serializer does not apply that check.

**Severity:** HIGH | **Confidence:** 9/10

**Risk:** Any authenticated user can retrieve an active project through the regular project API and receive its land-document records and signed file URLs, bypassing the intended document-access flow. A signed URL remains usable by whoever obtains it until it expires.

**Recommended fix:** Do not include land-document file URLs in the general project serializer. Return them only through an endpoint that verifies staff status or the user's `LandDocumentAccessLog` before creating signed URLs.

## Review scope

The review covered source code, configuration, authentication and authorization, API routes, data handling, secrets, file storage, dependencies, and deployment configuration. No credentials or private keys were found in tracked files or git history. `server/.env` and `frontend/.env` are ignored and are not tracked.
