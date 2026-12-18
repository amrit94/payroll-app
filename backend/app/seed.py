from datetime import date, datetime, timedelta
from .database import SessionLocal
from . import models


SEED_EMPLOYEES = [
    ("EMP001", "Arjun Patel", 25.50, True),
    ("EMP002", "Deepa Sharma", 32.00, True),
    ("EMP003", "Rohan Das", 20.00, True),
    ("EMP004", "Meera Nair", 28.50, True),
    ("EMP005", "Vikram Singh", 35.00, True),
    ("EMP006", "Ananya Roy", 24.00, True),
    ("EMP007", "Suresh Verma", 30.00, True),
    ("EMP008", "Kavita Devi", 26.50, True),
]

SEED_SUPPLIERS = [
    ("Haran Borah", "9876543210", "Kharupetia", [
        (date(2024, 11, 12), "Ranjit", 120.0),
        (date(2025, 5, 15), "Mota", 135.0),
        (date(2025, 11, 20), "Ranjit", 140.0),
        (date(2026, 5, 10), "Ranjit", 155.0),
        (date(2026, 11, 18), "Joha", 95.5),
    ]),
    ("Harendra Borah", "9876543211", "Kharupetia", [
        (date(2025, 10, 14), "Ranjit", 88.0),
        (date(2026, 4, 22), "Aijung", 102.5),
    ]),
    ("Bipul Saikia", "8765432109", "Dhing", [
        (date(2024, 10, 5), "Goya", 80.0),
        (date(2025, 11, 1), "Goya", 85.0),
        (date(2026, 5, 22), "Mota", 90.0),
        (date(2026, 12, 4), "Ranjit", 112.0),
    ]),
    ("Bipul Kalita", "8765432199", "Dhing", [
        (date(2025, 11, 8), "Mota", 64.0),
        (date(2026, 6, 16), "Goya", 72.5),
    ]),
    ("Madan Mohan", "7654321098", "Morigaon", [
        (date(2024, 12, 2), "Ranjit", 190.0),
        (date(2025, 10, 18), "Ranjit", 210.0),
        (date(2026, 4, 12), "Ranjit", 220.0),
        (date(2026, 11, 25), "Mota", 175.0),
    ]),
    ("Rameshwar Nath", "9435011223", "Nagaon", [
        (date(2024, 11, 20), "Joha", 75.0),
        (date(2025, 11, 27), "Joha", 92.0),
        (date(2026, 11, 14), "Joha", 108.0),
    ]),
    ("Jatin Baruah", "9123456780", "Mangaldoi", [
        (date(2025, 5, 9), "Aijung", 115.0),
        (date(2026, 5, 19), "Aijung", 128.0),
        (date(2026, 12, 10), "Ranjit", 142.0),
    ]),
    ("Pradip Hazarika", "9954088776", "Barpeta", [
        (date(2025, 12, 1), "Mota", 150.0),
        (date(2026, 12, 2), "Mota", 165.0),
    ]),
]

EXTRA_TAGS = [
    ("Husk Packing", 80.0, "Morning shift packing"),
    ("Rice delivery", 120.0, "Mill dispatch loading"),
    ("Paddy", 100.0, "Unloading raw paddy bags"),
    ("Mill Cleaning", 60.0, "Evening huller cleanup"),
]


def _seed_payroll_data(db, employees):
    """Populate realistic multi-month attendance, extra work, advances, and a locked past cycle."""
    # Lock Oct 2026 as a finalized historical cycle; keep Nov & Dec 2026 open
    if not db.query(models.PayrollCycle).filter(models.PayrollCycle.month == "2026-10").first():
        db.add(models.PayrollCycle(month="2026-10", is_locked=True, locked_at=datetime(2026, 11, 2, 10, 0, 0)))
        db.commit()

    # Date range: 2026-10-01 through 2026-12-18 (skipping Sundays for realistic mill schedule)
    start_date = date(2026, 10, 1)
    end_date = date(2026, 12, 18)

    existing_att = {
        (row.employee_id, row.date): row
        for row in db.query(models.AttendanceLedger).filter(
            models.AttendanceLedger.date >= start_date,
            models.AttendanceLedger.date <= end_date,
        ).all()
    }
    existing_adv = {
        (row.employee_id, row.date)
        for row in db.query(models.CashAdvance).filter(
            models.CashAdvance.date >= start_date,
            models.CashAdvance.date <= end_date,
        ).all()
    }

    hours_pattern = [8.0, 8.5, 9.0, 7.5, 8.0, 10.0, 6.5]
    adv_amounts = [100.0, 150.0, 200.0, 250.0, 300.0]

    cur = start_date
    day_idx = 0
    while cur <= end_date:
        if cur.weekday() != 6:  # Monday-Saturday
            for emp_idx, emp in enumerate(employees):
                # Deterministic mix of Present and Absent days
                is_absent = ((day_idx + emp_idx * 2) % 7 == 0)
                key = (emp.id, cur)
                if key not in existing_att:
                    hours = None if is_absent else hours_pattern[(day_idx + emp_idx) % len(hours_pattern)]
                    att = models.AttendanceLedger(
                        employee_id=emp.id,
                        date=cur,
                        hours_logged=hours,
                        status="Absent" if is_absent else "Present",
                    )
                    db.add(att)
                    db.flush()
                    existing_att[key] = att

                    if not is_absent and (day_idx + emp_idx) % 3 == 0:
                        tag, amt, desc = EXTRA_TAGS[(day_idx + emp_idx) % len(EXTRA_TAGS)]
                        db.add(models.ExtraWork(
                            attendance_id=att.id,
                            tag=tag,
                            amount=amt,
                            description=desc,
                        ))

                # Periodic cash advances (roughly twice a month per employee)
                if key not in existing_adv and (cur.day in (5, 12, 18) and (emp_idx + cur.day) % 2 == 0):
                    amt = adv_amounts[(emp_idx + cur.month) % len(adv_amounts)]
                    db.add(models.CashAdvance(
                        employee_id=emp.id,
                        date=cur,
                        amount=amt,
                        description="Mid-cycle cash advance",
                    ))
                    existing_adv.add(key)
            day_idx += 1
        cur += timedelta(days=1)

    db.commit()


def seed_database(force: bool = False):
    db = SessionLocal()
    try:
        emp_count = db.query(models.Employee).count()
        if emp_count == 0 or force:
            existing_emp_ids = {
                e.employee_id: e for e in db.query(models.Employee).all()
            }
            for emp_id, name, rate, is_active in SEED_EMPLOYEES:
                if emp_id not in existing_emp_ids:
                    emp = models.Employee(
                        employee_id=emp_id,
                        name=name,
                        hourly_rate=rate,
                        is_active=is_active,
                    )
                    db.add(emp)
                    db.flush()
                    existing_emp_ids[emp_id] = emp
            db.commit()

            all_employees = db.query(models.Employee).filter(models.Employee.is_active == True).all()
            if emp_count == 0 or force:
                _seed_payroll_data(db, all_employees)

        sup_count = db.query(models.PaddySupplier).count()
        if sup_count == 0 or force:
            existing_names = {
                s.name.strip().lower() for s in db.query(models.PaddySupplier).all()
            }
            max_row = db.query(models.PaddySupplier.id).order_by(models.PaddySupplier.id.desc()).first()
            next_sup_num = (max_row[0] + 1) if max_row else 1

            for name, contact, location, deliveries in SEED_SUPPLIERS:
                if name.strip().lower() in existing_names:
                    continue
                supplier_code = f"SUP-{next_sup_num:04d}"
                next_sup_num += 1
                sup = models.PaddySupplier(
                    supplier_id=supplier_code,
                    name=name,
                    contact_number=contact,
                    location=location,
                )
                db.add(sup)
                db.flush()
                existing_names.add(name.strip().lower())

                for del_date, variety, weight in deliveries:
                    db.add(models.PaddyDelivery(
                        supplier_id=sup.id,
                        delivery_date=del_date,
                        variety=variety,
                        weight=weight,
                    ))
            db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    seed_database(force=True)
    print("Database dummy data seeded successfully.")
