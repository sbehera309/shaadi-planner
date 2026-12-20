'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useWedding } from '@/lib/store';
import { buildDeadlineRadarItems } from '@/lib/newFeaturesUtils';
import {
  AlertTriangle,
  CalendarClock,
  CheckSquare,
  ChevronRight,
  DollarSign,
  FileCheck2,
  Radar,
} from 'lucide-react';

export function DeadlineRadarWidget() {
  const { wedding, vendors, budgetItems, events, isReadOnly } = useWedding();
  const [filter, setFilter] = useState<'all' | 'payment' | 'contract' | 'checklist'>('all');

  const allItems = useMemo(
    () =>
      buildDeadlineRadarItems({
        weddingDate: wedding?.startDate,
        vendors,
        budgetItems,
        events,
        isReadOnly,
      }),
    [wedding?.startDate, vendors, budgetItems, events, isReadOnly]
  );

  const visibleItems = useMemo(() => {
    const filtered = filter === 'all' ? allItems : allItems.filter((i) => i.source === filter);
    return filtered.slice(0, 6);
  }, [allItems, filter]);

  const urgentCount = allItems.filter((i) => i.urgency === 'overdue' || i.urgency === 'urgent').length;

  if (allItems.length === 0) return null;

  return (
    <section className="rounded-3xl bg-white border border-stone-200 p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
            <Radar className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold font-serif text-stone-900">
                Master Contract &amp; Deadline Radar
              </h2>
              {urgentCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                  {urgentCount} Urgent
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500">
              {isReadOnly
                ? 'Upcoming vendor cutoffs & ceremony checklists sorted by urgency'
                : 'Unified countdown of contract cutoffs (120d / 60d / 30d), payment milestones, and ceremony checklists'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'all', label: `All (${allItems.length})` },
              ...(!isReadOnly ? [{ id: 'payment', label: 'Payments' }] : []),
              { id: 'contract', label: 'Contract Cutoffs' },
              { id: 'checklist', label: 'Checklists' },
            ] as { id: 'all' | 'payment' | 'contract' | 'checklist'; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                filter === tab.id
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleItems.map((item) => {
          const badgeStyle =
            item.urgency === 'overdue'
              ? 'bg-rose-100 text-rose-800 border-rose-200'
              : item.urgency === 'urgent'
              ? 'bg-amber-100 text-amber-900 border-amber-200'
              : item.urgency === 'upcoming'
              ? 'bg-sky-50 text-sky-800 border-sky-200'
              : 'bg-stone-100 text-stone-700 border-stone-200';

          const SourceIcon =
            item.source === 'payment'
              ? DollarSign
              : item.source === 'contract'
              ? FileCheck2
              : CheckSquare;

          return (
            <Link
              key={item.id}
              href={item.href}
              className="group rounded-2xl border border-stone-200 hover:border-amber-400 bg-stone-50/50 hover:bg-amber-50/30 p-3.5 flex items-center justify-between gap-3 transition-all"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-white border border-stone-200 text-stone-700 shrink-0 mt-0.5">
                  <SourceIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-xs text-stone-900 truncate group-hover:text-rose-800">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-stone-500 truncate mt-0.5">{item.subtitle}</div>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyle}`}
                    >
                      {item.urgency === 'overdue' ? (
                        <AlertTriangle className="w-3 h-3" />
                      ) : (
                        <CalendarClock className="w-3 h-3" />
                      )}
                      {item.daysUntil < 0
                        ? `${Math.abs(item.daysUntil)}d overdue`
                        : item.daysUntil === 0
                        ? 'Due today'
                        : `In ${item.daysUntil}d (${item.dueDate})`}
                    </span>
                    {!isReadOnly && typeof item.amount === 'number' && item.amount > 0 && (
                      <span className="text-[11px] font-bold text-stone-800">
                        ${item.amount.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-rose-700 shrink-0" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
