import React, { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { useMailMind } from '../../context/MailMindContext';
import { answerAssistantQuery } from '../../services/assistantService';

interface ChatItem {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  modeLabel?: string;
}

export const AssistantDrawer: React.FC = () => {
  const {
    assistantOpen,
    setAssistantOpen,
    orgTickets,
    incidents,
    mergedCount,
    duplicateCount,
  } = useMailMind();

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask me about Critical classifications, inbox summaries, overdue SLAs, duplicate suppression, or recurring incidents.',
      modeLabel: 'Local Rule-Based Analysis (Simulated AI)',
    },
  ]);

  if (!assistantOpen) return null;

  const submitQuery = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const reply = answerAssistantQuery(clean, orgTickets, incidents, {
      mergedCount,
      duplicateCount,
    });
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: clean },
      {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: reply.text,
        modeLabel: reply.modeLabel,
      },
    ]);
    setInput('');
  };

  const quickPrompts = [
    'Why are tickets Critical?',
    'Summarise the inbox',
    'Which tickets are overdue?',
    'Explain duplicate detection',
    'Find recurring issues',
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/25"
      role="dialog"
      aria-modal="true"
      aria-label="MailMind AI Assistant"
      onClick={() => setAssistantOpen(false)}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">MailMind Assistant</h2>
              <p className="text-[11px] text-slate-500">
                Inspects live queue &bull; Simulated local analysis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAssistantOpen(false)}
            aria-label="Close AI Assistant"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Prompts */}
        <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
          <div className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Sparkles className="h-3 w-3 text-indigo-600" />
            <span>Quick Insights</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => submitQuery(p)}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div className="thin-scroll flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                {m.text}
              </div>
              {m.modeLabel && (
                <span className="mt-1 px-1 text-[10px] text-slate-400">{m.modeLabel}</span>
              )}
            </div>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuery(input);
          }}
          className="border-t border-slate-200 p-3 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about tickets, SLAs, or incidents..."
            aria-label="Ask AI Assistant"
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send question"
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 p-2 text-white hover:bg-indigo-700"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
