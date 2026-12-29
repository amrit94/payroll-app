from sqlalchemy.orm import Session, joinedload
from sqlalchemy import extract
from datetime import date, datetime, timedelta
from difflib import SequenceMatcher
from typing import List, Optional
from . import models, schemas
from fastapi import HTTPException, status

def check_cycle_locked(db: Session, date_val: date) -> bool:
    """Check if the monthly payroll cycle for the given date is locked."""
    month_str = date_val.strftime("%Y-%m")
    cycle = db.query(models.PayrollCycle).filter(models.PayrollCycle.month == month_str).first()
    return cycle is not None and cycle.is_locked

def get_employee(db: Session, employee_id: int):
    return db.query(models.Employee).filter(models.Employee.id == employee_id).first()

def get_employee_by_uuid(db: Session, employee_id: str):
    return db.query(models.Employee).filter(models.Employee.employee_id == employee_id).first()

def get_employees(db: Session, skip: int = 0, limit: int = 100, active_only: bool = False):
    query = db.query(models.Employee)
    if active_only:
        query = query.filter(models.Employee.is_active == True)
    return query.offset(skip).limit(limit).all()

def generate_next_employee_id(db: Session) -> str:
    import re
    existing_ids = [row[0] for row in db.query(models.Employee.employee_id).all()]
    max_num = 0
    for eid in existing_ids:
        match = re.search(r"(\d+)$", eid or "")
        if match:
            max_num = max(max_num, int(match.group(1)))
    max_db_row = db.query(models.Employee.id).order_by(models.Employee.id.desc()).first()
    next_val = max(max_num, max_db_row[0] if max_db_row else 0) + 1
    candidate = f"EMP{next_val:03d}"
    while get_employee_by_uuid(db, candidate):
        next_val += 1
        candidate = f"EMP{next_val:03d}"
    return candidate

def create_employee(db: Session, employee: schemas.EmployeeCreate):
    emp_id = (employee.employee_id or "").strip().upper() or generate_next_employee_id(db)
    db_employee = models.Employee(
        employee_id=emp_id,
        name=employee.name,
        hourly_rate=employee.hourly_rate,
        is_active=employee.is_active
    )
    db.add(db_employee)
    db.commit()
    db.refresh(db_employee)
    create_audit_log(db, "CREATE", "Employee", f"Onboarded employee '{employee.name}' ({emp_id}) with rate ₹{employee.hourly_rate:.2f}/hr")
    return db_employee

def update_employee(db: Session, employee_id: int, employee: schemas.EmployeeUpdate):
    db_employee = get_employee(db, employee_id)
    if not db_employee:
        return None
    
    old_name = db_employee.name
    old_rate = db_employee.hourly_rate
    old_active = db_employee.is_active

    update_data = employee.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_employee, key, value)
    
    db.commit()
    db.refresh(db_employee)
    
    changes = []
    if "name" in update_data and update_data["name"] != old_name:
        changes.append(f"Name from '{old_name}' to '{db_employee.name}'")
    if "hourly_rate" in update_data and update_data["hourly_rate"] != old_rate:
        changes.append(f"Hourly Rate from ₹{old_rate:.2f}/hr to ₹{db_employee.hourly_rate:.2f}/hr")
    if "is_active" in update_data and update_data["is_active"] != old_active:
        old_status = "Active" if old_active else "Inactive"
        new_status = "Active" if db_employee.is_active else "Inactive"
        changes.append(f"Status from {old_status} to {new_status}")
    
    changes_str = ", ".join(changes) if changes else "No configuration changes detected"
    create_audit_log(db, "UPDATE", "Employee", f"Updated employee profile configuration for '{db_employee.name}' ({db_employee.employee_id}): {changes_str}")
    return db_employee

def get_attendance_by_date(db: Session, check_date: date) -> List[models.AttendanceLedger]:
    return db.query(models.AttendanceLedger).filter(models.AttendanceLedger.date == check_date).all()

def log_attendance(db: Session, attendance: schemas.AttendanceCreate):
    # Check if cycle is locked
    if check_cycle_locked(db, attendance.date):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Payroll cycle for {attendance.date.strftime('%Y-%m')} is locked. Modifications are disabled."
        )

    # Verify employee exists
    db_employee = get_employee(db, attendance.employee_id)
    if not db_employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    # Check if entry already exists for this employee on this date
    db_attendance = db.query(models.AttendanceLedger).filter(
        models.AttendanceLedger.employee_id == attendance.employee_id,
        models.AttendanceLedger.date == attendance.date
    ).first()

    # Attendance status: >= 5h is Present (1.0), 0 < h < 5 is Half Day (0.5), else Absent (0.0)
    if attendance.hours_logged is not None and attendance.hours_logged > 0:
        status_str = "Half Day" if attendance.hours_logged < 5 else "Present"
        hours_to_log = attendance.hours_logged
    else:
        status_str = "Absent"
        hours_to_log = 0.0

    if db_attendance:
        old_hours = db_attendance.hours_logged if db_attendance.status in ("Present", "Half Day") else 0.0
        old_status = db_attendance.status
        old_msg = "Absent" if old_status == "Absent" else f"{old_hours:.2f} hrs ({old_status})"
    else:
        old_msg = "Absent"

    if db_attendance:
        # Update existing (preserve snapshotted hourly_rate if already recorded)
        db_attendance.hours_logged = hours_to_log
        db_attendance.status = status_str
        if db_attendance.hourly_rate is None:
            db_attendance.hourly_rate = db_employee.hourly_rate
    else:
        # Create new with rate snapshot
        db_attendance = models.AttendanceLedger(
            employee_id=attendance.employee_id,
            date=attendance.date,
            hours_logged=hours_to_log,
            hourly_rate=db_employee.hourly_rate,
            status=status_str
        )
        db.add(db_attendance)
    
    db.commit()
    db.refresh(db_attendance)
    new_msg = "Absent" if status_str == "Absent" else f"{hours_to_log:.2f} hrs"
    create_audit_log(db, "UPDATE", "Attendance", f"Recorded attendance for '{db_employee.name}' ({db_employee.employee_id}): changed from {old_msg} to {new_msg} on {attendance.date}")
    return db_attendance

DEFAULT_EXTRA_WORK_TAGS = ["Husk Packing", "Rice delivery", "Paddy"]

def get_or_create_extra_work_tag(db: Session, tag_name: str) -> models.ExtraWorkTag:
    from sqlalchemy import func
    clean_name = " ".join((tag_name or "").strip().split())
    existing = (
        db.query(models.ExtraWorkTag)
        .filter(func.lower(models.ExtraWorkTag.name) == clean_name.lower())
        .first()
    )
    if existing:
        return existing
    new_tag = models.ExtraWorkTag(name=clean_name)
    db.add(new_tag)
    db.commit()
    db.refresh(new_tag)
    return new_tag

def get_extra_work_tags(db: Session) -> List[models.ExtraWorkTag]:
    from sqlalchemy import func
    existing = db.query(models.ExtraWorkTag).all()
    existing_lower = {t.name.strip().lower() for t in existing}
    added = False
    for default_tag in DEFAULT_EXTRA_WORK_TAGS:
        if default_tag.lower() not in existing_lower:
            db.add(models.ExtraWorkTag(name=default_tag))
            existing_lower.add(default_tag.lower())
            added = True
    # Also backfill any custom tags already used in extra_work rows
    used_tags = db.query(models.ExtraWork.tag).distinct().all()
    for (used_tag,) in used_tags:
        clean = " ".join((used_tag or "").strip().split())
        if clean and clean.lower() not in existing_lower:
            db.add(models.ExtraWorkTag(name=clean))
            existing_lower.add(clean.lower())
            added = True
    if added:
        db.commit()
    return db.query(models.ExtraWorkTag).order_by(models.ExtraWorkTag.id.asc()).all()

def create_extra_work(db: Session, attendance_id: int, extra_work: schemas.ExtraWorkCreate):
    # Verify attendance log exists and is not in a locked cycle
    attendance = db.query(models.AttendanceLedger).filter(models.AttendanceLedger.id == attendance_id).first()
    if not attendance:
        raise HTTPException(status_code=404, detail="Attendance log record not found")
    
    if check_cycle_locked(db, attendance.date):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Payroll cycle is locked. Modifications are disabled."
        )

    clean_tag = " ".join((extra_work.tag or "").strip().split())
    if not clean_tag:
        raise HTTPException(status_code=400, detail="Tag name is required.")

    # Save custom tag to DB so it becomes available for all future entries
    get_or_create_extra_work_tag(db, clean_tag)

    db_extra = models.ExtraWork(
        attendance_id=attendance_id,
        tag=clean_tag,
        amount=extra_work.amount,
        description=extra_work.description
    )
    db.add(db_extra)
    db.commit()
    db.refresh(db_extra)
    emp_name = attendance.employee.name if attendance.employee else "Unknown"
    create_audit_log(db, "CREATE", "Attendance", f"Allocated extra work '{clean_tag}' bonus (+₹{extra_work.amount:.2f}) for '{emp_name}' on {attendance.date}")
    return db_extra

def delete_extra_work(db: Session, extra_work_id: int):
    db_extra = db.query(models.ExtraWork).filter(models.ExtraWork.id == extra_work_id).first()
    if not db_extra:
        raise HTTPException(status_code=404, detail="Extra work record not found")
    
    # Verify cycle is not locked
    attendance = db.query(models.AttendanceLedger).filter(models.AttendanceLedger.id == db_extra.attendance_id).first()
    if attendance and check_cycle_locked(db, attendance.date):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Payroll cycle is locked. Modifications are disabled."
        )
    
    tag_name = db_extra.tag
    amount_val = db_extra.amount
    emp_name = attendance.employee.name if attendance and attendance.employee else "Unknown"
    att_date = attendance.date if attendance else "Unknown"
    db.delete(db_extra)
    db.commit()
    create_audit_log(db, "DELETE", "Attendance", f"Removed extra work '{tag_name}' bonus (-₹{amount_val:.2f}) from '{emp_name}' log on {att_date}")
    return True

def get_advances_by_month(db: Session, month_str: str) -> List[models.CashAdvance]:
    # Parse month string YYYY-MM
    try:
        year, month = map(int, month_str.split("-"))
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid month format. Expected YYYY-MM")
    
    start_date = date(year, month, 1)
    if month == 12:
        end_date = date(year + 1, 1, 1)
    else:
        end_date = date(year, month + 1, 1)
    
    return db.query(models.CashAdvance).filter(
        models.CashAdvance.date >= start_date,
        models.CashAdvance.date < end_date
    ).all()

DEFAULT_CASH_ADVANCE_TAGS = ["Personal", "Transport", "Medical", "Festival"]

def get_or_create_cash_advance_tag(db: Session, tag_name: str) -> models.CashAdvanceTag:
    from sqlalchemy import func
    clean_name = " ".join((tag_name or "").strip().split())
    existing = (
        db.query(models.CashAdvanceTag)
        .filter(func.lower(models.CashAdvanceTag.name) == clean_name.lower())
        .first()
    )
    if existing:
        return existing
    new_tag = models.CashAdvanceTag(name=clean_name)
    db.add(new_tag)
    db.commit()
    db.refresh(new_tag)
    return new_tag

def get_cash_advance_tags(db: Session) -> List[models.CashAdvanceTag]:
    existing = db.query(models.CashAdvanceTag).all()
    existing_lower = {t.name.strip().lower() for t in existing}
    added = False
    for default_tag in DEFAULT_CASH_ADVANCE_TAGS:
        if default_tag.lower() not in existing_lower:
            db.add(models.CashAdvanceTag(name=default_tag))
            existing_lower.add(default_tag.lower())
            added = True
    used_tags = db.query(models.CashAdvance.tag).distinct().all()
    for (used_tag,) in used_tags:
        clean = " ".join((used_tag or "").strip().split())
        if clean and clean.lower() not in existing_lower:
            db.add(models.CashAdvanceTag(name=clean))
            existing_lower.add(clean.lower())
            added = True
    if added:
        db.commit()
    return db.query(models.CashAdvanceTag).order_by(models.CashAdvanceTag.id.asc()).all()

def create_cash_advance(db: Session, advance: schemas.CashAdvanceCreate):
    # Verify employee exists
    db_employee = get_employee(db, advance.employee_id)
    if not db_employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    if check_cycle_locked(db, advance.date):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Payroll cycle is locked. Modifications are disabled."
        )

    clean_tag = " ".join((advance.tag or "").strip().split()) or None
    if clean_tag:
        get_or_create_cash_advance_tag(db, clean_tag)

    db_advance = models.CashAdvance(
        employee_id=advance.employee_id,
        date=advance.date,
        tag=clean_tag,
        amount=advance.amount,
        description=advance.description
    )
    db.add(db_advance)
    db.commit()
    db.refresh(db_advance)
    tag_suffix = f" [{clean_tag}]" if clean_tag else ""
    create_audit_log(db, "CREATE", "Cash Advance", f"Issued ₹{advance.amount:.2f}{tag_suffix} cash advance to '{db_employee.name}' ({db_employee.employee_id}) on {advance.date}")
    return db_advance

def delete_cash_advance(db: Session, advance_id: int):
    db_advance = db.query(models.CashAdvance).filter(models.CashAdvance.id == advance_id).first()
    if not db_advance:
        raise HTTPException(status_code=404, detail="Cash advance record not found")
    
    if check_cycle_locked(db, db_advance.date):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Payroll cycle is locked. Modifications are disabled."
        )
    
    amount_val = db_advance.amount
    emp_name = db_advance.employee.name if db_advance.employee else "Unknown"
    adv_date = db_advance.date
    db.delete(db_advance)
    db.commit()
    create_audit_log(db, "DELETE", "Cash Advance", f"Voided ₹{amount_val:.2f} cash advance issued to '{emp_name}' on {adv_date}")
    return True

def get_payroll_cycle(db: Session, month_str: str):
    return db.query(models.PayrollCycle).filter(models.PayrollCycle.month == month_str).first()

def create_or_lock_payroll_cycle(db: Session, month_str: str):
    # Ensure month format is YYYY-MM
    try:
        datetime.strptime(month_str, "%Y-%m")
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid month format. Expected YYYY-MM")

    cycle = get_payroll_cycle(db, month_str)
    if not cycle:
        cycle = models.PayrollCycle(month=month_str, is_locked=True, locked_at=datetime.utcnow())
        db.add(cycle)
    else:
        if cycle.is_locked:
            raise HTTPException(status_code=400, detail="Payroll cycle is already locked")
        cycle.is_locked = True
        cycle.locked_at = datetime.utcnow()
    
    db.commit()
    db.refresh(cycle)
    create_audit_log(db, "LOCK", "Cycle", f"Locked payroll cycle for month '{month_str}'. Historical sheets are now immutable.")
    return cycle

CONSISTENCY_BONUS_MIN_DAYS = 28

def get_month_bounds(month_str: str):
    """Parse YYYY-MM into (start_date, end_date_exclusive)."""
    try:
        year, month = map(int, month_str.split("-"))
        start_date = date(year, month, 1)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid month format. Expected YYYY-MM")
    if month == 12:
        end_date = date(year + 1, 1, 1)
    else:
        end_date = date(year, month + 1, 1)
    return start_date, end_date

def count_employee_present_days(db: Session, employee_id: int, month_str: str) -> int:
    start_date, end_date = get_month_bounds(month_str)
    return (
        db.query(models.AttendanceLedger)
        .filter(
            models.AttendanceLedger.employee_id == employee_id,
            models.AttendanceLedger.date >= start_date,
            models.AttendanceLedger.date < end_date,
            models.AttendanceLedger.hours_logged > 0,
        )
        .all()
    )

def upsert_consistency_bonus(db: Session, payload: schemas.ConsistencyBonusUpsert):
    start_date, _ = get_month_bounds(payload.month)
    if check_cycle_locked(db, start_date):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Payroll cycle for {payload.month} is locked. Modifications are disabled."
        )

    db_employee = get_employee(db, payload.employee_id)
    if not db_employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    present_records = count_employee_present_days(db, payload.employee_id, payload.month)
    present_days = sum(0.5 if (r.hours_logged or 0) < 5 else 1.0 for r in present_records)

    existing = (
        db.query(models.ConsistencyBonus)
        .filter(
            models.ConsistencyBonus.employee_id == payload.employee_id,
            models.ConsistencyBonus.month == payload.month,
        )
        .first()
    )

    clean_note = payload.note.strip() if payload.note and payload.note.strip() else None

    if payload.amount == 0:
        if existing:
            old_amount = existing.amount
            db.delete(existing)
            db.commit()
            create_audit_log(
                db,
                "DELETE",
                "Consistency Bonus",
                f"Removed consistency bonus (₹{old_amount:.2f}) for '{db_employee.name}' ({db_employee.employee_id}) for {payload.month}",
            )
        return {
            "employee_id": payload.employee_id,
            "month": payload.month,
            "amount": 0.0,
            "note": None,
        }

    if existing:
        old_amount = existing.amount
        existing.amount = payload.amount
        existing.note = clean_note
        existing.updated_at = datetime.utcnow()
        db.commit()
        db.refresh(existing)
        create_audit_log(
            db,
            "UPDATE",
            "Consistency Bonus",
            f"Updated consistency bonus for '{db_employee.name}' ({db_employee.employee_id}) in {payload.month}: ₹{old_amount:.2f} -> ₹{payload.amount:.2f}",
        )
        return existing

    bonus = models.ConsistencyBonus(
        employee_id=payload.employee_id,
        month=payload.month,
        amount=payload.amount,
        note=clean_note,
    )
    db.add(bonus)
    db.commit()
    db.refresh(bonus)
    create_audit_log(
        db,
        "CREATE",
        "Consistency Bonus",
        f"Added consistency bonus (+₹{payload.amount:.2f}) for '{db_employee.name}' ({db_employee.employee_id}) in {payload.month} ({present_days} present days)",
    )
    return bonus

def get_monthly_summary(db: Session, month_str: str) -> schemas.MonthlySummaryResponse:
    # Ensure month format is YYYY-MM
    start_date, end_date = get_month_bounds(month_str)
        
    cycle = get_payroll_cycle(db, month_str)
    is_locked = cycle.is_locked if cycle else False

    # Get all employees
    employees = db.query(models.Employee).all()

    # Load consistency bonuses for this month
    bonuses = db.query(models.ConsistencyBonus).filter(models.ConsistencyBonus.month == month_str).all()
    bonus_map = {b.employee_id: b for b in bonuses}
    
    items = []
    total_hours = 0.0
    total_base_pay = 0.0
    total_extra_work = 0.0
    total_consistency_bonus = 0.0
    total_advances = 0.0
    total_net_payout = 0.0

    for emp in employees:
        # Get attendance records for this month
        attendance_records = db.query(models.AttendanceLedger).filter(
            models.AttendanceLedger.employee_id == emp.id,
            models.AttendanceLedger.date >= start_date,
            models.AttendanceLedger.date < end_date
        ).all()

        emp_hours = 0.0
        emp_base_pay = 0.0
        emp_extra_work = 0.0
        emp_present_days = 0.0

        for att in attendance_records:
            if att.hours_logged and att.hours_logged > 0:
                emp_present_days += 0.5 if att.hours_logged < 5 else 1.0
                emp_hours += att.hours_logged
                # Use snapshotted rate so future rate changes never affect past/locked months
                effective_rate = att.hourly_rate if att.hourly_rate is not None else emp.hourly_rate
                emp_base_pay += att.hours_logged * effective_rate

            # Fetch extra work for this day (applies to both Present and Absent logs)
            extra_items = db.query(models.ExtraWork).filter(models.ExtraWork.attendance_id == att.id).all()
            emp_extra_work += sum(item.amount for item in extra_items)

        is_bonus_eligible = True
        bonus_rec = bonus_map.get(emp.id)
        emp_consistency_bonus = bonus_rec.amount if bonus_rec else 0.0
        emp_consistency_bonus_note = bonus_rec.note if bonus_rec else None

        # Fetch cash advances for this month
        advances = db.query(models.CashAdvance).filter(
            models.CashAdvance.employee_id == emp.id,
            models.CashAdvance.date >= start_date,
            models.CashAdvance.date < end_date
        ).all()
        emp_advances = sum(adv.amount for adv in advances)

        # Net Monthly Payout calculation
        emp_net_payout = emp_base_pay + emp_extra_work + emp_consistency_bonus - emp_advances

        items.append(schemas.MonthlySummaryItem(
            employee_db_id=emp.id,
            employee_id=emp.employee_id,
            name=emp.name,
            present_days=emp_present_days,
            consistency_bonus_eligible=is_bonus_eligible,
            consistency_bonus=emp_consistency_bonus,
            consistency_bonus_note=emp_consistency_bonus_note,
            aggregate_hours=emp_hours,
            base_pay_subtotal=emp_base_pay,
            aggregated_extra_work=emp_extra_work,
            advance_reductions=emp_advances,
            net_cash_payout=emp_net_payout,
            is_active=emp.is_active
        ))

        # Accumulate totals
        total_hours += emp_hours
        total_base_pay += emp_base_pay
        total_extra_work += emp_extra_work
        total_consistency_bonus += emp_consistency_bonus
        total_advances += emp_advances
        total_net_payout += emp_net_payout

    return schemas.MonthlySummaryResponse(
        month=month_str,
        is_locked=is_locked,
        items=items,
        total_hours=total_hours,
        total_base_pay=total_base_pay,
        total_extra_work=total_extra_work,
        total_consistency_bonus=total_consistency_bonus,
        total_advances=total_advances,
        total_net_payout=total_net_payout
    )

def create_audit_log(db: Session, action: str, entity: str, message: str) -> models.AuditLog:
    db_log = models.AuditLog(action=action, entity=entity, message=message)
    db.add(db_log)
    db.commit()
    db.refresh(db_log)
    return db_log

def get_audit_logs(db: Session, skip: int = 0, limit: int = 200) -> List[models.AuditLog]:
    return db.query(models.AuditLog).order_by(models.AuditLog.timestamp.desc()).offset(skip).limit(limit).all()

def clear_audit_logs(db: Session) -> bool:
    db.query(models.AuditLog).delete()
    db.commit()
    return True


# --- PADDY SUPPLIER & PROCUREMENT OPERATIONS ---

def get_paddy_suppliers(db: Session, skip: int = 0, limit: int = 1000) -> List[models.PaddySupplier]:
    return (
        db.query(models.PaddySupplier)
        .options(
            joinedload(models.PaddySupplier.deliveries),
            joinedload(models.PaddySupplier.yearly_statuses),
        )
        .offset(skip)
        .limit(limit)
        .all()
    )

def get_paddy_supplier(db: Session, supplier_db_id: int) -> Optional[models.PaddySupplier]:
    return (
        db.query(models.PaddySupplier)
        .options(
            joinedload(models.PaddySupplier.deliveries),
            joinedload(models.PaddySupplier.yearly_statuses),
        )
        .filter(models.PaddySupplier.id == supplier_db_id)
        .first()
    )

def _normalize_text(value: Optional[str]) -> str:
    return " ".join((value or "").strip().lower().split())

def score_paddy_supplier_match(
    supplier: models.PaddySupplier,
    q_name: str,
    q_contact: str,
    q_location: str,
) -> Optional[dict]:
    """Score how closely an existing PaddySupplier matches candidate registration/update inputs."""
    s_name = _normalize_text(supplier.name)
    s_contact = (supplier.contact_number or "").strip()
    s_location = _normalize_text(supplier.location)

    score = 0.0
    reasons: List[str] = []
    is_exact_duplicate = False

    if q_name:
        if q_name == s_name:
            score += 100.0
            is_exact_duplicate = True
            reasons.append("Exact name match")
        elif s_name.startswith(q_name):
            score += 65.0
            reasons.append("Similar name")
        elif len(q_name) >= 2 and (q_name in s_name or s_name in q_name):
            score += 55.0
            reasons.append("Similar name")
        elif len(q_name) >= 3:
            direct_ratio = SequenceMatcher(None, q_name, s_name).ratio()
            sorted_q = " ".join(sorted(q_name.split()))
            sorted_s = " ".join(sorted(s_name.split()))
            token_ratio = SequenceMatcher(None, sorted_q, sorted_s).ratio()
            best_ratio = max(direct_ratio, token_ratio)
            if best_ratio >= 0.62:
                score += best_ratio * 50.0
                reasons.append("Similar name")

    if len(q_contact) >= 2 and s_contact:
        if q_contact == s_contact:
            score += 100.0
            is_exact_duplicate = True
            reasons.append("Exact phone match")
        elif s_contact.startswith(q_contact):
            score += 60.0
            reasons.append("Phone match")
        elif q_contact in s_contact:
            score += 45.0
            reasons.append("Phone match")
        elif len(q_contact) >= 7 and SequenceMatcher(None, q_contact, s_contact).ratio() >= 0.8:
            score += 35.0
            reasons.append("Similar phone")

    if len(q_location) >= 2 and s_location:
        has_primary_match = score > 0
        only_location_entered = not q_name and not q_contact
        if q_location == s_location:
            if has_primary_match or only_location_entered:
                score += 20.0 if has_primary_match else 25.0
                reasons.append("Same location")
        elif q_location in s_location or s_location in q_location:
            if has_primary_match or only_location_entered:
                score += 10.0 if has_primary_match else 15.0
                reasons.append("Similar location")

    if score <= 0:
        return None

    deliveries_count = len(supplier.deliveries) if supplier.deliveries is not None else 0
    return {
        "id": supplier.id,
        "supplier_id": supplier.supplier_id,
        "name": supplier.name,
        "contact_number": supplier.contact_number,
        "location": supplier.location,
        "is_contacted": bool(getattr(supplier, "is_contacted", False)),
        "more_available": bool(getattr(supplier, "more_available", False)),
        "created_at": supplier.created_at,
        "deliveries_count": deliveries_count,
        "match_reasons": reasons,
        "is_exact_duplicate": is_exact_duplicate,
        "match_score": round(score, 2),
    }

def get_paddy_supplier_recommendations(
    db: Session,
    name: str = "",
    contact_number: str = "",
    location: str = "",
    exclude_id: Optional[int] = None,
    limit: int = 5,
) -> List[dict]:
    """Query existing suppliers from the database matching candidate inputs to prevent duplicates."""
    q_name = _normalize_text(name)
    q_contact = (contact_number or "").strip()
    q_location = _normalize_text(location)

    if len(q_name) < 1 and len(q_contact) < 2 and len(q_location) < 2:
        return []

    query = db.query(models.PaddySupplier).options(joinedload(models.PaddySupplier.deliveries))
    if exclude_id is not None:
        query = query.filter(models.PaddySupplier.id != exclude_id)

    matches: List[dict] = []
    for sup in query.all():
        scored = score_paddy_supplier_match(sup, q_name, q_contact, q_location)
        if scored is not None:
            matches.append(scored)

    matches.sort(
        key=lambda item: (item["is_exact_duplicate"], item["match_score"], item["deliveries_count"]),
        reverse=True,
    )
    return matches[:limit]

def create_paddy_supplier(db: Session, supplier: schemas.PaddySupplierCreate) -> models.PaddySupplier:
    max_id = db.query(models.PaddySupplier.id).order_by(models.PaddySupplier.id.desc()).first()
    next_val = (max_id[0] + 1) if max_id else 1
    supplier_id = f"SUP-{next_val:04d}"

    clean_name = supplier.name.strip()
    clean_contact = supplier.contact_number.strip()
    clean_location = supplier.location.strip()

    db_supplier = models.PaddySupplier(
        supplier_id=supplier_id,
        name=clean_name,
        contact_number=clean_contact,
        location=clean_location,
        is_contacted=supplier.is_contacted,
        more_available=supplier.more_available,
    )
    db.add(db_supplier)
    db.commit()
    db.refresh(db_supplier)
    
    create_audit_log(
        db, 
        "CREATE", 
        "Supplier", 
        f"Registered paddy supplier '{clean_name}' ({supplier_id}) from Location: {clean_location}, Contact: {clean_contact}"
    )
    return db_supplier

def update_paddy_supplier(db: Session, supplier_db_id: int, supplier_update: schemas.PaddySupplierUpdate) -> Optional[models.PaddySupplier]:
    db_supplier = get_paddy_supplier(db, supplier_db_id)
    if not db_supplier:
        return None
    
    old_name = db_supplier.name
    old_contact = db_supplier.contact_number
    old_location = db_supplier.location
    old_contacted = db_supplier.is_contacted
    old_more_available = db_supplier.more_available

    update_data = supplier_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        if isinstance(value, str):
            value = value.strip()
            update_data[key] = value
        setattr(db_supplier, key, value)
    
    db.commit()
    db.refresh(db_supplier)

    changes = []
    if "name" in update_data and update_data["name"] != old_name:
        changes.append(f"Name from '{old_name}' to '{db_supplier.name}'")
    if "contact_number" in update_data and update_data["contact_number"] != old_contact:
        changes.append(f"Contact from '{old_contact}' to '{db_supplier.contact_number}'")
    if "location" in update_data and update_data["location"] != old_location:
        changes.append(f"Location from '{old_location}' to '{db_supplier.location}'")
    if "is_contacted" in update_data and update_data["is_contacted"] != old_contacted:
        changes.append(f"Contacted -> {'Yes' if db_supplier.is_contacted else 'No'}")
    if "more_available" in update_data and update_data["more_available"] != old_more_available:
        changes.append(f"More Available -> {'Yes' if db_supplier.more_available else 'No'}")
    
    changes_str = ", ".join(changes) if changes else "No supplier details changes detected"
    create_audit_log(
        db, 
        "UPDATE", 
        "Supplier", 
        f"Updated supplier registry configuration for '{db_supplier.name}' ({db_supplier.supplier_id}): {changes_str}"
    )
    return db_supplier

def upsert_paddy_supplier_yearly_status(
    db: Session,
    supplier_db_id: int,
    status_update: schemas.PaddySupplierYearlyStatusUpdate,
) -> Optional[models.PaddySupplierYearlyStatus]:
    db_supplier = db.query(models.PaddySupplier).filter(models.PaddySupplier.id == supplier_db_id).first()
    if not db_supplier:
        return None

    yearly_row = (
        db.query(models.PaddySupplierYearlyStatus)
        .filter(
            models.PaddySupplierYearlyStatus.supplier_id == supplier_db_id,
            models.PaddySupplierYearlyStatus.year == status_update.year,
        )
        .first()
    )

    if not yearly_row:
        yearly_row = models.PaddySupplierYearlyStatus(
            supplier_id=supplier_db_id,
            year=status_update.year,
            is_contacted=False,
            more_available=False,
        )
        db.add(yearly_row)
        db.flush()

    changes = []
    if status_update.is_contacted is not None and status_update.is_contacted != yearly_row.is_contacted:
        yearly_row.is_contacted = status_update.is_contacted
        changes.append(f"Is Contacted -> {'Yes' if yearly_row.is_contacted else 'No'}")
    if status_update.more_available is not None and status_update.more_available != yearly_row.more_available:
        yearly_row.more_available = status_update.more_available
        changes.append(f"More Available -> {'Yes' if yearly_row.more_available else 'No'}")

    db.commit()
    db.refresh(yearly_row)

    if changes:
        create_audit_log(
            db,
            "UPDATE",
            "Supplier",
            f"Updated {status_update.year} status for '{db_supplier.name}' ({db_supplier.supplier_id}): {', '.join(changes)}",
        )

    return yearly_row

def delete_paddy_supplier(db: Session, supplier_db_id: int) -> bool:
    db_supplier = get_paddy_supplier(db, supplier_db_id)
    if not db_supplier:
        return False
    
    supplier_name = db_supplier.name
    supplier_id = db_supplier.supplier_id
    db.delete(db_supplier)
    db.commit()
    
    create_audit_log(
        db, 
        "DELETE", 
        "Supplier", 
        f"Deregistered paddy supplier '{supplier_name}' ({supplier_id})"
    )
    return True

def create_paddy_delivery(db: Session, supplier_db_id: int, delivery: schemas.PaddyDeliveryCreate) -> models.PaddyDelivery:
    db_supplier = get_paddy_supplier(db, supplier_db_id)
    if not db_supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    
    db_delivery = models.PaddyDelivery(
        supplier_id=supplier_db_id,
        delivery_date=delivery.delivery_date,
        variety=delivery.variety,
        weight=delivery.weight
    )
    db.add(db_delivery)
    db.commit()
    db.refresh(db_delivery)

    create_audit_log(
        db, 
        "CREATE", 
        "Delivery", 
        f"Logged paddy crop delivery for '{db_supplier.name}' ({db_supplier.supplier_id}): {delivery.weight:.2f} Quintals of {delivery.variety} on {delivery.delivery_date}"
    )
    return db_delivery

def delete_paddy_delivery(db: Session, delivery_id: int) -> bool:
    db_delivery = db.query(models.PaddyDelivery).filter(models.PaddyDelivery.id == delivery_id).first()
    if not db_delivery:
        raise HTTPException(status_code=404, detail="Delivery record not found")
    
    supplier_name = db_delivery.supplier.name if db_delivery.supplier else "Unknown"
    supplier_id = db_delivery.supplier.supplier_id if db_delivery.supplier else "Unknown"
    weight_val = db_delivery.weight
    variety_name = db_delivery.variety
    del_date = db_delivery.delivery_date

    db.delete(db_delivery)
    db.commit()

    create_audit_log(
        db, 
        "DELETE", 
        "Delivery", 
        f"Voided paddy crop delivery from '{supplier_name}' ({supplier_id}): removed {weight_val:.2f} Quintals of {variety_name} on {del_date}"
    )
    return True

def get_paddy_procurement_analytics(db: Session) -> schemas.PaddyProcurementAnalytics:
    active_year = datetime.now().year
    
    total_volume_query = db.query(models.PaddyDelivery).filter(
        extract('year', models.PaddyDelivery.delivery_date) == active_year
    ).all()
    
    total_volume = sum(d.weight for d in total_volume_query)
    
    return schemas.PaddyProcurementAnalytics(
        active_year=active_year,
        total_combined_volume=total_volume
    )

def get_paddy_supplier_yoy_report(db: Session, supplier_db_id: int) -> schemas.PaddySupplierYoYReport:
    db_supplier = get_paddy_supplier(db, supplier_db_id)
    if not db_supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    
    active_year = datetime.now().year
    deliveries = db_supplier.deliveries
    
    yearly_data = {}
    for d in deliveries:
        year = d.delivery_date.year
        yearly_data.setdefault(year, []).append(d)
        
    years = sorted(list(yearly_data.keys()), reverse=True)
    if active_year not in years:
        years.insert(0, active_year)
        yearly_data[active_year] = []

    yoy_grid = []
    weights_by_year = {}
    for y in years:
        weights_by_year[y] = sum(d.weight for d in yearly_data.get(y, []))
        
    for y in years:
        d_list = yearly_data.get(y, [])
        agg_weight = weights_by_year[y]
        prior_year = y - 1
        
        if prior_year in weights_by_year:
            prior_weight = weights_by_year[prior_year]
        else:
            prior_deliveries = db.query(models.PaddyDelivery).filter(
                models.PaddyDelivery.supplier_id == supplier_db_id,
                extract('year', models.PaddyDelivery.delivery_date) == prior_year
            ).all()
            prior_weight = sum(d.weight for d in prior_deliveries)
            
        variance = None
        if prior_weight > 0:
            variance = ((agg_weight - prior_weight) / prior_weight) * 100
            
        yoy_grid.append(schemas.YoYComparisonItem(
            year=y,
            deliveries_count=len(d_list),
            aggregate_weight=agg_weight,
            variance_percentage=variance
        ))

    active_d = yearly_data.get(active_year, [])
    active_weight = weights_by_year.get(active_year, 0.0)

    return schemas.PaddySupplierYoYReport(
        supplier_id=db_supplier.supplier_id,
        name=db_supplier.name,
        active_year=active_year,
        active_deliveries_count=len(active_d),
        active_cumulative_weight=active_weight,
        yoy_grid=yoy_grid
    )


def get_user_by_email(db: Session, email: str) -> Optional[models.User]:
    return db.query(models.User).filter(models.User.email == email.lower().strip()).first()


def create_user(db: Session, email: str) -> models.User:
    db_user = models.User(email=email.lower().strip())
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


def create_otp(db: Session, email: str, otp: str, expires_in_minutes: int = 10) -> models.OTPVerification:
    # Delete old unverified OTPs for this email to prevent bloat
    db.query(models.OTPVerification).filter(
        models.OTPVerification.email == email.lower().strip(),
        models.OTPVerification.is_verified == False
    ).delete()
    
    expires_at = datetime.utcnow() + timedelta(minutes=expires_in_minutes)
    db_otp = models.OTPVerification(
        email=email.lower().strip(),
        otp=otp,
        expires_at=expires_at
    )
    db.add(db_otp)
    db.commit()
    db.refresh(db_otp)
    return db_otp


def verify_otp(db: Session, email: str, otp: str) -> bool:
    # Find active, unexpired, matching OTP
    db_otp = db.query(models.OTPVerification).filter(
        models.OTPVerification.email == email.lower().strip(),
        models.OTPVerification.otp == otp,
        models.OTPVerification.expires_at > datetime.utcnow(),
        models.OTPVerification.is_verified == False
    ).first()
    
    if db_otp:
        db_otp.is_verified = True
        db.commit()
        return True
    return False


# --- Standalone Business Expense Tracker ---

DEFAULT_EXPENSE_CATEGORIES = [
    "Electricity",
    "Diesel / Fuel",
    "Maintenance & Repairs",
    "Transport / Freight",
    "Packaging / Bags",
    "Rent / Utilities",
    "Office / Misc",
]

VALID_PAYMENT_METHODS = {"Cash", "UPI", "Bank Transfer", "Cheque", "Other"}
VALID_PAYMENT_STATUSES = {"Paid", "Pending"}


def ensure_default_expense_categories(db: Session) -> None:
    existing = {
        row[0].strip().lower()
        for row in db.query(models.ExpenseCategory.name).all()
    }
    added = False
    for name in DEFAULT_EXPENSE_CATEGORIES:
        if name.lower() not in existing:
            db.add(models.ExpenseCategory(name=name))
            existing.add(name.lower())
            added = True
    if added:
        db.commit()


def _ensure_expense_category_exists(db: Session, category_name: str) -> str:
    clean_name = category_name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Expense category cannot be empty")
    existing = (
        db.query(models.ExpenseCategory)
        .filter(models.ExpenseCategory.name.ilike(clean_name))
        .first()
    )
    if existing:
        return existing.name
    new_cat = models.ExpenseCategory(name=clean_name)
    db.add(new_cat)
    db.flush()
    return new_cat.name


def get_expense_categories(db: Session) -> List[models.ExpenseCategory]:
    ensure_default_expense_categories(db)
    return db.query(models.ExpenseCategory).order_by(models.ExpenseCategory.name.asc()).all()


def create_expense_category(db: Session, category: schemas.ExpenseCategoryCreate) -> models.ExpenseCategory:
    clean_name = category.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Category name cannot be empty")
    existing = (
        db.query(models.ExpenseCategory)
        .filter(models.ExpenseCategory.name.ilike(clean_name))
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail=f"Category '{existing.name}' already exists")
    db_cat = models.ExpenseCategory(name=clean_name)
    db.add(db_cat)
    db.commit()
    db.refresh(db_cat)
    create_audit_log(db, "CREATE", "Expense", f"Added expense category '{db_cat.name}'")
    return db_cat


def delete_expense_category(db: Session, category_id: int) -> None:
    db_cat = db.query(models.ExpenseCategory).filter(models.ExpenseCategory.id == category_id).first()
    if not db_cat:
        raise HTTPException(status_code=404, detail="Expense category not found")
    in_use = db.query(models.Expense).filter(models.Expense.category == db_cat.name).first()
    if in_use:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot delete category '{db_cat.name}' because expenses use it",
        )
    name = db_cat.name
    db.delete(db_cat)
    db.commit()
    create_audit_log(db, "DELETE", "Expense", f"Deleted expense category '{name}'")


def _month_date_bounds(month: str):
    try:
        year_str, month_str = month.split("-")
        year = int(year_str)
        mon = int(month_str)
        start = date(year, mon, 1)
        if mon == 12:
            end = date(year + 1, 1, 1)
        else:
            end = date(year, mon + 1, 1)
        return start, end
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid month format. Expected YYYY-MM")


def get_expenses(
    db: Session,
    month: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    category: Optional[str] = None,
    payment_method: Optional[str] = None,
    payment_status: Optional[str] = None,
    search: Optional[str] = None,
) -> List[models.Expense]:
    query = db.query(models.Expense)
    if month:
        start, end = _month_date_bounds(month)
        query = query.filter(models.Expense.date >= start, models.Expense.date < end)
    if start_date:
        query = query.filter(models.Expense.date >= start_date)
    if end_date:
        query = query.filter(models.Expense.date <= end_date)
    if category:
        query = query.filter(models.Expense.category == category)
    if payment_method:
        query = query.filter(models.Expense.payment_method == payment_method)
    if payment_status:
        query = query.filter(models.Expense.payment_status == payment_status)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            (models.Expense.paid_to.ilike(pattern))
            | (models.Expense.description.ilike(pattern))
            | (models.Expense.category.ilike(pattern))
        )
    return query.order_by(models.Expense.date.desc(), models.Expense.id.desc()).all()


def get_expense_summary(
    db: Session,
    month: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> schemas.ExpenseSummaryResponse:
    rows = get_expenses(db, month=month, start_date=start_date, end_date=end_date)
    total_amount = round(sum(r.amount for r in rows), 2)
    paid_amount = round(sum(r.amount for r in rows if r.payment_status == "Paid"), 2)
    pending_amount = round(sum(r.amount for r in rows if r.payment_status == "Pending"), 2)

    by_cat = {}
    for r in rows:
        entry = by_cat.setdefault(r.category, {"total": 0.0, "count": 0})
        entry["total"] += r.amount
        entry["count"] += 1

    categories = [
        schemas.ExpenseCategoryBreakdown(
            category=cat,
            total_amount=round(data["total"], 2),
            count=data["count"],
            percentage=round((data["total"] / total_amount) * 100.0, 1) if total_amount > 0 else 0.0,
        )
        for cat, data in sorted(by_cat.items(), key=lambda kv: kv[1]["total"], reverse=True)
    ]

    top_category = categories[0].category if categories else None
    top_category_amount = categories[0].total_amount if categories else 0.0

    return schemas.ExpenseSummaryResponse(
        month=month,
        total_amount=total_amount,
        paid_amount=paid_amount,
        pending_amount=pending_amount,
        count=len(rows),
        top_category=top_category,
        top_category_amount=top_category_amount,
        categories=categories,
    )


def create_expense(db: Session, expense: schemas.ExpenseCreate) -> models.Expense:
    if expense.payment_method not in VALID_PAYMENT_METHODS:
        raise HTTPException(status_code=400, detail=f"Invalid payment method: {expense.payment_method}")
    if expense.payment_status not in VALID_PAYMENT_STATUSES:
        raise HTTPException(status_code=400, detail=f"Invalid payment status: {expense.payment_status}")

    canonical_category = _ensure_expense_category_exists(db, expense.category)
    db_expense = models.Expense(
        date=expense.date,
        category=canonical_category,
        amount=round(float(expense.amount), 2),
        payment_method=expense.payment_method,
        paid_to=expense.paid_to.strip() if expense.paid_to else None,
        description=expense.description.strip() if expense.description else None,
        payment_status=expense.payment_status,
    )
    db.add(db_expense)
    db.commit()
    db.refresh(db_expense)
    payee_info = f" to '{db_expense.paid_to}'" if db_expense.paid_to else ""
    create_audit_log(
        db,
        "CREATE",
        "Expense",
        f"Logged ₹{db_expense.amount:,.2f} expense under '{db_expense.category}'{payee_info} ({db_expense.payment_status}, {db_expense.payment_method}) on {db_expense.date.isoformat()}",
    )
    return db_expense


def update_expense(db: Session, expense_id: int, expense: schemas.ExpenseUpdate) -> models.Expense:
    db_expense = db.query(models.Expense).filter(models.Expense.id == expense_id).first()
    if not db_expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    update_data = expense.model_dump(exclude_unset=True)
    if "payment_method" in update_data and update_data["payment_method"] not in VALID_PAYMENT_METHODS:
        raise HTTPException(status_code=400, detail=f"Invalid payment method: {update_data['payment_method']}")
    if "payment_status" in update_data and update_data["payment_status"] not in VALID_PAYMENT_STATUSES:
        raise HTTPException(status_code=400, detail=f"Invalid payment status: {update_data['payment_status']}")
    if "category" in update_data and update_data["category"] is not None:
        update_data["category"] = _ensure_expense_category_exists(db, update_data["category"])
    if "amount" in update_data and update_data["amount"] is not None:
        update_data["amount"] = round(float(update_data["amount"]), 2)
    if "paid_to" in update_data:
        update_data["paid_to"] = update_data["paid_to"].strip() if update_data["paid_to"] else None
    if "description" in update_data:
        update_data["description"] = update_data["description"].strip() if update_data["description"] else None

    for key, value in update_data.items():
        setattr(db_expense, key, value)

    db.commit()
    db.refresh(db_expense)
    create_audit_log(
        db,
        "UPDATE",
        "Expense",
        f"Updated expense #{db_expense.id}: ₹{db_expense.amount:,.2f} under '{db_expense.category}' ({db_expense.payment_status}, {db_expense.payment_method}) on {db_expense.date.isoformat()}",
    )
    return db_expense


def delete_expense(db: Session, expense_id: int) -> None:
    db_expense = db.query(models.Expense).filter(models.Expense.id == expense_id).first()
    if not db_expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    summary_msg = f"Deleted expense #{db_expense.id}: ₹{db_expense.amount:,.2f} under '{db_expense.category}' on {db_expense.date.isoformat()}"
    db.delete(db_expense)
    db.commit()
    create_audit_log(db, "DELETE", "Expense", summary_msg)

