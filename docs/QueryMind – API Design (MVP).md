# QueryMind – API Design (MVP)

Version 1.0 MVP. FastAPI with JSON. Companion to the PRD, System Design, and Database Design (MVP). Interactive docs are generated automatically at `/docs`.

## 1. Rules

| Item | Rule |
| --- | --- |
| Base URL | `http://localhost:8000/api` |
| Format | JSON in and out |
| Login | None in the MVP. Run on localhost only. |
| CORS | Allow only the frontend origin, `http://localhost:5173` |
| IDs | Integers |
| Errors | One shape, see section 5 |

## 2. Endpoints

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/health` | Check that the server is running |
| POST | `/connections/test` | Test connection details without saving |
| POST | `/connections` | Save a connection (tests it first, then reads the schema) |
| GET | `/connections` | List saved connections |
| DELETE | `/connections/{id}` | Delete a connection and its log rows |
| POST | `/connections/{id}/refresh-schema` | Read the schema again |
| GET | `/connections/{id}/schema` | Show the saved schema text |
| POST | `/ask` | Ask a question (the main endpoint) |

## 3. Connections

### POST /connections/test

Request:

```json
{
  "name": "My Shop DB",
  "host": "localhost",
  "port": 5432,
  "database_name": "shop",
  "username": "querymind_ro",
  "password": "secret",
  "ssl_mode": "prefer"
}
```

Response `200`:

```json
{
  "ok": true,
  "table_count": 4,
  "read_only": true,
  "warning": null,
  "latency_ms": 84
}
```

If the user can write, `read_only` is `false` and `warning` says to use a read-only user. Errors: `400` `CONNECTION_FAILED` with the reason (wrong password, host unreachable, database not found).

### POST /connections

Same request body as test. The backend tests the connection, encrypts the password, saves it, and reads the schema.

Response `201`:

```json
{
  "id": 1,
  "name": "My Shop DB",
  "host": "localhost",
  "port": 5432,
  "database_name": "shop",
  "username": "querymind_ro",
  "table_count": 4,
  "schema_updated_at": "2026-11-18T10:30:00Z"
}
```

The password is never returned. Errors: `400` `CONNECTION_FAILED`, `409` `NAME_EXISTS`, `422` `VALIDATION_ERROR`.

### GET /connections

Response `200`: a list of the objects above.

### DELETE /connections/{id}

Response `204`. Error: `404` `NOT_FOUND`.

### POST /connections/{id}/refresh-schema

Response `200`: `{ "table_count": 5, "schema_updated_at": "2026-11-18T11:00:00Z" }`. Errors: `400` `CONNECTION_FAILED`, `404` `NOT_FOUND`.

### GET /connections/{id}/schema

Response `200`: `{ "schema_text": "customers(id int PK, name text, ...)\norders(...)" }`. This is handy for checking what the AI sees.

## 4. Ask

### POST /ask

Request:

```json
{
  "connection_id": 1,
  "question": "Which 5 customers spent the most?"
}
```

Response `200` when it works:

```json
{
  "status": "success",
  "sql": "SELECT c.name, SUM(o.total) AS total_spent FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.name ORDER BY total_spent DESC LIMIT 5",
  "explanation": "Adds up each customer's order totals and shows the top 5.",
  "columns": ["name", "total_spent"],
  "rows": [["Asha", 1250.5], ["Ravi", 980.0]],
  "row_count": 2,
  "truncated": false,
  "retried": false,
  "duration_ms": 2800
}
```

Other results are also returned with `200`, with a `status` and a `message` so the chat page can show them as normal replies:

| status | Meaning | Extra fields |
| --- | --- | --- |
| success | SQL ran | `sql`, `explanation`, `columns`, `rows` |
| cannot\_answer | The question cannot be answered from the schema | `message` (Gemini's reason) |
| rejected | The validator blocked the SQL | `sql`, `message` |
| db\_error | The SQL failed even after one retry | `sql`, `message` (the database error) |

Example of a rejected reply:

```json
{
  "status": "rejected",
  "sql": "DROP TABLE customers",
  "message": "Only a single SELECT statement is allowed."
}
```

If `row_count` hits the 500 row cap, `truncated` is `true`.

## 5. Errors

Problems with the request or the services around it use normal HTTP error codes and one shape:

```json
{
  "error": {
    "code": "LLM_QUOTA",
    "message": "The Gemini free quota is used up. Try again in a minute."
  }
}
```

| HTTP | Code | When |
| --- | --- | --- |
| 400 | CONNECTION\_FAILED | The database cannot be reached or the login failed |
| 404 | NOT\_FOUND | Unknown connection id |
| 409 | NAME\_EXISTS | Connection name already used |
| 422 | VALIDATION\_ERROR | Missing or invalid input (for example an empty question) |
| 429 | LLM\_QUOTA | Gemini free-tier limit reached |
| 502 | LLM\_FAILED | Gemini returned an error or unreadable output |
| 500 | INTERNAL\_ERROR | Anything unexpected |

## 6. Limits

- Question length: 3 to 1,000 characters.
- Row cap: 500 rows. Statement timeout: 10 seconds.
- No rate limiter in the MVP. Gemini's free quota is the real limit, and it is shown as `LLM_QUOTA`.

## 7. Pydantic models (sketch)

```python
class ConnectionIn(BaseModel):
    name: str
    host: str
    port: int = 5432
    database_name: str
    username: str
    password: str
    ssl_mode: str = "prefer"

class AskIn(BaseModel):
    connection_id: int
    question: constr(min_length=3, max_length=1000)

class AskOut(BaseModel):
    status: Literal["success", "cannot_answer", "rejected", "db_error"]
    sql: str | None = None
    explanation: str | None = None
    message: str | None = None
    columns: list[str] = []
    rows: list[list[Any]] = []
    row_count: int = 0
    truncated: bool = False
    retried: bool = False
    duration_ms: int = 0
```

## 8. Later

- Login endpoints and a user id on every request.
- Chat sessions, so follow-up questions and history work.
- Charts and AI summaries in the ask response.
- Edit and re-run SQL, CSV export, table picker.
- Streaming responses.
