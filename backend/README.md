# FastAPI Backend Engine

The backend engine handles data persistence, domain calculations, immutable locking constraints, and report document compilation.

---

## 🛠️ Tech Stack & Dependencies

* **Runtime**: Python 3.12+
* **Framework**: FastAPI (Asynchronous Web Framework)
* **Web Server**: Uvicorn (ASGI server implementation)
* **ORM**: SQLAlchemy
* **Excel Compiler**: `openpyxl`
* **PDF Compiler**: `reportlab`
* **Driver**: `psycopg2-binary` (for production Postgres connections)

---

## ⚙️ Configuration & Environment Variables
To switch to production NeonDB PostgreSQL, set:

```env
MODE=prod
DATABASE_URL=postgresql://<user>:<password>@<endpoint>-pooler.<region>.aws.neon.tech/<dbname>?sslmode=require
JWT_SECRET=<strong-random-secret>
ALLOWED_ORIGINS=https://<your-frontend-domain>
ALLOW_ALL_CORS=false
ALLOWED_EMAILS=<comma-separated-admin-emails>
```

> **Note:** When `MODE` is anything other than `dev`, `config.py` reads the non-`_dev` variable names above (e.g. `DATABASE_URL` instead of `DATABASE_URL_dev`). Use the NeonDB **pooled** connection string (`-pooler` hostname) with `sslmode=require`. SQLAlchemy automatically enables `pool_pre_ping` and connection recycling for non-SQLite databases to handle serverless idle disconnects.

---

## 🚀 Running the Backend Separately

1. Navigate to the backend directory:
   ```bash
   cd ~/Desktop/Project_AI/Payroll/backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python3.12 -m venv venv
   source venv/bin/activate
   ```
3. Install required packages:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the server using the shell helper:
   ```bash
   ./run.sh
   ```
   *Or manually launch Uvicorn:*
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

---

## 🔎 Interactive API Docs

Once the backend server is running, you can inspect and test all API endpoints directly in your browser:

* **Swagger UI (interactive testing):** `http://localhost:8000/docs`
* **ReDoc (clean read-only docs):** `http://localhost:8000/redoc`
* **Raw OpenAPI JSON:** `http://localhost:8000/openapi.json`

*Note:* If you run on a different host or port than `localhost:8000`, replace the base URL accordingly.
