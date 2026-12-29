import { BookOpen, CheckCircle2, ShieldCheck } from 'lucide-react';

interface DocRule {
  id: number;
  title: string;
  status: 'verified';
  summary: string;
  details: string[];
  example: string;
}

const SYSTEM_RULES: DocRule[] = [
  {
    id: 1,
    title: 'Base Rate Changes Only Affect Future Entries',
    status: 'verified',
    summary:
      'When you update an employee’s hourly base rate, the new rate applies only to future/new attendance logs. All past logged days and locked months remain unaffected.',
    details: [
      'Each attendance record stores a snapshot of the employee’s hourly rate at the time it is logged.',
      'Editing an employee’s base rate updates their profile for all new entries going forward.',
      'Past months (already logged) and locked payroll cycles keep their original snapshotted hourly rate and payout amounts.',
    ],
    example:
      'Example: An employee logs 8 hrs in Oct at ₹20/hr (₹160.00) and Nov is locked at ₹20/hr (₹160.00). In Dec you change their base rate to ₹30/hr. Oct and Nov stay ₹160.00; new Jan entries (8 hrs) are calculated at ₹30/hr (₹240.00).',
  },
];

export default function DocsView() {
  return (
    <div className="space-y-6 animate-slide-up max-w-4xl">
      <div>
        <h2 className="text-lg sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <BookOpen className="h-6 w-6 text-indigo-400" />
          <span>System Guide &amp; Rules</span>
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          A quick reference to help new users understand how payroll calculations and rules behave. Each rule below is tested and verified.
        </p>
      </div>

      <div className="space-y-4">
        {SYSTEM_RULES.map((rule) => (
          <div key={rule.id} className="glass p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="h-8 w-8 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-mono font-bold text-sm flex items-center justify-center flex-shrink-0">
                  {rule.id}
                </span>
                <div>
                  <h3 className="text-lg font-bold text-white">{rule.title}</h3>
                  <p className="text-sm text-slate-300 mt-1">{rule.summary}</p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Tested &amp; Verified</span>
              </span>
            </div>

            <ul className="space-y-2 pl-11 text-sm text-slate-400 list-disc">
              {rule.details.map((detail, idx) => (
                <li key={idx}>{detail}</li>
              ))}
            </ul>

            <div className="ml-11 p-4 rounded-2xl bg-slate-900/60 border border-slate-800 text-xs text-indigo-200 flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-indigo-400 flex-shrink-0 mt-0.5" />
              <span>{rule.example}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
