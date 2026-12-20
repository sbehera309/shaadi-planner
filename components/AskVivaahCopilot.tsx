'use client';

import React, { useMemo, useState } from 'react';
import { useWedding } from '@/lib/store';
import {
  buildDeadlineRadarItems,
  VivaahCopilotContext,
} from '@/lib/newFeaturesUtils';
import { Sparkles, X, Send, Loader2, Bot } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export function AskVivaahCopilot() {
  const { wedding, events, guests, vendors, budgetItems, isReadOnly } = useWedding();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Namaste! I’m **Vivaah Copilot**. Ask me about your wedding deadlines, guest what-ifs, hotel room block negotiation emails, or Baraat & Reception day-of checklists!',
    },
  ]);

  const contextPayload: VivaahCopilotContext = useMemo(() => {
    const coupleName =
      wedding?.brideName && wedding?.groomName
        ? `${wedding.brideName} & ${wedding.groomName}`
        : 'Our Wedding';

    const attendingHeadcount = guests.reduce((acc, g) => {
      const isAttending = Object.values(g.eventRsvps || {}).some((s) => s === 'attending');
      return acc + (isAttending ? g.adultsCount + g.kidsCount : 0);
    }, 0);

    const pendingRsvpCount = guests.filter((g) => {
      const vals = Object.values(g.eventRsvps || {});
      return vals.length === 0 || vals.some((s) => s === 'invited');
    }).length;

    const deadlines = buildDeadlineRadarItems({
      weddingDate: wedding?.startDate,
      vendors,
      budgetItems,
      events,
      isReadOnly,
    })
      .slice(0, 6)
      .map((d) => ({ title: d.title, dueDate: d.dueDate, daysUntil: d.daysUntil }));

    return {
      coupleName,
      weddingDate: wedding?.startDate || '',
      city: wedding?.city || '',
      isReadOnly,
      ...(isReadOnly
        ? {}
        : {
            totalBudget: wedding?.targetBudget || 0,
            totalCommitted: budgetItems.reduce((s, b) => s + b.actualCost, 0),
            totalPaid: budgetItems.reduce((s, b) => s + b.paidAmount, 0),
          }),
      guestCount: guests.length,
      attendingHeadcount,
      pendingRsvpCount,
      eventTitles: events.map((e) => e.name),
      confirmedVendors: vendors
        .filter((v) => v.status === 'confirmed' || v.status === 'completed')
        .map((v) => ({ name: v.name, category: v.category })),
      upcomingDeadlines: deadlines,
    };
  }, [wedding, events, guests, vendors, budgetItems, isReadOnly]);

  const quickPrompts = isReadOnly
    ? [
        'What are our most urgent upcoming deadlines?',
        'Draft a hotel room block outreach email',
        'Give me a Baraat & Reception day-of checklist',
      ]
    : [
        'What if we add 25 more guests to our budget?',
        'What are our most urgent upcoming deadlines?',
        'Draft a hotel room block outreach email asking for a free shuttle',
        'Give me a Baraat & Reception day-of checklist',
      ];

  const sendQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || isLoading) return;
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: q }]);
    setInput('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/ask-vivaah', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, context: contextPayload }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply || data.error || 'Sorry, I could not generate a response right now.',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: 'Network error contacting Vivaah Copilot. Please try again.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open Ask Vivaah AI Copilot"
          className="fixed bottom-20 lg:bottom-6 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-rose-800 via-rose-700 to-amber-600 text-white font-bold text-xs shadow-xl shadow-rose-900/30 hover:opacity-95 transition-all cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-amber-200" />
          <span>Ask Vivaah AI</span>
        </button>
      )}

      {/* Slide-Over Chat Drawer */}
      {isOpen && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 w-[92vw] max-w-md h-[540px] max-h-[78vh] rounded-3xl bg-white border border-stone-200 shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-rose-950 via-stone-900 to-amber-950 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-bold font-serif">Ask Vivaah Copilot</div>
                <div className="text-[10px] text-amber-200/80">
                  {isReadOnly
                    ? 'View-Only Mode (Financials Private)'
                    : 'Connected to your live wedding plan'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-lg text-stone-300 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close Ask Vivaah Copilot"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF8F5]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-rose-700 text-white rounded-br-sm'
                      : 'bg-white border border-stone-200 text-stone-800 rounded-bl-sm shadow-2xs'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-3.5 py-2.5 bg-white border border-stone-200 text-xs text-stone-500 inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-700" />
                  Thinking...
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 bg-white border-t border-stone-100 flex gap-1.5 overflow-x-auto">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendQuestion(prompt)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-medium text-amber-950 cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="p-3 bg-white border-t border-stone-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about deadlines, guests, emails..."
              className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-rose-600"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="p-2 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-40 text-white cursor-pointer"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
