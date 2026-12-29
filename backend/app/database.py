import os
import sys
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# Resolve parent directory in search path to import config module
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import config as backend_config

# Default to SQLite local database if DATABASE_URL is not set
DATABASE_URL = backend_config.DATABASE_URL

# Fix for Heroku/Supabase postgresql:// vs postgres:// URLs
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

# SQLite requires different arguments for threading; PostgreSQL/NeonDB benefits
# from pre-ping and recycling to survive serverless idle disconnects.
connect_args = {}
engine_kwargs = {}
if DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}
else:
    engine_kwargs = {
        "pool_pre_ping": True,
        "pool_recycle": 300,
    }
    if "neon.tech" in DATABASE_URL and "sslmode=" not in DATABASE_URL:
        connect_args["sslmode"] = "require"

engine = create_engine(DATABASE_URL, connect_args=connect_args, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def ensure_schema_migrations():
    """Add new columns safely to existing tables when running without Alembic."""
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())
    if "attendance_ledger" in table_names:
        att_cols = {col["name"] for col in inspector.get_columns("attendance_ledger")}
        if "hourly_rate" not in att_cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE attendance_ledger ADD COLUMN hourly_rate FLOAT"))
                conn.execute(
                    text(
                        "UPDATE attendance_ledger "
                        "SET hourly_rate = (SELECT hourly_rate FROM employees WHERE employees.id = attendance_ledger.employee_id) "
                        "WHERE hourly_rate IS NULL"
                    )
                )

    if "cash_advances" in table_names:
        adv_cols = {col["name"] for col in inspector.get_columns("cash_advances")}
        if "tag" not in adv_cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE cash_advances ADD COLUMN tag VARCHAR"))

    if "paddy_suppliers" in table_names:
        existing_cols = {col["name"] for col in inspector.get_columns("paddy_suppliers")}
        with engine.begin() as conn:
            if "is_contacted" not in existing_cols:
                conn.execute(text("ALTER TABLE paddy_suppliers ADD COLUMN is_contacted BOOLEAN NOT NULL DEFAULT FALSE"))
            if "more_available" not in existing_cols:
                conn.execute(text("ALTER TABLE paddy_suppliers ADD COLUMN more_available BOOLEAN NOT NULL DEFAULT FALSE"))

            if "paddy_supplier_yearly_statuses" in table_names:
                existing_yearly_count = conn.execute(
                    text("SELECT COUNT(*) FROM paddy_supplier_yearly_statuses")
                ).scalar() or 0
                if existing_yearly_count == 0:
                    current_year = __import__("datetime").date.today().year
                    rows = conn.execute(
                        text("SELECT id, is_contacted, more_available FROM paddy_suppliers WHERE is_contacted = TRUE OR more_available = TRUE")
                    ).fetchall()
                    for row in rows:
                        conn.execute(
                            text(
                                "INSERT INTO paddy_supplier_yearly_statuses (supplier_id, year, is_contacted, more_available, updated_at) "
                                "VALUES (:supplier_id, :year, :is_contacted, :more_available, CURRENT_TIMESTAMP)"
                            ),
                            {
                                "supplier_id": row[0],
                                "year": current_year,
                                "is_contacted": bool(row[1]),
                                "more_available": bool(row[2]),
                            },
                        )

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
