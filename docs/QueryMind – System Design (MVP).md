# QueryMind – System Design (MVP)

Version 1.0 MVP. Companion to the PRD (MVP). Everything runs on your own machine.

## 1. Architecture

```
React (localhost:5173)  --JSON over HTTP-->  FastAPI (localhost:8000)
                                               |-- App DB (PostgreSQL): connections, query logs
                                               |-- Gemini API (free tier)
                                               '-- Your database (PostgreSQL, read-only)
```

Two PostgreSQL databases are involved and they are separate: the **App DB** holds QueryMind's own data, and **your database** is the one you ask questions about. QueryMind never writes to your database.

## 2. Backend modules

| Module | Job |
| --- | --- |
| connections | Save, test, list, and delete connections; encrypt the password (Fernet) |
| schema | Read tables, columns, primary keys, and foreign keys; keep them as compact text; refresh on demand |
| llm | One function, `generate_sql(question, schema, error=None)`, that calls Gemini and returns JSON |
| validator | Use sqlglot to check there is one SELECT only, then add a LIMIT |
| executor | Run the SQL on your database: read-only transaction, timeout, row cap |
| ask route | Ties the steps together and writes a log row |

## 3. What happens when you ask a question

1. The frontend sends the question and the connection id.
2. The backend loads the saved schema text (reads it first if missing).
3. It builds the prompt: rules, schema, question.
4. Gemini returns JSON: `{"sql": "...", "explanation": "..."}`.
5. The validator checks the SQL. If it is not a single SELECT, return a `rejected` message.
6. The executor runs it. On a database error, retry once: send the error text back to Gemini and run the new SQL. If the error says a table or column is missing, refresh the schema first.
7. Save a log row and return the SQL, explanation, columns, and rows.

## 4. Prompt and schema format

The schema goes into the prompt as short text, one line per table:

```
customers(id int PK, name text, email text, city text)
orders(id int PK, customer_id int -> customers.id, order_date date, total numeric)
```

Prompt rules: use the PostgreSQL dialect; write one SELECT only; use only tables and columns from the schema; reply with JSON only; if the question cannot be answered from the schema, return `{"sql": null, "explanation": "why"}`. Use a low temperature (0 to 0.2).

## 5. When your database changes

- **Row changes:** nothing to do, because every question runs live.
- **Schema changes:** click Refresh schema, or let the retry step refresh it automatically when a table or column is missing.
- **Different database:** add another connection. Each connection keeps its own saved schema.

## 6. Security (MVP)

- Use a read-only database user for your database. The app shows the SQL for creating one.
- The validator allows one SELECT only, and the executor uses a read-only transaction with `statement_timeout`.
- Connection passwords are encrypted and never returned by the API. The Gemini key and the encryption key live in `.env`.
- There is no login in the MVP, so run the app on localhost only and do not expose it to the internet.

## 7. Frontend

Two pages, React with Vite and plain fetch calls, no state library:

- **Connections:** form (host, port, database, username, password), Test button, saved list, Refresh schema, Delete.
- **Chat:** pick a connection, type a question, see the SQL block, the explanation, and the results table, or the error message.

## 8. Local setup (no Docker)

1. Install PostgreSQL and create a database named `querymind_app`.
2. Backend: create a virtual environment, then `pip install fastapi uvicorn sqlalchemy psycopg[binary] sqlglot cryptography google-genai python-dotenv`.
3. Create `.env` with `DATABASE_URL`, `GEMINI_API_KEY`, and `SECRET_KEY` (a Fernet key). Run `uvicorn app.main:app --reload`.
4. Frontend: create a Vite React project and run `npm run dev`.
5. In the app, add a connection with host `localhost` for your own databases.

## 9. Folder structure

```
querymind/
  backend/
    app/
      main.py  config.py  db.py  models.py
      routes/       connections.py  ask.py
      services/     crypto.py  schema.py  llm.py  validator.py  executor.py
    .env
  frontend/
    src/  pages/  components/  api.js
```

## 10. Why it is kept simple

| Decision | Choice | Reason |
| --- | --- | --- |
| LangChain / LangGraph | Not used | The flow is a short fixed loop (generate, check, run, retry once). Plain Python is easier to debug and you see exactly what is sent to the model. |
| RAG / pgvector | Not used | A small or medium schema fits in the prompt. Add it when a database has many tables. |
| Login | None | Single user on localhost. Add it when you deploy. |
| LLM | Gemini Flash, free tier, official SDK | Keep it in one file (`llm.py`) so you can swap providers. |
| SQL checking | sqlglot parsing | Safer than text matching. |
| Schema storage | Text column on the connection row | No extra tables needed. |

## 11. Later

Chat memory for follow-ups, charts, login, fallback LLM provider (Groq or Ollama), schema search with embeddings for large databases, and LangGraph only if the flow grows into a multi-step agent.
