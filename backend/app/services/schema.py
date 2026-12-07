import time
import urllib.parse
from sqlalchemy import create_engine, inspect, text


def build_db_url(conn_dict: dict) -> str:
    user = urllib.parse.quote_plus(conn_dict["username"])
    password = urllib.parse.quote_plus(conn_dict["password"])
    host = conn_dict["host"]
    port = conn_dict.get("port", 5432)
    db = conn_dict["database_name"]
    ssl_mode = conn_dict.get("ssl_mode", "prefer")
    return f"postgresql+psycopg://{user}:{password}@{host}:{port}/{db}?sslmode={ssl_mode}"


def get_target_engine(conn_dict: dict, timeout_seconds: int = 5):
    url = build_db_url(conn_dict)
    return create_engine(
        url,
        connect_args={"connect_timeout": timeout_seconds},
        pool_pre_ping=True
    )


def test_database_connection(conn_dict: dict) -> dict:
    """
    Tests connection to user's database.
    Returns:
      {
        "ok": bool,
        "table_count": int,
        "read_only": bool,
        "warning": str | None,
        "latency_ms": int
      }
    """
    start_time = time.time()
    engine = get_target_engine(conn_dict, timeout_seconds=5)
    try:
        with engine.connect() as conn:
            # Check read-only setting
            result = conn.execute(text("SHOW default_transaction_read_only;"))
            row = result.fetchone()
            is_read_only = False
            if row and str(row[0]).strip().lower() in ("on", "true", "1", "yes"):
                is_read_only = True

            # Inspect tables in public schema
            inspector = inspect(engine)
            tables = inspector.get_table_names(schema="public")
            table_count = len(tables)

            latency_ms = int((time.time() - start_time) * 1000)

            warning = None
            if not is_read_only:
                warning = (
                    "This database user has write permissions. We strongly recommend using a dedicated "
                    "read-only user (see the Read-Only SQL snippet in the form)."
                )

            return {
                "ok": True,
                "table_count": table_count,
                "read_only": is_read_only,
                "warning": warning,
                "latency_ms": latency_ms
            }
    finally:
        engine.dispose()


def extract_schema_text(conn_dict: dict) -> tuple[str, int]:
    """
    Inspects user database and extracts compact schema text:
    customers(id int PK, name text, email text, city text)
    orders(id int PK, customer_id int FK->customers.id, order_date date, status text, total numeric)
    """
    engine = get_target_engine(conn_dict, timeout_seconds=5)
    try:
        inspector = inspect(engine)
        tables = inspector.get_table_names(schema="public")
        views = inspector.get_view_names(schema="public")
        all_entities = sorted(tables + views)

        lines = []
        for table_name in all_entities:
            # Columns
            cols = inspector.get_columns(table_name, schema="public")
            pk_constraint = inspector.get_pk_constraint(table_name, schema="public")
            pks = set(pk_constraint.get("constrained_columns", []) if pk_constraint else [])

            # Foreign keys
            fks = inspector.get_foreign_keys(table_name, schema="public")
            fk_map = {}
            for fk in fks:
                referred_table = fk.get("referred_table")
                referred_columns = fk.get("referred_columns", [])
                constrained_columns = fk.get("constrained_columns", [])
                for col, ref_col in zip(constrained_columns, referred_columns):
                    fk_map[col] = f"{referred_table}.{ref_col}"

            col_defs = []
            for col in cols:
                name = col["name"]
                type_str = str(col["type"]).lower()
                # simplify type (e.g. integer -> int, character varying(100) -> text/varchar)
                if "int" in type_str:
                    simple_type = "int"
                elif "char" in type_str or "text" in type_str:
                    simple_type = "text"
                elif "numeric" in type_str or "decimal" in type_str or "float" in type_str or "double" in type_str:
                    simple_type = "numeric"
                elif "timestamp" in type_str:
                    simple_type = "timestamp"
                elif "date" in type_str:
                    simple_type = "date"
                elif "bool" in type_str:
                    simple_type = "boolean"
                elif "json" in type_str:
                    simple_type = "json"
                else:
                    simple_type = type_str.split("(")[0]

                tags = []
                if name in pks:
                    tags.append("PK")
                if name in fk_map:
                    tags.append(f"FK->{fk_map[name]}")

                if tags:
                    col_defs.append(f"{name} {simple_type} {' '.join(tags)}")
                else:
                    col_defs.append(f"{name} {simple_type}")

            lines.append(f"{table_name}({', '.join(col_defs)})")

        schema_text = "\n".join(lines)
        return schema_text, len(all_entities)
    finally:
        engine.dispose()
