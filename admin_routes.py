"""Protected Admin Authentication & Dashboard API Blueprint.

Security model:
- Admin login uses Supabase Auth email/password sign-in.
- Access requires BOTH a valid Supabase JWT AND membership in public.admin_users.
- Every admin API mutation forwards the admin's own JWT to Supabase so PostgreSQL
  RLS and Storage RLS enforce authorization at the database layer.
- CSRF tokens protect all state-changing admin endpoints and login/logout forms.
- File uploads validate bucket allow-list, extension, MIME type, and file size.
"""

from __future__ import annotations

import functools
import os
import re
import secrets
import time
import uuid
from typing import Any

from flask import (
    Blueprint,
    jsonify,
    redirect,
    render_template,
    request,
    session,
    url_for,
)

from supabase_client import (
    SupabaseClient,
    SupabaseError,
    get_supabase_config,
    is_secret_supabase_key,
    is_supabase_configured,
)

admin_bp = Blueprint("admin", __name__, url_prefix="/admin")

# Allow-listed tables and editable fields (prevents mass-assignment attacks)
TABLE_CONFIG: dict[str, dict[str, Any]] = {
    "profiles": {
        "order": "created_at.asc",
        "fields": {
            "full_name", "brand_name", "headline", "subheadline",
            "intro_primary", "intro_secondary", "portrait_url",
            "email", "university", "cv_title", "cv_url",
            "contact_heading", "contact_tagline",
        },
        "allow_create": False,
        "allow_delete": False,
    },
    "social_links": {
        "order": "display_order.asc,created_at.asc",
        "fields": {"platform", "label", "url", "icon", "display_order", "is_published"},
        "allow_create": True,
        "allow_delete": True,
    },
    "projects": {
        "order": "display_order.asc,created_at.desc",
        "fields": {
            "title", "description", "category", "project_type", "technologies",
            "thumbnail_url", "thumbnail_path", "thumbnail_filter",
            "github_url", "live_demo_url", "demo_video_url",
            "demo_pictures_url", "pdf_url", "action_label",
            "is_featured", "status", "display_order",
        },
        "allow_create": True,
        "allow_delete": True,
    },
    "project_sections": {
        "order": "display_order.asc",
        "fields": {"title", "description", "display_order"},
        "allow_create": False,
        "allow_delete": False,
    },
    "project_images": {
        "order": "display_order.asc,created_at.asc",
        "fields": {"project_id", "image_url", "storage_path", "caption", "display_order"},
        "allow_create": True,
        "allow_delete": True,
    },
    "skills": {
        "order": "display_order.asc,created_at.asc",
        "fields": {"name", "category", "proficiency", "icon", "display_order", "is_published"},
        "allow_create": True,
        "allow_delete": True,
    },
    "education": {
        "order": "display_order.asc,created_at.asc",
        "fields": {
            "institution", "degree", "start_date", "end_date",
            "grade", "description", "display_order", "is_published",
        },
        "allow_create": True,
        "allow_delete": True,
    },
    "experience": {
        "order": "display_order.asc,created_at.asc",
        "fields": {
            "title", "organization", "role_type", "start_date",
            "end_date", "description", "certificate_url",
            "display_order", "is_published",
        },
        "allow_create": True,
        "allow_delete": True,
    },
    "achievements": {
        "order": "display_order.asc,created_at.asc",
        "fields": {
            "title", "issuer", "category", "date_label", "description",
            "credential_url", "document_url", "display_order", "is_published",
        },
        "allow_create": True,
        "allow_delete": True,
    },
    "documents": {
        "order": "display_order.asc,created_at.asc",
        "fields": {
            "title", "description", "category", "source_type",
            "file_url", "external_url", "storage_bucket", "storage_path",
            "is_public", "display_order",
        },
        "allow_create": True,
        "allow_delete": True,
    },
    "graphic_design_items": {
        "order": "display_order.asc,created_at.asc",
        "fields": {
            "title", "media_type", "category", "media_url",
            "storage_bucket", "storage_path", "display_order", "is_published",
        },
        "allow_create": True,
        "allow_delete": True,
    },
}

BUCKET_RULES: dict[str, dict[str, Any]] = {
    "project-images": {
        "public": True,
        "max_bytes": 5 * 1024 * 1024,
        "exts": {".png", ".jpg", ".jpeg", ".webp", ".gif"},
        "mimes": {"image/png", "image/jpeg", "image/webp", "image/gif"},
    },
    "project-gallery": {
        "public": True,
        "max_bytes": 8 * 1024 * 1024,
        "exts": {".png", ".jpg", ".jpeg", ".webp", ".gif"},
        "mimes": {"image/png", "image/jpeg", "image/webp", "image/gif"},
    },
    "profile": {
        "public": True,
        "max_bytes": 5 * 1024 * 1024,
        "exts": {".png", ".jpg", ".jpeg", ".webp"},
        "mimes": {"image/png", "image/jpeg", "image/webp"},
    },
    "documents": {
        "public": True,
        "max_bytes": 20 * 1024 * 1024,
        "exts": {".pdf"},
        "mimes": {"application/pdf"},
    },
    "certificates": {
        "public": True,
        "max_bytes": 10 * 1024 * 1024,
        "exts": {".pdf", ".png", ".jpg", ".jpeg", ".webp"},
        "mimes": {"application/pdf", "image/png", "image/jpeg", "image/webp"},
    },
    "private-documents": {
        "public": False,
        "max_bytes": 20 * 1024 * 1024,
        "exts": {".pdf", ".png", ".jpg", ".jpeg", ".webp"},
        "mimes": {"application/pdf", "image/png", "image/jpeg", "image/webp"},
    },
    "design-videos": {
        "public": True,
        "max_bytes": 50 * 1024 * 1024,
        "exts": {".mp4", ".webm", ".mov"},
        "mimes": {"video/mp4", "video/webm", "video/quicktime"},
    },
}

UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")


def _get_csrf_token() -> str:
    token = session.get("admin_csrf")
    if not token:
        token = secrets.token_urlsafe(32)
        session["admin_csrf"] = token
    return token


def _verify_csrf() -> bool:
    expected = session.get("admin_csrf") or ""
    provided = request.headers.get("X-CSRF-Token") or request.form.get("csrf_token") or ""
    return bool(expected and provided and secrets.compare_digest(expected, provided))


def _clear_admin_session() -> None:
    for key in (
        "sb_access_token",
        "sb_refresh_token",
        "sb_expires_at",
        "admin_user_id",
        "admin_email",
        "admin_role",
    ):
        session.pop(key, None)


def _store_admin_session(auth_data: dict[str, Any], admin_row: dict[str, Any]) -> None:
    expires_in = int(auth_data.get("expires_in") or 3600)
    session["sb_access_token"] = auth_data.get("access_token", "")
    session["sb_refresh_token"] = auth_data.get("refresh_token", "")
    session["sb_expires_at"] = int(time.time()) + expires_in - 60
    session["admin_user_id"] = admin_row.get("user_id")
    session["admin_email"] = admin_row.get("email")
    session["admin_role"] = admin_row.get("role", "admin")
    session.permanent = True


def _ensure_valid_admin_token() -> str | None:
    """Return a valid JWT access token for an authorized admin, or None."""
    access_token = session.get("sb_access_token")
    refresh_token = session.get("sb_refresh_token")
    expires_at = int(session.get("sb_expires_at") or 0)
    user_id = session.get("admin_user_id")

    if not access_token or not user_id or not is_supabase_configured():
        return None

    client = SupabaseClient()
    if time.time() >= expires_at and refresh_token:
        try:
            refreshed = client.refresh_session(refresh_token)
            new_token = refreshed.get("access_token")
            if not new_token:
                _clear_admin_session()
                return None
            admin_row = client.is_admin_user(user_id, new_token)
            if not admin_row:
                _clear_admin_session()
                return None
            _store_admin_session(refreshed, admin_row)
            return new_token
        except SupabaseError:
            _clear_admin_session()
            return None

    return access_token


def admin_required(is_api: bool = False):
    def decorator(view):
        @functools.wraps(view)
        def wrapped(*args, **kwargs):
            token = _ensure_valid_admin_token()
            if not token:
                if is_api:
                    return jsonify({"error": "Authentication required."}), 401
                return redirect(url_for("admin.login"))
            if is_api and request.method in ("POST", "PUT", "PATCH", "DELETE"):
                if not _verify_csrf():
                    return jsonify({"error": "Invalid or missing CSRF token."}), 403
            return view(*args, **kwargs)
        return wrapped
    return decorator


def _sanitize_filename(filename: str) -> str:
    base, ext = os.path.splitext(filename or "file")
    ext = ext.lower()
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", base).strip("-").lower() or "file"
    slug = slug[:48]
    return f"{uuid.uuid4().hex[:10]}-{slug}{ext}"


def _clean_payload(table: str, raw: dict[str, Any]) -> dict[str, Any]:
    allowed = TABLE_CONFIG[table]["fields"]
    cleaned: dict[str, Any] = {}
    for key, val in raw.items():
        if key not in allowed:
            continue
        if key == "technologies":
            if isinstance(val, list):
                cleaned[key] = [str(v).strip() for v in val if str(v).strip()]
            elif isinstance(val, str):
                cleaned[key] = [t.strip() for t in val.split(",") if t.strip()]
            else:
                cleaned[key] = []
        elif key in ("display_order", "proficiency"):
            try:
                num = int(val)
            except (TypeError, ValueError):
                num = 0
            if key == "proficiency":
                num = max(0, min(100, num))
            cleaned[key] = num
        elif key in ("is_featured", "is_published", "is_public"):
            cleaned[key] = bool(val)
        elif key == "project_type":
            allowed_types = {"", "Semester Project", "Internship Project", "Personal Project"}
            v = val.strip() if isinstance(val, str) else ""
            cleaned[key] = v if v in allowed_types else ""
        else:
            cleaned[key] = val.strip() if isinstance(val, str) else ("" if val is None else val)
    return cleaned


def _safe_url(value: str) -> bool:
    if not value:
        return True
    v = value.strip()
    return v.startswith(("https://", "http://", "/", "#"))


def _validate_urls(payload: dict[str, Any]) -> str | None:
    url_keys = (
        "url", "portrait_url", "cv_url", "thumbnail_url", "github_url",
        "live_demo_url", "demo_video_url", "demo_pictures_url", "pdf_url",
        "image_url", "credential_url", "document_url", "certificate_url",
        "media_url", "file_url", "external_url",
    )
    for k in url_keys:
        if k in payload and not _safe_url(str(payload[k])):
            return f"Invalid URL in '{k}'. Use https://, http://, or a relative path starting with /."
    return None


# =============================================================================
# HTML Pages
# =============================================================================

@admin_bp.route("/login", methods=["GET", "POST"])
def login():
    _, raw_key = get_supabase_config()
    using_secret = is_secret_supabase_key(raw_key)
    configured = is_supabase_configured()
    config_error = (
        "SUPABASE_ANON_KEY contains a secret key (sb_secret_...). "
        "Please replace it with your public Publishable / anon key (sb_publishable_... or eyJ...) "
        "and set SUPABASE_URL to https://YOUR_PROJECT_REF.supabase.co (without /rest/v1)."
        if using_secret
        else None
    )
    if request.method == "GET":
        if _ensure_valid_admin_token():
            return redirect(url_for("admin.dashboard"))
        return render_template(
            "admin/login.html",
            csrf_token=_get_csrf_token(),
            supabase_configured=configured,
            error=config_error,
        )

    if not _verify_csrf():
        return render_template(
            "admin/login.html",
            csrf_token=_get_csrf_token(),
            supabase_configured=configured,
            error="Session expired. Please refresh and try again.",
        ), 403

    if not configured:
        return render_template(
            "admin/login.html",
            csrf_token=_get_csrf_token(),
            supabase_configured=False,
            error="Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_ANON_KEY to your .env file.",
        ), 503

    email = (request.form.get("email") or "").strip().lower()
    password = request.form.get("password") or ""
    if not email or not password:
        return render_template(
            "admin/login.html",
            csrf_token=_get_csrf_token(),
            supabase_configured=configured,
            error="Please enter both your email and password.",
        ), 400

    client = SupabaseClient()
    try:
        auth_data = client.sign_in_with_password(email, password)
        access_token = auth_data.get("access_token")
        user = auth_data.get("user") or {}
        user_id = user.get("id")
        if not access_token or not user_id:
            raise SupabaseError("Invalid authentication response.", status_code=401)

        admin_row = client.is_admin_user(user_id, access_token)
        if not admin_row:
            client.sign_out(access_token)
            return render_template(
                "admin/login.html",
                csrf_token=_get_csrf_token(),
                supabase_configured=configured,
                error="This account is not authorized as a portfolio administrator.",
            ), 403

        _store_admin_session(auth_data, admin_row)
        return redirect(url_for("admin.dashboard"))
    except SupabaseError as exc:
        err_code = ""
        if isinstance(exc.detail, dict):
            err_code = str(exc.detail.get("error_code") or "").lower()
        if err_code == "email_not_confirmed":
            msg = "Email not confirmed yet in Supabase. Go to Authentication → Users, click your user, and confirm the email."
        elif err_code == "invalid_credentials":
            msg = "Invalid email or password. Double-check the user exists in Supabase Authentication → Users."
        else:
            msg = exc.message
        return render_template(
            "admin/login.html",
            csrf_token=_get_csrf_token(),
            supabase_configured=configured,
            error=msg,
        ), 401 if exc.status_code in (400, 401) else 500


@admin_bp.route("/logout", methods=["POST"])
def logout():
    if _verify_csrf():
        token = session.get("sb_access_token")
        if token and is_supabase_configured():
            SupabaseClient().sign_out(token)
        _clear_admin_session()
    return redirect(url_for("admin.login"))


@admin_bp.route("/")
@admin_required(is_api=False)
def dashboard():
    sb_url, _ = get_supabase_config()
    return render_template(
        "admin/dashboard.html",
        csrf_token=_get_csrf_token(),
        admin_email=session.get("admin_email", ""),
        admin_role=session.get("admin_role", "admin"),
        supabase_url=sb_url,
    )


# =============================================================================
# Protected Admin REST API
# =============================================================================

@admin_bp.route("/api/overview", methods=["GET"])
@admin_required(is_api=True)
def api_overview():
    token = _ensure_valid_admin_token()
    client = SupabaseClient()
    try:
        projects = client.select("projects", access_token=token, params={"select": "id,status,is_featured,category"})
        documents = client.select("documents", access_token=token, params={"select": "id,is_public,category"})
        skills = client.select("skills", access_token=token, params={"select": "id,is_published"})
        education = client.select("education", access_token=token, params={"select": "id"})
        experience = client.select("experience", access_token=token, params={"select": "id"})
        achievements = client.select("achievements", access_token=token, params={"select": "id"})
        return jsonify({
            "projects_total": len(projects),
            "projects_published": sum(1 for p in projects if p.get("status") == "published"),
            "projects_draft": sum(1 for p in projects if p.get("status") == "draft"),
            "documents_total": len(documents),
            "documents_public": sum(1 for d in documents if d.get("is_public")),
            "skills_total": len(skills),
            "education_total": len(education),
            "experience_total": len(experience),
            "achievements_total": len(achievements),
        })
    except SupabaseError as exc:
        return jsonify({"error": exc.message}), exc.status_code


@admin_bp.route("/api/<table>", methods=["GET"])
@admin_required(is_api=True)
def api_list(table: str):
    if table not in TABLE_CONFIG:
        return jsonify({"error": "Unknown resource."}), 404
    token = _ensure_valid_admin_token()
    client = SupabaseClient()
    params = {"select": "*", "order": TABLE_CONFIG[table]["order"]}
    project_id = request.args.get("project_id")
    if table == "project_images" and project_id and UUID_RE.match(project_id):
        params["project_id"] = f"eq.{project_id}"
    try:
        rows = client.select(table, access_token=token, params=params)
        return jsonify({"items": rows})
    except SupabaseError as exc:
        return jsonify({"error": exc.message}), exc.status_code


@admin_bp.route("/api/<table>", methods=["POST"])
@admin_required(is_api=True)
def api_create(table: str):
    if table not in TABLE_CONFIG:
        return jsonify({"error": "Unknown resource."}), 404
    if not TABLE_CONFIG[table]["allow_create"]:
        return jsonify({"error": "Creation not permitted for this resource."}), 405
    raw = request.get_json(silent=True) or {}
    payload = _clean_payload(table, raw)
    url_err = _validate_urls(payload)
    if url_err:
        return jsonify({"error": url_err}), 400
    token = _ensure_valid_admin_token()
    try:
        created = SupabaseClient().insert(table, payload, access_token=token)
        return jsonify({"item": created}), 201
    except SupabaseError as exc:
        return jsonify({"error": exc.message}), exc.status_code


@admin_bp.route("/api/<table>/<item_id>", methods=["PATCH"])
@admin_required(is_api=True)
def api_update(table: str, item_id: str):
    if table not in TABLE_CONFIG:
        return jsonify({"error": "Unknown resource."}), 404
    if not UUID_RE.match(item_id):
        return jsonify({"error": "Invalid identifier."}), 400
    raw = request.get_json(silent=True) or {}
    payload = _clean_payload(table, raw)
    url_err = _validate_urls(payload)
    if url_err:
        return jsonify({"error": url_err}), 400
    if not payload:
        return jsonify({"error": "No editable fields provided."}), 400
    token = _ensure_valid_admin_token()
    try:
        updated = SupabaseClient().update(table, item_id, payload, access_token=token)
        return jsonify({"item": updated})
    except SupabaseError as exc:
        return jsonify({"error": exc.message}), exc.status_code


@admin_bp.route("/api/<table>/<item_id>", methods=["DELETE"])
@admin_required(is_api=True)
def api_delete(table: str, item_id: str):
    if table not in TABLE_CONFIG:
        return jsonify({"error": "Unknown resource."}), 404
    if not TABLE_CONFIG[table]["allow_delete"]:
        return jsonify({"error": "Deletion not permitted for this resource."}), 405
    if not UUID_RE.match(item_id):
        return jsonify({"error": "Invalid identifier."}), 400
    token = _ensure_valid_admin_token()
    client = SupabaseClient()
    try:
        client.delete(table, item_id, access_token=token)
        return jsonify({"deleted": True, "id": item_id})
    except SupabaseError as exc:
        return jsonify({"error": exc.message}), exc.status_code


# =============================================================================
# Storage Uploads, Signed URLs & Deletion
# =============================================================================

@admin_bp.route("/api/upload", methods=["POST"])
@admin_required(is_api=True)
def api_upload():
    bucket = (request.form.get("bucket") or "").strip()
    if bucket not in BUCKET_RULES:
        return jsonify({"error": "Invalid storage bucket."}), 400

    uploaded = request.files.get("file")
    if not uploaded or not uploaded.filename:
        return jsonify({"error": "Please select a file to upload."}), 400

    rules = BUCKET_RULES[bucket]
    _, ext = os.path.splitext(uploaded.filename)
    ext = ext.lower()
    content_type = (uploaded.mimetype or "").lower()

    if ext not in rules["exts"]:
        allowed = ", ".join(sorted(rules["exts"]))
        return jsonify({"error": f"Unsupported file type '{ext}'. Allowed: {allowed}"}), 400
    if content_type and content_type not in rules["mimes"]:
        return jsonify({"error": f"Unsupported MIME type '{content_type}'."}), 400

    file_bytes = uploaded.read()
    if not file_bytes:
        return jsonify({"error": "Uploaded file is empty."}), 400
    if len(file_bytes) > rules["max_bytes"]:
        max_mb = rules["max_bytes"] // (1024 * 1024)
        return jsonify({"error": f"File exceeds {max_mb} MB limit for '{bucket}'."}), 400

    folder = re.sub(r"[^a-zA-Z0-9_-]+", "", (request.form.get("folder") or "").strip())
    safe_name = _sanitize_filename(uploaded.filename)
    object_path = f"{folder}/{safe_name}" if folder else safe_name

    token = _ensure_valid_admin_token()
    client = SupabaseClient()
    try:
        public_url = client.upload_file(
            bucket,
            object_path,
            file_bytes,
            content_type or "application/octet-stream",
            access_token=token,
        )
        return jsonify({
            "storage_bucket": bucket,
            "storage_path": object_path,
            "is_public": rules["public"],
            "file_url": public_url if rules["public"] else "",
        }), 201
    except SupabaseError as exc:
        return jsonify({"error": exc.message}), exc.status_code


@admin_bp.route("/api/storage/signed-url", methods=["POST"])
@admin_required(is_api=True)
def api_signed_url():
    raw = request.get_json(silent=True) or {}
    bucket = (raw.get("bucket") or "").strip()
    path = (raw.get("path") or "").strip()
    if bucket not in BUCKET_RULES or not path:
        return jsonify({"error": "Bucket and path are required."}), 400
    token = _ensure_valid_admin_token()
    try:
        signed = SupabaseClient().create_signed_url(
            bucket, path, access_token=token, expires_in=300
        )
        return jsonify({"signed_url": signed})
    except SupabaseError as exc:
        return jsonify({"error": exc.message}), exc.status_code


@admin_bp.route("/api/storage/delete", methods=["POST"])
@admin_required(is_api=True)
def api_storage_delete():
    raw = request.get_json(silent=True) or {}
    bucket = (raw.get("bucket") or "").strip()
    path = (raw.get("path") or "").strip()
    if bucket not in BUCKET_RULES or not path:
        return jsonify({"error": "Bucket and path are required."}), 400
    token = _ensure_valid_admin_token()
    try:
        SupabaseClient().delete_file(bucket, path, access_token=token)
        return jsonify({"deleted": True})
    except SupabaseError as exc:
        return jsonify({"error": exc.message}), exc.status_code
