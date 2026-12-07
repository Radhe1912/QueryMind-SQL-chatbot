# QueryMind – Database Design (MVP)

Version 1.0 MVP. Companion to the PRD (MVP) and System Design (MVP). PostgreSQL only.

## 1. Two databases

- **App DB** (`querymind_app`): QueryMind's own data. Only two small tables.
- **Your database**: any PostgreSQL database you connect. QueryMind only reads from it and never creates anything in it. It has no fixed schema, so the app is not tied to the sample data in section 5.

## 2. App DB tables

| Table | Purpose |
| --- | --- |
| connections | Saved connections: details, encrypted password, and the saved schema text |
| query\_log | One row per question: the SQL, the status, and the timing |

Create them once by running the SQL below (or with SQLAlchemy `create_all`). No migration tool is needed in the MVP.

### 2.1 connections

```sql
CREATE TABLE connections (
  id                 SERIAL PRIMARY KEY,
  name               VARCHAR(100) NOT NULL UNIQUE,
  host               VARCHAR(255) NOT NULL,
  port               INTEGER NOT NULL DEFAULT 5432,
  database_name      VARCHAR(100) NOT NULL,
  username           VARCHAR(100) NOT NULL,
  password_encrypted TEXT NOT NULL,            -- Fernet-encrypted, never returned by the API
  ssl_mode           VARCHAR(20) NOT NULL DEFAULT 'prefer',
  schema_text        TEXT,                     -- compact schema sent to Gemini
  schema_updated_at  TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 2.2 query\_log

```sql
CREATE TABLE query_log (
  id             SERIAL PRIMARY KEY,
  connection_id  INTEGER NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  question       TEXT NOT NULL,
  generated_sql  TEXT,                         -- first SQL from Gemini
  final_sql      TEXT,                         -- SQL that was actually run (after retry and LIMIT)
  status         VARCHAR(20) NOT NULL,
  error_message  TEXT,
  retried        BOOLEAN NOT NULL DEFAULT FALSE,
  row_count      INTEGER,
  duration_ms    INTEGER,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_query_log_conn ON query_log(connection_id, created_at DESC);
```

`status` is one of:

| Value | Meaning |
| --- | --- |
| success | SQL ran and rows were returned |
| cannot\_answer | Gemini said the question cannot be answered from the schema |
| rejected | The validator blocked the SQL (not a single SELECT) |
| db\_error | The SQL failed, even after one retry |
| llm\_error | Gemini failed or the free quota was reached |

Result rows are not stored. The log is for debugging and is the base for a history feature later.

## 3. Schema text format

The schema of your database is read once when you save the connection (and again on Refresh) and stored in `connections.schema_text`, one line per table:

```
customers(id int PK, name text, email text, city text)
orders(id int PK, customer_id int FK->customers.id, order_date date, status text, total numeric)
```

How it is built:

- Read tables and columns from `information_schema` (or the SQLAlchemy inspector), plus primary and foreign keys.
- Skip system schemas (`pg_catalog`, `information_schema`). Use the `public` schema by default.
- Views can be included the same way as tables.
- If the text becomes very long (hundreds of tables), show a warning. Schema search for big databases comes later.

## 4. Your database: read-only user

The connection form shows this SQL with a copy button. Run it in your own database, then connect with that user:

```sql
CREATE ROLE querymind_ro LOGIN PASSWORD 'change_me';
GRANT CONNECT ON DATABASE your_db TO querymind_ro;
GRANT USAGE ON SCHEMA public TO querymind_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO querymind_ro;
ALTER ROLE querymind_ro SET default_transaction_read_only = on;
ALTER ROLE querymind_ro SET statement_timeout = '10s';
```

This user is also how you choose what the AI can see: grant `SELECT` only on the tables you want to expose instead of all tables. The app has no table picker in the MVP.

## 5. Optional sample database

Use this only for a first test. You can skip it and connect your own database directly.

```sql
CREATE TABLE customers (id SERIAL PRIMARY KEY, name TEXT, email TEXT, city TEXT);
CREATE TABLE products  (id SERIAL PRIMARY KEY, name TEXT, price NUMERIC(10,2));
CREATE TABLE orders    (id SERIAL PRIMARY KEY, customer_id INT REFERENCES customers(id),
                        order_date DATE, status TEXT, total NUMERIC(10,2));
CREATE TABLE order_items (id SERIAL PRIMARY KEY, order_id INT REFERENCES orders(id),
                        product_id INT REFERENCES products(id), quantity INT);
```

Add 20 to 50 rows with a small seed script or a few `INSERT` statements.

## 6. Housekeeping

- Passwords are encrypted with the Fernet key in `.env` (`SECRET_KEY`). If you lose that key, saved passwords cannot be decrypted and you must add the connections again.
- Deleting a connection also deletes its `query_log` rows.
- No backups or migrations are needed in the MVP.

## 7. Later

- A `users` table and `user_id` columns when login is added.
- `chat_sessions` and `chat_messages` tables for follow-up questions and history.
- A saved-queries table.
- A pgvector embeddings table for schema search in large databases.
- Alembic migrations once the schema starts changing.
