import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Columns3, Database, Search, User } from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { PriorityBadge, SlaBadge } from '../components/ui/Badges';
import { BOARD_COLUMNS, PRIORITY_RANK } from '../services/mailMindEngine';
import { PriorityLevel, TicketStatus } from '../types/mailmind';

export const ActionBoardPage: React.FC = () => {
  const {
    orgTickets,
    nowMs,
    loadDemoData,
    updateTicketStatus,
    openTicketDetail,
  } = useMailMind();

  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PriorityLevel>('ALL');
  const [dragOverCol, setDragOverCol] = useState<TicketStatus | null>(null);

  if (orgTickets.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-2xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Columns3 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">Your Action Board is empty</h2>
        <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
          Import emails or load demo data to track tickets across New, In Progress, Waiting for
          Customer, and Resolved columns.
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
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Import Emails
          </button>
        </div>
      </div>
    );
  }

  const filtered = orgTickets
    .filter((t) => {
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!`${t.id} ${t.subject} ${t.senderName} ${t.assignedTo}`.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);

  const handleDrop = (e: React.DragEvent, col: TicketStatus) => {
    e.preventDefault();
    setDragOverCol(null);
    const ticketId = e.dataTransfer.getData('text/plain');
    if (ticketId) {
      updateTicketStatus(ticketId, col);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Board Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search board by ticket, customer, or agent..."
            aria-label="Filter action board"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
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
          <span className="text-xs text-slate-500">Drag cards or use status menu</span>
        </div>
      </div>

      {/* 4-Column Kanban Board */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 items-start">
        {BOARD_COLUMNS.map((col) => {
          const columnTickets = filtered.filter((t) => t.status === col);
          const isDragOver = dragOverCol === col;

          return (
            <div
              key={col}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(col);
              }}
              onDragLeave={() => setDragOverCol(null)}
              onDrop={(e) => handleDrop(e, col)}
              className={`rounded-xl border p-3 transition-colors min-h-[380px] ${
                isDragOver
                  ? 'border-indigo-400 bg-indigo-50/40'
                  : 'border-slate-200 bg-slate-100/70'
              }`}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  {col}
                </h3>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 border border-slate-200">
                  {columnTickets.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {columnTickets.length ? (
                  columnTickets.map((ticket) => {
                    const isCritical = ticket.priority === 'Critical' && ticket.status !== 'Resolved';
                    return (
                      <div
                        key={ticket.id}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('text/plain', ticket.id)}
                        onClick={() => openTicketDetail(ticket.id)}
                        className={`cursor-pointer rounded-xl border bg-white p-3.5 shadow-2xs transition hover:border-indigo-300 hover:shadow-xs ${
                          isCritical
                            ? 'border-slate-200 border-l-3 border-l-red-500'
                            : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-indigo-600">
                            {ticket.id}
                          </span>
                          <PriorityBadge priority={ticket.priority} />
                        </div>

                        <div className="mt-2 text-xs font-semibold text-slate-900 line-clamp-2">
                          {ticket.subject}
                        </div>

                        <div className="mt-1.5 text-[11px] text-slate-500 truncate">
                          {ticket.senderName}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                          <SlaBadge ticket={ticket} nowMs={nowMs} compact />
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 truncate max-w-[110px]">
                            <User className="h-3 w-3 shrink-0" />
                            <span className="truncate">{ticket.assignedTo}</span>
                          </span>
                        </div>

                        {/* Accessible non-drag status control */}
                        <div
                          className="mt-2.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`Change status for ${ticket.id}`}
                            value={ticket.status}
                            onChange={(e) =>
                              updateTicketStatus(ticket.id, e.target.value as TicketStatus)
                            }
                            className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-white"
                          >
                            {BOARD_COLUMNS.map((opt) => (
                              <option key={opt} value={opt}>
                                Move to: {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-white/50 p-6 text-center text-xs text-slate-400">
                    No tickets in {col}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
