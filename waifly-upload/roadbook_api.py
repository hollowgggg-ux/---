"""SQLite storage, validation and authentication for the roadbook catalog.

The module deliberately uses only the Python standard library so the site can be
hosted on a small Python server without a separate database service.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import math
import os
import secrets
import sqlite3
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
STATUSES = {"draft", "pending", "published", "rejected"}
SESSION_COOKIE = "roadbook_session"
SESSION_SECONDS = 8 * 60 * 60


class ValidationError(ValueError):
    """A user supplied value does not pass validation."""


class AuthNotConfigured(RuntimeError):
    """The administrator password has not been configured."""


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _text(value, field: str, *, required: bool = True, min_length: int = 1, max_length: int = 500) -> str:
    if value is None:
        value = ""
    if not isinstance(value, str):
        raise ValidationError(f"Поле «{field}» должно быть текстом.")
    value = value.strip()
    if required and len(value) < min_length:
        raise ValidationError(f"Заполните поле «{field}» (минимум {min_length} символа).")
    if not required and not value:
        return ""
    if len(value) > max_length:
        raise ValidationError(f"Поле «{field}» слишком длинное (максимум {max_length} символов).")
    return value


def _optional_url(value, field: str) -> str:
    value = _text(value, field, required=False, max_length=500)
    if not value:
        return ""
    # Relative links are useful for the built-in route and locally hosted files.
    if value.startswith(("./", "/", "#")):
        return value
    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValidationError(f"Поле «{field}» должно содержать http/HTTPS-ссылку.")
    if parsed.username or parsed.password:
        raise ValidationError(f"В ссылке «{field}» не должны быть логин и пароль.")
    return value


def _distance(value) -> float | None:
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        raise ValidationError("Некорректное расстояние.")
    try:
        number = float(value)
    except (TypeError, ValueError) as error:
        raise ValidationError("Расстояние должно быть числом.") from error
    if not math.isfinite(number) or number <= 0 or number > 20000:
        raise ValidationError("Расстояние должно быть больше нуля и не больше 20 000 км.")
    return round(number, 3)


def _stops(value, origin: str, destination: str) -> list[str]:
    if value is None:
        raw = []
    elif isinstance(value, str):
        raw = value.splitlines()
    elif isinstance(value, list):
        raw = value
    else:
        raise ValidationError("Точки маршрута должны быть списком или строкой.")
    result = []
    for item in raw:
        if not isinstance(item, str):
            raise ValidationError("Каждая точка маршрута должна быть текстом.")
        item = item.strip()
        if item:
            result.append(_text(item, "точка маршрута", min_length=2, max_length=160))
    if not result:
        result = [origin, destination]
    if len(result) > 50:
        raise ValidationError("В одном маршруте может быть не больше 50 точек.")
    if len(result) < 2:
        raise ValidationError("Укажите хотя бы две точки маршрута.")
    return result


def validate_route(payload, current=None) -> dict:
    """Validate a complete route, merging partial updates with ``current``."""
    if not isinstance(payload, dict):
        raise ValidationError("Ожидается объект с данными маршрута.")
    current = current or {}

    def value(key, default=""):
        return payload[key] if key in payload else current.get(key, default)

    title = _text(value("title"), "название", min_length=2, max_length=160)
    description = _text(value("description"), "описание", min_length=10, max_length=5000)
    origin = _text(value("origin"), "начало", min_length=2, max_length=120)
    destination = _text(value("destination"), "конец", min_length=2, max_length=120)
    return {
        "title": title,
        "description": description,
        "origin": origin,
        "destination": destination,
        "distance_km": _distance(value("distance_km", None)),
        "duration": _text(value("duration"), "время в пути", required=False, max_length=80),
        "stops": _stops(value("stops", []), origin, destination),
        "details_url": _optional_url(value("details_url"), "ссылка на описание"),
        "export_url": _optional_url(value("export_url"), "ссылка на файлы маршрута"),
        "author_name": _text(value("author_name"), "автор", required=False, max_length=120),
        "contact": _text(value("contact"), "контакт", required=False, max_length=200),
    }


def _row_dict(row: sqlite3.Row) -> dict:
    data = dict(row)
    try:
        data["stops"] = json.loads(data.get("stops") or "[]")
    except (TypeError, json.JSONDecodeError):
        data["stops"] = []
    return data


def _public_dict(row: sqlite3.Row) -> dict:
    data = _row_dict(row)
    # Contact details and moderation metadata are never sent to public visitors.
    for key in ("contact", "author_name", "source", "status", "created_at", "updated_at"):
        data.pop(key, None)
    return data


class RoadbookStore:
    def __init__(self, db_path=None, seed_path=None):
        self.db_path = Path(db_path or os.environ.get("ROADBOOK_DB", ROOT / "data" / "roadbook.sqlite3"))
        self.seed_path = Path(seed_path or ROOT / "seed-routes.json")
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_db()

    @contextmanager
    def _connection(self):
        connection = sqlite3.connect(str(self.db_path), timeout=10)
        connection.row_factory = sqlite3.Row
        connection.execute("PRAGMA busy_timeout = 5000")
        try:
            yield connection
            connection.commit()
        except Exception:
            connection.rollback()
            raise
        finally:
            connection.close()

    def _init_db(self):
        with self._connection() as connection:
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS routes (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    description TEXT NOT NULL,
                    origin TEXT NOT NULL,
                    destination TEXT NOT NULL,
                    distance_km REAL,
                    duration TEXT NOT NULL DEFAULT '',
                    stops TEXT NOT NULL DEFAULT '[]',
                    details_url TEXT NOT NULL DEFAULT '',
                    export_url TEXT NOT NULL DEFAULT '',
                    author_name TEXT NOT NULL DEFAULT '',
                    contact TEXT NOT NULL DEFAULT '',
                    source TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    published_at TEXT
                );
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    expires_at REAL NOT NULL
                );
                """
            )
            count = connection.execute("SELECT COUNT(*) FROM routes").fetchone()[0]
            if count == 0 and self.seed_path.exists():
                self._seed(connection)

    def _seed(self, connection):
        with self.seed_path.open("r", encoding="utf-8") as handle:
            seed_routes = json.load(handle)
        if not isinstance(seed_routes, list):
            raise ValueError("seed-routes.json must contain a list")
        for seed in seed_routes:
            data = validate_route(seed)
            route_id = _text(seed.get("id"), "id seed", min_length=2, max_length=100)
            timestamp = utc_now()
            connection.execute(
                """
                INSERT INTO routes (
                    id, title, description, origin, destination, distance_km, duration,
                    stops, details_url, export_url, author_name, contact, source, status,
                    created_at, updated_at, published_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    route_id, data["title"], data["description"], data["origin"], data["destination"],
                    data["distance_km"], data["duration"], json.dumps(data["stops"], ensure_ascii=False),
                    data["details_url"], data["export_url"], data["author_name"], data["contact"],
                    "owner", "published", timestamp, timestamp, timestamp,
                ),
            )

    def list_public(self) -> list[dict]:
        with self._connection() as connection:
            rows = connection.execute(
                "SELECT * FROM routes WHERE status = 'published' ORDER BY published_at DESC, created_at DESC"
            ).fetchall()
        return [_public_dict(row) for row in rows]

    def get_public(self, route_id: str):
        with self._connection() as connection:
            row = connection.execute(
                "SELECT * FROM routes WHERE id = ? AND status = 'published'", (route_id,)
            ).fetchone()
        return _public_dict(row) if row else None

    def list_admin(self) -> list[dict]:
        with self._connection() as connection:
            rows = connection.execute(
                """
                SELECT * FROM routes
                ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'draft' THEN 1 ELSE 2 END,
                         created_at DESC
                """
            ).fetchall()
        return [_row_dict(row) for row in rows]

    def get_admin(self, route_id: str):
        with self._connection() as connection:
            row = connection.execute("SELECT * FROM routes WHERE id = ?", (route_id,)).fetchone()
        return _row_dict(row) if row else None

    def _insert(self, data: dict, route_id: str, source: str, status: str) -> dict:
        timestamp = utc_now()
        published_at = timestamp if status == "published" else None
        with self._connection() as connection:
            connection.execute(
                """
                INSERT INTO routes (
                    id, title, description, origin, destination, distance_km, duration,
                    stops, details_url, export_url, author_name, contact, source, status,
                    created_at, updated_at, published_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    route_id, data["title"], data["description"], data["origin"], data["destination"],
                    data["distance_km"], data["duration"], json.dumps(data["stops"], ensure_ascii=False),
                    data["details_url"], data["export_url"], data["author_name"], data["contact"],
                    source, status, timestamp, timestamp, published_at,
                ),
            )
        return self.get_admin(route_id)

    def create_route(self, payload: dict, *, source: str = "owner", status: str = "draft") -> dict:
        if not isinstance(status, str) or status not in STATUSES:
            raise ValidationError("Неизвестный статус маршрута.")
        data = validate_route(payload)
        return self._insert(data, f"route_{uuid.uuid4().hex}", source, status)

    def submit_route(self, payload: dict) -> dict:
        data = validate_route(payload)
        return self._insert(data, f"submission_{uuid.uuid4().hex}", "visitor", "pending")

    def update_route(self, route_id: str, payload: dict):
        existing = self.get_admin(route_id)
        if not existing:
            return None
        data = validate_route(payload, current=existing)
        status = payload.get("status", existing["status"]) if isinstance(payload, dict) else existing["status"]
        if not isinstance(status, str) or status not in STATUSES:
            raise ValidationError("Неизвестный статус маршрута.")
        published_at = existing.get("published_at")
        if status == "published" and not published_at:
            published_at = utc_now()
        with self._connection() as connection:
            connection.execute(
                """
                UPDATE routes SET title = ?, description = ?, origin = ?, destination = ?,
                    distance_km = ?, duration = ?, stops = ?, details_url = ?, export_url = ?,
                    author_name = ?, contact = ?, status = ?, updated_at = ?, published_at = ?
                WHERE id = ?
                """,
                (
                    data["title"], data["description"], data["origin"], data["destination"],
                    data["distance_km"], data["duration"], json.dumps(data["stops"], ensure_ascii=False),
                    data["details_url"], data["export_url"], data["author_name"], data["contact"],
                    status, utc_now(), published_at, route_id,
                ),
            )
        return self.get_admin(route_id)

    def create_session(self, password: str, expected_password: str):
        if not expected_password:
            raise AuthNotConfigured("Пароль администратора не настроен.")
        if not isinstance(password, str) or not hmac.compare_digest(password, expected_password):
            return None
        token = secrets.token_urlsafe(32)
        expires_at = time.time() + SESSION_SECONDS
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        with self._connection() as connection:
            connection.execute("DELETE FROM sessions WHERE expires_at <= ?", (time.time(),))
            connection.execute(
                "INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)", (token_hash, expires_at)
            )
        return token, expires_at

    def authenticate(self, token: str) -> bool:
        if not token:
            return False
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        with self._connection() as connection:
            row = connection.execute(
                "SELECT expires_at FROM sessions WHERE token_hash = ?", (token_hash,)
            ).fetchone()
            if not row:
                return False
            if row["expires_at"] <= time.time():
                connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
                return False
        return True

    def revoke_session(self, token: str):
        if not token:
            return
        token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
        with self._connection() as connection:
            connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
