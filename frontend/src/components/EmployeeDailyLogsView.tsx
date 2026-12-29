import { useState, useMemo, useRef, useEffect } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, Award, Check, Download, FileSpreadsheet, FileText, LayoutGrid, List, Pencil, X } from 'lucide-react';
import axios from 'axios';
import { API_BASE_URL } from '../config';
import { getHashParam, setHashParams } from '../urlState';
import type { Employee } from '../types';

type SortField = 'date' | 'status' | 'net_pay';
type SortOrder = 'asc' | 'desc';

interface EmployeeDailyLogsViewProps {
  employees: Employee[];
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  selectedReportEmployeeId: number | null;
  setSelectedReportEmployeeId: (id: number | null) => void;
  reportLoading: boolean;
  employeeReport: any | null;
  isCycleLocked: boolean;
  handleSaveConsistencyBonus: (employeeId: number, amount: number, note?: string) => Promise<boolean>;
  handleExportEmployeeExcel: () => void;
  handleExportEmployeeYearlyExcel: (year: number) => void;
  handleExportEmployeePdf: () => void;
  handleExportEmployeeYearlyPdf: (year: number) => void;
  onEditEmployee: (emp: Employee) => void;
  onBackToAttendance: () => void;
}

export default function EmployeeDailyLogsView({
  employees,
  selectedMonth,
  setSelectedMonth,
  selectedReportEmployeeId,
  setSelectedReportEmployeeId,
  reportLoading,
  employeeReport,
  isCycleLocked,
  handleSaveConsistencyBonus,
  handleExportEmployeeExcel,
  handleExportEmployeeYearlyExcel,
  handleExportEmployeePdf,
  handleExportEmployeeYearlyPdf,
  onEditEmployee,
  onBackToAttendance,
}: EmployeeDailyLogsViewProps) {
  const [viewMode, setViewMode] = useState<'daily' | 'yearly'>(() => {
    return getHashParam('mode') === 'yearly' ? 'yearly' : 'daily';
  });
  const [layoutMode, setLayoutMode] = useState<'list' | 'grid'>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'grid';
    }
    return 'list';
  });
  const handleSetLayoutMode = (mode: 'list' | 'grid') => {
    setLayoutMode(mode);
  };
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const parsed = Number(getHashParam('year'));
    if (!Number.isNaN(parsed) && parsed >= 2000 && parsed <= 2100) return parsed;
    return Number(selectedMonth.substring(0, 4)) || new Date().getFullYear();
  });
  const [yearlyReport, setYearlyReport] = useState<any | null>(null);
  const [yearlyLoading, setYearlyLoading] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortField>(() => {
    const param = getHashParam('sort');
    return param === 'status' || param === 'net_pay' ? param : 'date';
  });
  const [sortOrder, setSortOrder] = useState<SortOrder>(() => {
    return getHashParam('order') === 'desc' ? 'desc' : 'asc';
  });
  const [showDownloadMenu, setShowDownloadMenu] = useState<boolean>(false);
  const [bonusInput, setBonusInput] = useState<string>('');
  const [savingBonus, setSavingBonus] = useState<boolean>(false);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const prevMonthRef = useRef<string>(selectedMonth);

  useEffect(() => {
    setHashParams({
      mode: viewMode,
      year: viewMode === 'yearly' ? selectedYear : null,
      sort: sortBy,
      order: sortOrder,
    });
  }, [viewMode, selectedYear, sortBy, sortOrder]);

  useEffect(() => {
    if (prevMonthRef.current === selectedMonth) return;
    prevMonthRef.current = selectedMonth;
    const yearFromMonth = Number(selectedMonth.substring(0, 4));
    if (yearFromMonth && !Number.isNaN(yearFromMonth)) {
      setSelectedYear(yearFromMonth);
    }
  }, [selectedMonth]);

  useEffect(() => {
    if (viewMode !== 'yearly' || !selectedReportEmployeeId) return;
    let active = true;
    const loadYearly = async () => {
      setYearlyLoading(true);
      try {
        const res = await axios.get(`${API_BASE_URL}/api/employees/${selectedReportEmployeeId}/yearly?year=${selectedYear}`);
        if (active) setYearlyReport(res.data);
      } catch {
        if (active) setYearlyReport(null);
      } finally {
        if (active) setYearlyLoading(false);
      }
    };
    loadYearly();
    return () => { active = false; };
  }, [viewMode, selectedReportEmployeeId, selectedYear]);

  const selectedEmployee = useMemo(
    () => employees.find((emp) => emp.id === selectedReportEmployeeId) || null,
    [employees, selectedReportEmployeeId]
  );

  const now = new Date();
  const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const hasMonthEnded = selectedMonth < currentYearMonth;

  useEffect(() => {
    if (employeeReport) {
      setBonusInput(
        employeeReport.consistency_bonus > 0
          ? String(employeeReport.consistency_bonus)
          : ''
      );
    } else {
      setBonusInput('');
    }
  }, [employeeReport]);

  const submitConsistencyBonus = async () => {
    if (!selectedReportEmployeeId || savingBonus || isCycleLocked || !hasMonthEnded) return;
    const numeric = bonusInput.trim() === '' ? 0 : Number(bonusInput);
    if (Number.isNaN(numeric) || numeric < 0) return;
    setSavingBonus(true);
    await handleSaveConsistencyBonus(selectedReportEmployeeId, numeric);
    setSavingBonus(false);
  };

  const clearConsistencyBonus = async () => {
    if (!selectedReportEmployeeId || savingBonus || isCycleLocked || !hasMonthEnded) return;
    setSavingBonus(true);
    const ok = await handleSaveConsistencyBonus(selectedReportEmployeeId, 0);
    setSavingBonus(false);
    if (ok) setBonusInput('');
  };

  useEffect(() => {
    if (!showDownloadMenu) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(event.target as Node)) {
        setShowDownloadMenu(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowDownloadMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showDownloadMenu]);

  const handleSortColumn = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'net_pay' ? 'desc' : 'asc');
    }
  };

  const sortedDays = useMemo(() => {
    if (!employeeReport?.days) return [];
    const days = [...employeeReport.days];
    days.sort((a, b) => {
      let cmp: number;
      if (sortBy === 'status') {
        const rank = (s: string) => (s === 'Present' ? 0 : s === 'Half Day' ? 1 : 2);
        cmp = rank(a.status) - rank(b.status);
      } else if (sortBy === 'net_pay') {
        cmp = Number(a.net_pay || 0) - Number(b.net_pay || 0);
      } else {
        cmp = String(a.date).localeCompare(String(b.date));
      }

      if (cmp !== 0) {
        return sortOrder === 'asc' ? cmp : -cmp;
      }
      return String(a.date).localeCompare(String(b.date));
    });
    return days;
  }, [employeeReport, sortBy, sortOrder]);

  const renderSortIcon = (field: SortField) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-600" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-indigo-400" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-indigo-400" />
    );
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            onClick={onBackToAttendance}
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Daily Attendance Ledger</span>
          </button>
          <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white">Employee Daily Logs</h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
          {/* Daily / 12 Months Toggle */}
          <div className="inline-flex items-center flex-shrink-0 bg-slate-900/60 p-1 rounded-xl sm:rounded-2xl border border-slate-800 h-[38px] sm:h-auto">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition-colors sm:min-h-[38px] ${
                viewMode === 'daily'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => setViewMode('yearly')}
              className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition-colors sm:min-h-[38px] whitespace-nowrap ${
                viewMode === 'yearly'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              12 Months
            </button>
          </div>

          {/* Month or Year Selection Control */}
          {viewMode === 'daily' ? (
            <div className="flex items-center flex-1 sm:flex-initial min-w-0 bg-slate-900/50 p-1 sm:p-2 rounded-xl sm:rounded-2xl border border-slate-800 h-[38px] sm:h-auto">
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) setSelectedMonth(e.target.value);
                }}
                className="w-full min-w-0 bg-[#111827] border border-slate-700 text-slate-100 rounded-lg sm:rounded-xl px-2 sm:px-3 py-1 sm:py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 h-full sm:min-h-[44px]"
              />
            </div>
          ) : (
            <div className="flex items-center flex-1 sm:flex-initial min-w-0 bg-slate-900/50 p-1 sm:p-2 rounded-xl sm:rounded-2xl border border-slate-800 h-[38px] sm:h-auto">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="w-full min-w-0 bg-[#111827] border border-slate-700 text-slate-100 rounded-lg sm:rounded-xl px-2 sm:px-3 py-1 sm:py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 h-full sm:min-h-[44px] sm:min-w-[100px]"
              >
                {[selectedYear - 2, selectedYear - 1, selectedYear, selectedYear + 1].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          )}

          {/* List / Grid Layout Toggle */}
          <div
            className="flex items-center flex-shrink-0 bg-slate-900/50 border border-slate-800 rounded-xl sm:rounded-2xl p-1 h-[38px] sm:h-auto sm:min-h-[44px]"
            role="group"
            aria-label="Logs view mode"
          >
            <button
              type="button"
              onClick={() => handleSetLayoutMode('list')}
              className={`p-1.5 sm:p-2 rounded-lg sm:rounded-xl transition-all ${
                layoutMode === 'list'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="List (Table) View"
              aria-label="List (Table) View"
            >
              <List className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleSetLayoutMode('grid')}
              className={`p-1.5 sm:p-2 rounded-lg sm:rounded-xl transition-all ${
                layoutMode === 'grid'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Grid (Cards) View"
              aria-label="Grid (Cards) View"
            >
              <LayoutGrid className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>

          {/* Employee Selection & Exporter Controls (Row 2 on mobile) */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 w-full sm:w-auto bg-slate-900/50 p-1 sm:p-2 rounded-xl sm:rounded-2xl border border-slate-800">
            <select
              value={selectedReportEmployeeId || ""}
              onChange={(e) => setSelectedReportEmployeeId(Number(e.target.value))}
              className="flex-1 min-w-0 bg-[#111827] border border-slate-700 text-slate-100 rounded-lg sm:rounded-xl px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 h-[32px] sm:min-h-[44px] sm:min-w-[200px]"
            >
              <option value="" disabled>-- Select Employee --</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employee_id})
                </option>
              ))}
            </select>
            {selectedEmployee && (
              <button
                type="button"
                onClick={() => onEditEmployee(selectedEmployee)}
                className="inline-flex items-center justify-center sm:space-x-1.5 px-2 sm:px-3 py-1.5 sm:py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg sm:rounded-xl transition-all text-xs font-bold h-[32px] min-w-[32px] sm:min-h-[44px] border border-slate-700/70 flex-shrink-0"
                title={`Edit details for ${selectedEmployee.name}`}
                aria-label={`Edit details for ${selectedEmployee.name}`}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Edit</span>
              </button>
            )}

            {/* Exporter Controls */}
            {selectedReportEmployeeId && (viewMode === 'daily' ? employeeReport : yearlyReport) && (
              <div className="relative flex-shrink-0" ref={downloadMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowDownloadMenu((prev) => !prev)}
                  className="flex items-center justify-center bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg sm:rounded-xl transition-colors h-[32px] w-[32px] sm:min-h-[44px] sm:min-w-[44px]"
                  title={viewMode === 'daily' ? 'Download Daily Report (Excel / PDF)' : 'Download 12-Month Report (Excel / PDF)'}
                  aria-label="Download Report"
                  aria-expanded={showDownloadMenu}
                >
                  <Download className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>

                {showDownloadMenu && (
                  <div className="absolute right-0 mt-2 w-48 bg-[#0d121f] border border-slate-800 rounded-2xl p-1.5 shadow-2xl z-30 animate-fade-in">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDownloadMenu(false);
                        if (viewMode === 'yearly') {
                          handleExportEmployeeYearlyExcel(selectedYear);
                        } else {
                          handleExportEmployeeExcel();
                        }
                      }}
                      className="w-full flex items-center space-x-2.5 px-3 py-2.5 text-left text-xs font-bold text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-300 rounded-xl transition-colors"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                      <span>{viewMode === 'yearly' ? 'Excel - 12 Months (.xlsx)' : 'Excel - Daily (.xlsx)'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowDownloadMenu(false);
                        if (viewMode === 'yearly') {
                          handleExportEmployeeYearlyPdf(selectedYear);
                        } else {
                          handleExportEmployeePdf();
                        }
                      }}
                      className="w-full flex items-center space-x-2.5 px-3 py-2.5 text-left text-xs font-bold text-slate-200 hover:bg-indigo-500/15 hover:text-indigo-300 rounded-xl transition-colors"
                    >
                      <FileText className="h-4 w-4 text-indigo-400" />
                      <span>{viewMode === 'yearly' ? 'PDF - 12 Months (.pdf)' : 'PDF - Daily (.pdf)'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {viewMode === 'yearly' ? (
        yearlyLoading ? (
          <div className="glass p-12 text-center text-slate-400 rounded-3xl">
            Loading 12-month breakdown for {selectedYear}...
          </div>
        ) : !yearlyReport ? (
          <div className="glass p-12 text-center text-slate-400 rounded-3xl">
            Please select an employee to view their 12-month breakdown.
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-nowrap overflow-x-auto gap-2 pb-1">
              <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[140px] flex-shrink-0 flex flex-col justify-between">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">Attendance</span>
                <div className="mt-1 flex items-center gap-2 font-mono tabular-nums text-[11px] whitespace-nowrap">
                  <span className="text-slate-400 font-sans">P:<b className="font-mono text-emerald-400 ml-0.5">{yearlyReport.total_present_days}</b></span>
                  <span className="text-slate-400 font-sans">A:<b className="font-mono text-rose-400 ml-0.5">{yearlyReport.total_absent_days}</b></span>
                  <span className="text-slate-400 font-sans">T:<b className="font-mono text-white ml-0.5">{yearlyReport.total_present_days + yearlyReport.total_absent_days}</b></span>
                </div>
              </div>

              <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex-shrink-0 flex flex-col justify-between">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">Hours</span>
                <div className="text-sm font-extrabold text-indigo-400 mt-1 font-mono tabular-nums whitespace-nowrap">
                  {Number(yearlyReport.total_hours || 0).toFixed(1)}h
                </div>
              </div>

              <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex-shrink-0 flex flex-col justify-between">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">Base Pay</span>
                <div className="text-sm font-extrabold text-slate-100 mt-1 font-mono tabular-nums whitespace-nowrap">
                  ₹{Math.round(Number(yearlyReport.total_base_pay || 0)).toLocaleString()}
                </div>
              </div>

              <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex-shrink-0 flex flex-col justify-between">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">Extra Work</span>
                <div className="text-sm font-extrabold text-emerald-400 mt-1 font-mono tabular-nums whitespace-nowrap">
                  +₹{Math.round(Number(yearlyReport.total_extra_work || 0)).toLocaleString()}
                </div>
              </div>

              <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex-shrink-0 flex flex-col justify-between border border-cyan-500/25">
                <span className="text-[9px] uppercase font-bold text-cyan-400 tracking-wider flex items-center gap-1 whitespace-nowrap">
                  <Award className="h-2.5 w-2.5 flex-shrink-0" />
                  <span>Bonus</span>
                </span>
                <div className="text-sm font-extrabold text-cyan-300 mt-1 font-mono tabular-nums whitespace-nowrap">
                  +₹{Math.round(Number(yearlyReport.total_consistency_bonus || 0)).toLocaleString()}
                </div>
              </div>

              <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[116px] flex-shrink-0 flex flex-col justify-between border border-indigo-500/20 bg-indigo-500/5">
                <span className="text-[9px] uppercase font-bold text-indigo-300 tracking-wider whitespace-nowrap">Net Yearly Payout</span>
                <div className="text-sm font-extrabold text-white mt-1 font-mono tabular-nums whitespace-nowrap">
                  ₹{Math.round(
                    Number(yearlyReport.total_base_pay || 0) +
                    Number(yearlyReport.total_extra_work || 0) +
                    Number(yearlyReport.total_consistency_bonus || 0)
                  ).toLocaleString()}
                </div>
              </div>

              <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex-shrink-0 flex flex-col justify-between">
                <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">Cash Adv</span>
                <div className="text-sm font-extrabold text-amber-400 mt-1 font-mono tabular-nums whitespace-nowrap">
                  -₹{Math.round(Number(yearlyReport.total_advances || 0)).toLocaleString()}
                </div>
              </div>

              <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex-shrink-0 flex flex-col justify-between bg-indigo-900/20 border border-indigo-500/30">
                <span className="text-[9px] uppercase font-bold text-indigo-300 tracking-wider whitespace-nowrap">Balance</span>
                <div className="text-sm font-extrabold text-white mt-1 font-mono tabular-nums whitespace-nowrap">
                  ₹{Math.round(Number(yearlyReport.total_net_payout || 0)).toLocaleString()}
                </div>
              </div>
            </div>

            {layoutMode === 'grid' ? (
              <div className="space-y-3">
                <div className="glass rounded-2xl px-4 py-3 flex items-center justify-between border border-indigo-500/30 bg-indigo-600/10">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Totals</span>
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {yearlyReport.total_present_days}d
                    </span>
                  </div>
                  <span className="font-mono text-base font-extrabold text-indigo-300">
                    ₹{Number(yearlyReport.total_net_payout || 0).toFixed(2)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {yearlyReport.months.map((m: any) => (
                    <button
                      key={m.month}
                      type="button"
                      onClick={() => {
                        setSelectedMonth(m.month);
                        setViewMode('daily');
                      }}
                      className="glass rounded-2xl px-4 py-3 grid grid-cols-[minmax(0,1fr)_56px_92px] items-center gap-2 border border-slate-800/80 hover:border-indigo-500/40 transition-all text-left w-full"
                      title={`View daily logs for ${m.month_label} ${yearlyReport.year}`}
                    >
                      <span className="text-sm font-bold text-white truncate">
                        {m.month_label} {yearlyReport.year}
                      </span>

                      <div className="flex justify-center">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                          {m.present_days}d
                        </span>
                      </div>

                      <span className="font-mono text-sm font-extrabold text-indigo-300 text-right whitespace-nowrap tabular-nums">
                        ₹{m.net_payout.toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
            <div className="glass rounded-3xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0c101d]">
                      <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Month</th>
                      <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-center">Present</th>
                      <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-center">Absent</th>
                      <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Hours</th>
                      <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Base Pay</th>
                      <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Extra Work</th>
                      <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Consistency Bonus</th>
                      <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Advances</th>
                      <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Net Payout</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {yearlyReport.months.map((m: any) => (
                      <tr key={m.month} className="hover:bg-slate-900/30 transition-colors">
                        <td className="p-4 font-bold text-white">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMonth(m.month);
                              setViewMode('daily');
                            }}
                            className="hover:text-indigo-400 hover:underline font-bold"
                          >
                            {m.month_label} {yearlyReport.year}
                          </button>
                        </td>
                        <td className="p-4 text-center font-mono text-sm text-emerald-400">{m.present_days}</td>
                        <td className="p-4 text-center font-mono text-sm text-rose-400">{m.absent_days}</td>
                        <td className="p-4 text-sm text-slate-300 text-right font-mono">{m.total_hours.toFixed(2)}</td>
                        <td className="p-4 text-sm text-slate-300 text-right font-mono">₹{m.base_pay.toFixed(2)}</td>
                        <td className="p-4 text-sm text-emerald-400 text-right font-mono">+₹{m.extra_work.toFixed(2)}</td>
                        <td className="p-4 text-sm text-cyan-300 text-right font-mono">
                          {m.consistency_bonus > 0 ? `+₹${m.consistency_bonus.toFixed(2)}` : '₹0.00'}
                        </td>
                        <td className="p-4 text-sm text-amber-400 text-right font-mono">-₹{m.advances.toFixed(2)}</td>
                        <td className="p-4 text-sm font-bold text-white text-right font-mono bg-indigo-500/5">₹{m.net_payout.toFixed(2)}</td>
                      </tr>
                    ))}
                    <tr className="bg-slate-900/40 border-t-2 border-slate-800 font-bold">
                      <td className="p-4 text-sm text-slate-400">TOTALS</td>
                      <td className="p-4 text-center font-mono text-sm text-emerald-400">{yearlyReport.total_present_days}</td>
                      <td className="p-4 text-center font-mono text-sm text-rose-400">{yearlyReport.total_absent_days}</td>
                      <td className="p-4 text-sm text-slate-300 text-right font-mono">{yearlyReport.total_hours.toFixed(2)}</td>
                      <td className="p-4 text-sm text-slate-300 text-right font-mono">₹{yearlyReport.total_base_pay.toFixed(2)}</td>
                      <td className="p-4 text-sm text-emerald-400 text-right font-mono">+₹{yearlyReport.total_extra_work.toFixed(2)}</td>
                      <td className="p-4 text-sm text-cyan-300 text-right font-mono">+₹{yearlyReport.total_consistency_bonus.toFixed(2)}</td>
                      <td className="p-4 text-sm text-amber-400 text-right font-mono">-₹{yearlyReport.total_advances.toFixed(2)}</td>
                      <td className="p-4 text-base text-indigo-300 text-right font-mono bg-indigo-600/10">₹{yearlyReport.total_net_payout.toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            )}
          </div>
        )
      ) : reportLoading ? (
        <div className="glass p-12 text-center text-slate-400 rounded-3xl">
          Compiling day-by-day logs for the selected individual...
        </div>
      ) : !employeeReport ? (
        <div className="glass p-12 text-center text-slate-400 rounded-3xl">
          Please select an active employee from the dropdown list to pull their ledger.
        </div>
      ) : (
        <>
          {/* Individual statistics panels */}
          <div className="flex flex-nowrap overflow-x-auto gap-2 pb-1">
            <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[140px] flex-shrink-0 flex flex-col justify-between">
              <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">Attendance</span>
              {(() => {
                const totalDays = employeeReport.days.length;
                const presentDays = employeeReport.days.reduce(
                  (sum: number, day: any) => sum + (day.hours_logged > 0 ? (day.hours_logged < 5 ? 0.5 : 1) : 0),
                  0
                );
                const absentDays = totalDays - presentDays;
                return (
                  <div className="mt-1 flex items-center gap-2 font-mono tabular-nums text-[11px] whitespace-nowrap">
                    <span className="text-slate-400 font-sans">P:<b className="font-mono text-emerald-400 ml-0.5">{presentDays}</b></span>
                    <span className="text-slate-400 font-sans">A:<b className="font-mono text-rose-400 ml-0.5">{absentDays}</b></span>
                    <span className="text-slate-400 font-sans">T:<b className="font-mono text-white ml-0.5">{totalDays}</b></span>
                  </div>
                );
              })()}
            </div>

            <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex-shrink-0 flex flex-col justify-between">
              <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">Hours</span>
              <div className="text-sm font-extrabold text-indigo-400 mt-1 font-mono tabular-nums whitespace-nowrap">
                {employeeReport.total_hours.toFixed(1)}h
              </div>
            </div>

            <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex-shrink-0 flex flex-col justify-between">
              <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">Base Pay</span>
              <div className="text-sm font-extrabold text-slate-100 mt-1 font-mono tabular-nums whitespace-nowrap">
                ₹{Math.round(Number(employeeReport.total_base_pay || 0)).toLocaleString()}
              </div>
            </div>

            <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex-shrink-0 flex flex-col justify-between">
              <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">Extra Work</span>
              <div className="text-sm font-extrabold text-emerald-400 mt-1 font-mono tabular-nums whitespace-nowrap">
                +₹{Math.round(Number(employeeReport.total_extra_work || 0)).toLocaleString()}
              </div>
            </div>

            {hasMonthEnded && (
              <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[140px] flex-shrink-0 flex flex-col justify-between border border-cyan-500/25">
                <span className="text-[9px] uppercase font-bold text-cyan-400 tracking-wider flex items-center gap-1 whitespace-nowrap">
                  <Award className="h-2.5 w-2.5 flex-shrink-0" />
                  <span>Bonus</span>
                </span>
                {isCycleLocked ? (
                  <div className="text-sm font-extrabold text-cyan-300 mt-1 font-mono tabular-nums whitespace-nowrap">
                    +₹{Math.round(Number(employeeReport.consistency_bonus || 0)).toLocaleString()}
                  </div>
                ) : (
                  <div className="mt-0.5 flex items-center gap-1">
                    <div className="relative flex-1 min-w-0">
                      <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-cyan-400 font-bold text-[11px] pointer-events-none">₹</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={bonusInput}
                        onChange={(e) => setBonusInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            submitConsistencyBonus();
                          }
                        }}
                        disabled={savingBonus}
                        placeholder="0"
                        className="w-full bg-[#0b0f1a] border border-slate-700 text-cyan-200 rounded-md pl-4 pr-1 py-0.5 text-xs font-bold font-mono tabular-nums focus:outline-none focus:ring-1 focus:ring-cyan-500 h-[24px]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={submitConsistencyBonus}
                      disabled={savingBonus}
                      className="inline-flex items-center justify-center rounded-md bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white transition-colors h-[24px] w-[24px] flex-shrink-0"
                      title="Save consistency bonus"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    {employeeReport.consistency_bonus > 0 && (
                      <button
                        type="button"
                        onClick={clearConsistencyBonus}
                        disabled={savingBonus}
                        className="inline-flex items-center justify-center rounded-md bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-50 text-rose-300 border border-rose-500/30 transition-colors h-[24px] w-[24px] flex-shrink-0"
                        title="Remove consistency bonus"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[116px] flex flex-col justify-between border border-indigo-500/20 bg-indigo-500/5">
              <span className="text-[9px] uppercase font-bold text-indigo-300 tracking-wider whitespace-nowrap">Net Monthly Payout</span>
              <div className="text-sm font-extrabold text-white mt-1 font-mono tabular-nums whitespace-nowrap">
                ₹{Math.round(
                  Number(employeeReport.total_base_pay || 0) +
                  Number(employeeReport.total_extra_work || 0) +
                  Number(employeeReport.consistency_bonus || 0)
                ).toLocaleString()}
              </div>
            </div>

            <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex flex-col justify-between">
              <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider whitespace-nowrap">Cash Adv</span>
              <div className="text-sm font-extrabold text-amber-400 mt-1 font-mono tabular-nums whitespace-nowrap">
                -₹{Math.round(Number(employeeReport.total_advances || 0)).toLocaleString()}
              </div>
            </div>

            <div className="glass px-2.5 py-2 rounded-xl flex-1 min-w-[96px] flex flex-col justify-between bg-indigo-900/20 border border-indigo-500/30">
              <span className="text-[9px] uppercase font-bold text-indigo-300 tracking-wider whitespace-nowrap">Balance</span>
              <div className="text-sm font-extrabold text-white mt-1 font-mono tabular-nums whitespace-nowrap">
                ₹{Math.round(Number(employeeReport.total_net_payout || 0)).toLocaleString()}
              </div>
            </div>
          </div>

          {/* Day-by-day table or compact grid */}
          {layoutMode === 'grid' ? (
            <div className="space-y-3">
              <div className="glass rounded-2xl px-4 py-3 flex items-center justify-between border border-indigo-500/30 bg-indigo-600/10">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Totals</span>
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    {employeeReport.present_days}d
                  </span>
                </div>
                <span className="font-mono text-base font-extrabold text-indigo-300">
                  ₹{Number(employeeReport.total_net_payout || 0).toFixed(2)}
                </span>
              </div>

              {Number(employeeReport.consistency_bonus || 0) > 0 && (
                <div className="glass rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border border-cyan-500/25 bg-cyan-500/5">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    Consistency Bonus
                  </span>
                  <span className="font-mono text-sm font-extrabold text-cyan-300">
                    +₹{Number(employeeReport.consistency_bonus).toFixed(2)}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {sortedDays.map((day: any) => (
                  <div
                    key={day.date}
                    className="glass rounded-2xl px-4 py-3 grid grid-cols-[minmax(0,1fr)_76px_88px] items-center gap-2 border border-slate-800/80"
                  >
                    <span className="font-mono text-xs font-semibold text-slate-300 whitespace-nowrap">
                      {new Date(day.date).toLocaleDateString('en-US', {
                        month: 'short',
                        day: '2-digit',
                        weekday: 'short',
                        timeZone: 'UTC',
                      })}
                    </span>

                    <div className="flex justify-center">
                      {day.status === 'Present' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                          Present
                        </span>
                      ) : day.status === 'Half Day' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20 whitespace-nowrap">
                          Half Day
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-800 text-slate-400 whitespace-nowrap">
                          Absent
                        </span>
                      )}
                    </div>

                    <span className="font-mono text-sm font-extrabold text-white text-right whitespace-nowrap tabular-nums">
                      ₹{day.net_pay.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
          <div className="glass rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#0c101d]">
                    <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">
                      <button
                        type="button"
                        onClick={() => handleSortColumn('date')}
                        className="inline-flex items-center gap-1.5 hover:text-white transition-colors uppercase"
                      >
                        <span>Calendar Date</span>
                        {renderSortIcon('date')}
                      </button>
                    </th>
                    <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">
                      <button
                        type="button"
                        onClick={() => handleSortColumn('status')}
                        className="inline-flex items-center gap-1.5 hover:text-white transition-colors uppercase"
                      >
                        <span>Status</span>
                        {renderSortIcon('status')}
                      </button>
                    </th>
                    <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Hours Logged</th>
                    <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Hourly Rate</th>
                    <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Base Earnings</th>
                    <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Extra Work</th>
                    <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Cash Advances</th>
                    <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">
                      <button
                        type="button"
                        onClick={() => handleSortColumn('net_pay')}
                        className="inline-flex items-center justify-end gap-1.5 hover:text-white transition-colors uppercase ml-auto"
                      >
                        <span>Net Daily Payout</span>
                        {renderSortIcon('net_pay')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {Number(employeeReport.consistency_bonus || 0) > 0 && (
                    <tr className="bg-cyan-500/5 border-b border-cyan-500/20">
                      <td className="p-4 text-xs font-bold uppercase tracking-wider text-cyan-300">
                        Consistency Bonus
                      </td>
                      <td className="p-4 text-xs font-mono text-cyan-300">
                        {employeeReport.present_days} Days
                      </td>
                      <td className="p-4 text-sm text-slate-600 text-right">-</td>
                      <td className="p-4 text-sm text-slate-600 text-right">-</td>
                      <td className="p-4 text-sm text-slate-600 text-right">-</td>
                      <td className="p-4 text-xs text-cyan-300">
                        {employeeReport.consistency_bonus_note || 'End-of-month bonus'}
                      </td>
                      <td className="p-4 text-sm text-slate-600">-</td>
                      <td className="p-4 text-sm font-bold text-cyan-300 text-right font-mono">
                        +₹{Number(employeeReport.consistency_bonus).toFixed(2)}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-slate-900/40 border-b-2 border-slate-700 font-bold">
                    <td className="p-4 text-sm text-slate-300">TOTALS</td>
                    <td className="p-4 text-xs font-mono text-emerald-400">
                      {employeeReport.present_days} Days
                    </td>
                    <td className="p-4 text-sm text-slate-200 text-right font-mono">
                      {Number(employeeReport.total_hours || 0).toFixed(2)} hrs
                    </td>
                    <td className="p-4 text-sm text-slate-500 text-right">-</td>
                    <td className="p-4 text-sm text-slate-200 text-right font-mono">
                      ₹{Number(employeeReport.total_base_pay || 0).toFixed(2)}
                    </td>
                    <td className="p-4 text-sm text-emerald-400 font-mono">
                      +₹{Number(employeeReport.total_extra_work || 0).toFixed(2)}
                    </td>
                    <td className="p-4 text-sm text-amber-400 font-mono">
                      -₹{Number(employeeReport.total_advances || 0).toFixed(2)}
                    </td>
                    <td className="p-4 text-base text-indigo-300 text-right font-mono bg-indigo-600/10">
                      ₹{Number(employeeReport.total_net_payout || 0).toFixed(2)}
                    </td>
                  </tr>
                  {sortedDays.map((day: any) => (
                    <tr key={day.date} className="hover:bg-slate-900/20 transition-colors">
                      <td className="p-4 font-mono text-sm text-slate-300">
                        {new Date(day.date).toLocaleDateString('en-US', {
                          month: 'short',
                          day: '2-digit',
                          weekday: 'short',
                          timeZone: 'UTC'
                        })}
                      </td>
                      <td className="p-4">
                        {day.status === "Present" ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            Present
                          </span>
                        ) : day.status === "Half Day" ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                            Half Day (0.5)
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-400">
                            Absent
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-sm text-slate-300 text-right font-mono">
                        {day.hours_logged > 0 ? `${day.hours_logged.toFixed(2)} hrs` : "-"}
                      </td>
                      <td className="p-4 text-sm text-slate-400 text-right font-mono">
                        ₹{day.base_rate.toFixed(2)}
                      </td>
                      <td className="p-4 text-sm text-slate-300 text-right font-mono">
                        ₹{day.base_pay.toFixed(2)}
                      </td>
                      <td className="p-4 text-sm">
                        {day.extra_work_items.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {day.extra_work_items.map((item: any, idx: number) => (
                              <span key={idx} className="relative group inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/15">
                                {item.tag} (+₹{item.amount.toFixed(2)})
                                {item.description && (
                                  <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 whitespace-nowrap rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1 text-[11px] font-normal text-slate-200 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity duration-75">
                                    {item.description}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-600 text-xs">-</span>
                        )}
                      </td>
                      <td className="p-4 text-sm">
                        {day.advance_items.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {day.advance_items.map((item: any, idx: number) => (
                              <span key={idx} className="relative group inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/15">
                                {item.tag || 'Advance'} (-₹{item.amount.toFixed(2)})
                                {item.description && (
                                  <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-40 whitespace-nowrap rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1 text-[11px] font-normal text-slate-200 shadow-xl opacity-0 group-hover:opacity-100 transition-opacity duration-75">
                                    {item.description}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-600 text-xs">-</span>
                        )}
                      </td>
                      <td className="p-4 text-sm font-bold text-white text-right font-mono">
                        ₹{day.net_pay.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </>
      )}
    </div>
  );
}
