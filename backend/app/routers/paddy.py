from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..database import get_db
from ..core.security import get_current_user
from .. import schemas, crud, models

router = APIRouter(
    prefix="/api/paddy",
    tags=["Paddy Procurement"],
    dependencies=[Depends(get_current_user)]
)

@router.get("/suppliers", response_model=List[schemas.PaddySupplierDetailOut])
def get_paddy_suppliers(db: Session = Depends(get_db)):
    """Retrieve all registered paddy suppliers."""
    return crud.get_paddy_suppliers(db)

@router.get("/suppliers/recommendations", response_model=List[schemas.PaddySupplierRecommendation])
def get_paddy_supplier_recommendations(
    name: str = "",
    contact_number: str = "",
    location: str = "",
    exclude_id: Optional[int] = None,
    limit: int = Query(5, ge=1, le=20),
    db: Session = Depends(get_db),
):
    """Recommend existing paddy suppliers from the database to prevent duplicate registration."""
    return crud.get_paddy_supplier_recommendations(
        db,
        name=name,
        contact_number=contact_number,
        location=location,
        exclude_id=exclude_id,
        limit=limit,
    )

@router.get("/suppliers/{supplier_id}", response_model=schemas.PaddySupplierDetailOut)
def get_paddy_supplier(supplier_id: int, db: Session = Depends(get_db)):
    """Retrieve details for a specific paddy supplier, including deliveries."""
    db_supplier = crud.get_paddy_supplier(db, supplier_id)
    if not db_supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return db_supplier

@router.post("/suppliers", response_model=schemas.PaddySupplierOut, status_code=status.HTTP_201_CREATED)
def create_paddy_supplier(supplier: schemas.PaddySupplierCreate, db: Session = Depends(get_db)):
    """Register a new paddy supplier."""
    # Check name uniqueness (case-insensitive, trimmed)
    clean_name = supplier.name.strip()
    existing_name = db.query(models.PaddySupplier).filter(
        func.lower(func.trim(models.PaddySupplier.name)) == clean_name.lower()
    ).first()
    if existing_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A supplier with this name is already registered"
        )
    
    # Check contact number uniqueness (if provided and non-empty)
    if supplier.contact_number and supplier.contact_number.strip():
        existing_contact = db.query(models.PaddySupplier).filter(
            models.PaddySupplier.contact_number == supplier.contact_number.strip()
        ).first()
        if existing_contact:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A supplier with this contact number is already registered"
            )

    return crud.create_paddy_supplier(db, supplier)

@router.put("/suppliers/{supplier_id}", response_model=schemas.PaddySupplierOut)
def update_paddy_supplier(supplier_id: int, supplier: schemas.PaddySupplierUpdate, db: Session = Depends(get_db)):
    """Update details of a registered paddy supplier."""
    # Get the existing supplier to update
    db_supplier = crud.get_paddy_supplier(db, supplier_id)
    if not db_supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
        
    # Check name uniqueness (if changed)
    if supplier.name is not None and supplier.name.strip() != "":
        clean_name = supplier.name.strip()
        if clean_name.lower() != db_supplier.name.strip().lower():
            existing_name = db.query(models.PaddySupplier).filter(
                func.lower(func.trim(models.PaddySupplier.name)) == clean_name.lower(),
                models.PaddySupplier.id != supplier_id
            ).first()
            if existing_name:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="A supplier with this name is already registered"
                )
            
    # Check contact number uniqueness (if changed and not empty)
    if supplier.contact_number is not None and supplier.contact_number.strip() != "":
        if supplier.contact_number.strip() != db_supplier.contact_number:
            existing_contact = db.query(models.PaddySupplier).filter(
                models.PaddySupplier.contact_number == supplier.contact_number.strip(),
                models.PaddySupplier.id != supplier_id
            ).first()
            if existing_contact:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="A supplier with this contact number is already registered"
                )
                
    db_supplier = crud.update_paddy_supplier(db, supplier_id, supplier)
    return db_supplier

@router.put("/suppliers/{supplier_id}/status", response_model=schemas.PaddySupplierYearlyStatusOut)
def update_paddy_supplier_yearly_status(
    supplier_id: int,
    status_update: schemas.PaddySupplierYearlyStatusUpdate,
    db: Session = Depends(get_db),
):
    """Update year-specific Is Contacted and More Available flags for a supplier."""
    yearly_status = crud.upsert_paddy_supplier_yearly_status(db, supplier_id, status_update)
    if not yearly_status:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return yearly_status

@router.delete("/suppliers/{supplier_id}")
def delete_paddy_supplier(supplier_id: int, db: Session = Depends(get_db)):
    """Deregister a paddy supplier and remove their profile."""
    success = crud.delete_paddy_supplier(db, supplier_id)
    if not success:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return {"message": "Supplier deregistered successfully"}

@router.post("/suppliers/{supplier_id}/deliveries", response_model=schemas.PaddyDeliveryOut, status_code=status.HTTP_201_CREATED)
def create_paddy_delivery(supplier_id: int, delivery: schemas.PaddyDeliveryCreate, db: Session = Depends(get_db)):
    """Log a seasonal crop delivery for a supplier (quantity-only)."""
    return crud.create_paddy_delivery(db, supplier_id, delivery)

@router.delete("/deliveries/{delivery_id}")
def delete_paddy_delivery(delivery_id: int, db: Session = Depends(get_db)):
    """Void or remove a recorded paddy crop delivery."""
    crud.delete_paddy_delivery(db, delivery_id)
    return {"message": "Delivery record removed successfully"}

@router.get("/analytics", response_model=schemas.PaddyProcurementAnalytics)
def get_paddy_procurement_analytics(db: Session = Depends(get_db)):
    """Compile real-time total volume statistics for the active year."""
    return crud.get_paddy_procurement_analytics(db)

@router.get("/suppliers/{supplier_id}/yoy", response_model=schemas.PaddySupplierYoYReport)
def get_paddy_supplier_yoy_report(supplier_id: int, db: Session = Depends(get_db)):
    """Generate the Year-over-Year Historical Comparison and Trend report for a supplier."""
    return crud.get_paddy_supplier_yoy_report(db, supplier_id)
