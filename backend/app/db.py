import logging
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import DATABASE_URL, FALLBACK_SQLITE_URL

logger = logging.getLogger("querymind.db")

engine = None

try:
    # Attempt to connect to configured DATABASE_URL (PostgreSQL)
    test_engine = create_engine(
        DATABASE_URL,
        pool_pre_ping=True,
        connect_args={"connect_timeout": 3} if "postgresql" in DATABASE_URL else {}
    )
    with test_engine.connect() as conn:
        pass
    engine = test_engine
    logger.info("Connected to App DB via %s", DATABASE_URL.split("@")[-1] if "@" in DATABASE_URL else DATABASE_URL)
except Exception as e:
    logger.warning("Could not connect to configured DATABASE_URL (%s). Falling back to SQLite for QueryMind app metadata: %s", DATABASE_URL, e)
    engine = create_engine(
        FALLBACK_SQLITE_URL,
        connect_args={"check_same_thread": False}
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_columns():
    """Startup helper to add new columns to existing tables if missing."""
    try:
        inspector = inspect(engine)
        if "connections" in inspector.get_table_names():
            existing_cols = {col["name"] for col in inspector.get_columns("connections")}
            if "ai_notes" not in existing_cols:
                with engine.begin() as conn:
                    conn.execute(text("ALTER TABLE connections ADD COLUMN ai_notes TEXT"))
                logger.info("Added ai_notes column to connections table")
    except Exception as e:
        logger.warning("Failed to run _ensure_columns migration helper: %s", e)


def init_db():
    import app.models  # noqa
    Base.metadata.create_all(bind=engine)
    _ensure_columns()

# Ensure tables exist
init_db()

