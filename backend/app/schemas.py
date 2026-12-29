from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import date, datetime

# Employee Schemas
class EmployeeBase(BaseModel):
    employee_id: str = Field(..., description="Unique alphanumeric identifier")
    name: str = Field(..., description="Full Name of the employee")
    hourly_rate: float = Field(..., ge=0, description="Base pay hourly rate")
    is_active: bool = Field(True, description="Operational status of the employee")

class EmployeeCreate(BaseModel):
    employee_id: Optional[str] = Field(None, description="Auto-generated if omitted")
    name: str = Field(..., description="Full Name of the employee")
    hourly_rate: float = Field(..., ge=0, description="Base pay hourly rate")
    is_active: bool = Field(True, description="Operational status of the employee")

class EmployeeUpdate(BaseModel):
    name: Optional[str] = None
    hourly_rate: Optional[float] = None
    is_active: Optional[bool] = None

class EmployeeOut(EmployeeBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# Extra Work Schemas
class ExtraWorkBase(BaseModel):
    tag: str = Field(..., description="Description classification tag")
    amount: float = Field(..., ge=0, description="Flat rate currency value")
    description: Optional[str] = None

class ExtraWorkCreate(ExtraWorkBase):
    pass

class ExtraWorkOut(ExtraWorkBase):
    id: int
    attendance_id: int

    class Config:
        from_attributes = True

class ExtraWorkTagOut(BaseModel):
    id: int
    name: str
    created_at: datetime

    class Config:
        from_attributes = True

# Attendance Schemas
class AttendanceBase(BaseModel):
    employee_id: int
    date: date
    hours_logged: Optional[float] = Field(None, ge=0, description="Manually logged working hours")

class AttendanceCreate(AttendanceBase):
    pass

class AttendanceUpdate(BaseModel):
    hours_logged: Optional[float] = Field(None, ge=0)

class AttendanceOut(AttendanceBase):
    id: int
    hourly_rate: Optional[float] = None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

class AttendanceDetailOut(AttendanceOut):
    employee: EmployeeOut
    extra_work: List[ExtraWorkOut] = []

    class Config:
        from_attributes = True

# Cash Advance Schemas
class CashAdvanceBase(BaseModel):
    employee_id: int
    date: date
    tag: Optional[str] = Field(None, description="Classification tag")
    amount: float = Field(..., ge=0, description="Cash loan or payroll advance amount")
    description: Optional[str] = None

class CashAdvanceTagOut(BaseModel):
    id: int
    name: str
    created_at: datetime

    class Config:
        from_attributes = True

class CashAdvanceCreate(CashAdvanceBase):
    pass

class CashAdvanceOut(CashAdvanceBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

class CashAdvanceDetailOut(CashAdvanceOut):
    employee: EmployeeOut

    class Config:
        from_attributes = True

# Payroll Cycle Schemas
class PayrollCycleBase(BaseModel):
    month: str = Field(..., description="Format YYYY-MM")

class PayrollCycleLock(PayrollCycleBase):
    pass

class PayrollCycleOut(PayrollCycleBase):
    id: int
    is_locked: bool
    locked_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Consistency Bonus Schemas
class ConsistencyBonusUpsert(BaseModel):
    employee_id: int
    month: str = Field(..., description="Format YYYY-MM")
    amount: float = Field(..., ge=0, description="Custom end-of-month consistency bonus amount")
    note: Optional[str] = None

class ConsistencyBonusOut(BaseModel):
    id: int
    employee_id: int
    month: str
    amount: float
    note: Optional[str] = None
    updated_at: datetime

    class Config:
        from_attributes = True

# Monthly Summary schemas
class MonthlySummaryItem(BaseModel):
    employee_db_id: int
    employee_id: str
    name: str
    present_days: float
    consistency_bonus_eligible: bool
    consistency_bonus: float
    consistency_bonus_note: Optional[str] = None
    aggregate_hours: float
    base_pay_subtotal: float
    aggregated_extra_work: float
    advance_reductions: float
    net_cash_payout: float
    is_active: bool

class MonthlySummaryResponse(BaseModel):
    month: str
    is_locked: bool
    items: List[MonthlySummaryItem]
    total_hours: float
    total_base_pay: float
    total_extra_work: float
    total_consistency_bonus: float
    total_advances: float
    total_net_payout: float


# Employee Daily Report for Month Schemas
class ExtraWorkReportItem(BaseModel):
    tag: str
    amount: float
    description: Optional[str] = None

class CashAdvanceReportItem(BaseModel):
    tag: Optional[str] = None
    amount: float
    description: Optional[str] = None

class EmployeeMonthlyReportDay(BaseModel):
    date: date
    status: str
    hours_logged: float
    base_rate: float
    base_pay: float
    extra_work_amount: float
    extra_work_items: List[ExtraWorkReportItem] = []
    advance_amount: float
    advance_items: List[CashAdvanceReportItem] = []
    net_pay: float

class EmployeeMonthlyReportResponse(BaseModel):
    employee_id: str
    name: str
    hourly_rate: float
    month: str
    days: List[EmployeeMonthlyReportDay]
    present_days: float
    consistency_bonus_eligible: bool
    consistency_bonus: float
    consistency_bonus_note: Optional[str] = None
    total_hours: float
    total_base_pay: float
    total_extra_work: float
    total_advances: float
    total_net_payout: float


class EmployeeYearlyMonthRow(BaseModel):
    month: str
    month_label: str
    present_days: float
    absent_days: float
    total_days: int
    total_hours: float
    base_pay: float
    extra_work: float
    consistency_bonus: float
    advances: float
    net_payout: float


class EmployeeYearlyReportResponse(BaseModel):
    employee_id: str
    name: str
    year: int
    months: List[EmployeeYearlyMonthRow]
    total_present_days: float
    total_absent_days: float
    total_hours: float
    total_base_pay: float
    total_extra_work: float
    total_consistency_bonus: float
    total_advances: float
    total_net_payout: float


class AuditLogBase(BaseModel):
    action: str
    entity: str
    message: str


class AuditLogCreate(AuditLogBase):
    pass


class AuditLogOut(AuditLogBase):
    id: int
    timestamp: datetime

    class Config:
        from_attributes = True


# Paddy Supplier & Delivery Schemas
class PaddySupplierBase(BaseModel):
    name: str = Field(..., description="Full Legal Name")
    contact_number: str = Field(..., description="Primary Contact Number")
    location: str = Field(..., description="Village / Regional Location")
    is_contacted: bool = Field(default=False, description="Whether supplier has been contacted")
    more_available: bool = Field(default=False, description="Whether supplier has more paddy available")

class PaddySupplierCreate(PaddySupplierBase):
    pass

class PaddySupplierUpdate(BaseModel):
    name: Optional[str] = None
    contact_number: Optional[str] = None
    location: Optional[str] = None
    is_contacted: Optional[bool] = None
    more_available: Optional[bool] = None

class PaddyDeliveryBase(BaseModel):
    delivery_date: date = Field(..., description="Delivery Date")
    variety: str = Field(..., description="Paddy Variety/Classification")
    weight: float = Field(..., ge=0, description="Net Payload Weight in Quintals")

class PaddyDeliveryCreate(PaddyDeliveryBase):
    pass

class PaddyDeliveryOut(PaddyDeliveryBase):
    id: int
    supplier_id: int
    created_at: datetime

    class Config:
        from_attributes = True

class PaddySupplierOut(PaddySupplierBase):
    id: int
    supplier_id: str
    created_at: datetime

    class Config:
        from_attributes = True

class PaddySupplierYearlyStatusOut(BaseModel):
    year: int
    is_contacted: bool = False
    more_available: bool = False

    class Config:
        from_attributes = True

class PaddySupplierYearlyStatusUpdate(BaseModel):
    year: int = Field(..., ge=2000, le=2100)
    is_contacted: Optional[bool] = None
    more_available: Optional[bool] = None

class PaddySupplierDetailOut(PaddySupplierOut):
    deliveries: List[PaddyDeliveryOut] = []
    yearly_statuses: List[PaddySupplierYearlyStatusOut] = []

    class Config:
        from_attributes = True

class PaddySupplierRecommendation(PaddySupplierOut):
    deliveries_count: int = 0
    match_reasons: List[str] = []
    is_exact_duplicate: bool = False
    match_score: float = 0.0

    class Config:
        from_attributes = True

class YoYComparisonItem(BaseModel):
    year: int
    deliveries_count: int
    aggregate_weight: float
    variance_percentage: Optional[float] = None # Null if baseline

class PaddySupplierYoYReport(BaseModel):
    supplier_id: str
    name: str
    active_year: int
    active_deliveries_count: int
    active_cumulative_weight: float
    yoy_grid: List[YoYComparisonItem]

class PaddyProcurementAnalytics(BaseModel):
    active_year: int
    total_combined_volume: float # Total weight accepted across all suppliers for current year


class OTPRequest(BaseModel):
    email: str = Field(..., description="Email address to request OTP for")


class OTPVerify(BaseModel):
    email: str = Field(..., description="Email address associated with the OTP")
    otp: str = Field(..., description="6-digit verification code")


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    email: Optional[str] = None


class UserOut(BaseModel):
    id: int
    email: str
    created_at: datetime

    class Config:
        from_attributes = True


# Business Expense Tracker Schemas (Standalone outflows)
class ExpenseCategoryCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80, description="Category name")


class ExpenseCategoryOut(BaseModel):
    id: int
    name: str
    created_at: datetime

    class Config:
        from_attributes = True


class ExpenseBase(BaseModel):
    date: date
    category: str = Field(..., min_length=1, max_length=80, description="Expense category")
    amount: float = Field(..., gt=0, description="Expense amount")
    payment_method: str = Field("Cash", description="Cash, UPI, Bank Transfer, Cheque, or Other")
    paid_to: Optional[str] = Field(None, max_length=160, description="Vendor or payee")
    description: Optional[str] = Field(None, max_length=500, description="Optional note")
    payment_status: str = Field("Paid", description="Paid or Pending")


class ExpenseCreate(ExpenseBase):
    pass


class ExpenseUpdate(BaseModel):
    date: Optional[date] = None
    category: Optional[str] = Field(None, min_length=1, max_length=80)
    amount: Optional[float] = Field(None, gt=0)
    payment_method: Optional[str] = None
    paid_to: Optional[str] = Field(None, max_length=160)
    description: Optional[str] = Field(None, max_length=500)
    payment_status: Optional[str] = None


class ExpenseOut(ExpenseBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ExpenseCategoryBreakdown(BaseModel):
    category: str
    total_amount: float
    count: int
    percentage: float


class ExpenseSummaryResponse(BaseModel):
    month: Optional[str] = None
    total_amount: float
    paid_amount: float
    pending_amount: float
    count: int
    top_category: Optional[str] = None
    top_category_amount: float = 0.0
    categories: List[ExpenseCategoryBreakdown] = []

