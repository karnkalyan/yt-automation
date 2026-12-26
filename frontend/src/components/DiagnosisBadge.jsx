const STATUS_META = {
  HEALTHY: {
    label: 'Healthy',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  PACKAGING_ISSUE: {
    label: 'Packaging Issue',
    className: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  HOOK_ISSUE: {
    label: 'Hook / Retention',
    className: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  BOTH_OFF: {
    label: 'Needs Reposition',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  STUCK_LOW_IMPRESSIONS: {
    label: 'Low Impressions',
    className: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
};

export default function DiagnosisBadge({ status }) {
  const meta = STATUS_META[status] || {
    label: status || 'Pending',
    className: 'bg-slate-700/50 text-slate-300 border-slate-600',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}
