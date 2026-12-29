import type React from 'react';
import { useState, useEffect } from 'react';
import { Lock, Plus, X, Pencil, Users, LayoutGrid, List, FileText, UserX } from 'lucide-react';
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
  handleOpenExtraWork: (attId: number, employeeId: number) => void;
  handleOpenAdvance: (employeeId: number) => void;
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
  handleOpenAdvance,
  handleDeleteAdvance,
  onOnboardEmployee,
  onOpenMonthlySnapshot,
  onEditEmployee,
  onViewEmployeeLogs,
}: AttendanceLedgerViewProps) {
  const [showInactive, setShowInactive] = useState<boolean>(false);
  const [expandedCardId, setExpandedCardId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'grid';
    }
    return 'list';
  });
  const handleSetViewMode = (mode: 'list' | 'grid') => {
    setViewMode(mode);
  };
  const inactiveEmployees = employees.filter((emp) => !emp.is_active);
  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white">Daily Attendance Ledger</h2>
          {viewMode === 'list' && (
            <p className="text-sm text-slate-400">Map system hours to intuitive registers. Null inputs default as absent (0.00 base pay).</p>
          )}
        </div>

        {/* Date selection & Onboarding controls */}
        <div className={`flex items-center ${viewMode === 'grid' ? 'flex-nowrap gap-1.5 w-full sm:w-auto' : 'flex-wrap gap-2.5'}`}>
          <div className={`flex items-center ${viewMode === 'grid' ? 'flex-1 min-w-0 sm:flex-initial' : 'space-x-3'}`}>
            {viewMode === 'list' && (
              <span className="text-sm text-slate-400 font-medium">Tracking Date:</span>
            )}
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className={`bg-[#0f172a] border border-slate-700 text-slate-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                viewMode === 'grid'
                  ? 'w-full min-w-0 px-2.5 py-2 h-[40px]'
                  : 'px-4 py-2 min-h-[44px]'
              }`}
              aria-label="Tracking Date"
            />
          </div>

          {/* View Mode Toggle */}
          <div
            className={`flex items-center flex-shrink-0 bg-[#0f172a] border border-slate-700 rounded-xl p-1 ${
              viewMode === 'grid' ? 'h-[40px]' : 'min-h-[44px]'
            }`}
            role="group"
            aria-label="Attendance ledger view mode"
          >
            <button
              type="button"
              onClick={() => handleSetViewMode('list')}
              className={`flex items-center ${viewMode === 'grid' ? 'p-1.5 text-slate-400 hover:text-slate-200' : 'space-x-1.5 px-3 py-1.5 bg-indigo-600 text-white shadow-sm'} rounded-lg text-xs font-bold transition-all`}
              title="List (Table) View"
              aria-label="List (Table) View"
            >
              <List className="h-4 w-4" />
              {viewMode === 'list' && <span>List</span>}
            </button>
            <button
              type="button"
              onClick={() => handleSetViewMode('grid')}
              className={`flex items-center ${viewMode === 'grid' ? 'p-1.5 bg-indigo-600 text-white shadow-sm' : 'space-x-1.5 px-3 py-1.5 text-slate-400 hover:text-slate-200'} rounded-lg text-xs font-bold transition-all`}
              title="Grid (Cards) View"
              aria-label="Grid (Cards) View"
            >
              <LayoutGrid className="h-4 w-4" />
              {viewMode === 'list' && <span>Grid</span>}
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenMonthlySnapshot}
            className={`flex items-center justify-center flex-shrink-0 bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white border border-slate-700 font-bold rounded-xl transition-all duration-200 ${
              viewMode === 'grid' ? 'w-[40px] h-[40px] p-0' : 'space-x-2 py-2.5 px-4 min-h-[44px]'
            }`}
            title="Report"
            aria-label="Report"
          >
            <FileText className="h-4 w-4" />
            {viewMode === 'list' && <span>Report</span>}
          </button>

          <button
            onClick={onOnboardEmployee}
            className={`flex items-center justify-center flex-shrink-0 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-all duration-200 ${
              viewMode === 'grid' ? 'w-[40px] h-[40px] p-0' : 'space-x-2 py-2.5 px-4 min-h-[44px]'
            }`}
            title="Onboard Employee"
            aria-label="Onboard Employee"
          >
            <Plus className="h-5 w-5" />
            {viewMode === 'list' && <span>Onboard Employee</span>}
          </button>

          {inactiveEmployees.length > 0 && (
            <button
              type="button"
              onClick={() => setShowInactive((prev) => !prev)}
              className={`flex items-center justify-center flex-shrink-0 font-bold rounded-xl transition-all duration-200 border text-sm ${
                viewMode === 'grid' ? 'w-[40px] h-[40px] p-0' : 'space-x-2 py-2.5 px-4 min-h-[44px]'
              } ${
                showInactive
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30 hover:bg-rose-500/25'
                  : 'bg-slate-900/60 text-slate-300 border-slate-700 hover:border-slate-500'
              }`}
              title={`${showInactive ? 'Hide' : 'Show'} Inactive (${inactiveEmployees.length})`}
              aria-label={`${showInactive ? 'Hide' : 'Show'} Inactive (${inactiveEmployees.length})`}
            >
              {viewMode === 'grid' ? (
                <UserX className="h-4 w-4" />
              ) : (
                <>
                  <Users className="h-4 w-4" />
                  <span>{showInactive ? 'Hide' : 'Show'} Inactive ({inactiveEmployees.length})</span>
                </>
              )}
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

      {/* Attendance List / Grid View */}
      {viewMode === 'grid' ? (
        loading ? (
          <div className="glass rounded-3xl p-10 text-center text-slate-400">
            Loading daily ledger sheets...
          </div>
        ) : attendance.length === 0 ? (
          <div className="glass rounded-3xl p-10 text-center text-slate-400">
            No active employees onboarded in the system. Click &apos;Onboard Employee&apos; above to add.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {attendance.map((log) => {
              const effectiveRate = log.hourly_rate ?? log.employee.hourly_rate;
              const hoursVal = log.hours_logged || 0;
              const wage = hoursVal * effectiveRate;
              const extraTotal = log.extra_work.reduce((sum, item) => sum + item.amount, 0);
              const dayAdvances = advances.filter(
                (adv) => adv.employee_id === log.employee.id && adv.date === selectedDate
              );
              const advanceTotal = dayAdvances.reduce((sum, adv) => sum + adv.amount, 0);
              const netDay = wage + extraTotal - advanceTotal;
              const isExpanded = expandedCardId === log.employee.id;

              return (
                <div
                  key={log.employee.id}
                  className="glass rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 border border-slate-800/80 hover:border-indigo-500/40 transition-all"
                >
                  {/* Compact Card Row: Name, Hours Logged, Net Total & Edit toggle */}
                  <div className="grid grid-cols-[minmax(0,1fr)_54px_88px_auto] sm:grid-cols-[minmax(0,1fr)_60px_104px_auto] items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onViewEmployeeLogs(log.employee.id)}
                      className="text-sm sm:text-base font-bold text-white hover:text-indigo-400 hover:underline text-left focus:outline-none truncate min-w-0"
                      title={`View monthly daily logs for ${log.employee.name}`}
                    >
                      {log.employee.name}
                    </button>

                    <div className="flex justify-center">
                      <span
                        className={`font-mono text-[11px] sm:text-xs font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                          hoursVal >= 5
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : hoursVal > 0
                            ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                        title="Hours Logged"
                      >
                        {hoursVal}h
                      </span>
                    </div>

                    <span className={`font-mono text-sm sm:text-base font-extrabold whitespace-nowrap text-right tabular-nums ${netDay < 0 ? 'text-rose-400' : 'text-emerald-300'}`}>
                      ₹{netDay.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>

                    <button
                      type="button"
                      onClick={() => setExpandedCardId(isExpanded ? null : log.employee.id)}
                      className={`inline-flex items-center justify-center sm:space-x-1 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all min-h-[34px] min-w-[34px] ${
                        isExpanded
                          ? 'bg-indigo-600 text-white border-indigo-500'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700/70'
                      }`}
                      title={isExpanded ? 'Close edit panel' : `Edit daily entry for ${log.employee.name}`}
                      aria-label={isExpanded ? 'Close edit panel' : `Edit daily entry for ${log.employee.name}`}
                    >
                      {isExpanded ? (
                        <>
                          <X className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Done</span>
                        </>
                      ) : (
                        <>
                          <Pencil className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Edit</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Expanded Edit Section */}
                  {isExpanded && (
                    <div className="flex flex-col gap-3 pt-3 border-t border-slate-800/70">
                      {/* Hours & Base Wage */}
                      <div className="grid grid-cols-2 gap-3 bg-[#0c101d] border border-slate-800/80 rounded-2xl p-3 items-center">
                        <div>
                          <span className="block text-[10px] uppercase tracking-wider font-bold text-slate-500 mb-1">
                            Hours Logged
                          </span>
                          <div className="flex justify-start">
                            <HoursInput
                              initialValue={log.hours_logged}
                              onSave={(val) => handleAttendanceChange(log.employee.id, val)}
                              disabled={isCycleLocked}
                            />
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] uppercase tracking-wider font-bold text-slate-500 mb-1">
                            Daily Wages
                          </span>
                          <span className="font-mono text-base font-bold text-slate-100">
                            ₹{wage.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>

                      {/* Extra Work */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                            Extra Work {extraTotal > 0 ? `(₹${extraTotal.toFixed(2)})` : ''}
                          </span>
                          {!isCycleLocked && (
                            <button
                              type="button"
                              onClick={() => handleOpenExtraWork(log.id, log.employee.id)}
                              className="inline-flex items-center space-x-1 px-2 py-0.5 border border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-500 text-[11px] rounded-lg"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Add</span>
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 min-h-[24px]">
                          {log.extra_work.length === 0 ? (
                            <span className="text-xs text-slate-600">None logged</span>
                          ) : (
                            log.extra_work.map((extra) => (
                              <span
                                key={extra.id}
                                className="relative group inline-flex items-center px-2 py-0.5 bg-indigo-500/10 text-indigo-300 text-xs font-bold rounded-lg border border-indigo-500/20"
                              >
                                <b>{extra.tag}</b>: ₹{extra.amount.toFixed(2)}
                                {!isCycleLocked && (
                                  <button
                                    onClick={() => handleDeleteExtraWork(extra.id)}
                                    className="ml-1 text-indigo-400 hover:text-rose-400 transition-colors"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                                {extra.description && (
                                  <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 whitespace-nowrap rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1 text-[11px] font-normal text-slate-200 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity duration-75">
                                    {extra.description}
                                  </span>
                                )}
                              </span>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Cash Advances */}
                      <div className="space-y-2 pt-2 border-t border-slate-800/70">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                            Cash Advance {advanceTotal > 0 ? `(-₹${advanceTotal.toFixed(2)})` : ''}
                          </span>
                          {!isCycleLocked && (
                            <button
                              type="button"
                              onClick={() => handleOpenAdvance(log.employee.id)}
                              className="inline-flex items-center space-x-1 px-2 py-0.5 border border-amber-500/30 text-amber-300 hover:text-amber-200 hover:border-amber-400/50 text-[11px] rounded-lg"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Add</span>
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 min-h-[24px]">
                          {dayAdvances.length === 0 ? (
                            <span className="text-xs text-slate-600">None logged</span>
                          ) : (
                            dayAdvances.map((adv) => (
                              <span
                                key={adv.id}
                                className="relative group inline-flex items-center px-2 py-0.5 bg-amber-500/10 text-amber-300 text-xs font-bold rounded-lg border border-amber-500/25 font-mono"
                              >
                                <b className="font-sans mr-1">{adv.tag || 'Advance'}:</b> -₹{adv.amount.toFixed(2)}
                                {!isCycleLocked && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAdvance(adv.id)}
                                    className="ml-1 text-amber-400 hover:text-rose-400 transition-colors"
                                    title="Void cash advance"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                                {adv.description && (
                                  <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 whitespace-nowrap rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1 text-[11px] font-sans font-normal text-slate-200 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity duration-75">
                                    {adv.description}
                                  </span>
                                )}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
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
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider w-48">Daily Wages</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Extra Work</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Cash Advance (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">Loading daily ledger sheets...</td>
                </tr>
              ) : attendance.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">No active employees onboarded in the system. Click &apos;Onboard Employee&apos; above to add.</td>
                </tr>
              ) : (
                attendance.map((log) => {
                  const effectiveRate = log.hourly_rate ?? log.employee.hourly_rate;
                  const hoursVal = log.hours_logged || 0;
                  const wage = hoursVal * effectiveRate;
                  const displayStatus = hoursVal > 0 ? (hoursVal < 5 ? 'Half Day' : 'Present') : 'Absent';
                  const isPresent = displayStatus === 'Present';
                  const isHalfDay = displayStatus === 'Half Day';
                  const dayAdvances = advances.filter(
                    (adv) => adv.employee_id === log.employee.id && adv.date === selectedDate
                  );
                  
                  return (
                    <tr key={log.employee.id} className="hover:bg-slate-900/30 transition-colors">
                      {/* ID */}
                      <td className="p-4 font-mono text-sm text-slate-300">{log.employee.employee_id}</td>
                      
                      {/* Name */}
                      <td className="p-4 font-bold text-white">
                        <button
                          type="button"
                          onClick={() => onViewEmployeeLogs(log.employee.id)}
                          className="hover:text-indigo-400 hover:underline text-left focus:outline-none font-bold min-h-[44px] flex items-center"
                          title={`View monthly daily logs for ${log.employee.name}`}
                        >
                          {log.employee.name}
                        </button>
                      </td>
                      
                      {/* Rate */}
                      <td className="p-4 text-sm text-indigo-300 font-semibold">₹{effectiveRate.toFixed(2)}/hr</td>
                      
                      {/* Status Indicator */}
                      <td className="p-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                          isPresent
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : isHalfDay
                            ? 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                            : 'bg-slate-800 text-slate-400'
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full mr-1.5 ${
                            isPresent ? 'bg-emerald-400' : isHalfDay ? 'bg-amber-400' : 'bg-slate-500'
                          }`}></span>
                          {isHalfDay ? 'Half Day (0.5)' : displayStatus}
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

                      {/* Extra Work tags (enabled on both Present and Absent) */}
                      <td className="p-4 space-y-2">
                        <div className="flex flex-wrap gap-2 items-center">
                          {log.extra_work.map((extra) => (
                            <span key={extra.id} className="relative group inline-flex items-center px-2.5 py-1 bg-indigo-500/10 text-indigo-300 text-xs font-bold rounded-xl border border-indigo-500/20">
                              <b>{extra.tag}</b>: ₹{extra.amount.toFixed(2)}
                              {!isCycleLocked && (
                                <button
                                  onClick={() => handleDeleteExtraWork(extra.id)}
                                  className="ml-1.5 text-indigo-400 hover:text-rose-400 transition-colors"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                              {extra.description && (
                                <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 whitespace-nowrap rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1 text-[11px] font-normal text-slate-200 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity duration-75">
                                  {extra.description}
                                </span>
                              )}
                            </span>
                          ))}

                          {!isCycleLocked && (
                            <button
                              onClick={() => handleOpenExtraWork(log.id, log.employee.id)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1 border border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-500 text-xs rounded-xl min-h-[30px]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add Extra</span>
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Cash Advance */}
                      <td className="p-4 space-y-2">
                        <div className="flex flex-wrap gap-2 items-center">
                          {dayAdvances.map((adv) => (
                            <span
                              key={adv.id}
                              className="relative group inline-flex items-center px-2.5 py-1 bg-amber-500/10 text-amber-300 text-xs font-bold rounded-xl border border-amber-500/25 font-mono"
                            >
                              <b className="font-sans mr-1">{adv.tag || 'Advance'}:</b> -₹{adv.amount.toFixed(2)}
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
                              {adv.description && (
                                <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 whitespace-nowrap rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1 text-[11px] font-sans font-normal text-slate-200 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity duration-75">
                                  {adv.description}
                                </span>
                              )}
                            </span>
                          ))}

                          {!isCycleLocked && (
                            <button
                              type="button"
                              onClick={() => handleOpenAdvance(log.employee.id)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1 border border-amber-500/30 text-amber-300 hover:text-amber-200 hover:border-amber-400/50 text-xs rounded-xl min-h-[30px]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add Adv</span>
                            </button>
                          )}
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
      )}

      {/* Inactive Employees Panel (for editing / reactivating) */}
      {showInactive && inactiveEmployees.length > 0 && (
        viewMode === 'grid' ? (
          <div className="space-y-3 pt-2">
            <div className="px-1">
              <h3 className="text-sm font-bold text-rose-300">Inactive Employees ({inactiveEmployees.length})</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {inactiveEmployees.map((emp) => (
                <div
                  key={emp.id}
                  className="glass rounded-2xl p-3.5 sm:p-4 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 border border-rose-500/20 opacity-90"
                >
                  <button
                    type="button"
                    onClick={() => onViewEmployeeLogs(emp.id)}
                    className="text-sm sm:text-base font-bold text-white hover:text-indigo-400 hover:underline text-left focus:outline-none truncate min-w-0"
                    title={`View monthly daily logs for ${emp.name}`}
                  >
                    {emp.name}
                  </button>

                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 whitespace-nowrap">
                    Inactive
                  </span>

                  <button
                    type="button"
                    onClick={() => onEditEmployee(emp)}
                    className="inline-flex items-center justify-center sm:space-x-1 px-2 sm:px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl transition-all text-xs font-bold min-h-[34px] min-w-[34px] border border-slate-700/70"
                    title={`Edit details for ${emp.name}`}
                    aria-label={`Edit details for ${emp.name}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Edit</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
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
                    <td className="p-4 font-bold text-white">
                      <button
                        type="button"
                        onClick={() => onViewEmployeeLogs(emp.id)}
                        className="hover:text-indigo-400 hover:underline text-left focus:outline-none font-bold min-h-[44px] flex items-center"
                        title={`View monthly daily logs for ${emp.name}`}
                      >
                        {emp.name}
                      </button>
                    </td>
                    <td className="p-4 text-sm text-indigo-300 font-semibold">₹{emp.hourly_rate.toFixed(2)}/hr</td>
                    <td className="p-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                        Inactive
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <button
                        type="button"
                        onClick={() => onEditEmployee(emp)}
                        className="inline-flex items-center space-x-1 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl transition-all text-xs font-bold min-h-[38px] border border-slate-700/70"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )
      )}
    </div>
  );
}
