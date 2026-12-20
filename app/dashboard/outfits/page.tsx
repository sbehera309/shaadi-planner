'use client';

import React, { useState, useMemo } from 'react';
import { useWedding } from '@/lib/store';
import { OutfitStatus, OutfitTrousseauItem } from '@/lib/types';
import {
  Shirt,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Sparkles,
  Package,
  Gem,
} from 'lucide-react';

const WEARERS: OutfitTrousseauItem['wearer'][] = [
  'Bride',
  'Groom',
  'Bride Parents',
  'Groom Parents',
  'Bridal Party',
];

const STATUS_META: Record<OutfitStatus, { label: string; cls: string }> = {
  idea: { label: 'Sourcing / Idea', cls: 'bg-stone-100 text-stone-700 border-stone-200' },
  ordered: { label: 'Ordered', cls: 'bg-sky-100 text-sky-900 border-sky-200' },
  tailoring: { label: 'In Tailoring', cls: 'bg-purple-100 text-purple-900 border-purple-200' },
  shipped: { label: 'Shipped / In Transit', cls: 'bg-amber-100 text-amber-900 border-amber-200' },
  alterations: { label: 'Final Alterations', cls: 'bg-rose-100 text-rose-900 border-rose-200' },
  packed: { label: 'Packed & Ready ✓', cls: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
};

const STARTER_OUTFITS: Omit<OutfitTrousseauItem, 'id'>[] = [
  { wearer: 'Bride', eventName: 'Sangeet & Garba', outfitTitle: 'Mirror-Work / Sequined Sangeet Lehenga', origin: 'India', status: 'ordered', jewelry: 'Kundan Choker + Jhumkas', accessories: 'Can-can, safety pins, comfortable wedges', packed: false },
  { wearer: 'Bride', eventName: 'Wedding Ceremony', outfitTitle: 'Bridal Ceremony Lehenga / Panetar', origin: 'India', status: 'tailoring', jewelry: 'Full Bridal Set, Nath, Maang Tikka, Chooda, Kalire', accessories: 'Double Dupatta (head + shoulder), veil pins, jutti', packed: false },
  { wearer: 'Bride', eventName: 'Reception', outfitTitle: 'Reception Gown / Shimmer Lehenga', origin: 'India', status: 'ordered', jewelry: 'Diamond / Polki Necklace & Drop Earrings', accessories: 'Clutch, heels, fashion tape', packed: false },
  { wearer: 'Groom', eventName: 'Sangeet & Garba', outfitTitle: 'Indo-Western Asymmetric Kurta & Jacket', origin: 'India', status: 'ordered', accessories: 'Pocket square, loafers', packed: false },
  { wearer: 'Groom', eventName: 'Wedding Ceremony', outfitTitle: 'Ivory / Gold Embroidered Sherwani', origin: 'India', status: 'tailoring', jewelry: 'Pearl Mala, Kalgi Brooch', accessories: 'Safa / Turban, Stole, Mojari, Kirpan/Sword', packed: false },
  { wearer: 'Groom', eventName: 'Reception', outfitTitle: 'Custom Black / Velvet Tuxedo', origin: 'USA', status: 'ordered', accessories: 'Bowtie, cufflinks, dress shoes', packed: false },
];

export default function OutfitsTrousseauPage() {
  const { outfits, events, isReadOnly, addOutfit, updateOutfit, deleteOutfit } = useWedding();
  const [filterWearer, setFilterWearer] = useState<string>('All');
  const [form, setForm] = useState({
    wearer: 'Bride' as OutfitTrousseauItem['wearer'],
    eventName: events[0]?.name || 'Wedding Ceremony',
    outfitTitle: '',
    designerOrBoutique: '',
    origin: 'India' as OutfitTrousseauItem['origin'],
    status: 'ordered' as OutfitStatus,
    jewelry: '',
    accessories: '',
    notes: '',
  });

  const filtered = useMemo(() => {
    if (filterWearer === 'All') return outfits;
    return outfits.filter((o) => o.wearer === filterWearer);
  }, [outfits, filterWearer]);

  const packedCount = outfits.filter((o) => o.packed || o.status === 'packed').length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.outfitTitle.trim()) return;
    addOutfit({
      wearer: form.wearer,
      eventName: form.eventName.trim() || 'Ceremony',
      outfitTitle: form.outfitTitle.trim(),
      designerOrBoutique: form.designerOrBoutique.trim() || undefined,
      origin: form.origin,
      status: form.status,
      jewelry: form.jewelry.trim() || undefined,
      accessories: form.accessories.trim() || undefined,
      notes: form.notes.trim() || undefined,
      packed: form.status === 'packed',
    });
    setForm({
      ...form,
      outfitTitle: '',
      designerOrBoutique: '',
      jewelry: '',
      accessories: '',
      notes: '',
    });
  };

  const handleLoadStarter = () => {
    const existing = new Set(outfits.map((o) => `${o.wearer}:${o.outfitTitle}`.toLowerCase()));
    STARTER_OUTFITS.forEach((item) => {
      if (!existing.has(`${item.wearer}:${item.outfitTitle}`.toLowerCase())) {
        addOutfit(item);
      }
    });
  };

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900">
            Outfits, Jewelry &amp; Trousseau Tracker
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Track India &amp; US outfits, tailoring, shipping, matching jewelry, dupattas, safas, and your day-of packing checklist.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-1.5">
            <Package className="w-4 h-4 text-emerald-700" />
            <span>
              {packedCount} / {outfits.length} Packed &amp; Ready
            </span>
          </div>
          {!isReadOnly && outfits.length === 0 && (
            <button
              type="button"
              onClick={handleLoadStarter}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Load Starter List</span>
            </button>
          )}
        </div>
      </div>

      {/* Add Outfit Form */}
      {!isReadOnly && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 text-xs shadow-2xs"
        >
          <h2 className="font-bold text-stone-900 text-sm flex items-center gap-2">
            <Shirt className="w-4 h-4 text-rose-600" />
            <span>Add Ceremony Outfit / Trousseau Look</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={form.wearer}
              onChange={(e) => setForm({ ...form, wearer: e.target.value as any })}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white font-semibold"
            >
              {WEARERS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={form.eventName}
              onChange={(e) => setForm({ ...form, eventName: e.target.value })}
              placeholder="Event (e.g. Sangeet, Ceremony, Reception)"
              className="px-3 py-2 rounded-xl border border-stone-300"
            />
            <input
              type="text"
              required
              value={form.outfitTitle}
              onChange={(e) => setForm({ ...form, outfitTitle: e.target.value })}
              placeholder="Outfit Name (e.g. Red Bridal Lehenga / Ivory Sherwani) *"
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-stone-300"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              value={form.designerOrBoutique}
              onChange={(e) => setForm({ ...form, designerOrBoutique: e.target.value })}
              placeholder="Designer / Boutique (e.g. Chandni Chowk / Ahmedabad)"
              className="px-3 py-2 rounded-xl border border-stone-300"
            />
            <select
              value={form.origin}
              onChange={(e) => setForm({ ...form, origin: e.target.value as any })}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white"
            >
              <option value="India">Sourced in India</option>
              <option value="USA">Sourced in USA</option>
              <option value="Custom">Custom Tailored</option>
            </select>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as OutfitStatus })}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white"
            >
              {Object.entries(STATUS_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={form.jewelry}
              onChange={(e) => setForm({ ...form, jewelry: e.target.value })}
              placeholder="Matching Jewelry (Choker, Kalire, Mala...)"
              className="px-3 py-2 rounded-xl border border-stone-300"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={form.accessories}
              onChange={(e) => setForm({ ...form, accessories: e.target.value })}
              placeholder="Accessories & Packing Items (Dupatta, Safa, Footwear, Safety Pins, Blouse)"
              className="flex-1 px-3 py-2 rounded-xl border border-stone-300"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-rose-700 text-white font-bold cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Outfit</span>
            </button>
          </div>
        </form>
      )}

      {/* Wearer Filter Pills */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {['All', ...WEARERS].map((w) => {
          const count = w === 'All' ? outfits.length : outfits.filter((o) => o.wearer === w).length;
          const active = filterWearer === w;
          return (
            <button
              key={w}
              type="button"
              onClick={() => setFilterWearer(w)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                active
                  ? 'bg-stone-900 text-amber-200 border-stone-900'
                  : 'bg-white text-stone-600 border-stone-200 hover:border-amber-300'
              }`}
            >
              {w} ({count})
            </button>
          );
        })}
      </div>

      {/* Outfits Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-10 text-center text-xs text-stone-500">
          No outfits added yet. Add your ceremony looks above or click &quot;Load Starter List&quot; to begin!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const st = STATUS_META[item.status] || STATUS_META.ordered;
            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl border p-4 shadow-2xs space-y-2.5 text-xs ${
                  item.packed ? 'border-emerald-300 bg-emerald-50/20' : 'border-stone-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-900">
                        {item.wearer}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200">
                        {item.eventName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-100 text-stone-600">
                        {item.origin}
                      </span>
                    </div>
                    <h3 className="font-bold text-stone-900 text-sm mt-1">{item.outfitTitle}</h3>
                    {item.designerOrBoutique && (
                      <p className="text-[11px] text-stone-500">{item.designerOrBoutique}</p>
                    )}
                  </div>

                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => deleteOutfit(item.id)}
                      className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {item.jewelry && (
                  <div className="flex items-start gap-1.5 text-[11px] text-stone-700 bg-amber-50/50 px-2.5 py-1.5 rounded-lg border border-amber-100">
                    <Gem className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Jewelry:</strong> {item.jewelry}
                    </span>
                  </div>
                )}

                {item.accessories && (
                  <p className="text-[11px] text-stone-600">
                    <strong>Accessories / Pack:</strong> {item.accessories}
                  </p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-stone-100 gap-2">
                  {!isReadOnly ? (
                    <select
                      value={item.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value as OutfitStatus;
                        updateOutfit(item.id, {
                          status: nextStatus,
                          packed: nextStatus === 'packed' ? true : item.packed,
                        });
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${st.cls}`}
                    >
                      {Object.entries(STATUS_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${st.cls}`}>
                      {st.label}
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() =>
                      updateOutfit(item.id, {
                        packed: !item.packed,
                        status: !item.packed ? 'packed' : 'alterations',
                      })
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      item.packed
                        ? 'bg-emerald-600 text-white'
                        : 'bg-stone-100 hover:bg-emerald-50 text-stone-700'
                    }`}
                  >
                    {item.packed ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Circle className="w-3.5 h-3.5" />
                    )}
                    <span>{item.packed ? 'Packed' : 'Mark Packed'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
