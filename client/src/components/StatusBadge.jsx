import React from 'react';

const STATUS_STYLES = {
  Lost: 'bg-rose-50 text-rose-700 border-rose-200',
  Found: 'bg-sky-50 text-sky-700 border-sky-200',
  'Potential Match': 'bg-blue-50 text-blue-700 border-blue-200',
  'Verification Pending': 'bg-amber-50 text-amber-700 border-amber-200',
  'Manual Review Required': 'bg-purple-50 text-purple-700 border-purple-200',
  'Manual Admin Review Required': 'bg-purple-50 text-purple-700 border-purple-200',
  'Additional Verification Required': 'bg-amber-50 text-amber-700 border-amber-200',
  'Verification Successful': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Awaiting Collection': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Recovered: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  Rejected: 'bg-slate-100 text-slate-600 border-slate-200',
  'Very High Match': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'High Match': 'bg-blue-50 text-blue-700 border-blue-200',
  'Possible Match': 'bg-amber-50 text-amber-700 border-amber-200',
  'Low Match': 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function StatusBadge({ status, className = '' }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${style} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      {status}
    </span>
  );
}

