from pathlib import Path
import sqlite3


BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATABASE = DATA_DIR / "wallkihealth.db"
LEGACY_DATABASE = DATA_DIR / "astrovital.db"
if not DATABASE.exists() and LEGACY_DATABASE.exists():
    LEGACY_DATABASE.replace(DATABASE)
SCHEMA = BASE_DIR / "schema.sql"


def connect():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def initialize():
    with connect() as connection:
        connection.executescript(SCHEMA.read_text(encoding="utf-8"))
        user_columns = {row[1] for row in connection.execute("PRAGMA table_info(users)")}
        if "must_change_password" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0")
        if "auth_provider" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN auth_provider TEXT NOT NULL DEFAULT 'local'")
        if "provider_subject" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN provider_subject TEXT")
        if "crew_id" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN crew_id TEXT")
        if "is_master" not in user_columns:
            connection.execute("ALTER TABLE users ADD COLUMN is_master INTEGER NOT NULL DEFAULT 0")
        session_columns = {row[1] for row in connection.execute("PRAGMA table_info(sessions)")}
        if "auth_method" not in session_columns:
            connection.execute("ALTER TABLE sessions ADD COLUMN auth_method TEXT NOT NULL DEFAULT 'local'")
            connection.execute("DELETE FROM sessions")
        connection.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_provider_subject ON users(auth_provider,provider_subject) WHERE provider_subject IS NOT NULL")
        institution_columns = {row[1] for row in connection.execute("PRAGMA table_info(institution)")}
        if "google_registration_limit" not in institution_columns:
            connection.execute("ALTER TABLE institution ADD COLUMN google_registration_limit INTEGER NOT NULL DEFAULT 3")
        if "registration_contact_email" not in institution_columns:
            connection.execute("ALTER TABLE institution ADD COLUMN registration_contact_email TEXT NOT NULL DEFAULT 'ivanmoyahuaytan@gmail.com'")
        if "gemini_api_key" not in institution_columns:
            connection.execute("ALTER TABLE institution ADD COLUMN gemini_api_key TEXT NOT NULL DEFAULT ''")
        connection.execute("UPDATE invitations SET email='' WHERE used_at IS NULL")
        record_columns = {row[1] for row in connection.execute("PRAGMA table_info(health_records)")}
        if "crew_id" not in record_columns:
            connection.executescript("""
                ALTER TABLE health_records RENAME TO health_records_legacy;
                CREATE TABLE health_records (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT NOT NULL,
                    crew_id TEXT,
                    record_date TEXT NOT NULL,
                    payload TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    UNIQUE (crew_id, record_date),
                    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
                );
                INSERT INTO health_records (id,user_id,crew_id,record_date,payload,created_at,updated_at)
                SELECT id,user_id,NULL,record_date,payload,created_at,updated_at FROM health_records_legacy;
                DROP TABLE health_records_legacy;
            """)

