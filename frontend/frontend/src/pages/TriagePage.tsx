import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  CheckCircle2,
  Database,
  ExternalLink,
  Mail,
  Search,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { CategoryBadge, PriorityBadge, SlaBadge, StatusBadge } from '../components/ui/Badges';
import { BOARD_COLUMNS, PRIORITY_RANK, TICKET_CATEGORIES } from '../services/mailMindEngine';
import { ROLE_PERMISSIONS } from '../services/authService';
import { PriorityLevel, TicketCategory, TicketStatus } from '../types/mailmind';

export const TriagePage: React.FC = () => {
  const {
    currentUser,
    orgUsers,
    orgTickets,
    nowMs,
    loadDemoData,
    saveTicketReply,
    assignTicket,
    updateTicketStatus,
    openTicketDetail,
    markTriageReviewed,
  } = useMailMind();

  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PriorityLevel>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | TicketCategory>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');

  const filtered = useMemo(() => {
    return orgTickets
      .filter((t) => {
        if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
        if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          if (
            !`${t.id} ${t.subject} ${t.senderName} ${t.orderId}`.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
  }, [orgTickets, priorityFilter, categoryFilter, search]);

  const selectedTicket = useMemo(() => {
    if (!filtered.length) return null;
    return filtered.find((t) => t.id === selectedId) || filtered[0];
  }, [filtered, selectedId]);

  useEffect(() => {
    if (orgTickets.length > 0) {
      markTriageReviewed();
    }
  }, [orgTickets.length, markTriageReviewed]);

  useEffect(() => {
    if (selectedTicket) {
      setDraftText(selectedTicket.draftReply);
    }
  }, [selectedTicket?.id, selectedTicket?.draftReply]);

  if (orgTickets.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-2xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Sparkles className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">No emails to triage yet</h2>
        <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
          Import customer emails from the Inbox or load our demo dataset to inspect AI
          classifications, urgency reasoning, and reply drafts.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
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
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <span>Go to Inbox</span>
          </button>
        </div>
      </div>
    );
  }

  const canAssign = currentUser ? ROLE_PERMISSIONS[currentUser.role].canAssignTickets : false;

  return (
    <div className="space-y-4">
      {/* Compact Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tickets by ID, customer, or subject..."
            aria-label="Filter triage queue"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'ALL' | PriorityLevel)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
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
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="ALL">All Categories</option>
            {TICKET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-500 pl-1">
            {filtered.length} ticket{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Split-Screen Ticket Inspector (Inspired by Reference Image 2) */}
      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* LEFT PANEL: Ticket List */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 flex items-center justify-between bg-slate-50/60">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Classified Queue
            </span>
            <span className="text-xs text-slate-400">Sorted by urgency</span>
          </div>
          <div className="thin-scroll divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
            {filtered.length ? (
              filtered.map((ticket) => {
                const isSelected = selectedTicket?.id === ticket.id;
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => setSelectedId(ticket.id)}
                    className={`w-full px-4 py-3.5 text-left transition ${
                      isSelected
                        ? 'bg-indigo-50/70 border-l-3 border-l-indigo-600'
                        : 'hover:bg-slate-50 border-l-3 border-l-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {ticket.senderName}
                      </span>
                      <PriorityBadge priority={ticket.priority} />
                    </div>
                    <div className="mt-1 text-xs font-medium text-slate-800 line-clamp-1">
                      {ticket.subject}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-medium text-indigo-600">
                          {ticket.id}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                          {ticket.category}
                        </span>
                      </div>
                      <SlaBadge ticket={ticket} nowMs={nowMs} compact />
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-8 text-center text-xs text-slate-500">
                No tickets match the current filters.
              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: Thread, AI Classification Reasoning & Reply Composer */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white shadow-2xs">
          {selectedTicket ? (
            <div className="divide-y divide-slate-100">
              {/* Ticket Inspector Header */}
              <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-indigo-600">
                      {selectedTicket.id}
                    </span>
                    <PriorityBadge priority={selectedTicket.priority} />
                    <StatusBadge status={selectedTicket.status} />
                    <SlaBadge ticket={selectedTicket} nowMs={nowMs} />
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-slate-900">
                    {selectedTicket.subject}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5" />
                      {selectedTicket.senderName} ({selectedTicket.senderEmail})
                    </span>
                    {selectedTicket.incidentId && (
                      <button
                        type="button"
                        onClick={() => navigate('/incidents')}
                        className="inline-flex items-center gap-1 rounded bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
                      >
                        <AlertOctagon className="h-3 w-3" />
                        Linked to {selectedTicket.incidentId}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label="Ticket status"
                    value={selectedTicket.status}
                    onChange={(e) =>
                      updateTicketStatus(selectedTicket.id, e.target.value as TicketStatus)
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    {BOARD_COLUMNS.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>

                  {canAssign && (
                    <select
                      aria-label="Assign ticket to agent"
                      value={selectedTicket.assignedTo}
                      onChange={(e) => assignTicket(selectedTicket.id, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                    >
                      <option value="Unassigned">Unassigned</option>
                      {orgUsers.map((u) => (
                        <option key={u.id} value={u.name}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => openTicketDetail(selectedTicket.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Full Details</span>
                  </button>
                </div>
              </div>

              {/* Structured AI Reasoning & Extracted Details */}
              <div className="p-5 bg-slate-50/50 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>AI Triage Analysis</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryBadge
                      category={selectedTicket.category}
                      confidence={selectedTicket.confidence}
                    />
                    <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600">
                      Sentiment: <strong>{selectedTicket.sentiment}</strong>
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Why Priority is {selectedTicket.priority.toUpperCase()}
                    </div>
                    <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                      {selectedTicket.reasonSummary}
                    </p>
                  </div>

                  <div className="border-t border-slate-100 pt-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Suggested Next Action
                    </div>
                    <p className="mt-1 text-sm font-medium text-indigo-700">
                      {selectedTicket.suggestedAction}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <div>
                      <span className="text-slate-400">Order / Account ID:</span>{' '}
                      <strong className="text-slate-900">{selectedTicket.orderId}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Amount:</span>{' '}
                      <strong className="text-slate-900">{selectedTicket.amount}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Signals:</span>{' '}
                      <span className="text-slate-700">{selectedTicket.explainability}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Customer Email Thread */}
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <Mail className="h-3.5 w-3.5" />
                    Email Thread ({selectedTicket.emails.length})
                  </h4>
                  <span className="text-xs text-slate-400">
                    Assigned to {selectedTicket.assignedTo}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {selectedTicket.emails.map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                        <div className="font-semibold text-slate-900">
                          {msg.senderName}{' '}
                          <span className="font-normal text-slate-500">&lt;{msg.senderEmail}&gt;</span>
                          {msg.isFollowUp && (
                            <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 border border-amber-200">
                              Merged Follow-up
                            </span>
                          )}
                        </div>
                        <span className="text-slate-400">
                          {new Date(msg.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                        {msg.body}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Editable Reply Draft */}
              <div className="p-5 bg-slate-50/40">
                <label
                  htmlFor="triage-reply-draft"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2"
                >
                  Editable AI Reply Draft
                </label>
                <textarea
                  id="triage-reply-draft"
                  rows={5}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
                />
                <div className="mt-3 flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => saveTicketReply(selectedTicket.id, draftText, false)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => saveTicketReply(selectedTicket.id, draftText, true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    {selectedTicket.status === 'Resolved' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Send &amp; Resolve</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-sm text-slate-500">
              Select a ticket from the left queue to inspect its AI analysis.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
