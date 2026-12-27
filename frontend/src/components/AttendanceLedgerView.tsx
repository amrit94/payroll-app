import type React from 'react';
import { useState, useEffect } from 'react';
import { Lock, Plus, X, ClipboardList, Pencil, Users } from 'lucide-react';
import type { Attendance, CashAdvanceDetail, Employee } from '../types';

interface HoursInputProps {
  initialValue: number | null;
  onSave: (val: string) => void;
  disabled: boolean;
}

function HoursInput({ initialValue, onSave, disabled }: HoursInputProps) {
  const [value, setValue] = useState<string>(initialValue === null ? '' : String(initialValue));

  useEffect(() => {
    setValue(initialValue === null ? '' : String(initialValue));
  }, [initialValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      onSave(value);
      (e.target as HTMLInputElement).blur();
    }
  };

  return (
    <div className="relative group/input flex flex-col items-center">
      <input
        type="number"
        step="0.5"
        min="0"
        max="24"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder="0.00"
        className="w-24 bg-[#111827] text-slate-200 border border-slate-700 rounded-xl px-3 py-1.5 text-center focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[44px]"
      />
      {!disabled && (
        <span className="absolute -bottom-4 left-0 w-full text-center text-[9px] text-slate-500 opacity-0 group-focus-within/input:opacity-100 transition-opacity">
          Press Enter ↵
        </span>
      )}
    </div>
  );
}

interface CashAdvanceInputProps {
  onAdd: (amount: number) => Promise<boolean> | boolean;
  disabled: boolean;
}

function CashAdvanceInput({ onAdd, disabled }: CashAdvanceInputProps) {
  const [value, setValue] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const submitAdvance = async () => {
    const amount = Number(value);
    if (!value.trim() || Number.isNaN(amount) || amount <= 0 || submitting) return;
    setSubmitting(true);
    try {
      const ok = await onAdd(amount);
      if (ok) {
        setValue('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitAdvance();
    }
  };

  const canSubmit = Number(value) > 0 && !disabled && !submitting;

  return (
    <div className="flex items-center gap-1.5">
      <div className="relative group/adv">
        <input
          type="number"
          step="1"
          min="1"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || submitting}
          placeholder="₹ 0"
          className="w-24 bg-[#111827] text-slate-200 border border-slate-700 rounded-xl px-2.5 py-1.5 text-center text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 min-h-[38px]"
        />
      </div>
      <button
        type="button"
        onClick={submitAdvance}
        disabled={!canSubmit}
        className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-amber-300 border border-amber-500/30 text-xs font-bold min-h-[38px] transition-colors"
        title="Record cash advance"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface AttendanceLedgerViewProps {
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  isCycleLocked: boolean;
  loading: boolean;
  employees: Employee[];
  attendance: Attendance[];
  advances: CashAdvanceDetail[];
  handleAttendanceChange: (employeeId: number, hours: string) => void;
  handleDeleteExtraWork: (extraId: number) => void;
  handleOpenExtraWork: (attId: number) => void;
  handleQuickAddAdvance: (employeeId: number, amount: number) => Promise<boolean>;
  handleDeleteAdvance: (advId: number) => void;
  onOnboardEmployee: () => void;
  onOpenMonthlySnapshot: () => void;
  onEditEmployee: (emp: Employee) => void;
  onViewEmployeeLogs: (employeeId: number) => void;
}

export default function AttendanceLedgerView({
  selectedDate,
  setSelectedDate,
  isCycleLocked,
  loading,
  employees,
  attendance,
  advances,
  handleAttendanceChange,
  handleDeleteExtraWork,
  handleOpenExtraWork,
  handleQuickAddAdvance,
  handleDeleteAdvance,
  onOnboardEmployee,
  onOpenMonthlySnapshot,
  onEditEmployee,
  onViewEmployeeLogs,
}: AttendanceLedgerViewProps) {
  const [showInactive, setShowInactive] = useState<boolean>(false);
  const inactiveEmployees = employees.filter((emp) => !emp.is_active);
  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Daily Attendance Ledger</h2>
          <p className="text-sm text-slate-400">Map system hours to intuitive registers. Null inputs default as absent (0.00 base pay).</p>
        </div>

        {/* Date selection & Onboarding controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-3">
            <span className="text-sm text-slate-400 font-medium">Tracking Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-[#0f172a] border border-slate-700 text-slate-100 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[44px]"
            />
          </div>

          <button
            type="button"
            onClick={onOpenMonthlySnapshot}
            className="flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white border border-slate-700 font-bold py-2.5 px-4 rounded-xl transition-all duration-200 min-h-[44px]"
          >
            <Users className="h-4 w-4" />
            <span>Report</span>
          </button>

          <button
            onClick={onOnboardEmployee}
            className="flex items-center space-x-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 px-4 rounded-xl transition-all duration-200 min-h-[44px]"
          >
            <Plus className="h-5 w-5" />
            <span>Onboard Employee</span>
          </button>

          {inactiveEmployees.length > 0 && (
            <button
              type="button"
              onClick={() => setShowInactive((prev) => !prev)}
              className={`flex items-center space-x-2 font-bold py-2.5 px-4 rounded-xl transition-all duration-200 min-h-[44px] border text-sm ${
                showInactive
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30 hover:bg-rose-500/25'
                  : 'bg-slate-900/60 text-slate-300 border-slate-700 hover:border-slate-500'
              }`}
              title="Toggle inactive employees list to edit or reactivate"
            >
              <Users className="h-4 w-4" />
              <span>{showInactive ? 'Hide' : 'Show'} Inactive ({inactiveEmployees.length})</span>
            </button>
          )}
        </div>
      </div>

      {isCycleLocked && (
        <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-300 rounded-2xl flex items-center space-x-3">
          <Lock className="h-5 w-5 text-amber-400" />
          <span className="text-sm font-medium">This date belongs to a LOCKED cycle. Operational values are read-only.</span>
        </div>
      )}

      {/* Attendance Table */}
      <div className="glass rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0c101d]">
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Employee ID</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Name</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Base Rate</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">State status</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider w-40 text-center">Hours Logged</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider w-48">Daily Base Wages</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Extra Work Flat Bonuses</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Cash Advance (₹)</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">Loading daily ledger sheets...</td>
                </tr>
              ) : attendance.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">No active employees onboarded in the system. Click &apos;Onboard Employee&apos; above to add.</td>
                </tr>
              ) : (
                attendance.map((log) => {
                  const effectiveRate = log.hourly_rate ?? log.employee.hourly_rate;
                  const wage = (log.hours_logged || 0) * effectiveRate;
                  const isPresent = log.status === 'Present';
                  const dayAdvances = advances.filter(
                    (adv) => adv.employee_id === log.employee.id && adv.date === selectedDate
                  );
                  
                  return (
                    <tr key={log.employee.id} className="hover:bg-slate-900/30 transition-colors">
                      {/* ID */}
                      <td className="p-4 font-mono text-sm text-slate-300">{log.employee.employee_id}</td>
                      
                      {/* Name */}
                      <td className="p-4 font-bold text-white">{log.employee.name}</td>
                      
                      {/* Rate */}
                      <td className="p-4 text-sm text-indigo-300 font-semibold">₹{effectiveRate.toFixed(2)}/hr</td>
                      
                      {/* Status Indicator */}
                      <td className="p-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                          isPresent ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-400'
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full mr-1.5 ${
                            isPresent ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}></span>
                          {log.status}
                        </span>
                      </td>
                      
                      {/* Input Hours */}
                      <td className="p-4 flex justify-center">
                        <HoursInput
                          initialValue={log.hours_logged}
                          onSave={(val) => handleAttendanceChange(log.employee.id, val)}
                          disabled={isCycleLocked}
                        />
                      </td>

                      {/* Base Pay Calculated */}
                      <td className="p-4 font-mono text-sm font-bold text-slate-200">
                        ₹{wage.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                      </td>

                      {/* Extra Work tags */}
                      <td className="p-4 space-y-2">
                        {isPresent ? (
                          <>
                            <div className="flex flex-wrap gap-2 items-center">
                              {log.extra_work.map((extra) => (
                                <span key={extra.id} className="inline-flex items-center px-2.5 py-1 bg-indigo-500/10 text-indigo-300 text-xs font-bold rounded-xl border border-indigo-500/20">
                                  <b>{extra.tag}</b>: ₹{extra.amount.toFixed(2)}
                                  {!isCycleLocked && (
                                    <button
                                      onClick={() => handleDeleteExtraWork(extra.id)}
                                      className="ml-1.5 text-indigo-400 hover:text-rose-400 transition-colors"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  )}
                                </span>
                              ))}

                              {!isCycleLocked && (
                                <button
                                  onClick={() => handleOpenExtraWork(log.id)}
                                  className="inline-flex items-center space-x-1 px-2.5 py-1 border border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-500 text-xs rounded-xl min-h-[30px]"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Add Tag</span>
                                </button>
                              )}
                            </div>
                          </>
                        ) : (
                          <span className="text-xs text-slate-500 italic">No extra work on Absent status</span>
                        )}
                      </td>

                      {/* Cash Advance */}
                      <td className="p-4 space-y-2">
                        {dayAdvances.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 items-center">
                            {dayAdvances.map((adv) => (
                              <span
                                key={adv.id}
                                title={adv.description || `Advance on ${adv.date}`}
                                className="inline-flex items-center px-2.5 py-1 bg-amber-500/10 text-amber-300 text-xs font-bold rounded-xl border border-amber-500/25 font-mono"
                              >
                                -₹{adv.amount.toFixed(2)}
                                {!isCycleLocked && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAdvance(adv.id)}
                                    className="ml-1.5 text-amber-400 hover:text-rose-400 transition-colors"
                                    title="Void cash advance"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        )}

                        {!isCycleLocked ? (
                          <CashAdvanceInput
                            disabled={isCycleLocked}
                            onAdd={(amount) => handleQuickAddAdvance(log.employee.id, amount)}
                          />
                        ) : (
                          dayAdvances.length === 0 && (
                            <span className="text-xs text-slate-500 italic">—</span>
                          )
                        )}
                      </td>

                      {/* Actions: Edit Employee & Daily Logs */}
                      <td className="p-4 text-center">
                        <div className="inline-flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => onEditEmployee(log.employee)}
                            className="inline-flex items-center space-x-1 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl transition-all text-xs font-bold min-h-[38px] border border-slate-700/70"
                            title={`Edit details for ${log.employee.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onViewEmployeeLogs(log.employee.id)}
                            className="inline-flex items-center space-x-1.5 px-3 py-2 bg-[#1e293b] hover:bg-[#334155] text-indigo-300 hover:text-white rounded-xl transition-all text-xs font-bold min-h-[38px]"
                            title={`View monthly daily logs for ${log.employee.name}`}
                          >
                            <ClipboardList className="h-4 w-4" />
                            <span>Logs</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inactive Employees Panel (for editing / reactivating) */}
      {showInactive && inactiveEmployees.length > 0 && (
        <div className="glass rounded-3xl overflow-hidden border border-rose-500/20">
          <div className="p-4 px-6 border-b border-slate-800/80 bg-rose-950/10 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-rose-300">Inactive Employees</h3>
              <p className="text-xs text-slate-400">Edit details or switch status back to Active to show them in the daily ledger.</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0c101d]">
                  <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Employee ID</th>
                  <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Name</th>
                  <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Base Rate</th>
                  <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Status</th>
                  <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {inactiveEmployees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-900/30 transition-colors opacity-80">
                    <td className="p-4 font-mono text-sm text-slate-300">{emp.employee_id}</td>
                    <td className="p-4 font-bold text-white">{emp.name}</td>
                    <td className="p-4 text-sm text-indigo-300 font-semibold">₹{emp.hourly_rate.toFixed(2)}/hr</td>
                    <td className="p-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                        Inactive
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="inline-flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEditEmployee(emp)}
                          className="inline-flex items-center space-x-1 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl transition-all text-xs font-bold min-h-[38px] border border-slate-700/70"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewEmployeeLogs(emp.id)}
                          className="inline-flex items-center space-x-1.5 px-3 py-2 bg-[#1e293b] hover:bg-[#334155] text-indigo-300 hover:text-white rounded-xl transition-all text-xs font-bold min-h-[38px]"
                        >
                          <ClipboardList className="h-4 w-4" />
                          <span>Logs</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
