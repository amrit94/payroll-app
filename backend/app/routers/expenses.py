import csv
import io
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..core.security import get_current_user
from .. import schemas, crud

router = APIRouter(
    prefix="/api/expenses",
    tags=["Expenses"],
    dependencies=[Depends(get_current_user)],
)


@router.get("/categories", response_model=List[schemas.ExpenseCategoryOut])
def get_expense_categories(db: Session = Depends(get_db)):
    """Retrieve all default and custom expense categories."""
    return crud.get_expense_categories(db)


@router.post("/categories", response_model=schemas.ExpenseCategoryOut)
def create_expense_category(
    category: schemas.ExpenseCategoryCreate,
    db: Session = Depends(get_db),
):
    """Create a custom expense category."""
    return crud.create_expense_category(db, category)


@router.delete("/categories/{category_id}")
def delete_expense_category(category_id: int, db: Session = Depends(get_db)):
    """Delete an unused expense category."""
    crud.delete_expense_category(db, category_id)
    return {"message": "Expense category deleted successfully"}


@router.get("/summary", response_model=schemas.ExpenseSummaryResponse)
def get_expense_summary(
    month: Optional[str] = Query(None, description="Format YYYY-MM"),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    db: Session = Depends(get_db),
):
    """Retrieve aggregated expense totals and category breakdown."""
    return crud.get_expense_summary(db, month=month, start_date=start_date, end_date=end_date)


@router.get("/export")
def export_expenses_csv(
    month: Optional[str] = Query(None, description="Format YYYY-MM"),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    category: Optional[str] = Query(None),
    payment_method: Optional[str] = Query(None),
    payment_status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Export filtered expenses as a CSV file."""
    rows = crud.get_expenses(
        db,
        month=month,
        start_date=start_date,
        end_date=end_date,
        category=category,
        payment_method=payment_method,
        payment_status=payment_status,
        search=search,
    )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "ID",
        "Date",
        "Category",
        "Paid To",
        "Description",
        "Payment Method",
        "Payment Status",
        "Amount (INR)",
    ])
    for r in rows:
        writer.writerow([
            r.id,
            r.date.isoformat(),
            r.category,
            r.paid_to or "",
            r.description or "",
            r.payment_method,
            r.payment_status,
            f"{r.amount:.2f}",
        ])

    output.seek(0)
    filename_suffix = month if month else "all"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="expenses_{filename_suffix}.csv"'},
    )


@router.get("", response_model=List[schemas.ExpenseOut])
def get_expenses(
    month: Optional[str] = Query(None, description="Format YYYY-MM"),
    start_date: Optional[date] = Query(None),
    end_date: Optional[date] = Query(None),
    category: Optional[str] = Query(None),
    payment_method: Optional[str] = Query(None),
    payment_status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Retrieve business expenses matching the provided filters."""
    return crud.get_expenses(
        db,
        month=month,
        start_date=start_date,
        end_date=end_date,
        category=category,
        payment_method=payment_method,
        payment_status=payment_status,
        search=search,
    )


@router.post("", response_model=schemas.ExpenseOut)
def create_expense(expense: schemas.ExpenseCreate, db: Session = Depends(get_db)):
    """Record a new business expense outflow."""
    return crud.create_expense(db, expense)


@router.put("/{expense_id}", response_model=schemas.ExpenseOut)
def update_expense(
    expense_id: int,
    expense: schemas.ExpenseUpdate,
    db: Session = Depends(get_db),
):
    """Update an existing business expense record."""
    return crud.update_expense(db, expense_id, expense)


@router.delete("/{expense_id}")
def delete_expense(expense_id: int, db: Session = Depends(get_db)):
    """Delete a business expense record."""
    crud.delete_expense(db, expense_id)
    return {"message": "Expense deleted successfully"}
