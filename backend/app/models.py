from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from app.db import Base


class Connection(Base):
    __tablename__ = "connections"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)
    host = Column(String(255), nullable=False)
    port = Column(Integer, nullable=False, default=5432)
    database_name = Column(String(100), nullable=False)
    username = Column(String(100), nullable=False)
    password_encrypted = Column(Text, nullable=False)
    ssl_mode = Column(String(20), nullable=False, default="prefer")
    schema_text = Column(Text, nullable=True)
    schema_updated_at = Column(DateTime(timezone=True), nullable=True)
    ai_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    logs = relationship("QueryLog", back_populates="connection", cascade="all, delete-orphan")
    question_history = relationship("QuestionHistory", back_populates="connection", cascade="all, delete-orphan")


class QueryLog(Base):
    __tablename__ = "query_log"

    id = Column(Integer, primary_key=True, index=True)
    connection_id = Column(Integer, ForeignKey("connections.id", ondelete="CASCADE"), nullable=False)
    question = Column(Text, nullable=False)
    generated_sql = Column(Text, nullable=True)
    final_sql = Column(Text, nullable=True)
    status = Column(String(20), nullable=False)  # success, cannot_answer, rejected, db_error, llm_error
    error_message = Column(Text, nullable=True)
    retried = Column(Boolean, nullable=False, default=False)
    row_count = Column(Integer, nullable=True)
    duration_ms = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    connection = relationship("Connection", back_populates="logs")


Index("idx_query_log_conn", QueryLog.connection_id, QueryLog.created_at.desc())


class QuestionHistory(Base):
    __tablename__ = "question_history"

    id = Column(Integer, primary_key=True, index=True)
    connection_id = Column(Integer, ForeignKey("connections.id", ondelete="CASCADE"), nullable=False)
    question = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    connection = relationship("Connection", back_populates="question_history")


Index("idx_question_history_conn", QuestionHistory.connection_id, QuestionHistory.created_at.desc())
