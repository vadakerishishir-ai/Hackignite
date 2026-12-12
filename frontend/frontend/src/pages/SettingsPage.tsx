import React, { useState } from 'react';
import { Clock, RotateCcw, ShieldCheck } from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { SLA_HOURS_BY_CATEGORY } from '../services/mailMindEngine';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export const SettingsPage: React.FC = () => {
  const { currentUser, orgTickets, clearWorkspaceData } = useMailMind();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">Workspace Settings</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Review SLA policies, deduplication rules, and workspace state controls.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
          <Clock className="h-4 w-4 text-indigo-600" />
          <span>Active SLA Thresholds by Intent Category</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(SLA_HOURS_BY_CATEGORY).map(([cat, hours]) => (
            <div
              key={cat}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <span className="font-medium text-slate-700">{cat}</span>
              <span className="font-mono font-semibold text-slate-900">{hours}h SLA</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Critical priority tickets automatically enforce a 4-hour SLA regardless of category.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>Deduplication &amp; Follow-up Merging Policy</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          MailMind computes a deterministic FNV-1a hash per organisation from sender email, subject,
          and body to suppress identical re-uploads. Follow-ups from the same customer matching an
          existing Order ID or Category are merged into the active thread and escalated one priority
          tier.
        </p>
      </div>

      <div className="rounded-xl border border-red-200 bg-white p-5 shadow-2xs flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Reset Current Workspace Queue</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Clear all {orgTickets.length} active ticket(s) in {currentUser?.orgName} to return to
            the first-time onboarding state.
          </p>
        </div>
        <button
          type="button"
          disabled={orgTickets.length === 0}
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset to Onboarding</span>
        </button>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset workspace queue?"
        description="This clears all imported tickets in the active workspace and resets the onboarding checklist so you can test the first-time experience again."
        confirmLabel="Reset Workspace"
        destructive
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          clearWorkspaceData();
          setConfirmReset(false);
        }}
      />
    </div>
  );
};
