# QueryMind – Natural Language to SQL Assistant (MVP)

QueryMind lets you connect any local or cloud PostgreSQL database directly from the frontend UI, ask questions in plain English, and view verified SQL queries with execution results in a data table.

Built strictly according to the specifications in `docs/`:
- **React (Vite)** on `http://localhost:5173`
- **FastAPI** on `http://localhost:8000/api`
- **Gemini Free Tier API** (`gemini-2.5-flash`) via the official `google-genai` Python SDK
- **Safe Execution**: sqlglot validation (strictly single `SELECT` or `WITH ... SELECT`), automated `LIMIT 500` enforcement, read-only transactions (`SET default_transaction_read_only = on;`), and 10-second statement timeouts.
- **Self-Healing Retries**: Automatically sends database errors back to Gemini to self-correct queries on failure.

---

## 🚀 Quick Start

### 1. Configure Your Gemini Free API Key

Edit `backend/.env` and add your free Gemini API key:

```bash
# Get a free key at https://aistudio.google.com/
GEMINI_API_KEY=your_free_gemini_api_key_here
```

### 2. Start the Backend (FastAPI)

```bash
cd backend
../.venv/bin/uvicorn app.main:app --reload --port 8000
```

FastAPI will start on **`http://localhost:8000`** (Interactive OpenAPI docs at **`http://localhost:8000/docs`**).

### 3. Start the Frontend (React + Vite)

```bash
cd frontend
npm run dev
```

Open your browser to **`http://localhost:5173`**.

---

## 🗄️ Connecting Your Local Database

1. In the **Connections** tab in the web UI, fill in your database details:
   - **Connection Name**: A label for your database (e.g. `My Local DB`)
   - **Host**: `localhost` or `127.0.0.1`
   - **Port**: `5432`
   - **Database Name**: Your local database name
   - **Username**: Your database user
   - **Password**: Password (stored encrypted using Fernet)
2. Click **"Test Connection"** to verify latency, table count, and read-only status.
3. Click **"Save & Read Schema"**. The backend inspects tables, columns, PKs, and FKs.
4. Switch to the **"Ask Questions"** tab, pick your database from the dropdown, and ask questions in plain English!

### Read-Only Access
For safety, QueryMind enforces read-only access at multiple levels:
- Queries are strictly validated to be single `SELECT` statements (any `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, etc. are rejected).
- Queries execute within a read-only transaction (`SET default_transaction_read_only = on;`) with a 10s timeout and a 500 row cap.
- The connection form also includes a helper snippet to create a dedicated read-only role (`querymind_ro`) in PostgreSQL.

---

## 📁 Project Structure

```
sql-chatbot-lab/
├── docs/                      # Original specifications & design docs
│   ├── QueryMind – PRD (MVP).md
│   ├── QueryMind – System Design (MVP).md
│   ├── QueryMind – Database Design (MVP).md
│   └── QueryMind – API Design (MVP).md
├── backend/                   # FastAPI backend
│   ├── app/
│   │   ├── main.py            # API routing, CORS, standardized error handlers
│   │   ├── config.py          # Environment settings (.env loading)
│   │   ├── db.py              # App DB session
│   │   ├── models.py          # SQLAlchemy models (connections, query_log)
│   │   ├── routes/
│   │   │   ├── connections.py # Connect, test, list, delete, refresh schema
│   │   │   └── ask.py         # NL-to-SQL generation, validation & execution
│   │   └── services/
│   │       ├── crypto.py      # Fernet password encryption/decryption
│   │       ├── schema.py      # Target DB inspection & compact schema extraction
│   │       ├── llm.py         # Official Google GenAI SDK integration
│   │       ├── validator.py   # sqlglot SELECT-only & LIMIT 500 enforcement
│   │       └── executor.py    # Read-only execution with 10s timeout & 500 row cap
│   ├── tests/
│   │   └── test_api.py        # Automated test suite
│   ├── requirements.txt
│   └── .env.example
├── frontend/                  # React + Vite application
│   ├── src/
│   │   ├── api.js             # API client
│   │   ├── components/        # Modals, Form, List, Table, Navbar
│   │   └── pages/             # ConnectionsPage & ChatPage
│   └── package.json
└── README.md
```
