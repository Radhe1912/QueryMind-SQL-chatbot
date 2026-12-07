import logging
from sqlalchemy import create_engine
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


def init_db():
    import app.models  # noqa
    Base.metadata.create_all(bind=engine)

# Ensure tables exist
init_db()

