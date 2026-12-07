import time
import datetime
import decimal
import uuid
from sqlalchemy import text
from app.services.schema import get_target_engine


class DatabaseExecutionError(Exception):
    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


def serialize_cell(val):
    """Ensure all cell data types are JSON serializable."""
    if val is None:
        return None
    if isinstance(val, (int, float, bool, str)):
        return val
    if isinstance(val, decimal.Decimal):
        # Return as float if possible, or str if precision would be lost
        f = float(val)
        return int(f) if f.is_integer() else f
    if isinstance(val, (datetime.date, datetime.datetime, datetime.time)):
        return val.isoformat()
    if isinstance(val, uuid.UUID):
        return str(val)
    if isinstance(val, bytes):
        return val.hex()
    return str(val)


def execute_query(conn_dict: dict, sql_query: str) -> dict:
    """
    Executes a SELECT query on target PostgreSQL database inside a read-only transaction
    with 10-second statement_timeout and 500-row cap.

    Returns:
      {
        "columns": list[str],
        "rows": list[list[Any]],
        "row_count": int,
        "truncated": bool,
        "duration_ms": int
      }
    """
    engine = get_target_engine(conn_dict, timeout_seconds=10)
    start_time = time.time()
    try:
        with engine.connect() as conn:
            # Set statement timeout to 10 seconds and transaction read-only
            conn.execute(text("SET statement_timeout = '10s';"))
            conn.execute(text("SET default_transaction_read_only = on;"))

            # Execute query
            cursor_result = conn.execute(text(sql_query))
            columns = list(cursor_result.keys()) if cursor_result.keys() else []

            # Fetch rows up to 501 to detect truncation beyond 500
            raw_rows = cursor_result.fetchmany(501)
            duration_ms = int((time.time() - start_time) * 1000)

            truncated = False
            if len(raw_rows) > 500:
                raw_rows = raw_rows[:500]
                truncated = True
            elif len(raw_rows) == 500:
                # If exactly 500 rows fetched, mark truncated flag if query was capped
                truncated = True

            rows = [[serialize_cell(c) for c in row] for row in raw_rows]

            return {
                "columns": columns,
                "rows": rows,
                "row_count": len(rows),
                "truncated": truncated,
                "duration_ms": duration_ms
            }
    except Exception as e:
        duration_ms = int((time.time() - start_time) * 1000)
        err_msg = str(e).strip()
        # Clean up psycopg error prefix if present
        if "[SQL:" in err_msg:
            err_msg = err_msg.split("[SQL:")[0].strip()
        raise DatabaseExecutionError(err_msg)
    finally:
        engine.dispose()
