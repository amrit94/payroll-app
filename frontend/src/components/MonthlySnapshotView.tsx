import { useState } from 'react';
import { ArrowLeft, LayoutGrid, List, Lock, Users } from 'lucide-react';
import type { MonthlySummary } from '../types';

interface MonthlySnapshotViewProps {
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  summary: MonthlySummary | null;
  isCycleLocked: boolean;
  loading: boolean;
  onViewEmployeeLogs: (employeeId: number) => void;
  onBackToAttendance: () => void;
}

export default function MonthlySnapshotView({
  selectedMonth,
  setSelectedMonth,
  summary,
  isCycleLocked,
  loading,
  onViewEmployeeLogs,
  onBackToAttendance,
}: MonthlySnapshotViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'grid';
    }
    return 'list';
  });

  const handleSetViewMode = (mode: 'list' | 'grid') => {
    setViewMode(mode);
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackToAttendance}
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Daily Attendance Ledger</span>
          </button>
          <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Users className="h-6 w-6 text-indigo-400" />
            <span>Attendance Report</span>
          </h2>
          {viewMode === 'list' && (
            <p className="text-sm text-slate-400 mt-1">
              All employees overview for <b>{selectedMonth}</b>. Click an employee name to inspect daily logs.
            </p>
          )}
        </div>

        <div className={`flex items-center ${viewMode === 'grid' ? 'flex-nowrap gap-1.5 w-full sm:w-auto' : 'flex-wrap gap-3'}`}>
          <div className={`flex items-center bg-slate-900/50 border border-slate-800 ${
            viewMode === 'grid' ? 'flex-1 min-w-0 sm:flex-initial p-1 rounded-xl h-[40px]' : 'space-x-3 p-2 rounded-2xl'
          }`}>
            {viewMode === 'list' && (
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2">Month:</label>
            )}
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
              className={`bg-[#111827] border border-slate-700 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                viewMode === 'grid'
                  ? 'w-full min-w-0 rounded-lg px-2.5 py-1.5 h-full'
                  : 'rounded-xl px-3 py-2 min-h-[44px]'
              }`}
              aria-label="Month"
            />
          </div>

          {/* View Mode Toggle */}
          <div
            className={`flex items-center flex-shrink-0 bg-[#0f172a] border border-slate-700 rounded-xl p-1 ${
              viewMode === 'grid' ? 'h-[40px]' : 'min-h-[44px]'
            }`}
            role="group"
            aria-label="Attendance report view mode"
          >
            <button
              type="button"
              onClick={() => handleSetViewMode('list')}
              className={`flex items-center ${
                viewMode === 'grid'
                  ? 'p-1.5 text-slate-400 hover:text-slate-200'
                  : 'space-x-1.5 px-3 py-1.5 bg-indigo-600 text-white shadow-sm'
              } rounded-lg text-xs font-bold transition-all`}
              title="List (Table) View"
              aria-label="List (Table) View"
            >
              <List className="h-4 w-4" />
              {viewMode === 'list' && <span>List</span>}
            </button>
            <button
              type="button"
              onClick={() => handleSetViewMode('grid')}
              className={`flex items-center ${
                viewMode === 'grid'
                  ? 'p-1.5 bg-indigo-600 text-white shadow-sm'
                  : 'space-x-1.5 px-3 py-1.5 text-slate-400 hover:text-slate-200'
              } rounded-lg text-xs font-bold transition-all`}
              title="Grid (Cards) View"
              aria-label="Grid (Cards) View"
            >
              <LayoutGrid className="h-4 w-4" />
              {viewMode === 'list' && <span>Grid</span>}
            </button>
          </div>

          {isCycleLocked && (
            <span
              className={`bg-amber-500/10 border border-amber-500/20 text-amber-400 font-bold inline-flex items-center justify-center flex-shrink-0 text-xs ${
                viewMode === 'grid' ? 'w-[40px] h-[40px] rounded-xl p-0' : 'px-4 py-2.5 rounded-2xl space-x-2'
              }`}
              title="Locked"
            >
              <Lock className="h-4 w-4" />
              {viewMode === 'list' && <span>Locked</span>}
            </span>
          )}
        </div>
      </div>

      {viewMode === 'grid' ? (
        loading ? (
          <div className="glass rounded-3xl p-10 text-center text-slate-400">
            Loading monthly snapshot for {selectedMonth}...
          </div>
        ) : !summary || summary.items.length === 0 ? (
          <div className="glass rounded-3xl p-10 text-center text-slate-400">
            No employee data found for {selectedMonth}.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {summary.items.map((item) => (
                <button
                  key={item.employee_id}
                  type="button"
                  onClick={() => onViewEmployeeLogs(item.employee_db_id)}
                  className="glass rounded-2xl p-4 grid grid-cols-[minmax(0,1fr)_56px_96px] items-center gap-2 border border-slate-800/80 hover:border-indigo-500/40 transition-all text-left w-full"
                  title={`Inspect daily logs for ${item.name}`}
                >
                  <span className="text-base font-bold text-white truncate min-w-0">
                    {item.name}
                  </span>

                  <div className="flex justify-center">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
                      {item.present_days}d
                    </span>
                  </div>

                  <span className="font-mono text-base font-extrabold text-indigo-300 text-right whitespace-nowrap tabular-nums">
                    ₹{item.net_cash_payout.toFixed(2)}
                  </span>
                </button>
              ))}
            </div>

            <div className="glass rounded-2xl px-4 py-3.5 flex items-center justify-between border border-indigo-500/30 bg-indigo-600/10">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Total Net Payout
              </span>
              <span className="font-mono text-lg font-extrabold text-indigo-300">
                ₹{summary.total_net_payout.toFixed(2)}
              </span>
            </div>
          </div>
        )
      ) : (
      <div className="glass rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-[#0c101d]">
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Emp ID</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider">Employee Name</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-center">Present Days</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Hours</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Base Pay</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Extra Work</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Consistency Bonus</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Advances</th>
                <th className="p-4 text-xs uppercase font-bold text-slate-400 tracking-wider text-right">Net Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    Loading monthly snapshot for {selectedMonth}...
                  </td>
                </tr>
              ) : !summary || summary.items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    No employee data found for {selectedMonth}.
                  </td>
                </tr>
              ) : (
                <>
                  {summary.items.map((item) => (
                    <tr key={item.employee_id} className="hover:bg-slate-900/30 transition-colors">
                      <td className="p-4 font-mono text-sm text-slate-300">{item.employee_id}</td>
                      <td className="p-4 font-bold text-white">
                        <button
                          type="button"
                          onClick={() => onViewEmployeeLogs(item.employee_db_id)}
                          className="hover:text-indigo-400 hover:underline text-left focus:outline-none font-bold min-h-[44px] flex items-center"
                        >
                          {item.name}
                        </button>
                      </td>
                      <td className="p-4 text-center font-mono text-sm text-emerald-400 font-semibold">
                        {item.present_days}d
                      </td>
                      <td className="p-4 text-sm text-slate-300 text-right font-mono">{item.aggregate_hours.toFixed(2)}</td>
                      <td className="p-4 text-sm text-slate-300 text-right font-mono">₹{item.base_pay_subtotal.toFixed(2)}</td>
                      <td className="p-4 text-sm text-emerald-400 text-right font-mono">+₹{item.aggregated_extra_work.toFixed(2)}</td>
                      <td className="p-4 text-sm text-cyan-300 text-right font-mono">
                        {item.consistency_bonus > 0 ? `+₹${item.consistency_bonus.toFixed(2)}` : '₹0.00'}
                      </td>
                      <td className="p-4 text-sm text-amber-400 text-right font-mono">-₹{item.advance_reductions.toFixed(2)}</td>
                      <td className="p-4 text-sm font-bold text-white text-right font-mono bg-indigo-500/5">₹{item.net_cash_payout.toFixed(2)}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-900/40 border-t-2 border-slate-800 font-bold">
                    <td className="p-4 text-sm text-slate-400">TOTALS</td>
                    <td className="p-4"></td>
                    <td className="p-4"></td>
                    <td className="p-4 text-sm text-slate-300 text-right font-mono">{summary.total_hours.toFixed(2)}</td>
                    <td className="p-4 text-sm text-slate-300 text-right font-mono">₹{summary.total_base_pay.toFixed(2)}</td>
                    <td className="p-4 text-sm text-emerald-400 text-right font-mono">+₹{summary.total_extra_work.toFixed(2)}</td>
                    <td className="p-4 text-sm text-cyan-300 text-right font-mono">+₹{summary.total_consistency_bonus.toFixed(2)}</td>
                    <td className="p-4 text-sm text-amber-400 text-right font-mono">-₹{summary.total_advances.toFixed(2)}</td>
                    <td className="p-4 text-base text-indigo-300 text-right font-mono bg-indigo-600/10">₹{summary.total_net_payout.toFixed(2)}</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}
