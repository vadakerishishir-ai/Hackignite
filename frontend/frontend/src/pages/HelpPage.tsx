import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  FileText,
  FolderKanban,
  HelpCircle,
  Layers,
  Search,
  Shield,
} from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { ROLE_PERMISSIONS } from '../services/authService';

export const HelpPage: React.FC = () => {
  const navigate = useNavigate();
  const { setAssistantOpen } = useMailMind();
  const [search, setSearch] = useState('');

  const faqs = [
    {
      q: 'How does MailMind classify and prioritize incoming emails?',
      a: 'Incoming emails are analyzed for intent (Refund Request, Bug Report, Delivery Complaint, Billing & Invoice, General Inquiry, Spam), sentiment, and critical triggers like double payments, account lockouts, or HTTP 500 checkout errors. Every classification includes a plain-English reason and suggested next action.',
    },
    {
      q: 'What is the difference between Duplicate Blocking and Follow-up Merging?',
      a: 'If the exact same email (sender + subject + body) is uploaded twice, MailMind blocks the duplicate automatically. If a customer sends a new follow-up email about the same Order ID or category, it merges into the existing ticket thread and escalates priority.',
    },
    {
      q: 'When does MailMind create a Master Incident?',
      a: 'When two or more distinct customer tickets report the same underlying disruption (such as Checkout Error 500 or regional courier delays), MailMind groups them on the Incidents page so your team can coordinate one root-cause fix.',
    },
    {
      q: 'Are AI Assistant answers generated from live workspace data?',
      a: 'Yes. The AI Assistant inspects your actual open tickets, live SLA countdowns, duplicate counters, and detected incidents locally in the browser using deterministic rule-based analysis (clearly labeled as Simulated AI).',
    },
  ];

  const filteredFaqs = faqs.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Help Center Wave Hero + 3 Feature Cards */}
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs">
        <div className="relative bg-gradient-to-br from-[#FCE38A] via-[#FDE68A] to-[#FCD34D] px-6 pt-10 pb-16 text-center">
          {/* Left decorative illustration */}
          <svg
            className="pointer-events-none absolute left-8 bottom-12 hidden md:block opacity-90"
            width="124"
            height="84"
            viewBox="0 0 128 86"
            fill="none"
            aria-hidden="true"
          >
            <rect x="14" y="14" width="88" height="54" rx="8" fill="#FFFFFF" stroke="#1E1813" strokeWidth="2" />
            <path d="M14 24H102" stroke="#1E1813" strokeWidth="1.6" />
            <rect x="24" y="32" width="16" height="16" rx="3" fill="#5B21B6" />
            <rect x="46" y="34" width="42" height="4" rx="2" fill="#CBD5E1" />
            <rect x="46" y="43" width="32" height="4" rx="2" fill="#E2E8F0" />
            <path d="M84 54L98 76L102 65L113 62L84 54Z" fill="#5B21B6" stroke="#1E1813" strokeWidth="1.4" />
          </svg>

          {/* Right decorative illustration */}
          <svg
            className="pointer-events-none absolute right-8 bottom-11 hidden md:block opacity-95"
            width="132"
            height="92"
            viewBox="0 0 136 96"
            fill="none"
            aria-hidden="true"
          >
            <rect x="10" y="22" width="52" height="38" rx="7" fill="rgba(255,255,255,0.65)" stroke="#1E1813" strokeWidth="1.5" />
            <circle cx="36" cy="40" r="8" fill="#5B21B6" />
            <path d="M74 84C74 64 86 52 100 52C114 52 124 64 124 84" fill="#5B21B6" stroke="#1E1813" strokeWidth="1.6" />
            <circle cx="99" cy="36" r="10" fill="#FFFFFF" stroke="#1E1813" strokeWidth="1.6" />
            <path d="M92 26C95 20 103 20 106 26" fill="#1E1813" />
            <circle cx="118" cy="20" r="9" fill="#FDE047" stroke="#1E1813" strokeWidth="1.5" />
          </svg>

          <div className="relative z-10 mx-auto max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
              How can we help you?
            </h2>
            <p className="mt-1.5 text-xs text-neutral-700 sm:text-sm">
              Find support articles, setup guides, AI triage rules, FAQs, and more.
            </p>

            <div className="relative mx-auto mt-4 max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search FAQs, CSV import, SLA rules..."
                aria-label="Search help articles"
                className="w-full rounded-xl border border-neutral-900/10 bg-white py-2.5 pl-10 pr-4 text-xs text-neutral-900 shadow-sm focus:border-violet-700 focus:outline-none"
              />
            </div>

            <div className="mt-3.5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => document.getElementById('react-help-faqs')?.scrollIntoView({ behavior: 'smooth' })}
                className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
              >
                Browse articles
              </button>
              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="rounded-lg border border-neutral-900/30 bg-white/60 px-4 py-2 text-xs font-semibold text-neutral-900 hover:bg-white/85"
              >
                Ask AI Assistant
              </button>
            </div>
          </div>

          <svg
            className="pointer-events-none absolute inset-x-0 -bottom-px h-12 w-full"
            viewBox="0 0 1200 70"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0,18 C220,62 420,4 600,48 C780,4 980,62 1200,18 L1200,70 L0,70 Z" fill="#FFFFFF" />
            <path d="M0,20 C220,64 420,6 600,50 C780,6 980,64 1200,20" fill="none" stroke="#6D28D9" strokeWidth="2.5" />
          </svg>
        </div>

        {/* Center Emblem */}
        <div className="relative z-10 -mt-6 mb-4 flex justify-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border-3 border-white bg-violet-800 text-base font-bold text-white shadow-md">
            M
          </div>
        </div>

        {/* 3 Feature Guide Cards */}
        <div className="grid gap-4 px-5 pb-6 md:grid-cols-3">
          <button
            type="button"
            onClick={() => navigate('/inbox')}
            className="rounded-xl border border-neutral-200 bg-white p-5 text-center shadow-2xs transition hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-sm"
          >
            <div className="mx-auto inline-flex rounded-lg bg-violet-50 p-2 text-violet-700">
              <Layers className="h-5 w-5" />
            </div>
            <h3 className="mt-2.5 text-sm font-semibold text-neutral-900">
              Documentation &amp; Ingestion
            </h3>
            <div className="my-2.5 flex justify-center gap-2.5 border-y border-neutral-100 py-1.5 text-[10px] font-semibold tracking-wider text-neutral-500">
              <span>CSV</span>
              <span>JSON</span>
              <span>EML</span>
              <span>DEDUPE</span>
            </div>
            <p className="text-xs leading-relaxed text-neutral-500">
              Import email batches or paste customer messages with automatic hash deduplication.
            </p>
          </button>

          <button
            type="button"
            onClick={() => navigate('/triage')}
            className="rounded-xl border border-neutral-200 bg-white p-5 text-center shadow-2xs transition hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-sm"
          >
            <div className="mx-auto inline-flex rounded-lg bg-violet-50 p-2 text-violet-700">
              <FolderKanban className="h-5 w-5" />
            </div>
            <h3 className="mt-2.5 text-sm font-semibold text-neutral-900">
              Category &amp; AI Triage
            </h3>
            <div className="my-2.5 flex justify-center gap-2.5 border-y border-neutral-100 py-1.5 text-[10px] font-semibold tracking-wider text-neutral-500">
              <span>INTENT</span>
              <span>PRIORITY</span>
              <span>MERGE</span>
              <span>SLA</span>
            </div>
            <p className="text-xs leading-relaxed text-neutral-500">
              Inspect classification reasoning, follow-up merging, and live SLAs in split view.
            </p>
          </button>

          <button
            type="button"
            onClick={() => navigate('/board')}
            className="rounded-xl border border-neutral-200 bg-white p-5 text-center shadow-2xs transition hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-sm"
          >
            <div className="mx-auto inline-flex rounded-lg bg-violet-50 p-2 text-violet-700">
              <FileText className="h-5 w-5" />
            </div>
            <h3 className="mt-2.5 text-sm font-semibold text-neutral-900">
              Reply Editor &amp; Board
            </h3>
            <div className="my-2.5 flex justify-center gap-2.5 border-y border-neutral-100 py-1.5 text-[10px] font-semibold tracking-wider text-neutral-500">
              <span>DRAFT</span>
              <span>ASSIGN</span>
              <span>BOARD</span>
              <span>RESOLVE</span>
            </div>
            <p className="text-xs leading-relaxed text-neutral-500">
              Edit AI reply drafts, assign teammates, and resolve tickets across the Kanban board.
            </p>
          </button>
        </div>
      </div>

      {/* FAQs & Role Matrix */}
      <div id="react-help-faqs" className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900">
            <HelpCircle className="h-4 w-4 text-violet-700" />
            <span>Frequently Asked Questions</span>
          </div>
          <div className="divide-y divide-neutral-100">
            {filteredFaqs.length ? (
              filteredFaqs.map((item) => (
                <div key={item.q} className="py-3 first:pt-0 last:pb-0">
                  <h4 className="text-xs font-semibold text-neutral-900">{item.q}</h4>
                  <p className="mt-1 text-xs text-neutral-600 leading-relaxed">{item.a}</p>
                </div>
              ))
            ) : (
              <p className="py-4 text-xs text-neutral-500">No FAQ articles match "{search}".</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-neutral-200 bg-white p-5 shadow-2xs space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900">
            <Shield className="h-4 w-4 text-violet-700" />
            <span>Role Permissions Guide</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.values(ROLE_PERMISSIONS).map((perm) => (
              <div
                key={perm.label}
                className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs"
              >
                <div className="font-semibold text-neutral-900">{perm.label}</div>
                <p className="mt-1 text-neutral-600 leading-relaxed">{perm.description}</p>
              </div>
            ))}
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 flex items-start gap-2.5 text-xs text-neutral-800">
            <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Reset the workspace anytime under <strong>Settings</strong> to revisit the First-Time
              Onboarding walkthrough.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
