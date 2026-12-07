# QueryMind – PRD (MVP)

Version 1.0 MVP. Goal: a working local text-to-SQL app first, advanced features later.

## 1. What we are building

QueryMind lets you connect a PostgreSQL database of your choice, ask a question in plain English, and see the generated SQL and the results. It is not tied to any one database: you add the connection details, and the app reads that database's tables by itself.

## 2. MVP goals

- Connect any PostgreSQL database (local or cloud) that you add yourself.
- Ask in English and get the SQL plus a results table.
- Stay safe: read-only, SELECT-only.
- Stay free: Gemini free API key, no Docker, no paid services.

## 3. Not in the MVP (added later)

Login and multi-user, chat follow-ups and history, charts, AI summaries, editing and re-running SQL, table and column picker, CSV export, schema search (RAG), other databases such as MySQL, and cloud deployment.

## 4. User flow

1. Open the app and add a connection (host, port, database, username, password), then click Test.
2. The app reads all tables and columns automatically.
3. Type a question.
4. See the SQL, a short explanation, and the results table, or a clear error message.

## 5. Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Add, test, list, and delete database connections (password stored encrypted) | Must |
| FR-2 | Read the schema automatically on connect, with a manual Refresh button | Must |
| FR-3 | Send the question and schema to Gemini and get SQL back | Must |
| FR-4 | Validate the SQL: one SELECT statement only, add a LIMIT | Must |
| FR-5 | Run it with a read-only transaction, 10 second timeout, and 500 row cap | Must |
| FR-6 | Show the SQL, the explanation, and the results table | Must |
| FR-7 | Clear error messages: bad connection, quota reached, unsafe SQL, SQL error | Must |
| FR-8 | On a SQL error, retry once by sending the error back to Gemini | Should |

## 6. Safety rules

1. Only a single `SELECT` (or `WITH ... SELECT`) statement is allowed.
2. Anything that changes data or structure (INSERT, UPDATE, DELETE, DROP, ALTER and so on) is rejected.
3. Every query runs in a read-only transaction with a timeout.
4. `LIMIT 500` is added when missing.
5. What the AI can see is what the database user can see. The app shows a snippet for creating a read-only user, so you control access from PostgreSQL itself.

## 7. Tech stack (all free)

- **Frontend:** React with Vite.
- **Backend:** FastAPI, SQLAlchemy, sqlglot (SQL checking).
- **Database:** PostgreSQL, one local database for the app's own data.
- **AI:** Gemini free tier (a Flash model) through the official Python SDK.
- **Not used in the MVP:** Docker, pgvector.

## 8. Done when

- 10 test questions on your own database give correct results or a readable error.
- Any attempt to write or delete data is rejected.
- Switching to a different database works with no code changes.

## 9. Build order

| Step | What | Estimate |
| --- | --- | --- |
| 1 | Backend skeleton, connect and test a database, read its schema | 2-3 days |
| 2 | Gemini call, SQL validator, executor, ask endpoint | 3-4 days |
| 3 | React: connection form, chat page, results table | 3-4 days |
| 4 | Error handling, one retry, README, test with 2 or 3 different databases | 2 days |

## 10. Later (roadmap)

- Version 1.1: chat follow-ups and history, charts, login.
- Version 2: schema search for large databases (this is where RAG and pgvector fit), table picker, edit and re-run SQL, CSV export, deployment.
