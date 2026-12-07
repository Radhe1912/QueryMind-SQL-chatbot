# QueryMind – Current Project Status

**Last Updated:** 2026-12-07  
**Version:** 1.0 MVP (+ Interactive Charts & CSV Export)  
**Overall Status:** Working local implementation ready for use with any PostgreSQL database.

---

## 1. Tech Stack

- **Frontend:** React 18, Vite 5, Recharts, Lucide React (`http://localhost:5173`)
- **Backend:** FastAPI, SQLAlchemy 2, psycopg 3, sqlglot, cryptography (Fernet), google-genai (`http://localhost:8000/api`)
- **App Metadata DB:** PostgreSQL (`DATABASE_URL` in `backend/.env`) with automatic fallback to local SQLite (`backend/querymind_app.db`)
- **Target Database:** Any user-provided local or remote PostgreSQL database (read-only)
- **LLM:** Google Gemini Free Tier (`gemini-3.5-flash-lite` default with automatic failover across `gemini-2.0-flash`, `gemini-1.5-flash`, `gemini-2.5-flash`)

---

## 2. Feature & Requirement Status

### MVP Functional Requirements (`docs/QueryMind – PRD (MVP).md`)

| ID | Requirement | Status | Implementation |
| --- | --- | --- | --- |
| FR-1 | Add, test, list, and delete connections (encrypted passwords) | Done | `backend/app/routes/connections.py`, `backend/app/services/crypto.py`, `ConnectionForm.jsx`, `ConnectionList.jsx` |
| FR-2 | Automatic schema extraction on connect + manual Refresh | Done | `backend/app/services/schema.py`, `SchemaViewerModal.jsx` |
| FR-3 | Send natural language question + compact schema to Gemini | Done | `backend/app/services/llm.py` |
| FR-4 | Validate SQL: single `SELECT` (or `WITH ... SELECT`) + `LIMIT 500` | Done | `backend/app/services/validator.py` (AST validation via `sqlglot`) |
| FR-5 | Execute in read-only transaction, 10s timeout, 500 row cap | Done | `backend/app/services/executor.py` |
| FR-6 | Display generated SQL, explanation, and results table | Done | `ChatPage.jsx`, `SqlResultTable.jsx` |
| FR-7 | Clear error messages (bad connection, quota, unsafe SQL, DB error) | Done | `backend/app/main.py`, `frontend/src/api.js` (with client timeouts) |
| FR-8 | Retry once on SQL error by sending error back to Gemini | Done | `backend/app/routes/ask.py` (also auto-refreshes schema on missing table/column errors) |

### Additional Implemented Features
- **Interactive Charts (`SqlResultChart.jsx`):**
  - Auto-detects numeric vs. label/date columns.
  - Single-row numeric results render as **Visual Summary KPI cards**.
  - Multi-row results render interactive **Bar**, **Line**, **Area**, and **Pie** charts with X/Y column selectors and collapse/expand toggle.
- **Data Export (`SqlResultTable.jsx`):** Copy results as TSV or download as CSV.
- **Read-Only Role Helper (`ReadOnlySnippetModal.jsx`):** One-click copy SQL snippet for creating a `querymind_ro` PostgreSQL user.
- **Repository Hygiene:** Root `.gitignore` configured for Python `.venv`, `.env`, SQLite `.db`, and Node/Vite artifacts.

---

## 3. Project Structure

```
sql-chatbot-lab/
├── docs/                              # PRD, System, Database, and API design specs
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI app, CORS, global error handlers
│   │   ├── config.py                  # .env loader, permanent Fernet key management
│   │   ├── db.py                      # SQLAlchemy engine (Postgres + SQLite fallback)
│   │   ├── models.py                  # Connection & QueryLog ORM models
│   │   ├── routes/
│   │   │   ├── connections.py         # /api/connections endpoints
│   │   │   └── ask.py                 # /api/ask endpoint + retry loop
│   │   └── services/
│   │       ├── crypto.py              # Fernet password encryption/decryption
│   │       ├── schema.py              # Target DB test & compact schema extraction
│   │       ├── llm.py                 # Gemini API client, 45s timeout, model failover
│   │       ├── validator.py           # sqlglot SELECT-only & LIMIT 500 enforcement
│   │       └── executor.py            # Read-only query runner (10s timeout, 500 cap)
│   ├── tests/
│   │   └── test_api.py                # Unit & API tests
│   ├── .env / .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api.js                     # Fetch client with per-endpoint timeouts
│   │   ├── App.jsx                    # Top-level tab state & health polling
│   │   ├── pages/
│   │   │   ├── ConnectionsPage.jsx
│   │   │   └── ChatPage.jsx
│   │   └── components/
│   │       ├── Navbar.jsx
│   │       ├── ConnectionForm.jsx
│   │       ├── ConnectionList.jsx
│   │       ├── ReadOnlySnippetModal.jsx
│   │       ├── SchemaViewerModal.jsx
│   │       ├── SqlResultTable.jsx
│   │       └── SqlResultChart.jsx
│   ├── package.json
│   └── vite.config.js
├── .gitignore
├── PROJECT_STATUS.md
└── README.md
```

---

## 4. Verification Status

- **Backend Unit & API Tests:** `cd backend && .venv/bin/python3 -m unittest discover tests` — **9/9 tests passing** (covers health check, `sqlglot` validation/blocking/LIMIT capping, Fernet crypto, connection error handling, and mocked `/api/ask` success/rejected/cannot_answer flows).
- **Frontend Production Build:** `cd frontend && npm run build` — **passing** (Vite bundle builds cleanly with `recharts` integrated).

---

## 5. Running Locally

1. **Set API Key:** Ensure `GEMINI_API_KEY` is set in `backend/.env`.
2. **Start Backend:**
   ```bash
   cd backend
   source .venv/bin/activate
   uvicorn app.main:app --reload --port 8000
   ```
3. **Start Frontend:**
   ```bash
   cd frontend
   npm run dev
   ```

---

## 6. Planned Next Steps (Post-MVP Roadmap)

- Multi-turn chat follow-ups and persisted `chat_sessions` / `chat_messages` history
- Editable SQL query re-run from the UI
- Table/column picker for selective schema exposure
- Schema search / RAG (`pgvector`) for very large databases
- Multi-user authentication & deployment hardening
