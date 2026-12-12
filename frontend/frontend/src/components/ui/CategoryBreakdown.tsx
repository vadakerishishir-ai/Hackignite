import React from 'react';
import {
  Bug,
  CreditCard,
  MessageSquare,
  Receipt,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { Ticket, TicketCategory } from '../../types/mailmind';
import { TICKET_CATEGORIES } from '../../services/mailMindEngine';

interface CategoryVisual {
  shortLabel: string;
  barGradient: string;
  bg: string;
  text: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CATEGORY_VISUALS: Record<TicketCategory, CategoryVisual> = {
  'Refund Request': {
    shortLabel: 'Refund',
    barGradient: 'bg-gradient-to-t from-teal-600 to-teal-500',
    bg: 'bg-teal-50',
    text: 'text-teal-700',
    icon: CreditCard,
  },
  'Bug Report': {
    shortLabel: 'Bug',
    barGradient: 'bg-gradient-to-t from-indigo-600 to-indigo-400',
    bg: 'bg-indigo-50',
    text: 'text-indigo-600',
    icon: Bug,
  },
  'Delivery Complaint': {
    shortLabel: 'Delivery',
    barGradient: 'bg-gradient-to-t from-amber-500 to-amber-400',
    bg: 'bg-amber-50',
    text: 'text-amber-600',
    icon: Truck,
  },
  'Billing & Invoice': {
    shortLabel: 'Billing',
    barGradient: 'bg-gradient-to-t from-sky-500 to-sky-400',
    bg: 'bg-sky-50',
    text: 'text-sky-600',
    icon: Receipt,
  },
  'General Inquiry': {
    shortLabel: 'General',
    barGradient: 'bg-gradient-to-t from-emerald-500 to-emerald-400',
    bg: 'bg-emerald-50',
    text: 'text-emerald-600',
    icon: MessageSquare,
  },
  Spam: {
    shortLabel: 'Spam',
    barGradient: 'bg-gradient-to-t from-slate-400 to-slate-300',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    icon: ShieldAlert,
  },
};

interface CategoryBreakdownProps {
  tickets: Ticket[];
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  showZeroCategories?: boolean;
}

export const CategoryBreakdown: React.FC<CategoryBreakdownProps> = ({
  tickets,
  title = 'Category Breakdown',
  subtitle,
  action,
  showZeroCategories = false,
}) => {
  const total = tickets.length;
  const rows = TICKET_CATEGORIES.map((category) => ({
    category,
    count: tickets.filter((t) => t.category === category).length,
  })).filter((r) => showZeroCategories || r.count > 0);

  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  const midTick = maxCount > 1 ? Math.ceil(maxCount / 2) : null;

  return (
    <div className="saas-card rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-slate-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>

      {/* Vertical Bar Graph with Y-axis ticks */}
      <div className="flex gap-3">
        {/* Y-Axis Scale */}
        <div
          aria-hidden="true"
          className="hidden sm:flex flex-col justify-between pt-8 pb-12 text-[10px] font-medium tabular-nums text-slate-400 select-none"
        >
          <span>{maxCount}</span>
          <span>{midTick ?? ''}</span>
          <span>0</span>
        </div>

        <div className="relative flex-1 pt-2">
          {/* Horizontal hairline grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-8 bottom-12 flex flex-col justify-between"
          >
            <div className="border-t border-dashed border-slate-200/70" />
            <div className="border-t border-dashed border-slate-200/70" />
            <div className="border-t border-slate-200" />
          </div>

          <div
            className="relative z-10 grid gap-2 sm:gap-3 items-end"
            style={{ gridTemplateColumns: `repeat(${Math.max(1, rows.length)}, minmax(0, 1fr))` }}
          >
            {rows.map(({ category, count }) => {
              const vis = CATEGORY_VISUALS[category];
              const Icon = vis.icon;
              const sharePct = total > 0 ? Math.round((count / total) * 100) : 0;
              const heightPct = count > 0 ? Math.max(12, Math.round((count / maxCount) * 100)) : 0;

              return (
                <div
                  key={category}
                  title={`${category}: ${count} ticket(s) (${sharePct}%)`}
                  className="group flex flex-col items-center rounded-xl py-1 transition-colors hover:bg-slate-50/80"
                >
                  <div className="mb-1.5 flex flex-col items-center leading-tight">
                    <span className="text-xs font-semibold tabular-nums text-slate-900">
                      {count}
                    </span>
                    <span className="text-[10px] tabular-nums text-slate-400">{sharePct}%</span>
                  </div>

                  <div className="flex h-36 w-full max-w-[40px] items-end overflow-hidden rounded-t-xl bg-slate-100/70 p-0.5 ring-1 ring-inset ring-slate-200/50">
                    <div
                      className={`w-full rounded-t-lg ${vis.barGradient} shadow-2xs transition-all duration-300 group-hover:brightness-105`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex flex-col items-center gap-1 text-center">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-lg ${vis.bg} ${vis.text} ring-1 ring-inset ring-black/5`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[11px] font-medium text-slate-600 leading-tight">
                      {vis.shortLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
