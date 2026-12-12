import React, { useState } from 'react';
import { CheckCircle2, Download, RotateCcw, Trash2 } from 'lucide-react';
import { useMailMind } from '../context/MailMindContext';
import { CategoryBadge, PriorityBadge } from '../components/ui/Badges';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export const ResolvedPage: React.FC = () => {
  const {
    currentUser,
    completedHistory,
    reopenTicket,
    clearCompletedHistory,
    pushToast,
  } = useMailMind();

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const exportHistoryJson = () => {
    if (!completedHistory.length) {
      pushToast({ type: 'warning', title: 'No resolved tickets to export' });
      return;
    }
    const blob = new Blob([JSON.stringify(completedHistory, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mailmind-resolved-${currentUser?.orgId || 'workspace'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ type: 'success', title: 'Exported resolved archive (.JSON)' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Resolved Tickets Archive
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Completed conversations, sent responses, and resolution records saved locally.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportHistoryJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
          {completedHistory.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Archive</span>
            </button>
          )}
        </div>
      </div>

      {completedHistory.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-2xs">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-slate-900">No resolved tickets yet</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            Tickets marked as Resolved via Send &amp; Resolve or moved to the Resolved column on the
            Action Board appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {completedHistory.map((item) => (
            <div
              key={`${item.ticketId}-${item.completedAt}`}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-indigo-600">
                    {item.ticketId}
                  </span>
                  <PriorityBadge priority={item.priority} />
                  <CategoryBadge category={item.category} />
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    Resolved
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(item.completedAt).toLocaleString()}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">{item.subject}</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  From <strong>{item.senderName}</strong> ({item.senderEmail}) &bull; Order:{' '}
                  {item.orderId} &bull; Resolved by: {item.resolvedBy}
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <div className="font-semibold text-slate-900 mb-1">Latest Customer Message</div>
                  <p className="line-clamp-3">
                    {item.emails[item.emails.length - 1]?.body || 'No message body'}
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-slate-700">
                  <div className="font-semibold text-emerald-900 mb-1">Sent Reply</div>
                  <p className="whitespace-pre-line line-clamp-3">
                    {item.sentReply || 'No reply text recorded.'}
                  </p>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => reopenTicket(item.ticketId)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reopen to Queue</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear resolved ticket archive?"
        description="This permanently removes all resolved history records stored for this workspace in your browser."
        confirmLabel="Clear Archive"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearCompletedHistory();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
};
