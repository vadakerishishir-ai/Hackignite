import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Database,
  Flame,
  Inbox,
  Upload,
  X,
} from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { FirstTimeOnboarding } from '../components/onboarding/FirstTimeOnboarding';
import { CategoryBadge, PriorityBadge, SlaBadge, StatusBadge } from '../components/ui/Badges';
import { CategoryBreakdown } from '../components/ui/CategoryBreakdown';
import { calculateSla, PRIORITY_RANK } from '../services/mailMindEngine';

export const OverviewPage: React.FC = () => {
  const {
    currentUser,
    orgTickets,
    completedHistory,
    mergedCount,
    duplicateCount,
    nowMs,
    loadDemoData,
    openTicketDetail,
    onboarding,
    dismissOnboardingBanner,
  } = useMailMind();

  const navigate = useNavigate();
  const [queueFilter, setQueueFilter] = useState<'all' | 'critical' | 'in_progress' | 'sla'>('all');

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    []
  );

  if (orgTickets.length === 0) {
    return <FirstTimeOnboarding />;
  }

  const openTickets = orgTickets.filter((t) => t.status !== 'Resolved');
  const criticalTickets = openTickets.filter((t) => t.priority === 'Critical');
  const slaRiskTickets = openTickets.filter((t) => calculateSla(t, nowMs).atRisk);
  const overdueTickets = openTickets.filter((t) => calculateSla(t, nowMs).overdue);
  const resolvedTickets = orgTickets.filter((t) => t.status === 'Resolved');

  const slaCompliancePct = orgTickets.length
    ? Math.round(((orgTickets.length - slaRiskTickets.length) / orgTickets.length) * 100)
    : 100;

  const avgResolutionMins = completedHistory.length
    ? Math.round(
        completedHistory.reduce((acc, r) => acc + r.resolutionMinutes, 0) /
          completedHistory.length
      )
    : null;

  const aiClassifiedPct = orgTickets.length
    ? Math.round(
        orgTickets.reduce((sum, t) => sum + t.confidence, 0) / orgTickets.length
      )
    : 0;

  const filteredPriorityTickets = [...openTickets]
    .filter((t) => {
      if (queueFilter === 'critical') return t.priority === 'Critical' || t.priority === 'High';
      if (queueFilter === 'in_progress') return t.status === 'In Progress';
      if (queueFilter === 'sla') return calculateSla(t, nowMs).atRisk;
      return true;
    })
    .sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] || a.slaDeadline - b.slaDeadline);

  const healthyCount = Math.max(0, orgTickets.length - slaRiskTickets.length);
  const healthyBarPct = orgTickets.length ? Math.round((healthyCount / orgTickets.length) * 100) : 100;

  const onboardingStepsDone = [
    onboarding.importedEmails,
    onboarding.reviewedTriage,
    onboarding.managedTicket,
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Top Action Strip (Pulse-inspired date + actions) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-2 self-start rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700">
          <Calendar className="h-3.5 w-3.5 text-neutral-400" />
          <span>{todayFormatted}</span>
          <span className="text-neutral-300">&bull;</span>
          <span className="text-neutral-500">{currentUser?.orgName}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/inbox')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
          >
            <Upload className="h-3.5 w-3.5 text-neutral-500" />
            <span>Import Emails</span>
          </button>
          <button
            type="button"
            onClick={() => loadDemoData()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
          >
            <Database className="h-3.5 w-3.5" />
            <span>Load Demo Data</span>
          </button>
        </div>
      </div>

      {/* Optional compact onboarding progress strip */}
      {!onboarding.dismissed && onboardingStepsDone < 3 && (
        <div className="flex flex-col gap-2 rounded-xl border border-lime-300/70 bg-lime-50/70 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-xs text-neutral-800">
            <span className="rounded-md bg-lime-400 px-2 py-0.5 text-[11px] font-semibold text-neutral-900 tabular-nums">
              {onboardingStepsDone}/3
            </span>
            <span>
              {!onboarding.reviewedTriage
                ? 'Next step: inspect AI classifications in the split-screen Triage workspace.'
                : 'Final step: resolve or update a ticket status on the Action Board.'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(!onboarding.reviewedTriage ? '/triage' : '/board')}
              className="rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-900 hover:bg-neutral-50"
            >
              {!onboarding.reviewedTriage ? 'Open AI Triage' : 'Open Action Board'}
            </button>
            <button
              type="button"
              onClick={dismissOnboardingBanner}
              aria-label="Dismiss onboarding strip"
              className="rounded p-1 text-neutral-400 hover:text-neutral-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* KPI Row — Pulse Style: Title top, [Lime Icon] + Big Metric middle, micro-caption bottom */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="saas-card-interactive rounded-xl p-4">
          <div className="text-xs font-medium text-neutral-500">Open tickets</div>
          <div className="mt-2.5 flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-lime-200/70 text-neutral-900 ring-1 ring-inset ring-lime-500/30">
              <Inbox className="h-4 w-4" />
            </span>
            <span className="text-2xl font-bold tracking-tight tabular-nums text-neutral-900">
              {openTickets.length}
            </span>
          </div>
          <div className="mt-2.5 text-[11px] text-neutral-500">
            <span className="font-semibold text-emerald-700">{orgTickets.length} total</span> ingested in queue
          </div>
        </div>

        <div className="saas-card-interactive rounded-xl p-4">
          <div className="text-xs font-medium text-neutral-500">Critical tickets</div>
          <div className="mt-2.5 flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-lime-200/70 text-neutral-900 ring-1 ring-inset ring-lime-500/30">
              <Flame className="h-4 w-4" />
            </span>
            <span className="text-2xl font-bold tracking-tight tabular-nums text-neutral-900">
              {criticalTickets.length}
            </span>
          </div>
          <div className="mt-2.5 text-[11px] text-neutral-500">
            {criticalTickets.length > 0 ? (
              <span className="font-semibold text-red-600">Needs immediate action</span>
            ) : (
              'No critical escalations'
            )}
          </div>
        </div>

        <div className="saas-card-interactive rounded-xl p-4">
          <div className="text-xs font-medium text-neutral-500">SLA at risk</div>
          <div className="mt-2.5 flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-lime-200/70 text-neutral-900 ring-1 ring-inset ring-lime-500/30">
              <Clock className="h-4 w-4" />
            </span>
            <span className="text-2xl font-bold tracking-tight tabular-nums text-neutral-900">
              {slaRiskTickets.length}
            </span>
          </div>
          <div className="mt-2.5 text-[11px] text-neutral-500 tabular-nums">
            <span className={overdueTickets.length > 0 ? 'font-semibold text-red-600' : 'font-medium text-neutral-700'}>
              {overdueTickets.length} overdue
            </span>{' '}
            &bull; {slaRiskTickets.length - overdueTickets.length} due &lt;2h
          </div>
        </div>

        <div className="saas-card-interactive rounded-xl p-4">
          <div className="text-xs font-medium text-neutral-500">Resolved tickets</div>
          <div className="mt-2.5 flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-lime-200/70 text-neutral-900 ring-1 ring-inset ring-lime-500/30">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <span className="text-2xl font-bold tracking-tight tabular-nums text-neutral-900">
              {resolvedTickets.length}
            </span>
          </div>
          <div className="mt-2.5 text-[11px] text-neutral-500">
            Avg. confidence <span className="font-semibold text-neutral-800">{aiClassifiedPct}%</span>
          </div>
        </div>
      </div>

      {/* Middle 2-Column Section (Active Queue + SLA & AI Performance) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Priority Tickets (Pulse Active Conversations style) */}
        <div className="saas-card lg:col-span-6 rounded-xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">Priority tickets</h2>
              <p className="text-xs text-neutral-500">
                Real-time customer issues requiring attention
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/triage')}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500" />
              <span>Open</span>
            </button>
          </div>

          {/* Filter Pills */}
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'critical', label: 'Urgent' },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'sla', label: 'SLA Risk' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setQueueFilter(tab.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  queueFilter === tab.id
                    ? 'bg-neutral-900 text-white'
                    : 'border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Ticket Rows */}
          <div className="mt-4 divide-y divide-neutral-100 flex-1">
            {filteredPriorityTickets.length ? (
              filteredPriorityTickets.slice(0, 4).map((t) => {
                const initials = t.senderName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => openTicketDetail(t.id)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-neutral-50/70 -mx-2 px-2 rounded-lg"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime-400/80 text-[11px] font-bold text-neutral-900">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-neutral-900">
                          {t.senderName}
                        </div>
                        <div className="truncate text-xs text-neutral-500">{t.subject}</div>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-[10px] text-neutral-400 tabular-nums">{t.id}</span>
                      <PriorityBadge priority={t.priority} />
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="py-8 text-center text-xs text-neutral-500">
                No open tickets match this filter.
              </div>
            )}
          </div>

          {filteredPriorityTickets.length > 4 && (
            <button
              type="button"
              onClick={() => navigate('/triage')}
              className="mt-3 w-full rounded-lg border border-neutral-200 bg-neutral-50/60 py-2 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
            >
              +{filteredPriorityTickets.length - 4} more tickets in AI Triage
            </button>
          )}
        </div>

        {/* Right: SLA & AI Performance + Vertical Category Bars */}
        <div className="lg:col-span-6 space-y-5">
          <div className="saas-card rounded-xl p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">
                  SLA &amp; AI performance
                </h2>
                <p className="text-xs text-neutral-500">
                  Queue health, deduplication &amp; triage efficiency
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/analytics')}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
              >
                <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500" />
                <span>Details</span>
              </button>
            </div>

            {/* Segmented Pulse-style Bar */}
            <div className="mt-4">
              <div className="flex items-baseline justify-between mb-2">
                <span className="text-xs text-neutral-500">SLA status split</span>
                <span className="text-lg font-bold tabular-nums text-neutral-900">
                  {slaCompliancePct}% healthy
                </span>
              </div>
              <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-neutral-100 gap-0.5">
                <div
                  className="h-full rounded-l-full bg-lime-400 transition-all duration-300"
                  style={{ width: `${healthyBarPct}%` }}
                  title={`Healthy SLA: ${healthyCount}`}
                />
                <div
                  className="h-full rounded-r-full bg-emerald-900 transition-all duration-300"
                  style={{ width: `${100 - healthyBarPct}%` }}
                  title={`At Risk / Overdue: ${slaRiskTickets.length}`}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-500">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-lime-400" />
                    Within SLA ({healthyCount})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-900" />
                    At Risk ({slaRiskTickets.length})
                  </span>
                </div>
                <span>{mergedCount} follow-ups merged</span>
              </div>
            </div>

            {/* 3 Inner Metric Tiles (Pulse style) */}
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-neutral-200 bg-neutral-50/50 p-3">
                <div className="text-[11px] text-neutral-500">AI confidence</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-neutral-900">
                  {aiClassifiedPct}%
                </div>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50/50 p-3">
                <div className="text-[11px] text-neutral-500">Dupes blocked</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-neutral-900">
                  {duplicateCount}
                </div>
              </div>
              <div className="rounded-lg border border-neutral-200 bg-neutral-50/50 p-3">
                <div className="text-[11px] text-neutral-500">Avg handle</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-neutral-900">
                  {avgResolutionMins !== null ? `${avgResolutionMins}m` : '—'}
                </div>
              </div>
            </div>
          </div>

          <CategoryBreakdown
            tickets={orgTickets}
            title="Category Breakdown"
            subtitle="Vertical volume distribution by AI intent"
          />
        </div>
      </div>

      {/* Bottom Full-Width Recent Tickets Table (Pulse-inspired) */}
      <div className="saas-card rounded-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">Recent tickets</h2>
            <p className="text-xs text-neutral-500">Track newly ingested and triaged support emails</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/inbox')}
            className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
          >
            <ArrowUpRight className="h-3.5 w-3.5 text-neutral-500" />
            <span>View all</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-neutral-100 bg-neutral-50/70 text-[11px] font-medium text-neutral-500">
              <tr>
                <th className="px-5 py-2.5">Ticket ID</th>
                <th className="px-4 py-2.5">Subject</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">SLA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {orgTickets.slice(0, 5).map((t) => (
                <tr
                  key={t.id}
                  onClick={() => openTicketDetail(t.id)}
                  className="cursor-pointer transition hover:bg-neutral-50/80"
                >
                  <td className="px-5 py-3 whitespace-nowrap font-mono font-semibold text-neutral-900">
                    {t.id}
                    {t.status === 'New' && (
                      <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 font-sans text-[10px] font-medium text-emerald-700">
                        New
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium text-neutral-800 max-w-xs truncate">
                    {t.subject}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-neutral-700">
                    {t.senderName}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <CategoryBadge category={t.category} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <SlaBadge ticket={t} nowMs={nowMs} compact />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
