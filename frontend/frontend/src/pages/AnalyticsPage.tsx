import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Clock, Database, ShieldCheck, TrendingUp, Users } from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { CategoryBreakdown } from '../components/ui/CategoryBreakdown';
import { calculateSla } from '../services/mailMindEngine';
import { PriorityLevel } from '../types/mailmind';

export const AnalyticsPage: React.FC = () => {
  const {
    orgTickets,
    orgUsers,
    incidents,
    completedHistory,
    mergedCount,
    duplicateCount,
    nowMs,
    loadDemoData,
  } = useMailMind();
  const navigate = useNavigate();

  if (orgTickets.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-2xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <BarChart3 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">Analytics require ticket data</h2>
        <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
          We hide empty charts until customer emails are imported so you only see meaningful metrics.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => loadDemoData()}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Database className="h-4 w-4" />
            <span>Load Demo Data</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/inbox')}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Import Emails
          </button>
        </div>
      </div>
    );
  }

  const total = orgTickets.length;
  const slaAtRisk = orgTickets.filter((t) => calculateSla(t, nowMs).atRisk).length;
  const slaCompliance = Math.round(((total - slaAtRisk) / total) * 100);

  const avgResolutionMins = completedHistory.length
    ? Math.round(
        completedHistory.reduce((acc, r) => acc + r.resolutionMinutes, 0) /
          completedHistory.length
      )
    : null;

  // Volume trend buckets over the last 8 hours from ticket createdAt timestamps
  const volumeBuckets = [
    { label: '6h+ ago', count: orgTickets.filter((t) => nowMs - t.createdAt >= 6 * 3600000).length },
    {
      label: '4–6h ago',
      count: orgTickets.filter(
        (t) => nowMs - t.createdAt >= 4 * 3600000 && nowMs - t.createdAt < 6 * 3600000
      ).length,
    },
    {
      label: '2–4h ago',
      count: orgTickets.filter(
        (t) => nowMs - t.createdAt >= 2 * 3600000 && nowMs - t.createdAt < 4 * 3600000
      ).length,
    },
    {
      label: '1–2h ago',
      count: orgTickets.filter(
        (t) => nowMs - t.createdAt >= 3600000 && nowMs - t.createdAt < 2 * 3600000
      ).length,
    },
    {
      label: 'Last 1h',
      count: orgTickets.filter((t) => nowMs - t.createdAt < 3600000).length,
    },
  ];
  const maxVol = Math.max(1, ...volumeBuckets.map((b) => b.count));

  // Priority breakdown
  const priorities: { label: PriorityLevel; color: string; count: number }[] = [
    { label: 'Critical', color: 'bg-red-500', count: orgTickets.filter((t) => t.priority === 'Critical').length },
    { label: 'High', color: 'bg-amber-500', count: orgTickets.filter((t) => t.priority === 'High').length },
    { label: 'Medium', color: 'bg-indigo-500', count: orgTickets.filter((t) => t.priority === 'Medium').length },
    { label: 'Low', color: 'bg-slate-400', count: orgTickets.filter((t) => t.priority === 'Low').length },
  ];

  // Agent workload
  const assigneeNames = Array.from(
    new Set([
      ...orgUsers.map((u) => u.name),
      ...orgTickets.map((t) => t.assignedTo).filter((n) => n && n !== 'Auto Filter'),
    ])
  );
  const workload = assigneeNames.map((name) => {
    const assigned = orgTickets.filter((t) => t.assignedTo === name);
    const open = assigned.filter((t) => t.status !== 'Resolved').length;
    const resolved = assigned.filter((t) => t.status === 'Resolved').length;
    return { name, total: assigned.length, open, resolved };
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">
          Support Analytics &amp; Performance
        </h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Detailed SLA compliance, category volume, agent workload, and recurring issue trends.
        </p>
      </div>

      {/* Top Performance Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>SLA Compliance</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">{slaCompliance}%</div>
          <p className="mt-1 text-xs text-slate-500">{total - slaAtRisk} of {total} within SLA</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Avg. Resolution Time</span>
            <Clock className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">
            {avgResolutionMins !== null ? `${avgResolutionMins}m` : '—'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {completedHistory.length
              ? `Across ${completedHistory.length} resolved ticket(s)`
              : 'Resolve a ticket to measure time'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Noise Reduction</span>
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">
            {duplicateCount + mergedCount}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {duplicateCount} duplicates blocked &bull; {mergedCount} merged
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Recurring Clusters</span>
            <Users className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900">{incidents.length}</div>
          <p className="mt-1 text-xs text-slate-500">
            {incidents.reduce((sum, i) => sum + i.ticketIds.length, 0)} linked customer tickets
          </p>
        </div>
      </div>

      {/* Row 1: Volume Trend + Priority Distribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900">Ticket Volume Trend</h3>
          <p className="text-xs text-slate-500 mb-5">Inbound ticket distribution by arrival window</p>
          <div className="flex items-end justify-between gap-3 h-44 pt-4">
            {volumeBuckets.map((bucket) => (
              <div key={bucket.label} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
                <span className="text-xs font-semibold text-slate-700">{bucket.count}</span>
                <div className="w-full max-w-[44px] rounded-t-md bg-slate-100 h-32 flex items-end overflow-hidden">
                  <div
                    className="w-full rounded-t-md bg-indigo-600 transition-all duration-300"
                    style={{ height: `${Math.max(8, (bucket.count / maxVol) * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-500 text-center">{bucket.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900">Priority Distribution</h3>
          <p className="text-xs text-slate-500 mb-5">Breakdown of workspace urgency tiers</p>
          <div className="space-y-3.5">
            {priorities.map((p) => {
              const pct = Math.round((p.count / total) * 100);
              return (
                <div key={p.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{p.label}</span>
                    <span className="text-slate-500">
                      {p.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${p.color}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 2: Intent/Category + Agent Workload + Recurring Issues */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <CategoryBreakdown
            tickets={orgTickets}
            title="Intent & Category Breakdown"
            subtitle="AI classification distribution across all tickets"
            showZeroCategories
          />
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Agent Workload</h3>
            <p className="text-xs text-slate-500 mb-3">Open vs. resolved tickets per assignee</p>
            <div className="space-y-2.5">
              {workload.map((agent) => (
                <div
                  key={agent.name}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-900">{agent.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                      {agent.open} open
                    </span>
                    <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                      {agent.resolved} resolved
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">Recurring Issue Trends</h3>
            <p className="text-xs text-slate-500 mb-2.5">Active multi-ticket patterns detected</p>
            {incidents.length ? (
              <div className="space-y-2">
                {incidents.map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => navigate('/incidents')}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50"
                  >
                    <span className="font-medium text-slate-800">
                      {inc.id}: {inc.title}
                    </span>
                    <span className="font-semibold text-red-600 shrink-0 ml-2">
                      {inc.ticketIds.length} tickets
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No recurring multi-customer issue spikes detected.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
