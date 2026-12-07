import sqlite3
import os
from pathlib import Path

DB_PATH = os.path.join(os.path.dirname(__file__), "locallink.db")
QUERIES_DIR = Path(__file__).parent / "queries"

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def load_sql(filename: str) -> str:
    """Load SQL query from file"""
    with open(QUERIES_DIR / filename, 'r') as f:
        return f.read().strip()

def init_db():
    """Initialize database schema and seed data"""
    conn = get_db_connection()
    cursor = conn.cursor()

    schema_sql = load_sql("schema.sql")
    cursor.executescript(schema_sql)

    seed_sql = load_sql("seed.sql")
    cursor.executescript(seed_sql)
    
    conn.commit()
    conn.close()
    print(f"Database initialized at: {DB_PATH}")

if __name__ == "__main__":
    init_db()