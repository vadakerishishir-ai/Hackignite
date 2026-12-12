import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileText,
  Inbox,
  MailPlus,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { CategoryBadge, PriorityBadge, SlaBadge, StatusBadge } from '../components/ui/Badges';
import {
  parseUploadedEmailFile,
  PRIORITY_RANK,
  TICKET_CATEGORIES,
} from '../services/mailMindEngine';
import { IngestSummary, PriorityLevel, TicketCategory, TicketStatus } from '../types/mailmind';

export const InboxPage: React.FC = () => {
  const { orgTickets, ingestEmails, loadDemoData, openTicketDetail, nowMs } = useMailMind();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Tabbed Ingestion Controls
  const [activeTab, setActiveTab] = useState<'import' | 'paste'>('import');
  const [ingestionError, setIngestionError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<IngestSummary | null>(null);

  // Paste Email Form State
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  // Queue Filters
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PriorityLevel>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | TicketCategory>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TicketStatus>('ALL');

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearchQuery(q);
  }, [searchParams]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIngestionError(null);

    if (!/\.(csv|json|eml|txt)$/i.test(file.name)) {
      setIngestionError(`Unsupported file "${file.name}". Please upload .CSV, .JSON, or .EML.`);
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setIngestionError('File exceeds 5MB size limit.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => setIngestionError('Could not read file from disk.');
    reader.onload = () => {
      try {
        const parsed = parseUploadedEmailFile(file.name, String(reader.result || ''));
        const summary = ingestEmails(parsed);
        setLastResult(summary);
      } catch (err) {
        setIngestionError(err instanceof Error ? err.message : 'Failed to parse uploaded file.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  const handlePasteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIngestionError(null);

    const cleanEmail = senderEmail.trim();
    const cleanSubject = subject.trim();
    const cleanBody = body.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setIngestionError('Please enter a valid sender email address.');
      return;
    }
    if (!cleanSubject) {
      setIngestionError('Subject is required.');
      return;
    }
    if (cleanBody.length < 10) {
      setIngestionError('Email body must be at least 10 characters.');
      return;
    }

    const summary = ingestEmails([
      {
        senderName: senderName.trim() || cleanEmail.split('@')[0],
        senderEmail: cleanEmail,
        subject: cleanSubject,
        body: cleanBody,
        sourceType: 'Paste',
      },
    ]);
    setLastResult(summary);
    setSenderName('');
    setSenderEmail('');
    setSubject('');
    setBody('');
  };

  const fillFollowupSample = () => {
    setSenderName('Rohan Kulkarni');
    setSenderEmail('rohan.k@gmail.com');
    setSubject('Urgent 3rd follow-up #ORD-9921');
    setBody('Still waiting for my ₹2,499 refund on #ORD-9921! Please confirm immediately.');
    setIngestionError(null);
  };

  const handleLoadDemo = () => {
    setIngestionError(null);
    const summary = loadDemoData();
    setLastResult(summary);
  };

  const filteredTickets = orgTickets
    .filter((t) => {
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${t.id} ${t.subject} ${t.senderName} ${t.senderEmail} ${t.orderId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);

  const resetFilters = () => {
    setSearchQuery('');
    setPriorityFilter('ALL');
    setCategoryFilter('ALL');
    setStatusFilter('ALL');
    if (searchParams.has('q')) setSearchParams({});
  };

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    priorityFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Email Inbox &amp; Ingestion</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Import CSV, JSON, or EML batches or analyze an individual email.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLoadDemo}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          <Database className="h-3.5 w-3.5" />
          <span>Load Demo Emails</span>
        </button>
      </div>

      {/* Ingestion Card with Clean Tabs */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 pt-3">
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => {
                setActiveTab('import');
                setIngestionError(null);
              }}
              className={`inline-flex items-center gap-2 border-b-2 pb-3 text-sm font-medium transition ${
                activeTab === 'import'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Upload className="h-4 w-4" />
              <span>Import Emails (CSV / JSON / EML)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('paste');
                setIngestionError(null);
              }}
              className={`inline-flex items-center gap-2 border-b-2 pb-3 text-sm font-medium transition ${
                activeTab === 'paste'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <MailPlus className="h-4 w-4" />
              <span>Paste Single Email</span>
            </button>
          </div>
        </div>

        <div className="p-5">
          {ingestionError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{ingestionError}</span>
            </div>
          )}

          {lastResult && (
            <div className="mb-4 flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div className="text-xs text-emerald-950">
                  <span className="font-semibold">Ingestion complete:</span>{' '}
                  {lastResult.createdCount} new ticket(s) created, {lastResult.mergedCount}{' '}
                  follow-up(s) merged, {lastResult.duplicateCount} exact duplicate(s) blocked.
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/triage')}
                className="inline-flex items-center gap-1.5 self-start rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 sm:self-auto"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Review in AI Triage</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'import' ? (
            <div className="grid gap-4 md:grid-cols-12 items-center">
              <label className="md:col-span-8 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30">
                <Upload className="h-7 w-7 text-indigo-600" />
                <span className="mt-2 text-sm font-medium text-slate-900">
                  Choose a .CSV, .JSON, or .EML file to import
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  Max 5MB &bull; Automatic deduplication and follow-up thread merging
                </span>
                <input
                  type="file"
                  accept=".csv,.json,.eml,.txt"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              <div className="md:col-span-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <FileText className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Expected Columns / Fields</span>
                </div>
                <p>
                  <strong>CSV:</strong>{' '}
                  <code className="rounded bg-white px-1 py-0.5 text-[11px] border border-slate-200">
                    senderName, senderEmail, subject, body
                  </code>
                </p>
                <p>
                  <strong>JSON:</strong> Array of email objects with{' '}
                  <code className="rounded bg-white px-1 py-0.5 text-[11px] border border-slate-200">
                    senderEmail, subject, body
                  </code>
                </p>
                <p>
                  <strong>EML:</strong> Standard RFC-822 <code className="rounded bg-white px-1 py-0.5 text-[11px] border border-slate-200">From:</code> &amp;{' '}
                  <code className="rounded bg-white px-1 py-0.5 text-[11px] border border-slate-200">Subject:</code> headers
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handlePasteSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="paste-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Sender Name
                  </label>
                  <input
                    id="paste-name"
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="e.g., Rohan Kulkarni"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="paste-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Sender Email *
                  </label>
                  <input
                    id="paste-email"
                    type="email"
                    required
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="rohan@example.com"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="paste-subject" className="block text-xs font-medium text-slate-700 mb-1">
                  Subject *
                </label>
                <input
                  id="paste-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Payment deducted twice #ORD-9921"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="paste-body" className="block text-xs font-medium text-slate-700 mb-1">
                  Email Body *
                </label>
                <textarea
                  id="paste-body"
                  rows={4}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Paste the customer's email message here..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={fillFollowupSample}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Fill Follow-up Sample
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Analyze Email</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Filters & Email Queue */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ticket ID, customer, subject, or order #..."
              aria-label="Filter inbox emails"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | PriorityLevel)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | TicketCategory)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Categories</option>
              {TICKET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by processing status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | TicketStatus)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="New">New</option>
              <option value="In Progress">In Progress</option>
              <option value="Waiting for Customer">Waiting for Customer</option>
              <option value="Resolved">Resolved</option>
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Empty state vs Table */}
        {orgTickets.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Inbox className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">Your inbox is empty</h3>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              Import a CSV/JSON/EML file above, paste an email, or load the demo dataset to inspect
              live AI classification.
            </p>
            <button
              type="button"
              onClick={handleLoadDemo}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Load Demo Data</span>
            </button>
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">No tickets match your current filters.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Ticket</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTickets.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => openTicketDetail(t.id)}
                    className="cursor-pointer transition hover:bg-slate-50/80"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-indigo-600 whitespace-nowrap">
                      {t.id}
                      <div className="text-[10px] font-sans font-normal text-slate-400">
                        {t.sourceType}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{t.senderName}</div>
                      <div className="text-[11px] text-slate-500">{t.senderEmail}</div>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="truncate font-medium text-slate-900">{t.subject}</div>
                      <div className="truncate text-[11px] text-slate-500">
                        {t.orderId !== 'N/A' ? `Order #${t.orderId}` : 'No Order ID'}
                        {t.emails.length > 1 ? ` • ${t.emails.length} merged msgs` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <CategoryBadge category={t.category} confidence={t.confidence} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <SlaBadge ticket={t} nowMs={nowMs} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
