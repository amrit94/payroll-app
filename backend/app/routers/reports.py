import calendar
from datetime import date, datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..core.security import get_current_user
from .. import schemas, models, crud, report_generator

router = APIRouter(
    tags=["Reports"],
    dependencies=[Depends(get_current_user)]
)

@router.get("/api/reports/summary", response_model=schemas.MonthlySummaryResponse)
def get_monthly_summary(month: str = Query(..., description="Format YYYY-MM"), db: Session = Depends(get_db)):
    """Compile aggregated payroll data metrics for a calendar month."""
    return crud.get_monthly_summary(db, month)

@router.post("/api/reports/consistency-bonus")
def save_consistency_bonus(payload: schemas.ConsistencyBonusUpsert, db: Session = Depends(get_db)):
    """Create, update, or remove a per-employee end-of-month consistency bonus (min 28 present days)."""
    return crud.upsert_consistency_bonus(db, payload)

@router.get("/api/reports/excel")
def export_excel(month: str = Query(..., description="Format YYYY-MM"), db: Session = Depends(get_db)):
    """Generate and stream a styled Excel ledger sheet."""
    summary = crud.get_monthly_summary(db, month)
    excel_file = report_generator.generate_excel_report(summary)
    
    filename = f"Payroll_Report_{month}.xlsx"
    return StreamingResponse(
        excel_file,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/api/reports/pdf")
def export_pdf(month: str = Query(..., description="Format YYYY-MM"), db: Session = Depends(get_db)):
    """Generate and stream print-ready accounting vouchers and summary registers."""
    summary = crud.get_monthly_summary(db, month)
    pdf_file = report_generator.generate_pdf_report(summary)
    
    filename = f"Payroll_Report_{month}.pdf"
    return StreamingResponse(
        pdf_file,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/api/employees/{employee_id}/attendance", response_model=schemas.EmployeeMonthlyReportResponse)
def get_employee_monthly_attendance_report(
    employee_id: int, 
    month: str = Query(..., description="Format YYYY-MM"), 
    db: Session = Depends(get_db)
):
    """Retrieve daily attendance, extra work, and advances for an employee over a specific month."""
    # Verify employee exists
    emp = crud.get_employee(db, employee_id)
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    try:
        year, m_val = map(int, month.split("-"))
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid month format. Expected YYYY-MM")

    # Determine number of days in the month
    num_days = calendar.monthrange(year, m_val)[1]
    start_date = date(year, m_val, 1)
    end_date = date(year, m_val, num_days)

    # Query attendance records for this month
    attendance_records = db.query(models.AttendanceLedger).filter(
        models.AttendanceLedger.employee_id == employee_id,
        models.AttendanceLedger.date >= start_date,
        models.AttendanceLedger.date <= end_date
    ).all()

    # Query cash advances for this month
    advances = db.query(models.CashAdvance).filter(
        models.CashAdvance.employee_id == employee_id,
        models.CashAdvance.date >= start_date,
        models.CashAdvance.date <= end_date
    ).all()

    # Create maps for fast lookup
    attendance_map = {att.date: att for att in attendance_records}
    advances_map = {}
    for adv in advances:
        advances_map.setdefault(adv.date, []).append(adv)

    days_data = []
    present_days = 0.0
    total_hours = 0.0
    total_base_pay = 0.0
    total_extra_work = 0.0
    total_advances = 0.0

    for d in range(1, num_days + 1):
        curr_date = date(year, m_val, d)
        
        # Check attendance
        att = attendance_map.get(curr_date)
        hours_logged = (att.hours_logged or 0.0) if (att and att.hours_logged and att.hours_logged > 0) else 0.0
        if hours_logged > 0:
            status_str = "Half Day" if hours_logged < 5 else "Present"
            present_days += 0.5 if hours_logged < 5 else 1.0
        else:
            status_str = "Absent"
        
        # Base pay calculations (use snapshotted hourly_rate so past/locked months stay unchanged)
        effective_rate = att.hourly_rate if (att and att.hourly_rate is not None) else emp.hourly_rate
        base_pay = hours_logged * effective_rate
        
        # Extra work items
        extra_work_items = []
        extra_work_amount = 0.0
        if att:
            extra_items = db.query(models.ExtraWork).filter(models.ExtraWork.attendance_id == att.id).all()
            for item in extra_items:
                extra_work_items.append(schemas.ExtraWorkReportItem(
                    tag=item.tag,
                    amount=item.amount,
                    description=item.description
                ))
                extra_work_amount += item.amount
        
        # Advances
        advs = advances_map.get(curr_date, [])
        advance_items = []
        advance_amount = 0.0
        for adv in advs:
            advance_items.append(schemas.CashAdvanceReportItem(
                tag=adv.tag,
                amount=adv.amount,
                description=adv.description
            ))
            advance_amount += adv.amount
            
        # Daily Net Pay
        net_pay = base_pay + extra_work_amount - advance_amount

        days_data.append(schemas.EmployeeMonthlyReportDay(
            date=curr_date,
            status=status_str,
            hours_logged=hours_logged,
            base_rate=effective_rate,
            base_pay=base_pay,
            extra_work_amount=extra_work_amount,
            extra_work_items=extra_work_items,
            advance_amount=advance_amount,
            advance_items=advance_items,
            net_pay=net_pay
        ))

        # Accumulate totals
        total_hours += hours_logged
        total_base_pay += base_pay
        total_extra_work += extra_work_amount
        total_advances += advance_amount

    is_bonus_eligible = True
    bonus_rec = (
        db.query(models.ConsistencyBonus)
        .filter(
            models.ConsistencyBonus.employee_id == employee_id,
            models.ConsistencyBonus.month == month,
        )
        .first()
    )
    consistency_bonus = bonus_rec.amount if bonus_rec else 0.0
    consistency_bonus_note = bonus_rec.note if bonus_rec else None

    total_net_payout = total_base_pay + total_extra_work + consistency_bonus - total_advances

    return schemas.EmployeeMonthlyReportResponse(
        employee_id=emp.employee_id,
        name=emp.name,
        hourly_rate=emp.hourly_rate,
        month=month,
        days=days_data,
        present_days=present_days,
        consistency_bonus_eligible=is_bonus_eligible,
        consistency_bonus=consistency_bonus,
        consistency_bonus_note=consistency_bonus_note,
        total_hours=total_hours,
        total_base_pay=total_base_pay,
        total_extra_work=total_extra_work,
        total_advances=total_advances,
        total_net_payout=total_net_payout
    )


@router.get("/api/employees/{employee_id}/yearly", response_model=schemas.EmployeeYearlyReportResponse)
def get_employee_yearly_report(
    employee_id: int,
    year: int = Query(..., ge=2000, le=2100, description="Calendar year YYYY"),
    db: Session = Depends(get_db)
):
    """Retrieve monthly payroll breakdown across all 12 months for one employee."""
    emp = crud.get_employee(db, employee_id)
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    year_start = date(year, 1, 1)
    year_end = date(year, 12, 31)

    attendance_records = db.query(models.AttendanceLedger).filter(
        models.AttendanceLedger.employee_id == employee_id,
        models.AttendanceLedger.date >= year_start,
        models.AttendanceLedger.date <= year_end
    ).all()

    att_ids = [att.id for att in attendance_records]
    extra_by_att = {}
    if att_ids:
        for item in db.query(models.ExtraWork).filter(models.ExtraWork.attendance_id.in_(att_ids)).all():
            extra_by_att[item.attendance_id] = extra_by_att.get(item.attendance_id, 0.0) + item.amount

    advances = db.query(models.CashAdvance).filter(
        models.CashAdvance.employee_id == employee_id,
        models.CashAdvance.date >= year_start,
        models.CashAdvance.date <= year_end
    ).all()

    bonuses = db.query(models.ConsistencyBonus).filter(
        models.ConsistencyBonus.employee_id == employee_id,
        models.ConsistencyBonus.month.like(f"{year}-%")
    ).all()
    bonus_by_month = {b.month: b.amount for b in bonuses}

    att_by_month = {m: [] for m in range(1, 13)}
    for att in attendance_records:
        att_by_month[att.date.month].append(att)

    adv_by_month = {m: 0.0 for m in range(1, 13)}
    for adv in advances:
        adv_by_month[adv.date.month] += adv.amount

    months_data = []
    tot_present = 0.0
    tot_absent = 0.0
    tot_hours = tot_base = tot_extra = tot_bonus = tot_adv = tot_net = 0.0

    for m_val in range(1, 13):
        month_str = f"{year}-{m_val:02d}"
        month_label = calendar.month_abbr[m_val]
        total_days = calendar.monthrange(year, m_val)[1]

        m_present = 0.0
        m_hours = 0.0
        m_base = 0.0
        m_extra = 0.0

        for att in att_by_month[m_val]:
            if att.hours_logged and att.hours_logged > 0:
                m_present += 0.5 if att.hours_logged < 5 else 1.0
                m_hours += att.hours_logged
                effective_rate = att.hourly_rate if att.hourly_rate is not None else emp.hourly_rate
                m_base += att.hours_logged * effective_rate
            m_extra += extra_by_att.get(att.id, 0.0)

        m_absent = total_days - m_present
        m_bonus = bonus_by_month.get(month_str, 0.0)
        m_adv = adv_by_month[m_val]
        m_net = m_base + m_extra + m_bonus - m_adv

        months_data.append(schemas.EmployeeYearlyMonthRow(
            month=month_str,
            month_label=month_label,
            present_days=m_present,
            absent_days=m_absent,
            total_days=total_days,
            total_hours=m_hours,
            base_pay=m_base,
            extra_work=m_extra,
            consistency_bonus=m_bonus,
            advances=m_adv,
            net_payout=m_net,
        ))

        tot_present += m_present
        tot_absent += m_absent
        tot_hours += m_hours
        tot_base += m_base
        tot_extra += m_extra
        tot_bonus += m_bonus
        tot_adv += m_adv
        tot_net += m_net

    return schemas.EmployeeYearlyReportResponse(
        employee_id=emp.employee_id,
        name=emp.name,
        year=year,
        months=months_data,
        total_present_days=tot_present,
        total_absent_days=tot_absent,
        total_hours=tot_hours,
        total_base_pay=tot_base,
        total_extra_work=tot_extra,
        total_consistency_bonus=tot_bonus,
        total_advances=tot_adv,
        total_net_payout=tot_net,
    )


@router.get("/api/employees/{employee_id}/attendance/excel")
def export_employee_excel_report(
    employee_id: int, 
    month: str = Query(..., description="Format YYYY-MM"), 
    db: Session = Depends(get_db)
):
    """Generate and stream an individual employee's styled Excel monthly log report."""
    report = get_employee_monthly_attendance_report(employee_id, month, db)
    excel_file = report_generator.generate_employee_excel_report(report)
    
    filename = f"Employee_Report_{report.employee_id}_{month}.xlsx"
    return StreamingResponse(
        excel_file,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/api/employees/{employee_id}/yearly/excel")
def export_employee_yearly_excel_report(
    employee_id: int,
    year: int = Query(..., ge=2000, le=2100, description="Calendar year YYYY"),
    db: Session = Depends(get_db)
):
    """Generate and stream an individual employee's styled Excel 12-month summary report."""
    report = get_employee_yearly_report(employee_id, year, db)
    excel_file = report_generator.generate_employee_yearly_excel_report(report)

    filename = f"Employee_Yearly_Report_{report.employee_id}_{year}.xlsx"
    return StreamingResponse(
        excel_file,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/api/employees/{employee_id}/attendance/pdf")
def export_employee_pdf_report(
    employee_id: int, 
    month: str = Query(..., description="Format YYYY-MM"), 
    db: Session = Depends(get_db)
):
    """Generate and stream an individual employee's print-ready PDF monthly log report."""
    report = get_employee_monthly_attendance_report(employee_id, month, db)
    pdf_file = report_generator.generate_employee_pdf_report(report)
    
    filename = f"Employee_Report_{report.employee_id}_{month}.pdf"
    return StreamingResponse(
        pdf_file,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )


@router.get("/api/employees/{employee_id}/yearly/pdf")
def export_employee_yearly_pdf_report(
    employee_id: int,
    year: int = Query(..., ge=2000, le=2100, description="Calendar year YYYY"),
    db: Session = Depends(get_db)
):
    """Generate and stream an individual employee's A4 PDF 12-month summary report."""
    report = get_employee_yearly_report(employee_id, year, db)
    pdf_file = report_generator.generate_employee_yearly_pdf_report(report)

    filename = f"Employee_Yearly_Report_{report.employee_id}_{year}.pdf"
    return StreamingResponse(
        pdf_file,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
