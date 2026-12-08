import time
from datetime import datetime, timezone
from typing import Any, Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.db import get_db
from app.models import Connection, QueryLog, QuestionHistory
from app.services.crypto import decrypt_password
from app.services.schema import extract_schema_text
from app.services.validator import validate_and_format_sql
from app.services.executor import execute_query, DatabaseExecutionError
from app.services.llm import generate_sql, LLMError

router = APIRouter(tags=["ask"])


class AskIn(BaseModel):
    connection_id: int
    question: str = Field(..., min_length=3, max_length=1000)
    history: Optional[list[Any]] = None


def sanitize_history(raw_history: Optional[list[Any]]) -> list[dict]:
    """Keep at most the last 3 valid {question, sql} turns; ignore invalid items."""
    if not isinstance(raw_history, list):
        return []
    valid = []
    for item in raw_history:
        if not isinstance(item, dict):
            continue
        q = item.get("question")
        s = item.get("sql")
        if not isinstance(q, str) or not isinstance(s, str):
            continue
        q_clean = q.strip()
        s_clean = s.strip()
        if not q_clean or len(q_clean) > 1000:
            continue
        if not s_clean or len(s_clean) > 2000:
            continue
        valid.append({"question": q_clean, "sql": s_clean})
    return valid[-3:]


def save_question_history(db: Session, connection_id: int, question: str) -> None:
    """Store question text only for successful asks; update timestamp if it already exists."""
    clean_q = question.strip()
    if not clean_q:
        return
    now = datetime.now(timezone.utc)
    existing = (
        db.query(QuestionHistory)
        .filter(QuestionHistory.connection_id == connection_id, QuestionHistory.question == clean_q)
        .first()
    )
    if existing:
        existing.created_at = now
    else:
        db.add(QuestionHistory(connection_id=connection_id, question=clean_q, created_at=now))


class AskOut(BaseModel):
    status: Literal["success", "cannot_answer", "rejected", "db_error"]
    sql: Optional[str] = None
    explanation: Optional[str] = None
    message: Optional[str] = None
    columns: list[str] = []
    rows: list[list[Any]] = []
    row_count: int = 0
    truncated: bool = False
    retried: bool = False
    duration_ms: int = 0


@router.post("/ask", response_model=AskOut)
def ask_question_endpoint(payload: AskIn, db: Session = Depends(get_db)):
    start_total_time = time.time()

    # 1. Look up connection
    conn = db.query(Connection).filter(Connection.id == payload.connection_id).first()
    if not conn:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": f"Connection with ID {payload.connection_id} not found."}
        )

    conn_dict = {
        "host": conn.host,
        "port": conn.port,
        "database_name": conn.database_name,
        "username": conn.username,
        "password": decrypt_password(conn.password_encrypted),
        "ssl_mode": conn.ssl_mode
    }

    # 2. Ensure schema_text is present
    schema_text = conn.schema_text
    if not schema_text:
        try:
            schema_text, _ = extract_schema_text(conn_dict)
            conn.schema_text = schema_text
            db.commit()
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "CONNECTION_FAILED", "message": f"Unable to read schema from database: {str(e)}"}
            )

    clean_history = sanitize_history(payload.history)

    # 3. Call Gemini to generate SQL
    try:
        llm_response = generate_sql(
            payload.question,
            schema_text,
            history=clean_history,
            ai_notes=conn.ai_notes,
        )
    except LLMError as e:
        status_code = status.HTTP_429_TOO_MANY_REQUESTS if e.code == "LLM_QUOTA" else status.HTTP_502_BAD_GATEWAY
        # Log LLM error to query_log
        log_entry = QueryLog(
            connection_id=conn.id,
            question=payload.question,
            generated_sql=None,
            final_sql=None,
            status="llm_error",
            error_message=e.message,
            retried=False,
            row_count=0,
            duration_ms=int((time.time() - start_total_time) * 1000)
        )
        db.add(log_entry)
        db.commit()
        raise HTTPException(
            status_code=status_code,
            detail={"code": e.code, "message": e.message}
        )

    raw_sql = llm_response.get("sql")
    explanation = llm_response.get("explanation")

    # 4. If LLM cannot answer from schema
    if not raw_sql:
        duration_ms = int((time.time() - start_total_time) * 1000)
        log_entry = QueryLog(
            connection_id=conn.id,
            question=payload.question,
            generated_sql=None,
            final_sql=None,
            status="cannot_answer",
            error_message=explanation,
            retried=False,
            row_count=0,
            duration_ms=duration_ms
        )
        db.add(log_entry)
        db.commit()

        return AskOut(
            status="cannot_answer",
            sql=None,
            explanation=None,
            message=explanation or "The question cannot be answered using the available database schema.",
            duration_ms=duration_ms
        )

    # 5. Validate SQL
    is_valid, validated_sql, val_error = validate_and_format_sql(raw_sql)
    if not is_valid:
        duration_ms = int((time.time() - start_total_time) * 1000)
        log_entry = QueryLog(
            connection_id=conn.id,
            question=payload.question,
            generated_sql=raw_sql,
            final_sql=None,
            status="rejected",
            error_message=val_error,
            retried=False,
            row_count=0,
            duration_ms=duration_ms
        )
        db.add(log_entry)
        db.commit()

        return AskOut(
            status="rejected",
            sql=raw_sql,
            explanation=explanation,
            message=val_error or "Only a single SELECT statement is allowed.",
            duration_ms=duration_ms
        )

    # 6. Execute SQL
    try:
        exec_result = execute_query(conn_dict, validated_sql)
        duration_ms = int((time.time() - start_total_time) * 1000)

        log_entry = QueryLog(
            connection_id=conn.id,
            question=payload.question,
            generated_sql=raw_sql,
            final_sql=validated_sql,
            status="success",
            error_message=None,
            retried=False,
            row_count=exec_result["row_count"],
            duration_ms=duration_ms
        )
        db.add(log_entry)
        save_question_history(db, conn.id, payload.question)
        db.commit()

        return AskOut(
            status="success",
            sql=validated_sql,
            explanation=explanation,
            columns=exec_result["columns"],
            rows=exec_result["rows"],
            row_count=exec_result["row_count"],
            truncated=exec_result["truncated"],
            retried=False,
            duration_ms=duration_ms
        )

    except DatabaseExecutionError as db_err:
        first_error_msg = db_err.message
        # 7. Self-healing Retry: FR-8 (On a SQL error, retry once by sending the error back to Gemini)
        # If error says a table or column is missing, refresh schema first
        lower_err = first_error_msg.lower()
        if "does not exist" in lower_err or "undefined table" in lower_err or "undefined column" in lower_err:
            try:
                schema_text, _ = extract_schema_text(conn_dict)
                conn.schema_text = schema_text
                db.commit()
            except Exception:
                pass

        try:
            retry_llm_res = generate_sql(
                payload.question,
                schema_text,
                error=first_error_msg,
                history=clean_history,
                ai_notes=conn.ai_notes,
            )
        except Exception:
            retry_llm_res = None

        if retry_llm_res and retry_llm_res.get("sql"):
            second_sql = retry_llm_res.get("sql")
            second_explanation = retry_llm_res.get("explanation")
            is_valid_2, validated_sql_2, val_error_2 = validate_and_format_sql(second_sql)

            if is_valid_2:
                try:
                    exec_result_2 = execute_query(conn_dict, validated_sql_2)
                    duration_ms = int((time.time() - start_total_time) * 1000)

                    log_entry = QueryLog(
                        connection_id=conn.id,
                        question=payload.question,
                        generated_sql=raw_sql,
                        final_sql=validated_sql_2,
                        status="success",
                        error_message=None,
                        retried=True,
                        row_count=exec_result_2["row_count"],
                        duration_ms=duration_ms
                    )
                    db.add(log_entry)
                    save_question_history(db, conn.id, payload.question)
                    db.commit()

                    return AskOut(
                        status="success",
                        sql=validated_sql_2,
                        explanation=second_explanation or explanation,
                        columns=exec_result_2["columns"],
                        rows=exec_result_2["rows"],
                        row_count=exec_result_2["row_count"],
                        truncated=exec_result_2["truncated"],
                        retried=True,
                        duration_ms=duration_ms
                    )
                except DatabaseExecutionError as second_db_err:
                    duration_ms = int((time.time() - start_total_time) * 1000)
                    log_entry = QueryLog(
                        connection_id=conn.id,
                        question=payload.question,
                        generated_sql=raw_sql,
                        final_sql=validated_sql_2,
                        status="db_error",
                        error_message=second_db_err.message,
                        retried=True,
                        row_count=0,
                        duration_ms=duration_ms
                    )
                    db.add(log_entry)
                    db.commit()

                    return AskOut(
                        status="db_error",
                        sql=validated_sql_2,
                        explanation=second_explanation,
                        message=f"Database query failed after retry: {second_db_err.message}",
                        retried=True,
                        duration_ms=duration_ms
                    )

        # If retry could not run or was invalid
        duration_ms = int((time.time() - start_total_time) * 1000)
        log_entry = QueryLog(
            connection_id=conn.id,
            question=payload.question,
            generated_sql=raw_sql,
            final_sql=validated_sql,
            status="db_error",
            error_message=first_error_msg,
            retried=True,
            row_count=0,
            duration_ms=duration_ms
        )
        db.add(log_entry)
        db.commit()

        return AskOut(
            status="db_error",
            sql=validated_sql,
            explanation=explanation,
            message=f"Database query execution failed: {first_error_msg}",
            retried=True,
            duration_ms=duration_ms
        )
