import React, { useEffect, useState } from 'react';
import {
  Activity,
  Clock,
  Mail,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useMailMind } from '../../context/MailMindContext';
import { CategoryBadge, PriorityBadge, SlaBadge, StatusBadge } from '../ui/Badges';
import { BOARD_COLUMNS } from '../../services/mailMindEngine';
import { ROLE_PERMISSIONS } from '../../services/authService';
import { PriorityLevel, TicketStatus } from '../../types/mailmind';

export const TicketDetailDrawer: React.FC = () => {
  const {
    currentUser,
    orgUsers,
    orgTickets,
    detailTicketId,
    closeTicketDetail,
    nowMs,
    assignTicket,
    updateTicketPriority,
    updateTicketStatus,
    saveTicketReply,
  } = useMailMind();

  const ticket = orgTickets.find((t) => t.id === detailTicketId) || null;
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (ticket) setDraft(ticket.draftReply);
  }, [ticket?.id, ticket?.draftReply]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && detailTicketId) {
        closeTicketDetail();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailTicketId, closeTicketDetail]);

  if (!ticket) return null;

  const canAssign = currentUser ? ROLE_PERMISSIONS[currentUser.role].canAssignTickets : false;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-detail-title"
      onClick={closeTicketDetail}
    >
      <div
        className="thin-scroll h-full w-full max-w-2xl overflow-y-auto bg-white shadow-2xl border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Top Action Bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-indigo-600">{ticket.id}</span>
            <PriorityBadge priority={ticket.priority} />
            <StatusBadge status={ticket.status} />
            <SlaBadge ticket={ticket} nowMs={nowMs} />
          </div>
          <button
            type="button"
            onClick={closeTicketDetail}
            aria-label="Close ticket details"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 p-6 space-y-6">
          {/* Title & Quick Controls */}
          <div>
            <h2 id="ticket-detail-title" className="text-lg font-semibold text-slate-900">
              {ticket.subject}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5" />
                <strong className="text-slate-800">{ticket.senderName}</strong> ({ticket.senderEmail})
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Deadline: {new Date(ticket.slaDeadline).toLocaleString()}
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Status
                </label>
                <select
                  aria-label="Ticket status"
                  value={ticket.status}
                  onChange={(e) => updateTicketStatus(ticket.id, e.target.value as TicketStatus)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                >
                  {BOARD_COLUMNS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Priority
                </label>
                <select
                  aria-label="Ticket priority"
                  value={ticket.priority}
                  onChange={(e) =>
                    updateTicketPriority(ticket.id, e.target.value as PriorityLevel)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Assignee {!canAssign && '(Admin/Manager)'}
                </label>
                <select
                  aria-label="Assigned agent"
                  disabled={!canAssign}
                  value={ticket.assignedTo}
                  onChange={(e) => assignTicket(ticket.id, e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="Unassigned">Unassigned</option>
                  {orgUsers.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* AI Analysis & Suggested Resolution */}
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                AI Analysis &amp; Suggested Resolution
              </span>
              <div className="flex items-center gap-2">
                <CategoryBadge category={ticket.category} confidence={ticket.confidence} />
                <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 border border-slate-200">
                  Sentiment: {ticket.sentiment}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              <strong>Why {ticket.priority}:</strong> {ticket.reasonSummary}
            </p>
            <p className="text-xs text-indigo-900 leading-relaxed">
              <strong>Suggested Resolution:</strong> {ticket.suggestedAction}
            </p>
            <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-slate-600">
              <span>Order ID: <strong>{ticket.orderId}</strong></span>
              <span>Amount: <strong>{ticket.amount}</strong></span>
              <span>Signals: {ticket.explainability}</span>
            </div>
          </div>

          {/* Conversation History */}
          <div>
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              <Mail className="h-3.5 w-3.5" />
              Conversation History ({ticket.emails.length})
            </h3>
            <div className="space-y-2.5">
              {ticket.emails.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-slate-900">
                      {m.senderName}{' '}
                      <span className="font-normal text-slate-500">({m.senderEmail})</span>
                    </span>
                    <span className="text-slate-400">
                      {new Date(m.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-line">{m.body}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Editable Reply Draft */}
          <div>
            <label
              htmlFor="drawer-reply-draft"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2"
            >
              Editable Reply Draft
            </label>
            <textarea
              id="drawer-reply-draft"
              rows={5}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => saveTicketReply(ticket.id, draft, false)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = saveTicketReply(ticket.id, draft, true);
                  if (ok) closeTicketDetail();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send &amp; Resolve</span>
              </button>
            </div>
          </div>

          {/* Activity Timeline */}
          <div>
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              <Activity className="h-3.5 w-3.5" />
              Activity Timeline
            </h3>
            <div className="space-y-2">
              {ticket.activity.map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{act.by}</span>{' '}
                    <span className="text-slate-400">({act.role})</span> &mdash;{' '}
                    <span className="text-slate-700">{act.action}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(act.at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
