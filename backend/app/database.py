import sqlite3
import os
from contextlib import contextmanager
from pathlib import Path

DB_PATH = os.path.join(os.path.dirname(__file__), "locallink.db")
QUERIES_DIR = Path(__file__).parent / "queries"

def get_db_connection():
    conn = sqlite3.connect(
        DB_PATH,
        isolation_level=None,
        timeout=5,
        check_same_thread=False,
    )
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


def get_db():
    conn = get_db_connection()
    try:
        yield conn
    finally:
        conn.close()


@contextmanager
def write_transaction(conn):
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield
        conn.execute("COMMIT")
    except Exception:
        if conn.in_transaction:
            conn.execute("ROLLBACK")
        raise


def load_sql(filename: str) -> str:
    """Load SQL query from file"""
    with open(QUERIES_DIR / filename, 'r') as f:
        return f.read().strip()

def init_db():
    """Initialize the database schema and seed data safely on repeated runs."""
    conn = get_db_connection()
    try:
        init_sql = "\n".join(
            (
                "BEGIN IMMEDIATE;",
                load_sql("schema.sql"),
                load_sql("seed.sql"),
                "COMMIT;",
            )
        )
        conn.executescript(init_sql)
    except Exception:
        if conn.in_transaction:
            conn.rollback()
        raise
    finally:
        conn.close()

    print(f"Database initialized at: {DB_PATH}")

if __name__ == "__main__":
    init_db()