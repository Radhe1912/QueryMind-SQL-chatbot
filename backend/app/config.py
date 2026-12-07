import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+psycopg://postgres:postgres@localhost:5432/querymind_app"
)

# Fallback to local SQLite if PostgreSQL is not available for app internal state
FALLBACK_SQLITE_URL = f"sqlite:///{BASE_DIR}/querymind_app.db"

SECRET_KEY = os.getenv("SECRET_KEY")

def _ensure_valid_fernet_key(key_str: str | None) -> str:
    from cryptography.fernet import Fernet
    if key_str:
        try:
            Fernet(key_str.encode())
            return key_str
        except Exception:
            pass
    # Generate a permanent valid Fernet key and persist to .env
    new_key = Fernet.generate_key().decode()
    env_file = BASE_DIR / ".env"
    if env_file.exists():
        try:
            content = env_file.read_text()
            if "SECRET_KEY=" in content:
                import re
                content = re.sub(r"SECRET_KEY=.*", f"SECRET_KEY={new_key}", content)
            else:
                content += f"\nSECRET_KEY={new_key}\n"
            env_file.write_text(content)
        except Exception:
            pass
    return new_key

SECRET_KEY = _ensure_valid_fernet_key(SECRET_KEY)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
