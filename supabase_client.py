"""Lightweight, dependency-free Supabase REST, Auth, and Storage client.

Uses only Python's standard library (urllib) so it runs cleanly on Windows and
Vercel serverless without native binary dependencies. Never uses or exposes a
Supabase service-role key — all admin operations run with the signed-in admin's
own JWT access token so PostgreSQL RLS and Storage RLS remain enforced.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.parse
import urllib.request
from typing import Any


class SupabaseError(Exception):
    """Structured error raised when a Supabase HTTP call fails."""

    def __init__(self, message: str, status_code: int = 500, detail: Any = None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.detail = detail


def is_secret_supabase_key(key: str) -> bool:
    """Detect Supabase secret/service keys that must NEVER be placed in SUPABASE_ANON_KEY."""
    return (key or "").strip().startswith("sb_secret_")


def get_supabase_config() -> tuple[str, str]:
    url = (os.getenv("SUPABASE_URL") or "").strip().rstrip("/")
    # Strip accidental API path suffixes if pasted from Supabase REST docs
    for suffix in ("/rest/v1", "/auth/v1", "/storage/v1"):
        if url.endswith(suffix):
            url = url[: -len(suffix)].rstrip("/")
    anon_key = (os.getenv("SUPABASE_ANON_KEY") or "").strip()
    return url, anon_key


def is_supabase_configured() -> bool:
    url, anon_key = get_supabase_config()
    return bool(
        url
        and anon_key
        and "YOUR_PROJECT_REF" not in url
        and not is_secret_supabase_key(anon_key)
    )


class SupabaseClient:
    def __init__(self, url: str | None = None, anon_key: str | None = None):
        cfg_url, cfg_key = get_supabase_config()
        self.url = (url if url is not None else cfg_url).rstrip("/")
        self.anon_key = anon_key if anon_key is not None else cfg_key

    def _require_config(self) -> None:
        if not self.url or not self.anon_key or "YOUR_PROJECT_REF" in self.url:
            raise SupabaseError(
                "Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_ANON_KEY to your .env file.",
                status_code=503,
            )

    def _request(
        self,
        method: str,
        path: str,
        *,
        access_token: str | None = None,
        params: dict[str, str] | None = None,
        json_body: Any = None,
        raw_body: bytes | None = None,
        extra_headers: dict[str, str] | None = None,
        timeout: int = 15,
    ) -> tuple[int, Any]:
        self._require_config()
        full_url = f"{self.url}{path}"
        if params:
            full_url = f"{full_url}?{urllib.parse.urlencode(params)}"

        headers: dict[str, str] = {
            "apikey": self.anon_key,
        }
        # Only send Authorization: Bearer for a user JWT or legacy JWT anon key (eyJ...).
        # Newer Supabase publishable keys (sb_publishable_...) authenticate via the apikey header.
        if access_token:
            headers["Authorization"] = f"Bearer {access_token}"
        elif self.anon_key.startswith("eyJ"):
            headers["Authorization"] = f"Bearer {self.anon_key}"
        data: bytes | None = raw_body
        if json_body is not None:
            data = json.dumps(json_body).encode("utf-8")
            headers["Content-Type"] = "application/json"
        if extra_headers:
            headers.update(extra_headers)

        req = urllib.request.Request(full_url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                body = resp.read()
                if not body:
                    return resp.status, None
                content_type = resp.headers.get("Content-Type", "")
                if "application/json" in content_type:
                    return resp.status, json.loads(body.decode("utf-8"))
                return resp.status, body.decode("utf-8", errors="replace")
        except urllib.error.HTTPError as exc:
            body = exc.read()
            detail: Any = None
            message = f"Supabase request failed ({exc.code})"
            if body:
                try:
                    detail = json.loads(body.decode("utf-8"))
                    if isinstance(detail, dict):
                        message = (
                            detail.get("msg")
                            or detail.get("message")
                            or detail.get("error_description")
                            or detail.get("error")
                            or message
                        )
                except Exception:
                    detail = body.decode("utf-8", errors="replace")
            raise SupabaseError(message, status_code=exc.code, detail=detail) from exc
        except urllib.error.URLError as exc:
            raise SupabaseError(
                f"Could not reach Supabase: {exc.reason}", status_code=502
            ) from exc

    # ------------------------------------------------------------------
    # Authentication
    # ------------------------------------------------------------------
    def sign_in_with_password(self, email: str, password: str) -> dict[str, Any]:
        _, data = self._request(
            "POST",
            "/auth/v1/token",
            params={"grant_type": "password"},
            json_body={"email": email, "password": password},
        )
        return data or {}

    def refresh_session(self, refresh_token: str) -> dict[str, Any]:
        _, data = self._request(
            "POST",
            "/auth/v1/token",
            params={"grant_type": "refresh_token"},
            json_body={"refresh_token": refresh_token},
        )
        return data or {}

    def get_user(self, access_token: str) -> dict[str, Any]:
        _, data = self._request("GET", "/auth/v1/user", access_token=access_token)
        return data or {}

    def sign_out(self, access_token: str) -> None:
        try:
            self._request("POST", "/auth/v1/logout", access_token=access_token)
        except SupabaseError:
            pass

    def is_admin_user(self, user_id: str, access_token: str) -> dict[str, Any] | None:
        _, rows = self._request(
            "GET",
            "/rest/v1/admin_users",
            access_token=access_token,
            params={"user_id": f"eq.{user_id}", "select": "user_id,email,role"},
        )
        if isinstance(rows, list) and rows:
            return rows[0]
        return None

    # ------------------------------------------------------------------
    # PostgREST Table CRUD
    # ------------------------------------------------------------------
    def select(
        self,
        table: str,
        *,
        access_token: str | None = None,
        params: dict[str, str] | None = None,
    ) -> list[dict[str, Any]]:
        query = dict(params or {})
        query.setdefault("select", "*")
        _, data = self._request(
            "GET",
            f"/rest/v1/{table}",
            access_token=access_token,
            params=query,
        )
        return data if isinstance(data, list) else []

    def insert(
        self,
        table: str,
        payload: dict[str, Any],
        *,
        access_token: str,
    ) -> dict[str, Any]:
        _, data = self._request(
            "POST",
            f"/rest/v1/{table}",
            access_token=access_token,
            json_body=payload,
            extra_headers={"Prefer": "return=representation"},
        )
        if isinstance(data, list) and data:
            return data[0]
        return data or {}

    def update(
        self,
        table: str,
        item_id: str,
        payload: dict[str, Any],
        *,
        access_token: str,
    ) -> dict[str, Any]:
        _, data = self._request(
            "PATCH",
            f"/rest/v1/{table}",
            access_token=access_token,
            params={"id": f"eq.{item_id}"},
            json_body=payload,
            extra_headers={"Prefer": "return=representation"},
        )
        if isinstance(data, list) and data:
            return data[0]
        return data or {}

    def delete(
        self,
        table: str,
        item_id: str,
        *,
        access_token: str,
    ) -> None:
        self._request(
            "DELETE",
            f"/rest/v1/{table}",
            access_token=access_token,
            params={"id": f"eq.{item_id}"},
        )

    # ------------------------------------------------------------------
    # Storage Operations
    # ------------------------------------------------------------------
    def upload_file(
        self,
        bucket: str,
        object_path: str,
        file_bytes: bytes,
        content_type: str,
        *,
        access_token: str,
        upsert: bool = True,
    ) -> str:
        encoded_path = urllib.parse.quote(object_path.lstrip("/"), safe="/")
        self._request(
            "POST",
            f"/storage/v1/object/{bucket}/{encoded_path}",
            access_token=access_token,
            raw_body=file_bytes,
            extra_headers={
                "Content-Type": content_type,
                "x-upsert": "true" if upsert else "false",
            },
            timeout=30,
        )
        return f"{self.url}/storage/v1/object/public/{bucket}/{encoded_path}"

    def create_signed_url(
        self,
        bucket: str,
        object_path: str,
        *,
        access_token: str,
        expires_in: int = 300,
    ) -> str:
        encoded_path = urllib.parse.quote(object_path.lstrip("/"), safe="/")
        _, data = self._request(
            "POST",
            f"/storage/v1/object/sign/{bucket}/{encoded_path}",
            access_token=access_token,
            json_body={"expiresIn": expires_in},
        )
        signed = (data or {}).get("signedURL") or (data or {}).get("signedUrl") or ""
        if not signed:
            raise SupabaseError("Could not generate signed URL.", status_code=500)
        if signed.startswith("http"):
            return signed
        return f"{self.url}/storage/v1{signed}"

    def delete_file(
        self,
        bucket: str,
        object_path: str,
        *,
        access_token: str,
    ) -> None:
        encoded_path = urllib.parse.quote(object_path.lstrip("/"), safe="/")
        self._request(
            "DELETE",
            f"/storage/v1/object/{bucket}/{encoded_path}",
            access_token=access_token,
        )
