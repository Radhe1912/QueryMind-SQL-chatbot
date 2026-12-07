import unittest
from unittest import mock
from fastapi.testclient import TestClient
from app.main import app
from app.services.validator import validate_and_format_sql
from app.services.crypto import encrypt_password, decrypt_password
from app.db import init_db, SessionLocal
from app.models import Connection


class QueryMindAPITestCase(unittest.TestCase):
    def setUp(self):
        init_db()
        self.client = TestClient(app)

        # Create or update test connection in DB
        db = SessionLocal()
        conn = db.query(Connection).filter(Connection.name == "Test Mock DB").first()
        if not conn:
            conn = Connection(
                name="Test Mock DB",
                host="localhost",
                port=5432,
                database_name="testdb",
                username="postgres",
                password_encrypted=encrypt_password("dummy_password"),
                schema_text="customers(id int PK, name text, email text)\norders(id int PK, customer_id int FK->customers.id, total numeric)"
            )
            db.add(conn)
        else:
            conn.password_encrypted = encrypt_password("dummy_password")
            conn.schema_text = "customers(id int PK, name text, email text)\norders(id int PK, customer_id int FK->customers.id, total numeric)"
        db.commit()
        db.refresh(conn)
        self.test_conn_id = conn.id
        db.close()

    def test_health(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), {"status": "ok"})

    def test_validator_select_queries(self):
        ok, sql, err = validate_and_format_sql("SELECT * FROM customers")
        self.assertTrue(ok)
        self.assertIn("LIMIT 500", sql)

        # Preserves smaller limits
        ok, sql, err = validate_and_format_sql("SELECT * FROM customers LIMIT 10")
        self.assertTrue(ok)
        self.assertIn("LIMIT 10", sql)

        # Caps larger limits to 500
        ok, sql, err = validate_and_format_sql("SELECT * FROM customers LIMIT 2000")
        self.assertTrue(ok)
        self.assertIn("LIMIT 500", sql)

    def test_validator_blocks_unsafe_queries(self):
        # DROP
        ok, sql, err = validate_and_format_sql("DROP TABLE customers")
        self.assertFalse(ok)
        self.assertTrue("SELECT" in err or "Unsafe" in err)

        # DELETE
        ok, sql, err = validate_and_format_sql("DELETE FROM customers WHERE id = 1")
        self.assertFalse(ok)

        # UPDATE
        ok, sql, err = validate_and_format_sql("UPDATE customers SET name = 'Hacked'")
        self.assertFalse(ok)

        # INSERT
        ok, sql, err = validate_and_format_sql("INSERT INTO customers (name) VALUES ('Hacked')")
        self.assertFalse(ok)

        # Multiple statements
        ok, sql, err = validate_and_format_sql("SELECT 1; DROP TABLE customers")
        self.assertFalse(ok)
        self.assertTrue("Multiple" in err or "single" in err)

    def test_crypto(self):
        plaintext = "super_secret_db_password_123"
        token = encrypt_password(plaintext)
        self.assertNotEqual(token, plaintext)
        self.assertEqual(decrypt_password(token), plaintext)

    def test_connections_endpoints(self):
        # Listing connections
        res = self.client.get("/api/connections")
        self.assertEqual(res.status_code, 200)
        self.assertIsInstance(res.json(), list)

        # Testing unreachable connection returns 400 CONNECTION_FAILED
        bad_conn = {
            "name": "Nonexistent DB",
            "host": "127.0.0.1",
            "port": 59999,
            "database_name": "invalid_db_xyz",
            "username": "no_user",
            "password": "wrong_password",
            "ssl_mode": "prefer"
        }
        res = self.client.post("/api/connections/test", json=bad_conn)
        self.assertEqual(res.status_code, 400)
        data = res.json()
        self.assertIn("error", data)
        self.assertEqual(data["error"]["code"], "CONNECTION_FAILED")

    def test_ask_validation(self):
        # Test invalid connection_id returns 404
        res = self.client.post("/api/ask", json={"connection_id": 999999, "question": "Show customers"})
        self.assertEqual(res.status_code, 404)
        data = res.json()
        self.assertEqual(data["error"]["code"], "NOT_FOUND")

        # Test short question returns 422 VALIDATION_ERROR
        res = self.client.post("/api/ask", json={"connection_id": self.test_conn_id, "question": "a"})
        self.assertEqual(res.status_code, 422)
        data = res.json()
        self.assertEqual(data["error"]["code"], "VALIDATION_ERROR")

    @mock.patch("app.routes.ask.generate_sql")
    @mock.patch("app.routes.ask.execute_query")
    def test_ask_flow_success(self, mock_exec, mock_llm):
        mock_llm.return_value = {
            "sql": "SELECT name, email FROM customers",
            "explanation": "Selects name and email for customers."
        }
        mock_exec.return_value = {
            "columns": ["name", "email"],
            "rows": [["Asha", "asha@example.com"], ["Ravi", "ravi@example.com"]],
            "row_count": 2,
            "truncated": False,
            "duration_ms": 42
        }

        res = self.client.post("/api/ask", json={"connection_id": self.test_conn_id, "question": "Show customers"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "success")
        self.assertIn("SELECT name, email FROM customers LIMIT 500", data["sql"])
        self.assertEqual(data["row_count"], 2)
        self.assertEqual(data["columns"], ["name", "email"])

    @mock.patch("app.routes.ask.generate_sql")
    def test_ask_flow_rejected(self, mock_llm):
        mock_llm.return_value = {
            "sql": "DROP TABLE customers",
            "explanation": "Drops table."
        }

        res = self.client.post("/api/ask", json={"connection_id": self.test_conn_id, "question": "Delete customers table"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "rejected")
        self.assertIn("Only a single SELECT statement is allowed", data["message"])

    @mock.patch("app.routes.ask.generate_sql")
    def test_ask_flow_cannot_answer(self, mock_llm):
        mock_llm.return_value = {
            "sql": None,
            "explanation": "The schema does not contain weather or temperature data."
        }

        res = self.client.post("/api/ask", json={"connection_id": self.test_conn_id, "question": "What is the weather?"})
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "cannot_answer")
        self.assertIn("weather", data["message"])


if __name__ == "__main__":
    unittest.main()
