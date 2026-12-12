import React from 'react';
import { PriorityLevel, Ticket, TicketCategory, TicketStatus } from '../../types/mailmind';
import { calculateSla } from '../../services/mailMindEngine';

export const PriorityBadge: React.FC<{ priority: PriorityLevel }> = ({ priority }) => {
  const styles: Record<PriorityLevel, string> = {
    Critical: 'bg-red-50/90 text-red-700 ring-red-600/20',
    High: 'bg-amber-50/90 text-amber-700 ring-amber-600/15',
    Medium: 'bg-indigo-50/90 text-indigo-700 ring-indigo-600/15',
    Low: 'bg-slate-100/80 text-slate-600 ring-slate-500/15',
  };
  const dots: Record<PriorityLevel, string> = {
    Critical: 'bg-red-600',
    High: 'bg-amber-500',
    Medium: 'bg-indigo-500',
    Low: 'bg-slate-400',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${styles[priority]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dots[priority]}`} />
      {priority}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: TicketStatus }> = ({ status }) => {
  const styles: Record<TicketStatus, string> = {
    New: 'bg-slate-100/80 text-slate-700 ring-slate-500/15',
    'In Progress': 'bg-indigo-50/90 text-indigo-700 ring-indigo-600/15',
    'Waiting for Customer': 'bg-amber-50/90 text-amber-700 ring-amber-600/15',
    Resolved: 'bg-emerald-50/90 text-emerald-700 ring-emerald-600/15',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${styles[status]}`}
    >
      {status}
    </span>
  );
};

export const CategoryBadge: React.FC<{ category: TicketCategory; confidence?: number }> = ({
  category,
  confidence,
}) => (
  <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-inset ring-slate-200/80">
    {category}
    {typeof confidence === 'number' && (
      <span className="tabular-nums text-slate-400">{confidence}%</span>
    )}
  </span>
);

export const SlaBadge: React.FC<{ ticket: Ticket; nowMs: number; compact?: boolean }> = ({
  ticket,
  nowMs,
  compact = false,
}) => {
  const sla = calculateSla(ticket, nowMs);
  const styles = {
    resolved: 'bg-emerald-50/80 text-emerald-700 ring-emerald-600/15',
    ok: 'bg-slate-50 text-slate-600 ring-slate-200/90',
    warn: 'bg-amber-50/90 text-amber-700 ring-amber-600/20',
    breach: 'bg-red-50/90 text-red-700 ring-red-600/20',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ring-1 ring-inset ${styles[sla.tone]}`}
    >
      {compact ? sla.shortLabel : sla.label}
    </span>
  );
};
