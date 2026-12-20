'use client';

import React, { useMemo, useState } from 'react';
import { useWedding } from '@/lib/store';
import { TippingEnvelopePlan } from '@/lib/types';
import { Modal } from '@/components/Modal';
import {
  buildTippingEnvelopesFromVendors,
  calculateCashBillBreakdown,
} from '@/lib/newFeaturesUtils';
import {
  Banknote,
  CheckCircle2,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';

interface TippingCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TippingCalculatorModal({ isOpen, onClose }: TippingCalculatorModalProps) {
  const { vendors, dayOfStudio, updateDayOfStudio, isReadOnly } = useWedding();
  const [newName, setNewName] = useState('');
  const [newTip, setNewTip] = useState('100');
  const [newAssignee, setNewAssignee] = useState('Best Man');

  const envelopes: TippingEnvelopePlan[] = useMemo(
    () => buildTippingEnvelopesFromVendors(vendors, dayOfStudio.tippingEnvelopes || {}),
    [vendors, dayOfStudio.tippingEnvelopes]
  );

  const breakdown = useMemo(() => calculateCashBillBreakdown(envelopes), [envelopes]);
  const packedCount = envelopes.filter((e) => e.packed || e.gratuityIncludedInContract).length;

  const saveEnvelopes = (next: TippingEnvelopePlan[]) => {
    if (isReadOnly) return;
    const asRecord: Record<string, TippingEnvelopePlan> = {};
    next.forEach((item, idx) => {
      const key = item.id || item.vendorId || `tip_${idx}`;
      asRecord[key] = { ...item, id: key };
    });
    updateDayOfStudio({ tippingEnvelopes: asRecord });
  };

  const updateRow = (id: string, patch: Partial<TippingEnvelopePlan>) => {
    saveEnvelopes(envelopes.map((e) => ((e.id || e.vendorId) === id ? { ...e, ...patch } : e)));
  };

  const removeCustomRow = (id: string) => {
    saveEnvelopes(envelopes.filter((e) => (e.id || e.vendorId) !== id));
  };

  const addCustomEnvelope = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || isReadOnly) return;
    const amt = Math.max(0, Number(newTip) || 0);
    const custom: TippingEnvelopePlan = {
      id: `tip_custom_${Date.now()}`,
      vendorName: newName.trim(),
      category: 'Custom Envelope',
      suggestedTip: amt,
      tipAmount: amt,
      gratuityIncludedInContract: false,
      assignedTo: newAssignee.trim() || 'Best Man',
      notes: 'Custom wedding-day cash envelope',
      handedOut: false,
      packed: false,
    };
    saveEnvelopes([...envelopes, custom]);
    setNewName('');
    setNewTip('100');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Wedding-Day Tipping & Cash Envelope Calculator"
    >
      <div className="space-y-5">
        {/* Top Summary & Bank Withdrawal Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 uppercase tracking-wider">
              <Banknote className="w-4 h-4" />
              Total Cash to Withdraw
            </div>
            <p className="text-2xl font-bold text-emerald-950 mt-1">
              ${breakdown.totalCash.toLocaleString()}
            </p>
            <p className="text-xs text-emerald-700 mt-0.5">
              Across {envelopes.filter((e) => !e.gratuityIncludedInContract && e.tipAmount > 0).length} cash envelopes ({packedCount}/{envelopes.length} ready)
            </p>
          </div>

          <div className="md:col-span-2 rounded-xl border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-amber-600" />
                Bank Teller Bill Breakdown
              </span>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-stone-300 bg-white text-xs font-medium text-stone-700 hover:bg-stone-100"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Bank & Envelope Sheet
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
              {[
                { label: '$100s', count: breakdown.hundreds },
                { label: '$50s', count: breakdown.fifties },
                { label: '$20s', count: breakdown.twenties },
                { label: '$10s', count: breakdown.tens },
                { label: '$5s', count: breakdown.fives },
                { label: '$1s', count: breakdown.ones },
              ].map((b) => (
                <div
                  key={b.label}
                  className={`rounded-lg border px-2 py-2 ${
                    b.count > 0
                      ? 'bg-white border-amber-300 text-stone-900'
                      : 'bg-stone-100/70 border-stone-200 text-stone-400'
                  }`}
                >
                  <div className="text-xs font-semibold">{b.label}</div>
                  <div className="text-base font-bold mt-0.5">{b.count}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Envelope Rows */}
        <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
          {envelopes.length === 0 ? (
            <div className="text-center py-8 rounded-xl border border-dashed border-stone-300 bg-stone-50 text-sm text-stone-500">
              Confirm vendors in your Vendor Directory (or add a custom envelope below) to auto-build your wedding-day tipping plan.
            </div>
          ) : (
            envelopes.map((env) => {
              const rowKey = env.id || env.vendorId || env.vendorName || 'row';
              return (
              <div
                key={rowKey}
                className={`rounded-xl border p-3.5 transition-colors ${
                  env.gratuityIncludedInContract
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : env.packed
                    ? 'border-stone-200 bg-stone-50/70'
                    : 'border-stone-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-[180px] flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-stone-900 text-sm">{env.vendorName}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 font-medium">
                        {env.category}
                      </span>
                      {env.gratuityIncludedInContract && (
                        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                          <ShieldCheck className="w-3 h-3" />
                          Gratuity Already in Contract
                        </span>
                      )}
                    </div>
                    {env.notes && <p className="text-xs text-stone-500 mt-1">{env.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap">
                    <label className="flex items-center gap-1 text-xs text-stone-600">
                      <span>Tip $</span>
                      <input
                        type="number"
                        min={0}
                        step={5}
                        disabled={isReadOnly || env.gratuityIncludedInContract}
                        value={env.gratuityIncludedInContract ? 0 : env.tipAmount}
                        onChange={(e) =>
                          updateRow(rowKey, { tipAmount: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="w-20 rounded-lg border border-stone-300 px-2 py-1 text-sm font-semibold text-stone-900 disabled:bg-stone-100 disabled:text-stone-400"
                      />
                    </label>

                    <label className="flex items-center gap-1 text-xs text-stone-600">
                      <UserCheck className="w-3.5 h-3.5 text-stone-400" />
                      <input
                        type="text"
                        disabled={isReadOnly}
                        value={env.assignedTo}
                        onChange={(e) => updateRow(rowKey, { assignedTo: e.target.value })}
                        placeholder="Handed out by..."
                        className="w-36 rounded-lg border border-stone-300 px-2 py-1 text-xs text-stone-800"
                      />
                    </label>

                    <label className="inline-flex items-center gap-1 text-xs text-stone-600 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        disabled={isReadOnly}
                        checked={Boolean(env.gratuityIncludedInContract)}
                        onChange={(e) =>
                          updateRow(rowKey, {
                            gratuityIncludedInContract: e.target.checked,
                            tipAmount: e.target.checked ? 0 : env.suggestedTip || 100,
                          })
                        }
                        className="rounded border-stone-300 text-emerald-600"
                      />
                      In contract
                    </label>

                    {!env.gratuityIncludedInContract && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updateRow(rowKey, { packed: !env.packed })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                          env.packed
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {env.packed ? 'Packed' : 'Mark Packed'}
                      </button>
                    )}

                    {!env.vendorId && !isReadOnly && (
                      <button
                        type="button"
                        onClick={() => removeCustomRow(rowKey)}
                        className="p-1.5 text-stone-400 hover:text-rose-600"
                        title="Remove custom envelope"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              );
            })
          )}
        </div>

        {/* Add Custom Envelope */}
        {!isReadOnly && (
          <form
            onSubmit={addCustomEnvelope}
            className="flex flex-wrap items-end gap-2.5 pt-3 border-t border-stone-200"
          >
            <div className="flex-1 min-w-[180px]">
              <label className="block text-xs font-medium text-stone-600 mb-1">
                Add Extra Cash Envelope (e.g. Baraat Horse Handler, Valet Captain, Pandit Dakshina)
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Recipient / Crew Name"
                className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div className="w-24">
              <label className="block text-xs font-medium text-stone-600 mb-1">Cash ($)</label>
              <input
                type="number"
                min={0}
                value={newTip}
                onChange={(e) => setNewTip(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="w-40">
              <label className="block text-xs font-medium text-stone-600 mb-1">Assigned To</label>
              <input
                type="text"
                value={newAssignee}
                onChange={(e) => setNewAssignee(e.target.value)}
                placeholder="Best Man"
                className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-700 text-white text-sm font-semibold hover:bg-rose-800"
            >
              <Plus className="w-4 h-4" />
              Add Envelope
            </button>
          </form>
        )}
      </div>
    </Modal>
  );
}
