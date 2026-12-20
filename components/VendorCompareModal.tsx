'use client';

import React from 'react';
import { Modal } from '@/components/Modal';
import { CuratedVendor, Vendor } from '@/lib/types';
import { Scale, CheckCircle2, AlertTriangle, Sparkles, DollarSign } from 'lucide-react';

export interface ComparableVendorItem {
  id: string;
  source: 'curated' | 'my_vendor';
  name: string;
  category: string;
  location?: string;
  priceLabel: string;
  numericPrice?: number;
  status?: string;
  coverage?: string;
  crew?: string;
  inclusions: string[];
  addOns: string[];
  hiddenFeesOrNotes: string;
  specialties: string[];
}

export function normalizeCuratedForCompare(v: CuratedVendor): ComparableVendorItem {
  return {
    id: `curated:${v.id}`,
    source: 'curated',
    name: v.name,
    category: v.category,
    location: v.baseLocation,
    priceLabel: v.pricingHeadline || v.priceTier,
    numericPrice: v.typicalPackagePrice || v.priceStartingAt || undefined,
    status: 'Curated Directory',
    coverage: v.priceTier,
    crew: v.typicalCapacityOrTeam || 'Varies by package',
    inclusions: v.inclusions || [],
    addOns: (v.defaultAddOns || []).map((a) => `${a.name}${a.price ? ` ($${a.price.toLocaleString()})` : ''}`),
    hiddenFeesOrNotes:
      (v.hiddenFeesAndFinePrint || []).join(' • ') ||
      v.curatorReviewAndVerdict ||
      'Request full contract & service charge breakdown.',
    specialties: v.desiSpecialties || [],
  };
}

export function normalizeUserVendorForCompare(v: Vendor, isReadOnly: boolean): ComparableVendorItem {
  const d = v.categoryDetails || {};
  const str = (k: string) => (typeof d[k] === 'string' ? (d[k] as string) : '');
  const bool = (k: string) => d[k] === true;

  const inclusions: string[] = [...(v.deliverables || [])];
  if (bool('rawPhotosIncluded')) inclusions.push('All RAW Photos Included');
  if (bool('droneIncluded')) inclusions.push('Drone Coverage Included');
  if (bool('trialIncluded')) inclusions.push('Bridal Trial Included');
  if (bool('sareeDupattaDrapingIncluded')) inclusions.push('Saree/Dupatta Draping Included');

  const addOns = (v.addOns || []).map((a) =>
    isReadOnly ? a.name : `${a.name}${a.price ? ` ($${a.price.toLocaleString()})` : ''}`
  );

  const feeNotes: string[] = [];
  if (bool('mandatoryGratuity')) feeNotes.push('Mandatory gratuity included in contract');
  if (str('extraCharges')) feeNotes.push(str('extraCharges'));
  if (str('travelPolicy')) feeNotes.push(`Travel: ${str('travelPolicy')}`);
  if (str('keyDeadlines')) feeNotes.push(`Deadlines: ${str('keyDeadlines')}`);
  if (!feeNotes.length && v.notes) feeNotes.push(v.notes);

  return {
    id: `vendor:${v.id}`,
    source: 'my_vendor',
    name: v.name,
    category: v.category,
    location: v.contactPerson || v.phone || '',
    priceLabel: isReadOnly
      ? 'Private (View-Only)'
      : v.agreedAmount > 0
      ? `$${v.agreedAmount.toLocaleString()}`
      : 'Quote Pending',
    numericPrice: isReadOnly ? undefined : v.agreedAmount || undefined,
    status: v.status,
    coverage: str('totalHours') ? `${str('totalHours')} hrs` : str('serviceTier') || str('cateringStyle') || '—',
    crew: str('crewSize') || str('coordinatorTeamSize') || str('teamSize') || '—',
    inclusions,
    addOns,
    hiddenFeesOrNotes: feeNotes.join(' • ') || 'No extra fees noted.',
    specialties: (v.eventBreakdown || []).map((e) => e.eventName),
  };
}

interface VendorCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: ComparableVendorItem[];
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  isReadOnly: boolean;
}

export function VendorCompareModal({
  isOpen,
  onClose,
  items,
  onRemoveItem,
  onClearAll,
  isReadOnly,
}: VendorCompareModalProps) {
  const lowestPrice =
    !isReadOnly && items.filter((i) => typeof i.numericPrice === 'number' && i.numericPrice > 0).length >= 2
      ? Math.min(...items.map((i) => i.numericPrice || Infinity))
      : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Side-by-Side Vendor Quote Comparison"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-stone-600">
          <div className="flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-rose-700" />
            Comparing <strong>{items.length}</strong> vendor{items.length === 1 ? '' : 's'} side-by-side
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-rose-700 font-semibold hover:underline"
            >
              Clear Selection
            </button>
          )}
        </div>

        {items.length < 2 ? (
          <div className="rounded-xl border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">
            Select at least <strong>2 vendors</strong> (up to 3) using the Compare checkboxes on vendor cards to compare quotes, inclusions, crew sizes, and fine print side-by-side.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-stone-200">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200">
                  <th className="p-3 text-xs font-semibold text-stone-500 uppercase w-36">Metric</th>
                  {items.map((item) => (
                    <th key={item.id} className="p-3 align-top border-l border-stone-200">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-stone-900 text-sm">{item.name}</div>
                          <div className="text-[11px] text-stone-500 font-normal mt-0.5">
                            {item.category}
                            {item.location ? ` • ${item.location}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          className="text-[11px] text-stone-400 hover:text-rose-600"
                        >
                          Remove
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-xs">
                {/* Price Row */}
                <tr className="bg-amber-50/40">
                  <td className="p-3 font-semibold text-stone-700 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-amber-700" />
                    Quote / Price
                  </td>
                  {items.map((item) => {
                    const isLowest =
                      lowestPrice !== null && item.numericPrice === lowestPrice;
                    return (
                      <td key={item.id} className="p-3 border-l border-stone-200">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-stone-900">{item.priceLabel}</span>
                          {isLowest && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              Lowest Quote
                            </span>
                          )}
                        </div>
                        {item.status && (
                          <div className="text-[11px] text-stone-500 capitalize mt-0.5">
                            Status: {item.status}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* Coverage / Tier */}
                <tr>
                  <td className="p-3 font-semibold text-stone-700">Coverage / Tier</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 border-l border-stone-200 text-stone-800">
                      {item.coverage || '—'}
                    </td>
                  ))}
                </tr>

                {/* Crew / Team */}
                <tr>
                  <td className="p-3 font-semibold text-stone-700">Crew / Team</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 border-l border-stone-200 text-stone-800">
                      {item.crew || '—'}
                    </td>
                  ))}
                </tr>

                {/* Inclusions */}
                <tr>
                  <td className="p-3 font-semibold text-stone-700 align-top">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Inclusions
                    </span>
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 border-l border-stone-200 align-top">
                      {item.inclusions.length > 0 ? (
                        <ul className="space-y-1">
                          {item.inclusions.map((inc, idx) => (
                            <li key={idx} className="flex items-start gap-1.5 text-stone-700">
                              <span className="text-emerald-600 mt-0.5">•</span>
                              <span>{inc}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-stone-400">No inclusions logged yet</span>
                      )}
                    </td>
                  ))}
                </tr>

                {/* Add-ons */}
                <tr>
                  <td className="p-3 font-semibold text-stone-700 align-top">
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      Add-Ons
                    </span>
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 border-l border-stone-200 align-top">
                      {item.addOns.length > 0 ? (
                        <ul className="space-y-1">
                          {item.addOns.map((ao, idx) => (
                            <li key={idx} className="text-stone-700">
                              + {ao}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-stone-400">None listed</span>
                      )}
                    </td>
                  ))}
                </tr>

                {/* Hidden Fees / Fine Print */}
                <tr className="bg-rose-50/30">
                  <td className="p-3 font-semibold text-stone-700 align-top">
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                      Fees & Fine Print
                    </span>
                  </td>
                  {items.map((item) => (
                    <td key={item.id} className="p-3 border-l border-stone-200 align-top text-stone-700">
                      {item.hiddenFeesOrNotes}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  );
}
