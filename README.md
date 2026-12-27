# Payroll & Paddy Procurement Management App

A modern, touch-optimized, decoupled full-stack application built as a streamlined operations ledger for a single authorized manager. It combines **employee payroll management** (daily attendance, extra work tag bonuses, cash advances, immutable monthly cycle locks, and Excel/PDF exports) with **paddy procurement & supplier tracking** (yearly supplier status, seasonal deliveries, duplicate-supplier recommendations, and year-over-year comparisons).

---

## 🚀 Quickstart

From the project root, run the unified launcher script to set up the Python virtual environment (`~/.virtualenvs/prmenv`), install dependencies, and start both the FastAPI backend and React Vite frontend simultaneously:

```bash
./run_app.sh
```

- **React Web App UI:** [http://localhost:5173](http://localhost:5173) (Touch-friendly layout optimized for mobile/tablet and desktop)
- **FastAPI Backend & Swagger Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)

---

## 🛠️ System Architecture

The application uses a decoupled frontend/backend architecture:

```
                  [ Mobile / Desktop Browser ]
                    /                       \
                   /                         \
      (Loads the UI)                    (REST API + JWT)
                 /                             \
                ▼                               ▼
       ┌────────────────┐             ┌────────────────────────────────┐
       │     VERCEL     │             │          AWS EC2 SERVER        │
       │ React 19+Vite  │             │        FastAPI Backend         │
       └────────────────┘             └───────────────┬────────────────┘
                                                      │
                                      ┌───────────────┴───────────────┐
                                      ▼                               ▼
                             ┌────────────────┐              ┌────────────────┐
                             │ SQLite /       │              │     MSG91      │
                             │ Supabase PG    │              │  Email OTP     │
                             └────────────────┘              └────────────────┘
```

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4, Axios, and Lucide Icons.
- **Backend:** Python 3.12, FastAPI, SQLAlchemy (SQLite locally by default, or PostgreSQL/Supabase remotely via `DATABASE_URL`).
- **Authentication:** Allowlist-based email OTP login powered by MSG91 + JWT bearer tokens.

---

## 📁 Repository Structure

```
Payroll/
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   └── security.py         # JWT creation/validation & auth dependency
│   │   ├── routers/
│   │   │   ├── auth.py             # OTP request/verify & current user endpoints
│   │   │   ├── employees.py        # Employee registry CRUD
│   │   │   ├── attendance.py       # Daily attendance & extra work bonuses
│   │   │   ├── advances.py         # Monthly cash advances
│   │   │   ├── cycles.py           # Payroll cycle status & hard-lock
│   │   │   ├── reports.py          # Monthly summaries & Excel/PDF exports
│   │   │   ├── audit.py            # Persisted audit log feed
│   │   │   └── paddy.py            # Paddy suppliers, deliveries, analytics & YoY
│   │   ├── services/
│   │   │   └── msg91.py            # MSG91 email OTP sender
│   │   ├── crud.py                 # Database operations & payroll/paddy math
│   │   ├── database.py             # SQLAlchemy engine, session & lightweight migrations
│   │   ├── main.py                 # FastAPI app, CORS & router registration
│   │   ├── models.py               # SQLAlchemy ORM models
│   │   ├── report_generator.py     # Excel (.xlsx) & PDF (.pdf) builders
│   │   ├── schemas.py              # Pydantic request/response schemas
│   │   └── seed.py                 # Auto-seed sample data when MODE=dev
│   ├── config.py                   # Environment config loader (dev / prod)
│   └── requirements.txt            # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ActivitySidebar.tsx      # Right-hand live audit log sidebar
│   │   │   ├── AttendanceLedgerView.tsx # Daily hours, extra work & quick advances
│   │   │   ├── DashboardView.tsx        # Monthly overview & quick actions
│   │   │   ├── EmployeeDailyLogsView.tsx# Per-employee monthly drill-down
│   │   │   ├── LoginView.tsx            # Email OTP login screen
│   │   │   ├── Modals.tsx               # Add employee & extra work modals
│   │   │   ├── MonthlySummaryView.tsx   # Monthly aggregation, lock & exports
│   │   │   ├── PaddyVendorsView.tsx     # Paddy suppliers, deliveries & YoY compare
│   │   │   └── Sidebar.tsx              # Navigation sidebar & month selector
│   │   ├── App.tsx                 # Main shell, auth gate & state management
│   │   ├── config.ts               # API base URL loader
│   │   ├── index.css               # Tailwind CSS & global styles
│   │   └── types.ts                # Shared TypeScript interfaces
│   ├── package.json
│   └── vite.config.ts
├── run_app.sh                      # Unified backend + frontend launcher
├── srs_document.md                 # Software Requirements Specification (SRS)
└── .gitignore
```

---

## 💎 Core Features

### 1. Email OTP Authentication (Allowlist + JWT)
- Only email addresses listed in `ALLOWED_EMAILS` can request and verify a 6-digit OTP.
- OTPs are stored in `otp_verifications` and emailed via MSG91.
- Successful verification issues a JWT access token stored in `localStorage` and used to protect all operational API routes.

### 2. Employee Registry
- Register and update employees with unique alphanumeric IDs (`employee_id`), full names, individual hourly base rates (`₹`), and active/inactive status.

### 3. Daily Attendance Ledger & Implicit Logic
- **Positive Entry:** Manually logged working hours mark the employee as `Present`.
- **Null / Zero Entry:** Empty or `0` hours default to `Absent` with a daily base wage of `₹0.00`.
- **Wage Formula:**
  $$\text{Daily Base Wage} = \text{Hours Logged} \times \text{Employee Hourly Rate}$$

### 4. Extra Work Tag Bonuses
- Employees marked `Present` can receive flat bonus tag allocations (`Husk Packing`, `Rice delivery`, `Paddy`, or a custom tag) with an optional description.

### 5. Cash Advance Ledger
- Logs cash advances/debits issued to employees during an active month cycle. Advances are automatically deducted from the employee's monthly net payout.

### 6. Monthly Aggregation & Immutable Hard-Lock
- **Compensation Formula:**
  $$\text{Net Monthly Payout} = \sum(\text{Daily Base Wages}) + \sum(\text{Extra Work Bonuses}) - \sum(\text{Cash Advances})$$
- **Hard-Lock:** Locking a `YYYY-MM` cycle permanently marks attendance, extra work, and cash advance records for that month as read-only on the server (`403 Forbidden` on modifications).

### 7. Dual Reporting Engine (Excel & PDF)
- Generates and downloads styled Excel workbooks (`.xlsx`) and print-ready PDF reports (`.pdf`) for both the **monthly payroll summary** and **individual employee daily logs**.

### 8. Paddy Procurement & Supplier Management
- **Supplier Directory:** Register, update, and deregister paddy suppliers with unique name and contact number checks.
- **Duplicate Recommendations:** Suggests existing similar suppliers (by name, contact number, and location) to prevent duplicate entries.
- **Yearly Status Flags:** Tracks per-year `Is Contacted` and `More Available` flags (`paddy_supplier_yearly_statuses`).
- **Deliveries & Analytics:** Logs seasonal crop deliveries (variety and net weight in quintals), compiles active-year procurement totals, and generates Year-over-Year (YoY) supplier comparison reports.

### 9. Live Audit Log Sidebar
- Records `CREATE`, `UPDATE`, `DELETE`, and `LOCK` mutations in the `audit_logs` database table and displays them in the right-hand activity sidebar.

---

## ⚙️ Environment Variables

Backend configuration is loaded via `backend/config.py` from `backend/.env`. When `MODE=dev`, variables use the `_dev` suffix; otherwise, the unsuffixed production names are read:

| Variable | Purpose |
| :--- | :--- |
| `MODE` | `dev` (default; enables auto-seeding and `_dev` env vars) or production value |
| `DATABASE_URL` (`DATABASE_URL_dev`) | SQLAlchemy database URL (defaults to `sqlite:///./payroll.db`) |
| `JWT_SECRET` | Secret key used to sign/verify JWT access tokens |
| `ALLOWED_EMAILS` (`ALLOWED_EMAILS_dev`) | Comma-separated list of authorized manager emails |
| `MSG91_AUTH_KEY` (`MSG91_AUTH_KEY_dev`) | MSG91 API authentication key |
| `MSG91_EMAIL_FROM` (`MSG91_EMAIL_FROM_dev`) | Sender email address for OTP messages |
| `MSG91_EMAIL_DOMAIN` (`MSG91_EMAIL_DOMAIN_dev`) | Verified MSG91 sender domain |
| `CORS_ORIGINS` (`CORS_ORIGINS_dev`) | Comma-separated allowed CORS origins |
| `ALLOWED_ORIGINS` (`ALLOWED_ORIGINS_dev`) | Additional allowed CORS origins |
| `ALLOW_ALL_CORS` (`ALLOW_ALL_CORS_dev`) | Set to `true` to allow wildcard (`*`) CORS origins |

Frontend configuration lives in `frontend/.env` and is loaded by `frontend/src/config.ts`.

---

## 🔌 API Overview

All endpoints except `/api/auth/otp/request` and `/api/auth/otp/verify` require a valid JWT bearer token.

- **Auth (`/api/auth`)**: `POST /otp/request`, `POST /otp/verify`, `GET /me`
- **Employees (`/api/employees`)**: `GET /`, `POST /`, `PUT /{employee_id}`
- **Attendance (`/api/attendance`)**: `GET /`, `POST /`, `POST /{attendance_id}/extra-work`, `DELETE /extra-work/{extra_work_id}`
- **Advances (`/api/advances`)**: `GET /`, `POST /`, `DELETE /{advance_id}`
- **Cycles (`/api/cycles`)**: `GET /`, `GET /{month}`, `POST /lock`
- **Reports**:
  - `GET /api/reports/summary`, `GET /api/reports/excel`, `GET /api/reports/pdf`
  - `GET /api/employees/{employee_id}/attendance`, `.../excel`, `.../pdf`
- **Audit Logs (`/api/audit-logs`)**: `GET /`, `DELETE /`
- **Paddy Procurement (`/api/paddy`)**:
  - `GET/POST /suppliers`, `GET /suppliers/recommendations`
  - `GET/PUT/DELETE /suppliers/{supplier_id}`, `PUT /suppliers/{supplier_id}/status`
  - `POST /suppliers/{supplier_id}/deliveries`, `DELETE /deliveries/{delivery_id}`
  - `GET /analytics`, `GET /suppliers/{supplier_id}/yoy`
