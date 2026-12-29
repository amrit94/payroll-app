export interface Employee {
  id: number;
  employee_id: string;
  name: string;
  hourly_rate: number;
  is_active: boolean;
  created_at: string;
}

export interface ExtraWork {
  id: number;
  attendance_id: number;
  tag: string;
  amount: number;
  description?: string;
}

export interface Attendance {
  id: number;
  employee_id: number;
  date: string;
  hours_logged: number | null;
  hourly_rate?: number | null;
  status: string;
  employee: Employee;
  extra_work: ExtraWork[];
}

export interface CashAdvanceDetail {
  id: number;
  employee_id: number;
  date: string;
  tag?: string | null;
  amount: number;
  description?: string;
  employee: Employee;
}

export interface MonthlySummaryItem {
  employee_db_id: number;
  employee_id: string;
  name: string;
  present_days: number;
  consistency_bonus_eligible: boolean;
  consistency_bonus: number;
  consistency_bonus_note?: string | null;
  aggregate_hours: number;
  base_pay_subtotal: number;
  aggregated_extra_work: number;
  advance_reductions: number;
  net_cash_payout: number;
  is_active: boolean;
}

export interface MonthlySummary {
  month: string;
  is_locked: boolean;
  items: MonthlySummaryItem[];
  total_hours: number;
  total_base_pay: number;
  total_extra_work: number;
  total_consistency_bonus: number;
  total_advances: number;
  total_net_payout: number;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOCK' | 'ERROR';
  entity: 'Employee' | 'Attendance' | 'Cash Advance' | 'Cycle' | 'Supplier' | 'Delivery' | 'Consistency Bonus' | 'Expense';
  message: string;
}

export interface PaddyDelivery {
  id: number;
  supplier_id: number;
  delivery_date: string;
  variety: string;
  weight: number;
  created_at: string;
}

export interface PaddySupplier {
  id: number;
  supplier_id: string;
  name: string;
  contact_number: string;
  location: string;
  is_contacted: boolean;
  more_available: boolean;
  created_at: string;
}

export interface PaddySupplierYearlyStatus {
  year: number;
  is_contacted: boolean;
  more_available: boolean;
}

export interface PaddySupplierDetail extends PaddySupplier {
  deliveries: PaddyDelivery[];
  yearly_statuses?: PaddySupplierYearlyStatus[];
}

export interface PaddySupplierRecommendation extends PaddySupplier {
  deliveries_count: number;
  match_reasons: string[];
  is_exact_duplicate: boolean;
  match_score: number;
}

export interface YoYComparisonItem {
  year: number;
  deliveries_count: number;
  aggregate_weight: number;
  variance_percentage: number | null;
}

export interface PaddySupplierYoYReport {
  supplier_id: string;
  name: string;
  active_year: number;
  active_deliveries_count: number;
  active_cumulative_weight: number;
  yoy_grid: YoYComparisonItem[];
}

export interface PaddyProcurementAnalytics {
  active_year: number;
  total_combined_volume: number;
}

export type ExpensePaymentMethod = 'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque' | 'Other';
export type ExpensePaymentStatus = 'Paid' | 'Pending';

export interface ExpenseCategory {
  id: number;
  name: string;
  created_at: string;
}

export interface Expense {
  id: number;
  date: string;
  category: string;
  amount: number;
  payment_method: ExpensePaymentMethod;
  paid_to?: string | null;
  description?: string | null;
  payment_status: ExpensePaymentStatus;
  created_at: string;
  updated_at: string;
}

export interface ExpenseCategoryBreakdown {
  category: string;
  total_amount: number;
  count: number;
  percentage: number;
}

export interface ExpenseSummary {
  month?: string | null;
  total_amount: number;
  paid_amount: number;
  pending_amount: number;
  count: number;
  top_category?: string | null;
  top_category_amount: number;
  categories: ExpenseCategoryBreakdown[];
}
