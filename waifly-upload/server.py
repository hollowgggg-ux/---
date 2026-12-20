"""Static roadbook server plus the small catalog/moderation API.

Run with ``python3 server.py``.  The administrator password is read from
ROADBOOK_ADMIN_PASSWORD and is never stored in the repository.
"""
from __future__ import annotations

import json
import os
import posixpath
import re
import sqlite3
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from roadbook_api import AuthNotConfigured, RoadbookStore, SESSION_COOKIE, SESSION_SECONDS, ValidationError

ROOT = Path(__file__).resolve().parent
MAX_JSON_BODY = 64 * 1024
ROUTE_ID = re.compile(r"^[A-Za-z0-9_-]{2,100}$")

# Only these files and asset types are exposed by the static file server.
# In particular, do not expose the SQLite database, backend code, videos,
# browser-test artifacts, or the Git directory on a public deployment.
PUBLIC_FILES = {
    "index.html",
    "catalog.html",
    "admin.html",
    "styles.css",
    "catalog.css",
    "app.js",
    "catalog.js",
    "admin.js",
    "route-data.js",
    "places-data.js",
    "fuel-data.js",
    "cost-data.js",
    "vendor/leaflet/LICENSE",
}
PUBLIC_PREFIXES = {
    "assets/": {".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"},
    "vendor/": {".js", ".css", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".woff", ".woff2", ".ttf", ".map"},
    "routes/": {".js", ".gpx", ".kml", ".csv"},
}


class RoadbookServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, server_address, handler_class, store: RoadbookStore):
        self.store = store
        super().__init__(server_address, handler_class)


class RoadbookHandler(SimpleHTTPRequestHandler):
    server_version = "Roadbook/1.0"
    sys_version = ""

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("directory", str(ROOT))
        super().__init__(*args, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def do_GET(self):
        if urlsplit(self.path).path.startswith("/api/"):
            self._handle_api("GET")
        else:
            self._serve_static("GET")

    def do_HEAD(self):
        if not urlsplit(self.path).path.startswith("/api/"):
            self._serve_static("HEAD")
        else:
            self._send_json(405, {"error": "Method not allowed."})

    def do_POST(self):
        if urlsplit(self.path).path.startswith("/api/"):
            self._handle_api("POST")
        else:
            self._send_json(405, {"error": "Method not allowed."})

    def do_PATCH(self):
        if urlsplit(self.path).path.startswith("/api/"):
            self._handle_api("PATCH")
        else:
            self._send_json(405, {"error": "Method not allowed."})

    def do_DELETE(self):
        if urlsplit(self.path).path.startswith("/api/"):
            self._handle_api("DELETE")
        else:
            self._send_json(405, {"error": "Method not allowed."})

    def _static_relative(self):
        raw = unquote(urlsplit(self.path).path)
        if raw == "/":
            return "index.html"
        if not raw.startswith("/") or "\x00" in raw or raw.endswith("/"):
            return None
        if ".." in raw.split("/"):
            return None
        relative = posixpath.normpath(raw.lstrip("/"))
        if relative.startswith("../") or relative == "..":
            return None
        if relative in PUBLIC_FILES:
            return relative
        for prefix, extensions in PUBLIC_PREFIXES.items():
            if relative.startswith(prefix) and Path(relative).suffix.lower() in extensions:
                return relative
        return None

    def _serve_static(self, method: str):
        if not self._static_relative():
            self.send_error(404, "File not found")
            return
        if method == "HEAD":
            super().do_HEAD()
        else:
            super().do_GET()

    def _send_json(self, status: int, payload, headers=None):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        for key, value in (headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _json_body(self):
        raw_length = self.headers.get("Content-Length")
        if raw_length is None:
            raise ValidationError("Не указан Content-Length.")
        try:
            length = int(raw_length)
        except ValueError as error:
            raise ValidationError("Некорректный Content-Length.") from error
        if length < 0 or length > MAX_JSON_BODY:
            self.close_connection = True
            raise ValidationError("Слишком большой запрос.")
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as error:
            raise ValidationError("Некорректный JSON.") from error
        if not isinstance(payload, dict):
            raise ValidationError("Ожидается JSON-объект.")
        return payload

    def _session_token(self):
        cookie = SimpleCookie()
        try:
            cookie.load(self.headers.get("Cookie", ""))
        except Exception:
            return ""
        morsel = cookie.get(SESSION_COOKIE)
        return morsel.value if morsel else ""

    def _require_admin(self):
        token = self._session_token()
        if not token or not self.server.store.authenticate(token):
            self._send_json(401, {"error": "Требуется вход администратора."})
            return None
        return token

    def _same_origin(self):
        origin = self.headers.get("Origin")
        if origin and urlsplit(origin).netloc != self.headers.get("Host", ""):
            self._send_json(403, {"error": "Cross-origin request is not allowed."})
            return False
        return True

    def _route_id(self, path: str, prefix: str):
        route_id = unquote(path[len(prefix):])
        if not ROUTE_ID.fullmatch(route_id):
            self._send_json(404, {"error": "Маршрут не найден."})
            return None
        return route_id

    def _handle_api(self, method: str):
        try:
            path = unquote(urlsplit(self.path).path)
            store = self.server.store

            if path == "/api/health" and method == "GET":
                self._send_json(200, {"ok": True})
                return

            if path == "/api/routes" and method == "GET":
                self._send_json(200, {"routes": store.list_public()})
                return

            if path.startswith("/api/routes/") and method == "GET":
                route_id = self._route_id(path, "/api/routes/")
                if route_id:
                    route = store.get_public(route_id)
                    if not route:
                        self._send_json(404, {"error": "Опубликованный маршрут не найден."})
                    else:
                        self._send_json(200, {"route": route})
                return

            if path == "/api/submissions" and method == "POST":
                if not self._same_origin():
                    return
                route = store.submit_route(self._json_body())
                self._send_json(201, {"ok": True, "id": route["id"], "status": "pending"})
                return

            if path == "/api/auth/me" and method == "GET":
                self._send_json(200, {"authenticated": store.authenticate(self._session_token())})
                return

            if path == "/api/auth/login" and method == "POST":
                if not self._same_origin():
                    return
                payload = self._json_body()
                token_data = store.create_session(
                    payload.get("password", ""), os.environ.get("ROADBOOK_ADMIN_PASSWORD", "")
                )
                if not token_data:
                    self._send_json(401, {"error": "Неверный пароль."})
                    return
                token, expires_at = token_data
                secure = "; Secure" if os.environ.get("ROADBOOK_SECURE_COOKIE") == "1" else ""
                cookie = (
                    f"{SESSION_COOKIE}={token}; Path=/; HttpOnly; SameSite=Strict; "
                    f"Max-Age={SESSION_SECONDS}{secure}"
                )
                self._send_json(200, {"ok": True}, {"Set-Cookie": cookie})
                return

            if path == "/api/auth/logout" and method == "POST":
                if not self._same_origin():
                    return
                store.revoke_session(self._session_token())
                self._send_json(200, {"ok": True}, {
                    "Set-Cookie": f"{SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0"
                })
                return

            if path == "/api/admin/routes" and method == "GET":
                if self._require_admin():
                    self._send_json(200, {"routes": store.list_admin()})
                return

            if path == "/api/admin/routes" and method == "POST":
                if not self._require_admin() or not self._same_origin():
                    return
                payload = self._json_body()
                route = store.create_route(payload, source="owner", status=payload.get("status", "draft"))
                self._send_json(201, {"route": route})
                return

            if path.startswith("/api/admin/routes/") and method == "PATCH":
                if not self._require_admin() or not self._same_origin():
                    return
                route_id = self._route_id(path, "/api/admin/routes/")
                if not route_id:
                    return
                route = store.update_route(route_id, self._json_body())
                if not route:
                    self._send_json(404, {"error": "Маршрут не найден."})
                else:
                    self._send_json(200, {"route": route})
                return

            self._send_json(404, {"error": "API endpoint not found."})
        except ValidationError as error:
            self._send_json(400, {"error": str(error)})
        except AuthNotConfigured as error:
            self._send_json(503, {"error": str(error)})
        except (sqlite3.Error, OSError) as error:
            self.log_error("Database/static error: %s", error)
            self._send_json(500, {"error": "Внутренняя ошибка сервера."})
        except Exception as error:  # Keep API errors JSON instead of HTML stack traces.
            self.log_error("Unexpected API error: %s", error)
            self._send_json(500, {"error": "Внутренняя ошибка сервера."})


def main():
    port = int(os.environ.get("PORT", "8000"))
    store = RoadbookStore()
    server = RoadbookServer(("0.0.0.0", port), RoadbookHandler, store)
    print(f"Roadbook is running on http://0.0.0.0:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
