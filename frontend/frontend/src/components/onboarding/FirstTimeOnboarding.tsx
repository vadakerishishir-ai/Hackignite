import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Columns3,
  Database,
  FileSpreadsheet,
  Inbox,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useMailMind } from '../../context/MailMindContext';

export const FirstTimeOnboarding: React.FC = () => {
  const { currentUser, onboarding, loadDemoData } = useMailMind();
  const navigate = useNavigate();

  const firstName = currentUser?.name.split(' ')[0] || 'there';

  const steps = [
    {
      num: 1,
      title: 'Import customer emails',
      desc: 'Upload CSV, JSON, or EML batches, paste a customer message, or load our curated demo dataset.',
      done: onboarding.importedEmails,
    },
    {
      num: 2,
      title: 'Review AI classifications',
      desc: 'Inspect intent, urgency reasoning, extracted Order IDs, and editable AI reply drafts.',
      done: onboarding.reviewedTriage,
    },
    {
      num: 3,
      title: 'Manage and resolve tickets',
      desc: 'Move tickets across your Action Board, monitor SLA deadlines, and archive resolutions.',
      done: onboarding.managedTicket,
    },
  ];

  const completedSteps = steps.filter((s) => s.done).length;
  const pct = Math.round((completedSteps / steps.length) * 100);

  return (
    <div className="space-y-6">
      {/* Header Welcome */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Welcome to MailMind, {firstName}.
          </h2>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            MailMind turns raw customer support emails into prioritized tickets—automatically
            merging follow-ups, blocking duplicates, clustering incidents, and drafting replies.
          </p>
        </div>
        <div className="text-xs font-medium text-slate-500">
          Workspace: <span className="text-slate-900">{currentUser?.orgName}</span>
        </div>
      </div>

      {/* Main Onboarding Grid (Inspired by Reference Image 3) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left/Center: 3-Step Checklist Card */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Quick Start Guide
              </span>
              <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                Get your support queue running in 3 steps
              </h3>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-slate-600">
                {completedSteps} of 3 completed
              </span>
              <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-12">
            {/* Step List */}
            <div className="md:col-span-5 space-y-3">
              {steps.map((step) => (
                <div
                  key={step.num}
                  className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${
                    step.done
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : step.num === 1
                      ? 'border-indigo-200 bg-indigo-50/40'
                      : 'border-slate-100 bg-slate-50/60'
                  }`}
                >
                  <div
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      step.done
                        ? 'bg-emerald-600 text-white'
                        : step.num === 1
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-300 bg-white text-slate-600'
                    }`}
                  >
                    {step.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : step.num}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-900">{step.title}</div>
                    <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Active Step Action Box */}
            <div className="md:col-span-7 flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-5">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-xs font-medium text-indigo-700 border border-indigo-100">
                  <Inbox className="h-3.5 w-3.5" />
                  Step 1 • Empty Inbox Ready
                </div>
                <h4 className="mt-3 text-lg font-semibold text-slate-900">
                  Import your first batch of customer emails
                </h4>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  No emails are loaded yet. Try MailMind immediately with realistic customer tickets
                  (including a double-charge critical alert, duplicate upload, and Checkout Error 500
                  incident) or upload your own file.
                </p>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => loadDemoData()}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:bg-slate-800"
                >
                  <Database className="h-4 w-4" />
                  <span>Load Demo Data</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/inbox')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-4 w-4 text-indigo-600" />
                  <span>Import Emails</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Quick Links & Capabilities */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">Quick Links</h3>
            <div className="mt-3 space-y-2">
              <button
                type="button"
                onClick={() => navigate('/inbox')}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
                  Import CSV, JSON, or EML batch
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/help')}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-indigo-600" />
                  How AI triage &amp; SLAs work
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">What MailMind Automates</h3>
            <div className="mt-3 space-y-3">
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <div className="text-xs font-semibold text-slate-900">
                  Duplicate Blocking &amp; Follow-up Merging
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Identical uploads are blocked via hash matching; repeat customer emails merge into
                  one thread and escalate priority.
                </p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                <div className="text-xs font-semibold text-slate-900">
                  Automatic Incident Detection
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  Clusters multiple customer tickets reporting the same underlying outage or courier
                  delay into a Master Incident.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom 3 Feature Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => navigate('/inbox')}
          className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-300"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Inbox className="h-4 w-4" />
          </div>
          <div className="mt-3 text-sm font-semibold text-slate-900">1. Email Ingestion</div>
          <p className="mt-1 text-xs text-slate-500">
            Paste single messages or drop CSV/JSON/EML exports with schema validation.
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/triage')}
          className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-300"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="mt-3 text-sm font-semibold text-slate-900">2. Split-Screen AI Triage</div>
          <p className="mt-1 text-xs text-slate-500">
            Inspect tickets on the left and view full email threads, AI reasoning, and drafts on the
            right.
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/board')}
          className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-300"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <Columns3 className="h-4 w-4" />
          </div>
          <div className="mt-3 text-sm font-semibold text-slate-900">3. Action Board &amp; SLAs</div>
          <p className="mt-1 text-xs text-slate-500">
            Drag-and-drop or move tickets across New, In Progress, Waiting for Customer, and
            Resolved.
          </p>
        </button>
      </div>
    </div>
  );
};
