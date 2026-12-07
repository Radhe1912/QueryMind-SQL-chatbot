import sqlglot
from sqlglot import exp

FORBIDDEN_EXPRESSIONS = (
    exp.Insert,
    exp.Update,
    exp.Delete,
    exp.Drop,
    exp.Alter,
    exp.Create,
    exp.Command,
    exp.TruncateTable,
    exp.Grant,
    exp.Revoke,
    exp.Transaction,
    exp.Commit,
    exp.Rollback,
    exp.Into,
)


def validate_and_format_sql(sql_query: str) -> tuple[bool, str | None, str | None]:
    """
    Validates that the SQL query:
    1. Is a single statement.
    2. Is a SELECT (or WITH ... SELECT).
    3. Contains no write/DDL/transaction statements.
    4. Enforces a maximum limit of 500 rows (adds LIMIT 500 if missing, caps if > 500).

    Returns:
        (is_valid: bool, formatted_sql: str | None, error_message: str | None)
    """
    if not sql_query or not sql_query.strip():
        return False, None, "SQL query cannot be empty."

    # Remove trailing semicolons or whitespace
    clean_sql = sql_query.strip().rstrip(";")

    try:
        parsed_statements = [e for e in sqlglot.parse(clean_sql, read="postgres") if e]
    except Exception as e:
        return False, None, f"SQL parsing error: {str(e)}"

    if len(parsed_statements) == 0:
        return False, None, "No valid SQL statement detected."

    if len(parsed_statements) > 1:
        return False, None, "Multiple SQL statements detected. Only a single SELECT statement is allowed."

    statement = parsed_statements[0]

    # Verify root statement is SELECT or Union or query
    if not isinstance(statement, (exp.Select, exp.Union)):
        return False, None, "Only a single SELECT statement is allowed."

    # Check for any forbidden modifying or DDL constructs anywhere in AST
    for forbidden_type in FORBIDDEN_EXPRESSIONS:
        if list(statement.find_all(forbidden_type)):
            return False, None, f"Unsafe SQL detected ({forbidden_type.__name__}). Only read-only SELECT statements are permitted."

    # Check LIMIT
    limit_node = statement.args.get("limit")
    if limit_node and hasattr(limit_node, "expression") and hasattr(limit_node.expression, "this"):
        try:
            val = int(str(limit_node.expression.this))
            if val > 500:
                statement = statement.limit(500)
        except Exception:
            statement = statement.limit(500)
    else:
        statement = statement.limit(500)

    formatted_sql = statement.sql(dialect="postgres")
    return True, formatted_sql, None
