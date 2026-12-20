'use client';

import React, { useMemo, useState } from 'react';
import { useWedding } from '@/lib/store';
import { Modal } from '@/components/Modal';
import { buildWhatsAppUrl, renderWhatsAppTemplate } from '@/lib/newFeaturesUtils';
import { Check, Copy, ExternalLink, MessageCircle, Users } from 'lucide-react';

interface WhatsAppBroadcastModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type SegmentFilter = 'pending' | 'tier_a' | 'hotel_pickup' | 'attending' | 'all';

const PRESET_TEMPLATES: { id: string; label: string; body: string }[] = [
  {
    id: 'rsvp_chaser',
    label: 'RSVP Chaser',
    body: 'Hi {guestName}! We are so excited to celebrate {coupleName}\'s wedding ({weddingDate}) with you! Could you please confirm your RSVP & dietary preferences here so we can finalize headcounts? {rsvpUrl} Thank you so much!',
  },
  {
    id: 'hotel_cutoff',
    label: 'Hotel Room Block Reminder',
    body: 'Hi {guestName}! Friendly reminder that our discounted wedding hotel room block for {coupleName}\'s celebration in {venueCity} closes soon. Please book your room ASAP or reply here if you need the booking link!',
  },
  {
    id: 'dayof_update',
    label: 'Baraat & Parking Update',
    body: 'Hi {guestName}! Countdown is ON for {coupleName}\'s wedding ({weddingDate})! Quick day-of reminder: please arrive 20 mins before the Baraat for parking & refreshments. See you on the dance floor!',
  },
];

export function WhatsAppBroadcastModal({ isOpen, onClose }: WhatsAppBroadcastModalProps) {
  const { wedding, guests } = useWedding();
  const [segment, setSegment] = useState<SegmentFilter>('pending');
  const [template, setTemplate] = useState<string>(PRESET_TEMPLATES[0].body);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const rsvpUrl = useMemo(() => {
    if (typeof window === 'undefined' || !wedding?.slug) return '';
    return `${window.location.origin}/invite/${wedding.slug}`;
  }, [wedding?.slug]);

  const matchingGuests = useMemo(() => {
    return guests.filter((g) => {
      const statuses = Object.values(g.eventRsvps || {});
      if (segment === 'pending') {
        return statuses.length === 0 || statuses.some((s) => s === 'invited');
      }
      if (segment === 'tier_a') return g.tier === 'A';
      if (segment === 'hotel_pickup') return Boolean(g.needsPickup || g.hotelAssigned);
      if (segment === 'attending') return statuses.some((s) => s === 'attending');
      return true;
    });
  }, [guests, segment]);

  const handleCopy = (id: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="WhatsApp RSVP Chaser & Broadcast Helper"
    >
      <div className="space-y-4">
        {/* Segment Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'pending', label: 'Pending RSVPs' },
              { id: 'tier_a', label: 'Tier A Priority' },
              { id: 'hotel_pickup', label: 'Hotel / Shuttle Needed' },
              { id: 'attending', label: 'Confirmed Attending' },
              { id: 'all', label: 'All Guests' },
            ] as { id: SegmentFilter; label: string }[]
          ).map((seg) => (
            <button
              key={seg.id}
              type="button"
              onClick={() => setSegment(seg.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                segment === seg.id
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
              }`}
            >
              {seg.label}
            </button>
          ))}
        </div>

        {/* Preset Templates */}
        <div className="space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-xs font-semibold text-stone-700">Message Template</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {PRESET_TEMPLATES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setTemplate(p.body)}
                  className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-[11px] font-semibold text-stone-700 cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={3}
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            className="w-full rounded-xl border border-stone-300 p-3 text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <p className="text-[11px] text-stone-500">
            Tokens auto-filled per guest: <code>{'{guestName}'}</code>, <code>{'{coupleName}'}</code>,{' '}
            <code>{'{weddingDate}'}</code>, <code>{'{venueCity}'}</code>, <code>{'{rsvpUrl}'}</code>
          </p>
        </div>

        {/* Guest Launch List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-stone-600">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Users className="w-4 h-4 text-emerald-700" />
              {matchingGuests.length} matching guest{matchingGuests.length === 1 ? '' : 's'}
            </span>
            <span className="text-[11px] text-stone-400">
              1-click opens WhatsApp Web / App pre-filled
            </span>
          </div>

          <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
            {matchingGuests.length === 0 ? (
              <div className="text-center py-8 rounded-xl border border-dashed border-stone-300 text-xs text-stone-500">
                No guests match this filter right now.
              </div>
            ) : (
              matchingGuests.map((guest) => {
                const rendered = renderWhatsAppTemplate(template, guest, wedding, rsvpUrl);
                const waUrl = buildWhatsAppUrl(guest.phone, rendered);
                return (
                  <div
                    key={guest.id}
                    className="rounded-xl border border-stone-200 bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-stone-900">{guest.name}</span>
                        <span className="text-[11px] text-stone-500">
                          {guest.phone || 'No phone saved'}
                        </span>
                        {guest.tier && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                            Tier {guest.tier}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-500 line-clamp-1 mt-0.5">{rendered}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(guest.id, rendered)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer"
                      >
                        {copiedId === guest.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                        <ExternalLink className="w-3 h-3 opacity-80" />
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
