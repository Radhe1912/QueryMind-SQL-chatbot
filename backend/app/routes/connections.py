from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.db import get_db
from app.models import Connection, QuestionHistory
from app.services.crypto import encrypt_password, decrypt_password
from app.services.schema import test_database_connection, extract_schema_text

router = APIRouter(prefix="/connections", tags=["connections"])


class ConnectionIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    host: str = Field(..., min_length=1, max_length=255)
    port: int = Field(5432, ge=1, le=65535)
    database_name: str = Field(..., min_length=1, max_length=100)
    username: str = Field(..., min_length=1, max_length=100)
    password: str = Field("", max_length=500)
    ssl_mode: str = Field("prefer", max_length=20)
    ai_notes: Optional[str] = Field(None, max_length=2000)


class ConnectionNotesIn(BaseModel):
    ai_notes: Optional[str] = Field(None, max_length=2000)


class ConnectionOut(BaseModel):
    id: int
    name: str
    host: str
    port: int
    database_name: str
    username: str
    table_count: int = 0
    schema_updated_at: Optional[datetime] = None
    ai_notes: Optional[str] = None
    created_at: Optional[datetime] = None


class QuestionHistoryOut(BaseModel):
    id: int
    connection_id: int
    question: str
    created_at: datetime


def _normalize_notes(notes: Optional[str]) -> Optional[str]:
    if notes is None:
        return None
    cleaned = notes.strip()
    return cleaned if cleaned else None


def _to_connection_out(conn: Connection, table_count: Optional[int] = None) -> ConnectionOut:
    if table_count is None:
        table_count = len([line for line in (conn.schema_text or "").splitlines() if line.strip()])
    return ConnectionOut(
        id=conn.id,
        name=conn.name,
        host=conn.host,
        port=conn.port,
        database_name=conn.database_name,
        username=conn.username,
        table_count=table_count,
        schema_updated_at=conn.schema_updated_at,
        ai_notes=conn.ai_notes,
        created_at=conn.created_at,
    )


class TestConnectionOut(BaseModel):
    ok: bool
    table_count: int
    read_only: bool
    warning: Optional[str] = None
    latency_ms: int


@router.post("/test", response_model=TestConnectionOut)
def test_connection_endpoint(payload: ConnectionIn):
    conn_dict = payload.model_dump()
    try:
        result = test_database_connection(conn_dict)
        return result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "CONNECTION_FAILED", "message": f"Could not connect to database: {str(e)}"}
        )


@router.post("", response_model=ConnectionOut, status_code=status.HTTP_201_CREATED)
def create_connection_endpoint(payload: ConnectionIn, db: Session = Depends(get_db)):
    # Check if name already exists
    existing = db.query(Connection).filter(Connection.name == payload.name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "NAME_EXISTS", "message": f"A connection named '{payload.name}' already exists."}
        )

    conn_dict = payload.model_dump()

    # 1. Test connection
    try:
        test_database_connection(conn_dict)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "CONNECTION_FAILED", "message": f"Connection test failed: {str(e)}"}
        )

    # 2. Extract schema
    try:
        schema_text, table_count = extract_schema_text(conn_dict)
    except Exception as e:
        schema_text = ""
        table_count = 0

    now = datetime.now(timezone.utc)
    encrypted_pw = encrypt_password(payload.password)

    connection = Connection(
        name=payload.name,
        host=payload.host,
        port=payload.port,
        database_name=payload.database_name,
        username=payload.username,
        password_encrypted=encrypted_pw,
        ssl_mode=payload.ssl_mode,
        schema_text=schema_text,
        schema_updated_at=now,
        ai_notes=_normalize_notes(payload.ai_notes),
        created_at=now
    )
    db.add(connection)
    db.commit()
    db.refresh(connection)

    return _to_connection_out(connection, table_count=table_count)


@router.get("", response_model=list[ConnectionOut])
def list_connections(db: Session = Depends(get_db)):
    connections = db.query(Connection).order_by(Connection.id.desc()).all()
    return [_to_connection_out(c) for c in connections]


@router.patch("/{connection_id}", response_model=ConnectionOut)
def update_connection_notes(connection_id: int, payload: ConnectionNotesIn, db: Session = Depends(get_db)):
    conn = db.query(Connection).filter(Connection.id == connection_id).first()
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Connection with ID {connection_id} not found."}
        )
    conn.ai_notes = _normalize_notes(payload.ai_notes)
    db.commit()
    db.refresh(conn)
    return _to_connection_out(conn)


@router.delete("/{connection_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_connection(connection_id: int, db: Session = Depends(get_db)):
    conn = db.query(Connection).filter(Connection.id == connection_id).first()
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Connection with ID {connection_id} not found."}
        )
    db.delete(conn)
    db.commit()
    return None


@router.post("/{connection_id}/refresh-schema")
def refresh_schema(connection_id: int, db: Session = Depends(get_db)):
    conn = db.query(Connection).filter(Connection.id == connection_id).first()
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Connection with ID {connection_id} not found."}
        )

    conn_dict = {
        "host": conn.host,
        "port": conn.port,
        "database_name": conn.database_name,
        "username": conn.username,
        "password": decrypt_password(conn.password_encrypted),
        "ssl_mode": conn.ssl_mode
    }

    try:
        schema_text, table_count = extract_schema_text(conn_dict)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "CONNECTION_FAILED", "message": f"Failed to refresh schema: {str(e)}"}
        )

    now = datetime.now(timezone.utc)
    conn.schema_text = schema_text
    conn.schema_updated_at = now
    db.commit()

    return {
        "table_count": table_count,
        "schema_updated_at": now.isoformat()
    }


@router.get("/{connection_id}/schema")
def get_schema(connection_id: int, db: Session = Depends(get_db)):
    conn = db.query(Connection).filter(Connection.id == connection_id).first()
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Connection with ID {connection_id} not found."}
        )

    return {"schema_text": conn.schema_text or ""}


@router.get("/{connection_id}/history", response_model=list[QuestionHistoryOut])
def get_question_history(
    connection_id: int,
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    conn = db.query(Connection).filter(Connection.id == connection_id).first()
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Connection with ID {connection_id} not found."}
        )
    items = (
        db.query(QuestionHistory)
        .filter(QuestionHistory.connection_id == connection_id)
        .order_by(QuestionHistory.created_at.desc(), QuestionHistory.id.desc())
        .limit(limit)
        .all()
    )
    return items


@router.delete("/{connection_id}/history/{history_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_question_history_item(connection_id: int, history_id: int, db: Session = Depends(get_db)):
    item = (
        db.query(QuestionHistory)
        .filter(QuestionHistory.id == history_id, QuestionHistory.connection_id == connection_id)
        .first()
    )
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "History item not found."}
        )
    db.delete(item)
    db.commit()
    return None


@router.delete("/{connection_id}/history", status_code=status.HTTP_204_NO_CONTENT)
def clear_question_history(connection_id: int, db: Session = Depends(get_db)):
    conn = db.query(Connection).filter(Connection.id == connection_id).first()
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Connection with ID {connection_id} not found."}
        )
    db.query(QuestionHistory).filter(QuestionHistory.connection_id == connection_id).delete()
    db.commit()
    return None
