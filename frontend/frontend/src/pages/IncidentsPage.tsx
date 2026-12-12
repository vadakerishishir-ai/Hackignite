import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  CheckCircle2,
  Database,
  Layers,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { PriorityBadge, SlaBadge, StatusBadge } from '../components/ui/Badges';
import { ROLE_PERMISSIONS } from '../services/authService';
import { Incident } from '../types/mailmind';

export const IncidentsPage: React.FC = () => {
  const {
    currentUser,
    orgTickets,
    incidents,
    nowMs,
    loadDemoData,
    openTicketDetail,
    updateIncidentStatus,
  } = useMailMind();

  const navigate = useNavigate();
  const [selectedIncId, setSelectedIncId] = useState<string | null>(null);

  const selectedIncident = useMemo(() => {
    if (!incidents.length) return null;
    return incidents.find((i) => i.id === selectedIncId) || incidents[0];
  }, [incidents, selectedIncId]);

  const relatedTickets = useMemo(() => {
    if (!selectedIncident) return [];
    const idSet = new Set(selectedIncident.ticketIds);
    return orgTickets.filter((t) => idSet.has(t.id));
  }, [selectedIncident, orgTickets]);

  const canManageIncidents = currentUser
    ? ROLE_PERMISSIONS[currentUser.role].canManageIncidents
    : false;

  if (orgTickets.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-2xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
          <AlertOctagon className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">No incidents detected yet</h2>
        <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
          When multiple customers report the same underlying issue (such as Checkout Error 500 or
          courier hub delays), MailMind groups them into a Master Incident here.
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

  if (incidents.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-2xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">No active multi-customer incidents</h2>
        <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
          All {orgTickets.length} tickets appear to be isolated customer inquiries rather than a
          shared outage or recurring pattern.
        </p>
      </div>
    );
  }

  const severityStyle: Record<Incident['severity'], string> = {
    Critical: 'bg-red-50 text-red-700 border-red-200',
    High: 'bg-amber-50 text-amber-700 border-amber-200',
    Medium: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  };

  const incStatusStyle: Record<Incident['status'], string> = {
    Investigating: 'bg-red-50 text-red-700 border-red-200',
    Mitigating: 'bg-amber-50 text-amber-700 border-amber-200',
    Monitoring: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">
          Master Incidents &amp; Root-Cause Clusters
        </h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Automatically grouped when multiple customers report the same underlying issue.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Left List of Master Incidents */}
        <div className="lg:col-span-5 space-y-3">
          {incidents.map((inc) => {
            const isSelected = selectedIncident?.id === inc.id;
            return (
              <button
                key={inc.id}
                type="button"
                onClick={() => setSelectedIncId(inc.id)}
                className={`w-full rounded-xl border p-4 text-left transition ${
                  isSelected
                    ? 'border-indigo-400 bg-white ring-2 ring-indigo-100 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900">
                    <Layers className="h-3.5 w-3.5 text-indigo-600" />
                    MASTER &bull; {inc.id}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${severityStyle[inc.severity]}`}
                  >
                    {inc.severity}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-slate-900">{inc.title}</h3>
                <p className="mt-1 text-xs text-slate-500 line-clamp-2">{inc.suspectedCause}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 text-xs">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <Users className="h-3.5 w-3.5 text-slate-400" />
                    {inc.ticketIds.length} related tickets ({inc.affectedCustomers} customers)
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${incStatusStyle[inc.status]}`}
                  >
                    {inc.status}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Detail View: Master Incident vs Individual Tickets */}
        {selectedIncident && (
          <div className="lg:col-span-7 space-y-4">
            {/* Master Incident Summary Card */}
            <div className="rounded-xl border-2 border-slate-900 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white">
                      <ShieldAlert className="h-3 w-3" />
                      Master Incident
                    </span>
                    <span className="font-mono text-xs font-semibold text-indigo-600">
                      {selectedIncident.id}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs font-medium ${severityStyle[selectedIncident.severity]}`}
                    >
                      {selectedIncident.severity} Severity
                    </span>
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-slate-900">
                    {selectedIncident.title}
                  </h3>
                </div>

                <div>
                  {canManageIncidents ? (
                    <select
                      aria-label="Incident status"
                      value={selectedIncident.status}
                      onChange={(e) =>
                        updateIncidentStatus(
                          selectedIncident.id,
                          e.target.value as Incident['status']
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800"
                    >
                      <option value="Investigating">Investigating</option>
                      <option value="Mitigating">Mitigating</option>
                      <option value="Monitoring">Monitoring</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  ) : (
                    <span
                      className={`inline-flex rounded-md border px-2.5 py-1 text-xs font-medium ${incStatusStyle[selectedIncident.status]}`}
                    >
                      {selectedIncident.status}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Suspected Common Cause
                  </div>
                  <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                    {selectedIncident.suspectedCause}
                  </p>
                </div>
                <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                    Recommended Team Action
                  </div>
                  <p className="mt-1 text-xs font-medium text-indigo-950 leading-relaxed">
                    {selectedIncident.recommendedAction}
                  </p>
                </div>
              </div>
            </div>

            {/* Linked Individual Customer Tickets */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
              <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Individual Customer Tickets ({relatedTickets.length})
                  </h4>
                  <p className="text-xs text-slate-500">
                    Click any linked customer ticket to inspect its thread or edit the reply
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {relatedTickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => openTicketDetail(t.id)}
                    className="flex w-full items-start justify-between gap-4 px-5 py-3.5 text-left transition hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-600">
                          {t.id}
                        </span>
                        <PriorityBadge priority={t.priority} />
                        <StatusBadge status={t.status} />
                      </div>
                      <div className="mt-1 text-sm font-medium text-slate-900">{t.subject}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {t.senderName} ({t.senderEmail}) &bull; Order: {t.orderId}
                      </div>
                    </div>
                    <SlaBadge ticket={t} nowMs={nowMs} compact />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
