import argparse
import os
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx
from dotenv import load_dotenv

from app import database
from app.services.translation_service import TranslationError, translate


BACKEND_DIR = Path(__file__).resolve().parent
ENV_FILE = BACKEND_DIR / ".env"
API_HEALTH_URL = "http://127.0.0.1:8000/api/health"
VITE_HEALTH_URL = "http://127.0.0.1:5173/api/health"
REQUIRED_TABLES = {"contexts", "languages", "sessions", "participants", "messages"}
PLACEHOLDER_MARKERS = ("replace_with", "your_ilmu", "placeholder", "change_me")


def report(level: str, message: str) -> None:
    print(f"[{level}] {message}")


def check_environment() -> bool:
    load_dotenv(ENV_FILE)
    api_key = os.getenv("ILMU_API_KEY", "").strip()
    if not api_key:
        report("FAIL", f"ILMU_API_KEY is missing from {ENV_FILE} and the process environment.")
        return False
    if any(marker in api_key.lower() for marker in PLACEHOLDER_MARKERS):
        report("FAIL", "ILMU_API_KEY still looks like a placeholder.")
        return False

    report("PASS", "ILMU_API_KEY is configured (value hidden).")
    return True


def check_database() -> bool:
    db_path = Path(database.DB_PATH)
    if not db_path.is_file():
        report("FAIL", f"SQLite database not found: {db_path}")
        return False

    conn = None
    try:
        conn = database.get_db_connection()
        tables = {
            row["name"]
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table'"
            )
        }
        missing_tables = REQUIRED_TABLES - tables
        if missing_tables:
            report("FAIL", f"SQLite schema is missing tables: {', '.join(sorted(missing_tables))}")
            return False

        integrity = conn.execute("PRAGMA quick_check").fetchone()[0]
        if integrity != "ok":
            report("FAIL", f"SQLite quick_check reported: {integrity}")
            return False

        with ThreadPoolExecutor(max_workers=1) as executor:
            result = executor.submit(
                lambda: conn.execute("SELECT 1").fetchone()[0]
            ).result(timeout=3)
        if result != 1:
            report("FAIL", "SQLite connection did not pass the worker-thread check.")
            return False

        report("PASS", f"SQLite schema, integrity, and thread handoff are OK ({db_path}).")
        return True
    except (OSError, sqlite3.Error, TimeoutError) as exc:
        report("FAIL", f"SQLite check failed ({type(exc).__name__}).")
        return False
    finally:
        if conn is not None:
            conn.close()


def check_health(name: str, url: str, optional: bool = False):
    try:
        response = httpx.get(url, timeout=3)
    except httpx.RequestError as exc:
        level = "WARN" if optional else "FAIL"
        report(level, f"{name} is not reachable ({type(exc).__name__}): {url}")
        return None if optional else False

    if response.status_code != 200:
        report("FAIL", f"{name} returned HTTP {response.status_code}: {url}")
        return False

    try:
        payload = response.json()
    except ValueError:
        report("FAIL", f"{name} returned invalid JSON.")
        return False

    if not isinstance(payload, dict) or payload.get("status") != "ok":
        report("FAIL", f"{name} returned an unexpected health response.")
        return False

    report("PASS", f"{name} is healthy.")
    return True


def check_ilmu() -> bool:
    try:
        translate(
            {"name": "Diagnostic check", "instructions": ""},
            ("en", "English"),
            ("ms", "Malay"),
            [],
            "This is a short LocalLink diagnostic message.",
        )
    except TranslationError as exc:
        report("FAIL", f"ILMU translation check failed: {exc}")
        return False

    report("PASS", "ILMU accepted and returned a valid translation.")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Check LocalLink backend, SQLite, and translation configuration."
    )
    parser.add_argument(
        "--check-ilmu",
        action="store_true",
        help="Send one synthetic translation request to ILMU (may use API quota).",
    )
    args = parser.parse_args()

    print("LocalLink diagnostics")
    env_ok = check_environment()
    database_ok = check_database()
    api_ok = check_health("FastAPI", API_HEALTH_URL)
    vite_ok = check_health("Vite API proxy", VITE_HEALTH_URL, optional=True)

    checks_ok = env_ok and database_ok and api_ok and vite_ok is not False
    if args.check_ilmu:
        if env_ok:
            checks_ok = check_ilmu() and checks_ok
        else:
            report("SKIP", "ILMU request skipped because ILMU_API_KEY is not configured.")
    else:
        report("SKIP", "Live ILMU request not sent; use --check-ilmu to test it.")

    if checks_ok:
        report("PASS", "Required local checks passed.")
        return 0

    report("FAIL", "One or more required checks failed.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
