import { useState, useMemo, useRef, useEffect } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, Download, FileSpreadsheet, FileText } from 'lucide-react';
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
  handleExportEmployeeExcel: () => void;
  handleExportEmployeePdf: () => void;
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
  handleExportEmployeeExcel,
  handleExportEmployeePdf,
  onBackToAttendance,
}: EmployeeDailyLogsViewProps) {
  const [sortBy, setSortBy] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [showDownloadMenu, setShowDownloadMenu] = useState<boolean>(false);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);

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
        const aRank = a.status === 'Present' ? 0 : 1;
        const bRank = b.status === 'Present' ? 0 : 1;
        cmp = aRank - bRank;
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
          <h2 className="text-2xl font-bold tracking-tight text-white">Employee Daily Logs</h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Month Selection Control */}
          <div className="flex items-center space-x-3 bg-slate-900/50 p-2 rounded-2xl border border-slate-800">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2">Month:</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
              className="bg-[#111827] border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[44px]"
            />
          </div>

          {/* Employee Selection Control */}
          <div className="flex items-center space-x-3 bg-slate-900/50 p-2 rounded-2xl border border-slate-800">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2">Personnel:</label>
            <select
              value={selectedReportEmployeeId || ""}
              onChange={(e) => setSelectedReportEmployeeId(Number(e.target.value))}
              className="bg-[#111827] border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[44px] min-w-[200px]"
            >
              <option value="" disabled>-- Select Employee --</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employee_id})
                </option>
              ))}
            </select>
          </div>

          {/* Sort Controls */}
          <div className="flex items-center space-x-2 bg-slate-900/50 p-2 rounded-2xl border border-slate-800">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2">Sort:</label>
            <select
              value={sortBy}
              onChange={(e) => {
                const field = e.target.value as SortField;
                setSortBy(field);
                setSortOrder(field === 'net_pay' ? 'desc' : 'asc');
              }}
              className="bg-[#111827] border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[44px]"
            >
              <option value="date">Calendar Date</option>
              <option value="status">Status</option>
              <option value="net_pay">Net Daily Payout</option>
            </select>
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="bg-[#111827] hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white rounded-xl p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors"
              title={`Sort direction: ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}`}
            >
              {sortOrder === 'asc' ? (
                <ArrowUp className="h-4 w-4 text-indigo-400" />
              ) : (
                <ArrowDown className="h-4 w-4 text-indigo-400" />
              )}
            </button>
          </div>

          {/* Exporter Controls */}
          {selectedReportEmployeeId && employeeReport && (
            <div className="relative" ref={downloadMenuRef}>
              <button
                type="button"
                onClick={() => setShowDownloadMenu((prev) => !prev)}
                className="flex items-center justify-center bg-indigo-600 hover:bg-indigo-500 text-white font-bold p-2.5 rounded-xl transition-colors min-h-[44px] min-w-[44px]"
                title="Download Report (Excel / PDF)"
                aria-label="Download Report"
                aria-expanded={showDownloadMenu}
              >
                <Download className="h-5 w-5" />
              </button>

              {showDownloadMenu && (
                <div className="absolute right-0 mt-2 w-44 bg-[#0d121f] border border-slate-800 rounded-2xl p-1.5 shadow-2xl z-30 animate-fade-in">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDownloadMenu(false);
                      handleExportEmployeeExcel();
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2.5 text-left text-xs font-bold text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-300 rounded-xl transition-colors"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                    <span>Excel (.xlsx)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowDownloadMenu(false);
                      handleExportEmployeePdf();
                    }}
                    className="w-full flex items-center space-x-2.5 px-3 py-2.5 text-left text-xs font-bold text-slate-200 hover:bg-indigo-500/15 hover:text-indigo-300 rounded-xl transition-colors"
                  >
                    <FileText className="h-4 w-4 text-indigo-400" />
                    <span>PDF (.pdf)</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {reportLoading ? (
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
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-4">
            <div className="glass p-5 rounded-3xl relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Base Pay Rate</span>
              <div className="text-2xl font-extrabold text-white mt-1.5 font-mono">
                ₹{employeeReport.hourly_rate.toFixed(2)}/hr
              </div>
            </div>

            <div className="glass p-5 rounded-3xl relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Total Present</span>
              <div className="text-2xl font-extrabold text-cyan-400 mt-1.5 font-mono">
                {employeeReport.days.filter((day: any) => day.status === 'Present').length} Days
              </div>
            </div>

            <div className="glass p-5 rounded-3xl relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Hours Logged</span>
              <div className="text-2xl font-extrabold text-indigo-400 mt-1.5 font-mono">
                {employeeReport.total_hours.toFixed(2)} hrs
              </div>
            </div>

            <div className="glass p-5 rounded-3xl relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Base Pay Subtotal</span>
              <div className="text-2xl font-extrabold text-slate-300 mt-1.5 font-mono">
                ₹{employeeReport.total_base_pay.toFixed(2)}
              </div>
            </div>

            <div className="glass p-5 rounded-3xl relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Extra Work Bonuses</span>
              <div className="text-2xl font-extrabold text-emerald-400 mt-1.5 font-mono">
                +₹{employeeReport.total_extra_work.toFixed(2)}
              </div>
            </div>

            <div className="glass p-5 rounded-3xl relative overflow-hidden">
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Cash Advances</span>
              <div className="text-2xl font-extrabold text-amber-400 mt-1.5 font-mono">
                -₹{employeeReport.total_advances.toFixed(2)}
              </div>
            </div>

            <div className="glass p-5 rounded-3xl relative overflow-hidden bg-indigo-900/15 border border-indigo-500/20">
              <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider">Net Monthly Payout</span>
              <div className="text-2xl font-extrabold text-white mt-1.5 font-mono">
                ₹{employeeReport.total_net_payout.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Day-by-day table */}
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
                    <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Extra Work Tasks</th>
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
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-800 text-slate-400">
                            Absent
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-sm text-slate-300 text-right font-mono">
                        {day.status === "Present" ? `${day.hours_logged.toFixed(2)} hrs` : "-"}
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
                              <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/15" title={item.description}>
                                {item.tag} (+₹{item.amount.toFixed(2)})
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
                              <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/15" title={item.description}>
                                Loan (-₹{item.amount.toFixed(2)})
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
        </>
      )}
    </div>
  );
}
