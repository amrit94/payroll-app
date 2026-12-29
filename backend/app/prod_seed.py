from datetime import date

from .database import Base, SessionLocal, engine
from .crud import ensure_default_expense_categories
from . import models


APDCL_ELECTRICITY_EXPENSES = [
    (date(2026, 1, 31), 12048.00),
    (date(2025, 12, 31), 15316.00),
    (date(2025, 11, 30), 12163.00),
    (date(2025, 10, 31), 11749.00),
    (date(2025, 9, 30), 11192.00),
    (date(2025, 8, 31), 11372.00),
    (date(2025, 7, 31), 11868.00),
    (date(2025, 6, 30), 7665.00),
    (date(2025, 5, 31), 8817.00),
    (date(2025, 4, 30), 10681.00),
    (date(2025, 3, 31), 11437.00),
    (date(2025, 2, 28), 8437.00),
    (date(2025, 1, 31), 9601.00),
    (date(2024, 12, 31), 10615.00),
    (date(2024, 11, 30), 10485.00),
    (date(2024, 10, 31), 1.00),
    (date(2024, 9, 30), 1.00),
    (date(2024, 8, 31), 7151.00),
    (date(2024, 7, 31), 6576.00),
    (date(2024, 6, 30), 7335.00),
    (date(2024, 5, 31), 7700.00),
    (date(2024, 4, 30), 7599.00),
]


def seed_prod_electricity_expenses() -> tuple[int, int]:
    """Insert production Electricity (APDCL) expenses idempotently.

    Returns (inserted_count, skipped_count).
    """
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    inserted = 0
    skipped = 0
    try:
        ensure_default_expense_categories(db)

        category = "Electricity"
        paid_to = "APDCL"

        existing_keys = {
            (row.date, row.category, row.paid_to, round(float(row.amount), 2))
            for row in db.query(models.Expense)
            .filter(
                models.Expense.category == category,
                models.Expense.paid_to == paid_to,
            )
            .all()
        }

        for exp_date, amount in APDCL_ELECTRICITY_EXPENSES:
            key = (exp_date, category, paid_to, round(float(amount), 2))
            if key in existing_keys:
                skipped += 1
                continue
            db.add(
                models.Expense(
                    date=exp_date,
                    category=category,
                    amount=round(float(amount), 2),
                    payment_method="UPI",
                    paid_to=paid_to,
                    description=f"APDCL electricity bill ({exp_date.strftime('%Y-%m')})",
                    payment_status="Paid",
                )
            )
            existing_keys.add(key)
            inserted += 1

        if inserted > 0:
            db.commit()
        return inserted, skipped
    finally:
        db.close()


if __name__ == "__main__":
    inserted, skipped = seed_prod_electricity_expenses()
    print(f"prod_seed complete: inserted={inserted}, skipped={skipped}")

# From the backend/ directory with your virtual environment active:
# python -m app.prod_seed