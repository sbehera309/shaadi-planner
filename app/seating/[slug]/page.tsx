'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useWedding } from '@/lib/store';
import { Search, Sparkles, MapPin, Users, Armchair } from 'lucide-react';

interface PublicTable {
  id: string;
  label: string;
  zone: 'left' | 'right' | 'back';
  guestNames: string[];
}

interface PublicSeatingDoc {
  coupleTitle: string;
  weddingDate?: string;
  city?: string;
  tables: PublicTable[];
}

const ZONE_LABELS: Record<'left' | 'right' | 'back', string> = {
  left: 'Left Side of Dance Floor',
  right: 'Right Side of Dance Floor',
  back: 'Back / Center of Ballroom',
};

export default function PublicSeatingLookupPage({
  params,
}: {
  params: { slug: string };
}) {
  const { wedding, guests, seatingPlan } = useWedding();
  const [cloudData, setCloudData] = useState<PublicSeatingDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (db && params.slug) {
          const snap = await getDoc(doc(db, 'public_seating', params.slug));
          if (active && snap.exists()) {
            setCloudData(snap.data() as PublicSeatingDoc);
          }
        }
      } catch {
        // Fallback to local store when previewing on couple's own device
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [params.slug]);

  const seatingData: PublicSeatingDoc | null = useMemo(() => {
    if (cloudData && cloudData.tables?.length > 0) return cloudData;
    if (wedding && seatingPlan?.tables?.length) {
      const nameById: Record<string, string> = {};
      guests.forEach((g) => {
        nameById[g.id] = g.name;
      });
      return {
        coupleTitle:
          wedding.brideName && wedding.groomName
            ? `${wedding.brideName} & ${wedding.groomName}`
            : 'Our Reception',
        weddingDate: wedding.startDate,
        city: wedding.city,
        tables: seatingPlan.tables.map((t) => ({
          id: t.id,
          label: t.label,
          zone: t.zone,
          guestNames: (t.assignedGuestIds || []).map((id) => nameById[id]).filter(Boolean),
        })),
      };
    }
    return null;
  }, [cloudData, wedding, guests, seatingPlan]);

  const matches = useMemo(() => {
    if (!seatingData) return [];
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: { guestName: string; table: PublicTable }[] = [];
    for (const table of seatingData.tables) {
      for (const name of table.guestNames) {
        if (name.toLowerCase().includes(q)) {
          results.push({ guestName: name, table });
        }
      }
    }
    return results;
  }, [seatingData, query]);

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-stone-900 px-4 py-10 flex flex-col items-center">
      <div className="w-full max-w-lg space-y-6">
        {/* Header */}
        <div className="rounded-3xl bg-gradient-to-br from-rose-950 via-stone-900 to-amber-950 text-white p-7 text-center shadow-xl border border-amber-500/30">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-200 text-[11px] font-semibold uppercase tracking-widest mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            Reception Seating Finder
          </div>
          <h1 className="text-3xl font-serif font-bold text-amber-100">
            {seatingData?.coupleTitle || 'Welcome to Our Reception'}
          </h1>
          {(seatingData?.weddingDate || seatingData?.city) && (
            <p className="text-xs text-stone-300 mt-1.5">
              {[seatingData.weddingDate, seatingData.city].filter(Boolean).join(' • ')}
            </p>
          )}
        </div>

        {/* Search Input */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm space-y-3">
          <label className="block text-xs font-semibold text-stone-600 uppercase tracking-wider">
            Find Your Table
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type your first or last name..."
              autoFocus
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-stone-300 text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-600"
            />
          </div>
          <p className="text-[11px] text-stone-400">
            Enter your name to see your assigned Reception table and ballroom zone.
          </p>
        </div>

        {/* Results */}
        {loading ? (
          <div className="text-center py-8 text-xs text-stone-500">Loading seating chart...</div>
        ) : !seatingData ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
            The seating chart for this wedding has not been published yet. Please check with the welcome desk!
          </div>
        ) : query.trim().length > 0 ? (
          matches.length > 0 ? (
            <div className="space-y-3">
              {matches.map(({ guestName, table }) => (
                <div
                  key={`${table.id}_${guestName}`}
                  className="rounded-2xl bg-white border-2 border-amber-300 p-5 shadow-md space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-stone-500">Welcome,</p>
                      <h2 className="text-xl font-bold text-stone-900">{guestName}</h2>
                    </div>
                    <div className="rounded-xl bg-rose-700 text-white px-4 py-2 text-center shadow-sm">
                      <div className="text-[10px] uppercase tracking-wider opacity-85">Assigned</div>
                      <div className="text-lg font-bold leading-tight">{table.label}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    <MapPin className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>{ZONE_LABELS[table.zone] || 'Main Ballroom'}</span>
                  </div>
                  {table.guestNames.length > 1 && (
                    <div className="pt-2 border-t border-stone-100">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500 mb-1.5">
                        <Users className="w-3.5 h-3.5" />
                        Seated at {table.label}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {table.guestNames.map((n, i) => (
                          <span
                            key={i}
                            className={`px-2 py-0.5 rounded-full text-xs ${
                              n === guestName
                                ? 'bg-rose-100 text-rose-900 font-semibold'
                                : 'bg-stone-100 text-stone-700'
                            }`}
                          >
                            {n}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-stone-200 p-6 text-center text-sm text-stone-500">
              No exact match for <strong>&ldquo;{query}&rdquo;</strong>. Try searching by just your last name or ask the reception host desk!
            </div>
          )
        ) : (
          <div className="rounded-2xl bg-white/80 border border-stone-200 p-5 text-center space-y-1.5">
            <Armchair className="w-6 h-6 text-amber-700 mx-auto" />
            <p className="text-xs font-semibold text-stone-700">
              {seatingData.tables.length} tables ready in the ballroom
            </p>
            <p className="text-[11px] text-stone-500">
              Start typing your name above to find your seat immediately.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
