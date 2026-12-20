'use client';

import React, { useState } from 'react';
import { useWedding } from '@/lib/store';
import { BudgetItem, PaymentInstallment, PaymentPayer } from '@/lib/types';
import { Modal } from '@/components/Modal';
import { PrivateFinancialLock } from '@/components/PrivateFinancialLock';
import { RecordPaymentModal } from '@/components/RecordPaymentModal';
import {
  ContractAndPaymentsModal,
  ContractTarget,
} from '@/components/ContractAndPaymentsModal';
import { UpcomingPaymentsWidget } from '@/components/UpcomingPaymentsWidget';
import { ShortlistBudgetModal } from '@/components/ShortlistBudgetModal';
import { TippingCalculatorModal } from '@/components/TippingCalculatorModal';
import { AnimatedBudgetNumber } from '@/components/AnimatedBudgetNumber';
import { useShortlistBudget } from '@/lib/useShortlistBudget';
import {
  WalletCards,
  Plus,
  Filter,
  CheckCircle,
  AlertCircle,
  Clock,
  Trash2,
  Edit2,
  PieChart,
  ArrowDownRight,
  Calculator,
  Sparkles,
  ChevronRight,
  HelpCircle,
  CreditCard,
  History,
  Calendar,
  Search,
  CheckCircle2,
  Receipt,
  Banknote,
} from 'lucide-react';

interface DesiExpensePreset {
  title: string;
  category: BudgetItem['category'];
  estimatedCost: number;
  paidBy: BudgetItem['paidBy'];
  icon: string;
  tip: string;
  tradition?: 'all' | 'traditional_desi' | 'south_indian';
}

const DESI_EXPENSE_PRESETS: DesiExpensePreset[] = [
  {
    title: 'Dual-Use Baraat & Vidai Car (Vintage Convertible / Luxury)',
    category: 'Accommodations & Transport',
    estimatedCost: 2500,
    paidBy: 'groom_side',
    icon: '🚗',
    tip: 'One vehicle for both Baraat procession & Vidai exit (saves horse + 2nd car fee!)',
    tradition: 'all',
  },
  {
    title: 'Ballroom Lighting & AV Production (Uplights, Moving Heads)',
    category: 'Music, Dhol & Entertainment',
    estimatedCost: 5500,
    paidBy: 'split_50_50',
    icon: '💡',
    tip: 'Visual Comet / AV production company for perimeter uplights & dance spotlights',
    tradition: 'all',
  },
  {
    title: 'Live Nathswaram & Thavil / Shehnai Classical Musicians',
    category: 'Music, Dhol & Entertainment',
    estimatedCost: 2500,
    paidBy: 'split_50_50',
    icon: '🎺',
    tip: 'Traditional auspicious live instrumentalists during Mandap & Ceremony Vows',
    tradition: 'all',
  },
  {
    title: 'Baraat Horse (Ghodi) & Chhatri Handler + City Permit',
    category: 'Accommodations & Transport',
    estimatedCost: 850,
    paidBy: 'groom_side',
    icon: '🐎',
    tip: 'Traditional decorated mare procession with umbrella & city permit',
    tradition: 'traditional_desi',
  },
  {
    title: 'Baraat Dhol Squad (2 Mobile Drummers & Saafa Tying)',
    category: 'Music, Dhol & Entertainment',
    estimatedCost: 1200,
    paidBy: 'groom_side',
    icon: '🥁',
    tip: 'Mobile acoustic dhol drummers for Baraat entry + family saafa tying service',
    tradition: 'traditional_desi',
  },
  {
    title: 'Kashi Yatra Umbrella, Walking Stick & Sacred Thaali Tray',
    category: 'Pandit & Rituals',
    estimatedCost: 650,
    paidBy: 'split_50_50',
    icon: '☂️',
    tip: 'Decorated Kashi Yatra umbrella, walking cane, silver thali, and yellow thread',
    tradition: 'south_indian',
  },
  {
    title: 'Fresh Jasmine & Lotus Wedding Garlands (Maalai)',
    category: 'Decor & Mandap',
    estimatedCost: 850,
    paidBy: 'split_50_50',
    icon: '🌸',
    tip: 'Thick fresh South Indian jasmine, rose petal, and lotus garlands for garland exchange',
    tradition: 'south_indian',
  },
  {
    title: 'Custom Monogram Dance Floor Vinyl Wrap (Onyx / White)',
    category: 'Decor & Mandap',
    estimatedCost: 3200,
    paidBy: 'split_50_50',
    icon: '✨',
    tip: 'Seamless glossy vinyl wrap with custom couple monogram logo',
    tradition: 'all',
  },
  {
    title: 'Vendor Meals Package (15 Crew Members @ $40/meal)',
    category: 'Venue & Catering',
    estimatedCost: 600,
    paidBy: 'split_50_50',
    icon: '🍽️',
    tip: 'Required hot meal plates for photo/video, DJ, AV, and coordinator team',
    tradition: 'all',
  },
  {
    title: 'Catering Staff Transport, Travel & 10% Gratuity',
    category: 'Venue & Catering',
    estimatedCost: 8500,
    paidBy: 'split_50_50',
    icon: '📜',
    tip: 'Mobile kitchen transport trailers & service gratuity for outside Indian caterers (e.g. Moghul)',
    tradition: 'all',
  },
  {
    title: 'Immediate Family Outfits (Matching Sarees, Kurtas & Safas)',
    category: 'Outfits & Jewellery',
    estimatedCost: 10000,
    paidBy: 'split_50_50',
    icon: '👗',
    tip: 'Ceremonial outfits for parents, siblings, bridesmaids, and family Safas',
    tradition: 'all',
  },
  {
    title: 'Auspicious Gold, Mangalsutra / Thaali & Shagun Coins',
    category: 'Outfits & Jewellery',
    estimatedCost: 3500,
    paidBy: 'groom_side',
    icon: '🪙',
    tip: 'Sacred Gold Mangalsutra / Thaali, wedding bands, and 24K gold blessing coins',
    tradition: 'all',
  },
  {
    title: 'Mithai Sweet Boxes (Formal Invites & Guest Return Favors)',
    category: 'Favors & Invites',
    estimatedCost: 2000,
    paidBy: 'split_50_50',
    icon: '🍬',
    tip: 'Artisanal Indian mithai boxes (Kaju Katli, Laddoos) with invitation packaging',
    tradition: 'all',
  },
  {
    title: 'Vedic Priest / Iyer / Pandit Ji Dakshina & Travel',
    category: 'Pandit & Rituals',
    estimatedCost: 2500,
    paidBy: 'split_50_50',
    icon: '🪔',
    tip: 'Vedic officiant / Iyer dakshina, puja samagri kit, and travel reimbursement',
    tradition: 'all',
  },
];

export default function BudgetPage() {
  const { wedding, budgetItems, isReadOnly, addBudgetItem, updateBudgetItem, deleteBudgetItem } = useWedding();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSplit, setSelectedSplit] = useState<string>('all');
  const [presetTraditionFilter, setPresetTraditionFilter] = useState<'all' | 'traditional_desi' | 'south_indian'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BudgetItem | null>(null);

  // Shortlist Scenario Simulator
  const [isSimulatorOpen, setIsSimulatorOpen] = useState(false);
  const {
    totalShortlistCost,
    remainingBudget,
    isOverBudget,
    currencySymbol,
    selectedVenueItem,
    includedVendorsCount,
  } = useShortlistBudget();

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    category: 'Venue & Catering' as BudgetItem['category'],
    estimatedCost: 5000,
    actualCost: 5000,
    paidAmount: 2000,
    dueDate: '2026-10-15',
    paidBy: 'split_50_50' as BudgetItem['paidBy'],
    status: 'partial' as BudgetItem['status'],
  });

  // Catering & Per-Plate Calculator State
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [calcData, setCalcData] = useState({
    eventName: 'Reception Dinner & Venue Fee',
    adultCount: 413,
    adultRate: 80,
    kidsCount: 35,
    kidsRate: 40,
    vendorCount: 15,
    vendorRate: 40,
    gratuityPercent: 10,
    staffTransportFee: 6200,
    salesTaxPercent: 6.625,
  });

  const [contractModalTarget, setContractModalTarget] = useState<ContractTarget | null>(null);

  const handleSelectPreset = (preset: typeof DESI_EXPENSE_PRESETS[0]) => {
    setEditingItem(null);
    setFormData({
      title: preset.title,
      category: preset.category,
      estimatedCost: preset.estimatedCost,
      actualCost: preset.estimatedCost,
      paidAmount: 0,
      dueDate: '2026-10-15',
      paidBy: preset.paidBy,
      status: 'pending',
    });
    setIsModalOpen(true);
  };

  const handleSaveCateringFromCalculator = () => {
    const foodSubtotal =
      calcData.adultCount * calcData.adultRate +
      calcData.kidsCount * calcData.kidsRate +
      calcData.vendorCount * calcData.vendorRate;
    const gratuity = Math.round(foodSubtotal * (calcData.gratuityPercent / 100));
    const tax = Math.round(foodSubtotal * (calcData.salesTaxPercent / 100));

    // 1. Food plate costs
    addBudgetItem({
      title: `${calcData.eventName} Food Catering (${calcData.adultCount} Adults + ${calcData.kidsCount} Kids + ${calcData.vendorCount} Vendors)`,
      category: 'Venue & Catering',
      estimatedCost: foodSubtotal,
      actualCost: foodSubtotal,
      paidAmount: 0,
      dueDate: '2026-10-15',
      paidBy: 'split_50_50',
      status: 'pending',
    });

    // 2. Staff & Transport
    if (calcData.staffTransportFee > 0) {
      addBudgetItem({
        title: `${calcData.eventName} — Catering Staff Transport & Mobile Kitchen Setup`,
        category: 'Venue & Catering',
        estimatedCost: calcData.staffTransportFee,
        actualCost: calcData.staffTransportFee,
        paidAmount: 0,
        dueDate: '2026-10-15',
        paidBy: 'split_50_50',
        status: 'pending',
      });
    }

    // 3. Gratuity & Tax
    if (gratuity > 0 || tax > 0) {
      addBudgetItem({
        title: `${calcData.eventName} — Catering Gratuity (${calcData.gratuityPercent}%) & Sales Tax (${calcData.salesTaxPercent}%)`,
        category: 'Venue & Catering',
        estimatedCost: gratuity + tax,
        actualCost: gratuity + tax,
        paidAmount: 0,
        dueDate: '2026-10-15',
        paidBy: 'split_50_50',
        status: 'pending',
      });
    }

    setIsCalculatorOpen(false);
  };

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({
      title: '',
      category: 'Venue & Catering',
      estimatedCost: 5000,
      actualCost: 5000,
      paidAmount: 0,
      dueDate: '2026-10-15',
      paidBy: 'split_50_50',
      status: 'pending',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: BudgetItem) => {
    setEditingItem(item);
    setFormData({
      title: item.title,
      category: item.category,
      estimatedCost: item.estimatedCost,
      actualCost: item.actualCost,
      paidAmount: item.paidAmount,
      dueDate: item.dueDate,
      paidBy: item.paidBy,
      status: item.status,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const calculatedStatus: BudgetItem['status'] =
      formData.paidAmount >= formData.actualCost
        ? 'paid'
        : formData.paidAmount > 0
        ? 'partial'
        : 'pending';

    const payload = { ...formData, status: calculatedStatus };

    if (editingItem) {
      updateBudgetItem(editingItem.id, payload);
    } else {
      addBudgetItem(payload);
    }
    setIsModalOpen(false);
  };

  const formatCurr = (val: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: wedding?.currency || 'USD',
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Milestone Payment Installment Tracking State
  const [payingItem, setPayingItem] = useState<BudgetItem | null>(null);
  const [activeBudgetTab, setActiveBudgetTab] = useState<'expenses' | 'payment_log'>('expenses');
  const [paymentLogSearch, setPaymentLogSearch] = useState<string>('');
  const [isTippingOpen, setIsTippingOpen] = useState(false);

  // Calculations
  const totalTarget = wedding?.targetBudget || 0;
  const totalCommitted = budgetItems.reduce((acc, b) => acc + b.actualCost, 0);
  const totalPaid = budgetItems.reduce((acc, b) => acc + b.paidAmount, 0);
  const totalPending = totalCommitted - totalPaid;

  // Split calculations
  // Total assigned responsibility per family side
  const brideAssignedTotal = budgetItems
    .filter((b) => b.paidBy === 'bride_side')
    .reduce((acc, b) => acc + b.actualCost, 0);
  const groomAssignedTotal = budgetItems
    .filter((b) => b.paidBy === 'groom_side')
    .reduce((acc, b) => acc + b.actualCost, 0);
  const splitAssignedTotal = budgetItems
    .filter((b) => b.paidBy === 'split_50_50')
    .reduce((acc, b) => acc + b.actualCost, 0);

  // Exact Realized Paid Amounts per family from installments
  // If an item has logged installments, we inspect each installment's paidBy
  // If an item doesn't have installments yet, we fallback to its static paidBy assignment
  let brideRealPaid = 0;
  let groomRealPaid = 0;

  budgetItems.forEach((b) => {
    if (b.installments && b.installments.length > 0) {
      b.installments.forEach((inst) => {
        const amt = Number(inst.amount) || 0;
        if (inst.paidBy === 'bride_side') brideRealPaid += amt;
        else if (inst.paidBy === 'groom_side') groomRealPaid += amt;
        else if (inst.paidBy === 'split_50_50') {
          brideRealPaid += amt / 2;
          groomRealPaid += amt / 2;
        }
      });
    } else if (b.paidAmount > 0) {
      if (b.paidBy === 'bride_side') brideRealPaid += b.paidAmount;
      else if (b.paidBy === 'groom_side') groomRealPaid += b.paidAmount;
      else if (b.paidBy === 'split_50_50') {
        brideRealPaid += b.paidAmount / 2;
        groomRealPaid += b.paidAmount / 2;
      }
    }
  });

  const brideTotal = brideAssignedTotal;
  const groomTotal = groomAssignedTotal;
  const splitTotal = splitAssignedTotal;

  // Full timeline audit log of all installments across all budget items
  const allRecordedInstallments = budgetItems
    .flatMap((b) =>
      (b.installments || []).map((inst) => ({
        ...inst,
        budgetItemId: b.id,
        budgetItemTitle: b.title,
        budgetItemCategory: b.category,
      }))
    )
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const filteredInstallments = allRecordedInstallments.filter((inst) => {
    if (!paymentLogSearch) return true;
    const q = paymentLogSearch.toLowerCase();
    return (
      inst.budgetItemTitle.toLowerCase().includes(q) ||
      inst.budgetItemCategory.toLowerCase().includes(q) ||
      (inst.referenceNote && inst.referenceNote.toLowerCase().includes(q)) ||
      (inst.paymentMethod && inst.paymentMethod.toLowerCase().includes(q))
    );
  });

  // Filter
  const filteredItems = budgetItems.filter((item) => {
    const matchCat = selectedCategory === 'all' || item.category === selectedCategory;
    const matchSplit = selectedSplit === 'all' || item.paidBy === selectedSplit;
    return matchCat && matchSplit;
  });

  if (isReadOnly) {
    return <PrivateFinancialLock sectionName="Budget & Payments" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-serif text-stone-900">
            Budget & Family Expense Splitting
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            Track deposits, vendor installments, and clear side-wise splits between Ladkewale & Ladkiwale.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            onClick={() => setIsTippingOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-emerald-300 hover:border-emerald-500 text-stone-800 font-semibold text-xs shadow-xs hover:bg-emerald-50/50 transition-all duration-150 tap-button active:scale-95"
          >
            <Banknote className="w-4 h-4 text-emerald-700" />
            <span>Tipping & Cash Envelopes</span>
          </button>
          <button
            onClick={() => setIsCalculatorOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-amber-300 hover:border-amber-500 text-stone-800 font-semibold text-xs shadow-xs hover:bg-amber-50/50 transition-all duration-150 tap-button active:scale-95"
          >
            <Calculator className="w-4 h-4 text-amber-700" />
            <span>Catering & Per-Plate Calculator</span>
          </button>
          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-rose-700 text-white font-semibold text-xs shadow-md shadow-rose-900/20 hover:opacity-95 transition-all duration-150 tap-button active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Expense Item</span>
          </button>
        </div>
      </div>

      {/* Upcoming Payment Milestones & Due-Date Reminders */}
      <UpcomingPaymentsWidget
        onOpenContractModal={(target) => setContractModalTarget(target)}
        maxItems={6}
      />

      {/* Real-Time Shortlist Scenario Impact Card */}
      <div className="bg-gradient-to-r from-amber-500/15 via-rose-500/10 to-stone-50 border border-amber-300 rounded-3xl p-5 shadow-xs relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-amber-500 text-stone-950 font-bold shadow-2xs">
                <Sparkles className="w-4 h-4" />
              </span>
              <h2 className="text-sm sm:text-base font-bold text-stone-900 font-serif">
                Live Shortlist Scenario Simulation
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                Real-Time
              </span>
            </div>
            <p className="text-xs text-stone-600 max-w-2xl leading-relaxed">
              Plan ahead before committing: simulate how candidate venue ({selectedVenueItem?.venue.name.split('&')[0] || 'No venue candidate'})
              and {includedVendorsCount} shortlisted vendors impact your target budget.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="bg-white/90 backdrop-blur-xs px-3.5 py-2 rounded-xl border border-stone-200/90 shadow-2xs text-right">
              <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Shortlist Options
              </div>
              <div className="text-sm sm:text-base font-bold font-mono text-amber-900 mt-0.5">
                <AnimatedBudgetNumber
                  value={totalShortlistCost}
                  currency={currencySymbol}
                  highlightDirection="none"
                />
              </div>
            </div>

            <div
              className={`px-4 py-2 rounded-xl border shadow-2xs text-right ${
                isOverBudget
                  ? 'bg-rose-50 border-rose-300 text-rose-950'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-950'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider">
                Projected Remaining
              </div>
              <div
                className={`text-sm sm:text-base font-extrabold font-mono mt-0.5 ${
                  isOverBudget ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                <AnimatedBudgetNumber
                  value={remainingBudget}
                  currency={currencySymbol}
                  highlightDirection="standard"
                />
                <span className="text-[10px] font-sans font-semibold ml-1">
                  {isOverBudget ? 'over' : 'left'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSimulatorOpen(true)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-rose-700 hover:opacity-95 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer tap-button active:scale-95 transition-all self-center"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Simulate Scenario</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Real-World Desi Wedding Expense Quick-Add Presets */}
      <div className="bg-gradient-to-r from-amber-50/80 via-rose-50/40 to-stone-50 border border-amber-200/80 rounded-2xl p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <span className="p-1 rounded-lg bg-amber-100 text-amber-800">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <h3 className="text-xs font-bold text-stone-900 font-serif">
              Common Desi American Wedding Expenses (Quick-Add)
            </h3>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'all', label: 'All Presets' },
              { id: 'traditional_desi', label: '🌟 Traditional Desi' },
              { id: 'south_indian', label: '🪔 South Indian' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPresetTraditionFilter(f.id as any)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                  presetTraditionFilter === f.id
                    ? 'bg-rose-700 text-white shadow-2xs'
                    : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-thin">
          {DESI_EXPENSE_PRESETS.filter((p) => {
            if (presetTraditionFilter === 'all') return true;
            return p.tradition === 'all' || p.tradition === presetTraditionFilter;
          }).map((preset, idx) => (
            <button
              key={idx}
              onClick={() => handleSelectPreset(preset)}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white border border-stone-200 hover:border-amber-400 hover:shadow-xs transition-all text-left shrink-0 group"
              title={preset.tip}
            >
              <span className="text-base">{preset.icon}</span>
              <div>
                <div className="text-[11px] font-semibold text-stone-800 group-hover:text-amber-800 line-clamp-1 max-w-[210px]">
                  {preset.title.split('(')[0].trim()}
                </div>
                <div className="text-[10px] text-stone-400 font-medium">
                  {formatCurr(preset.estimatedCost)} • {preset.paidBy.replace('_', ' ')}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Top 3 Split Cards: Bride vs Groom vs Shared */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white p-5 rounded-2xl border border-rose-200/80 shadow-xs relative overflow-hidden interactive-card">
          <div className="text-xs font-bold text-rose-800 uppercase tracking-wider flex items-center justify-between">
            <span>Bride's Family (Ladkiwale)</span>
            <span className="text-[10px] font-normal text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
              Assigned + 50% Shared
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-stone-900">
            {formatCurr(brideAssignedTotal + splitAssignedTotal / 2)}
          </div>
          <div className="mt-2 text-xs text-stone-500 flex justify-between items-center">
            <span>
              Real Paid:{' '}
              <strong className="text-emerald-700 font-mono">
                {formatCurr(brideRealPaid)}
              </strong>
            </span>
            <span>
              Net Due:{' '}
              <strong className="text-rose-700 font-mono">
                {formatCurr(Math.max(0, brideAssignedTotal + splitAssignedTotal / 2 - brideRealPaid))}
              </strong>
            </span>
          </div>
          <div className="absolute top-0 right-0 w-2 h-full bg-rose-500" />
        </div>

        <div className="bg-white p-5 rounded-2xl border border-blue-200/80 shadow-xs relative overflow-hidden interactive-card">
          <div className="text-xs font-bold text-blue-800 uppercase tracking-wider flex items-center justify-between">
            <span>Groom's Family (Ladkewale)</span>
            <span className="text-[10px] font-normal text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
              Assigned + 50% Shared
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-stone-900">
            {formatCurr(groomAssignedTotal + splitAssignedTotal / 2)}
          </div>
          <div className="mt-2 text-xs text-stone-500 flex justify-between items-center">
            <span>
              Real Paid:{' '}
              <strong className="text-emerald-700 font-mono">
                {formatCurr(groomRealPaid)}
              </strong>
            </span>
            <span>
              Net Due:{' '}
              <strong className="text-blue-700 font-mono">
                {formatCurr(Math.max(0, groomAssignedTotal + splitAssignedTotal / 2 - groomRealPaid))}
              </strong>
            </span>
          </div>
          <div className="absolute top-0 right-0 w-2 h-full bg-blue-500" />
        </div>

        <div className="bg-white p-5 rounded-2xl border border-amber-200/80 shadow-xs relative overflow-hidden interactive-card">
          <div className="text-xs font-bold text-amber-800 uppercase tracking-wider flex items-center justify-between">
            <span>Shared 50-50 Contracts</span>
            <span className="text-[10px] font-mono text-amber-700">
              Each: {formatCurr(splitAssignedTotal / 2)}
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold text-stone-900">{formatCurr(splitAssignedTotal)}</div>
          <div className="mt-2 text-xs text-stone-500 flex justify-between items-center">
            <span>
              Total Logged Paid:{' '}
              <strong className="text-emerald-700 font-mono">
                {formatCurr(totalPaid)}
              </strong>
            </span>
            <span>
              Overall Due:{' '}
              <strong className="text-amber-700 font-mono">
                {formatCurr(totalPending)}
              </strong>
            </span>
          </div>
          <div className="absolute top-0 right-0 w-2 h-full bg-amber-500" />
        </div>
      </div>

      {/* View Switcher: Expense Contracts vs Milestone Payment Ledger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 pb-3">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveBudgetTab('expenses')}
            className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-xl font-bold text-xs transition-all tap-button active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 ${
              activeBudgetTab === 'expenses'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
            }`}
          >
            <WalletCards className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Expenses ({budgetItems.length})</span>
            <span className="hidden sm:inline">Budget & Expense Items ({budgetItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveBudgetTab('payment_log')}
            className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-xl font-bold text-xs transition-all tap-button active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 sm:gap-2 ${
              activeBudgetTab === 'payment_log'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Ledger ({allRecordedInstallments.length})</span>
            <span className="hidden sm:inline">Milestone Payment Ledger ({allRecordedInstallments.length})</span>
            {allRecordedInstallments.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                  activeBudgetTab === 'payment_log' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-900'
                }`}
              >
                {formatCurr(totalPaid)}
              </span>
            )}
          </button>
        </div>

        {activeBudgetTab === 'payment_log' && (
          <div className="relative w-full sm:max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              placeholder="Search payer, check #, vendor..."
              value={paymentLogSearch}
              onChange={(e) => setPaymentLogSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 sm:py-1.5 rounded-xl bg-white border border-stone-200 text-stone-800 text-base sm:text-xs focus:outline-hidden focus:ring-2 focus:ring-amber-500 shadow-2xs"
            />
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: ALL EXPENSES & CONTRACTS TABLE                             */}
      {/* ================================================================= */}
      {activeBudgetTab === 'expenses' && (
        <div className="space-y-4 animate-in fade-in duration-150">
          {/* Filter Tabs */}
          <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-stone-200 shadow-xs flex flex-wrap gap-2.5 sm:gap-4 items-center justify-between text-xs">
            <div className="flex items-center gap-2 flex-1 sm:flex-initial min-w-[140px]">
              <span className="font-semibold text-stone-600 shrink-0">Category:</span>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-800 text-base sm:text-xs focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              >
                <option value="all">All Categories</option>
                <option value="Venue & Catering">Venue & Catering</option>
                <option value="Decor & Mandap">Decor & Mandap</option>
                <option value="Photography & Film">Photography & Film</option>
                <option value="Outfits & Jewellery">Outfits & Jewellery</option>
                <option value="Bridal MUA & Mehendi">Bridal MUA & Mehendi</option>
                <option value="Music, Dhol & Entertainment">Music, Dhol & Entertainment</option>
                <option value="Pandit & Rituals">Pandit & Rituals</option>
                <option value="Accommodations & Transport">Accommodations & Transport</option>
              </select>
            </div>

            <div className="flex items-center gap-2 flex-1 sm:flex-initial min-w-[130px]">
              <span className="font-semibold text-stone-600 shrink-0">Paid By:</span>
              <select
                value={selectedSplit}
                onChange={(e) => setSelectedSplit(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-stone-800 text-base sm:text-xs focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              >
                <option value="all">All Splits</option>
                <option value="bride_side">Bride Side</option>
                <option value="groom_side">Groom Side</option>
                <option value="split_50_50">50-50 Split</option>
                <option value="couple">Couple</option>
              </select>
            </div>
          </div>

          {/* Mobile Expenses Card List */}
          <div className="sm:hidden space-y-3">
            {filteredItems.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-stone-200 text-center">
                <p className="text-sm font-semibold text-stone-700">No expenses recorded yet</p>
                <p className="text-xs text-stone-400 mt-1">
                  Click "Add Expense Item" to track vendor deposits and family split payments.
                </p>
              </div>
            ) : (
              filteredItems.map((item) => {
                const pending = item.actualCost - item.paidAmount;
                const instCount = item.installments?.length || 0;
                return (
                  <div key={item.id} className="bg-white p-4 rounded-2xl border border-stone-200 shadow-xs space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-stone-900 text-sm">{item.title}</h4>
                        <p className="text-xs text-stone-500 font-medium">{item.category}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.paidBy === 'bride_side'
                            ? 'bg-rose-100 text-rose-800'
                            : item.paidBy === 'groom_side'
                            ? 'bg-blue-100 text-blue-800'
                            : item.paidBy === 'split_50_50'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-purple-100 text-purple-800'
                        }`}
                      >
                        {item.paidBy.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 text-xs">
                      <div>
                        <span className="text-stone-500 block text-[10px]">Total Cost</span>
                        <strong className="text-stone-900 text-sm">{formatCurr(item.actualCost)}</strong>
                      </div>
                      <div className="text-right">
                        <span className="text-emerald-700 font-bold block">Paid: {formatCurr(item.paidAmount)}</span>
                        <span className="text-rose-700 font-semibold text-[11px] block">Due: {formatCurr(pending)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            item.status === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : item.status === 'partial'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {item.status.toUpperCase()}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPayingItem(item)}
                          className="flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[10px] tap-button active:scale-95"
                        >
                          <CreditCard className="w-3 h-3 text-amber-700" />
                          <span>{instCount > 0 ? `${instCount} Logged` : '+ Pay'}</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleOpenEdit(item)}
                          className="p-1.5 px-3 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete "${item.title}"?`)) {
                              deleteBudgetItem(item.id);
                            }
                          }}
                          className="p-1.5 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Expenses Table */}
          <div className="hidden sm:block bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-stone-100/90 border-b border-stone-200 text-stone-700 font-bold uppercase tracking-wider">
                    <th className="py-3 px-4">Item / Description</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Cost</th>
                    <th className="py-3 px-4">Paid / Due / Installments</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4">Split Assignment</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center">
                        <p className="text-sm font-semibold text-stone-700">No expenses recorded yet</p>
                        <p className="text-xs text-stone-400 mt-1">
                          Click "Add Expense Item" to track vendor deposits, venue fees, and family split payments.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => {
                      const pending = item.actualCost - item.paidAmount;
                      const instCount = item.installments?.length || 0;
                      return (
                        <tr key={item.id} className="hover:bg-stone-50/70 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-stone-900">{item.title}</div>
                            <div className="text-[11px] text-stone-400">Est: {formatCurr(item.estimatedCost)}</div>
                          </td>
                          <td className="py-3.5 px-4 text-stone-600 font-medium">{item.category}</td>
                          <td className="py-3.5 px-4 font-bold text-stone-900">{formatCurr(item.actualCost)}</td>
                          <td className="py-3.5 px-4">
                            <div className="text-emerald-700 font-semibold">
                              Paid: {formatCurr(item.paidAmount)}
                            </div>
                            <div className="text-rose-700 text-[11px]">
                              Due: {formatCurr(pending)}
                            </div>
                            <button
                              type="button"
                              onClick={() => setPayingItem(item)}
                              className="mt-1.5 flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-[10px] border border-amber-300 transition-all cursor-pointer tap-button active:scale-95 shadow-2xs"
                              title="Record or inspect milestone installment payments"
                            >
                              <CreditCard className="w-3 h-3 text-amber-700" />
                              <span>{instCount > 0 ? `${instCount} Installment${instCount === 1 ? '' : 's'}` : '+ Record Payment'}</span>
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-stone-600">
                            <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-stone-400" />
                              <span>{new Date(item.dueDate).toLocaleDateString()}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                item.paidBy === 'bride_side'
                                  ? 'bg-rose-100 text-rose-800'
                                  : item.paidBy === 'groom_side'
                                  ? 'bg-blue-100 text-blue-800'
                                  : item.paidBy === 'split_50_50'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-purple-100 text-purple-800'
                              }`}
                            >
                              {item.paidBy === 'bride_side'
                                ? 'Bride Side'
                                : item.paidBy === 'groom_side'
                                ? 'Groom Side'
                                : item.paidBy === 'split_50_50'
                                ? '50-50 Split'
                                : 'Couple'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                item.status === 'paid'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : item.status === 'partial'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {item.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleOpenEdit(item)}
                                className="p-1 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                                title="Edit Expense"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  if (confirm(`Delete "${item.title}"?`)) deleteBudgetItem(item.id);
                                }}
                                className="p-1 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Delete Expense"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: FULL PAYMENT INSTALLMENT AUDIT LEDGER                      */}
      {/* ================================================================= */}
      {activeBudgetTab === 'payment_log' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Summary metrics row for payment installments */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
              <div className="text-[10px] uppercase font-bold text-stone-400">Total Payments Recorded</div>
              <div className="text-xl font-bold font-mono text-stone-900 mt-0.5">{formatCurr(totalPaid)}</div>
              <div className="text-[11px] text-stone-500">{allRecordedInstallments.length} milestone payments logged</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-rose-200/80 shadow-2xs">
              <div className="text-[10px] uppercase font-bold text-rose-700">Bride Side Real Funds Paid</div>
              <div className="text-xl font-bold font-mono text-rose-800 mt-0.5">{formatCurr(brideRealPaid)}</div>
              <div className="text-[11px] text-stone-500">Ladkiwale verified payments</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-blue-200/80 shadow-2xs">
              <div className="text-[10px] uppercase font-bold text-blue-700">Groom Side Real Funds Paid</div>
              <div className="text-xl font-bold font-mono text-blue-800 mt-0.5">{formatCurr(groomRealPaid)}</div>
              <div className="text-[11px] text-stone-500">Ladkewale verified payments</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-amber-200/80 shadow-2xs">
              <div className="text-[10px] uppercase font-bold text-amber-700">Remaining Balance Due</div>
              <div className="text-xl font-bold font-mono text-amber-800 mt-0.5">{formatCurr(totalPending)}</div>
              <div className="text-[11px] text-stone-500">Across all contracts</div>
            </div>
          </div>

          {/* Table of Installments */}
          <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
            {filteredInstallments.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <Receipt className="w-8 h-8 text-stone-300 mx-auto" />
                <h4 className="font-bold text-stone-800 text-sm">No payment installments found</h4>
                <p className="text-xs text-stone-400 max-w-sm mx-auto">
                  Click "+ Record Payment" on any expense item to log date, payer family, and check/Zelle details as payments happen over time.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Installments Card View */}
                <div className="sm:hidden divide-y divide-stone-100">
                  {filteredInstallments.map((inst) => {
                    const parentItem = budgetItems.find((b) => b.id === inst.budgetItemId);
                    const formattedDate = new Date(inst.date + 'T00:00:00').toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    });

                    return (
                      <div key={inst.id} className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs text-stone-500 font-medium">
                            <Calendar className="w-3.5 h-3.5 text-stone-400" />
                            <span>{formattedDate}</span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              inst.paidBy === 'bride_side'
                                ? 'bg-rose-100 text-rose-800 border-rose-300'
                                : inst.paidBy === 'groom_side'
                                ? 'bg-blue-100 text-blue-800 border-blue-300'
                                : inst.paidBy === 'split_50_50'
                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                : 'bg-purple-100 text-purple-800 border-purple-300'
                            }`}
                          >
                            {inst.paidBy === 'bride_side'
                              ? "Bride's Family"
                              : inst.paidBy === 'groom_side'
                              ? "Groom's Family"
                              : inst.paidBy === 'split_50_50'
                              ? '50-50 Split'
                              : 'Couple'}
                          </span>
                        </div>

                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-stone-900 text-sm">{inst.budgetItemTitle}</div>
                            <div className="text-[11px] text-stone-400">{inst.budgetItemCategory}</div>
                          </div>
                          <div className="font-bold font-mono text-emerald-800 text-base shrink-0">
                            {formatCurr(inst.amount)}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1.5 text-xs border-t border-stone-50">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium text-[10px] border border-stone-200">
                              {inst.paymentMethod || 'Other'}
                            </span>
                            {inst.referenceNote && (
                              <span className="italic text-stone-600 text-[11px] truncate max-w-[150px]">
                                &ldquo;{inst.referenceNote}&rdquo;
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => parentItem && setPayingItem(parentItem)}
                            className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-amber-100 text-amber-950 font-bold text-xs transition-colors cursor-pointer tap-button active:scale-95 shrink-0"
                          >
                            Manage →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Installments Table View */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-stone-100/90 border-b border-stone-200 text-stone-700 font-bold uppercase tracking-wider">
                        <th className="py-3 px-4">Payment Date</th>
                        <th className="py-3 px-4">Expense Item</th>
                        <th className="py-3 px-4">Amount Paid</th>
                        <th className="py-3 px-4">Who Paid</th>
                        <th className="py-3 px-4">Method</th>
                        <th className="py-3 px-4">Reference Note / Milestone</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {filteredInstallments.map((inst) => {
                        const parentItem = budgetItems.find((b) => b.id === inst.budgetItemId);
                        const formattedDate = new Date(inst.date + 'T00:00:00').toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        });
                        return (
                          <tr key={inst.id} className="hover:bg-stone-50/70 transition-colors">
                            <td className="py-3.5 px-4 font-medium text-stone-700 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-stone-400" />
                                <span>{formattedDate}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-stone-900">{inst.budgetItemTitle}</div>
                              <div className="text-[11px] text-stone-400">{inst.budgetItemCategory}</div>
                            </td>
                            <td className="py-3.5 px-4 font-bold font-mono text-emerald-800 text-sm">
                              {formatCurr(inst.amount)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                  inst.paidBy === 'bride_side'
                                    ? 'bg-rose-100 text-rose-800 border-rose-300'
                                    : inst.paidBy === 'groom_side'
                                    ? 'bg-blue-100 text-blue-800 border-blue-300'
                                    : inst.paidBy === 'split_50_50'
                                    ? 'bg-amber-100 text-amber-800 border-amber-300'
                                    : 'bg-purple-100 text-purple-800 border-purple-300'
                                }`}
                              >
                                {inst.paidBy === 'bride_side'
                                  ? "Bride's Family"
                                  : inst.paidBy === 'groom_side'
                                  ? "Groom's Family"
                                  : inst.paidBy === 'split_50_50'
                                  ? '50-50 Split'
                                  : 'Couple'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium text-[11px] border border-stone-200">
                                {inst.paymentMethod || 'Other'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-stone-600 max-w-xs truncate">
                              {inst.referenceNote ? (
                                <span className="italic text-stone-800 font-medium">"{inst.referenceNote}"</span>
                              ) : (
                                <span className="text-stone-400">—</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => parentItem && setPayingItem(parentItem)}
                                className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-amber-100 text-amber-950 font-bold text-xs transition-colors cursor-pointer"
                              >
                                Manage →
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Expense Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Edit Expense Item' : 'Add New Expense Item'}
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="font-semibold text-stone-700 block mb-1">Expense Title *</label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g. Wedding Photography 3-day package"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-stone-700 block mb-1">Category *</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500 bg-white"
              >
                <option value="Venue & Catering">Venue & Catering</option>
                <option value="Decor & Mandap">Decor & Mandap</option>
                <option value="Photography & Film">Photography & Film</option>
                <option value="Outfits & Jewellery">Outfits & Jewellery</option>
                <option value="Bridal MUA & Mehendi">Bridal MUA & Mehendi</option>
                <option value="Music, Dhol & Entertainment">Music, Dhol & Entertainment</option>
                <option value="Pandit & Rituals">Pandit & Rituals</option>
                <option value="Accommodations & Transport">Accommodations & Transport</option>
                <option value="Favors & Invites">Favors & Invites</option>
                <option value="Miscellaneous">Miscellaneous</option>
              </select>
            </div>

            <div>
              <label className="font-semibold text-stone-700 block mb-1">Paid By (Family Split) *</label>
              <select
                value={formData.paidBy}
                onChange={(e) => setFormData({ ...formData, paidBy: e.target.value as any })}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500 bg-white"
              >
                <option value="split_50_50">Split 50-50 Shared</option>
                <option value="bride_side">Bride's Family (Ladkiwale)</option>
                <option value="groom_side">Groom's Family (Ladkewale)</option>
                <option value="couple">Couple</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="font-semibold text-stone-700 block mb-1">Estimated Cost</label>
              <input
                type="number"
                min={0}
                value={formData.estimatedCost}
                onChange={(e) => setFormData({ ...formData, estimatedCost: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="font-semibold text-stone-700 block mb-1">Actual / Agreed Cost *</label>
              <input
                type="number"
                min={0}
                required
                value={formData.actualCost}
                onChange={(e) => setFormData({ ...formData, actualCost: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="font-semibold text-stone-700 block mb-1">Advance / Paid So Far *</label>
              <input
                type="number"
                min={0}
                required
                value={formData.paidAmount}
                onChange={(e) => setFormData({ ...formData, paidAmount: parseInt(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-stone-700 block mb-1">Balance Due Date</label>
            <input
              type="date"
              value={formData.dueDate}
              onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="pt-4 border-t border-stone-200 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-stone-300 text-stone-600 hover:bg-stone-50 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold shadow-sm"
            >
              {editingItem ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Catering & Per-Plate Calculator Modal */}
      <Modal
        isOpen={isCalculatorOpen}
        onClose={() => setIsCalculatorOpen(false)}
        title="Desi Catering & Per-Plate Cost Calculator"
        maxWidth="2xl"
      >
        <div className="space-y-5 text-xs">
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-stone-700 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-900 block">USA Desi Catering Reality Check</span>
              Indian caterers (e.g. Moghul) bill per-adult-plate, discounted child plates, required vendor meals, mobile kitchen transport trailers, 10–20% staff gratuity, and state sales tax. Use this to prevent five-figure surprises!
            </div>
          </div>

          <div>
            <label className="font-semibold text-stone-700 block mb-1">Event / Banquet Label *</label>
            <input
              type="text"
              value={calcData.eventName}
              onChange={(e) => setCalcData({ ...calcData, eventName: e.target.value })}
              placeholder="e.g. Reception Dinner Banquet or Wedding Day Lunch"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
              <span className="font-bold text-stone-900 block">Adult Guests</span>
              <div>
                <label className="text-[10px] text-stone-500 block">Count</label>
                <input
                  type="number"
                  min={0}
                  value={calcData.adultCount}
                  onChange={(e) => setCalcData({ ...calcData, adultCount: parseInt(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-stone-500 block">Rate / Plate ($)</label>
                <input
                  type="number"
                  min={0}
                  value={calcData.adultRate}
                  onChange={(e) => setCalcData({ ...calcData, adultRate: parseInt(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                />
              </div>
              <div className="text-right text-[11px] font-bold text-stone-800 pt-1 border-t border-stone-200">
                {formatCurr(calcData.adultCount * calcData.adultRate)}
              </div>
            </div>

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
              <span className="font-bold text-stone-900 block">Children (Half Plate)</span>
              <div>
                <label className="text-[10px] text-stone-500 block">Count</label>
                <input
                  type="number"
                  min={0}
                  value={calcData.kidsCount}
                  onChange={(e) => setCalcData({ ...calcData, kidsCount: parseInt(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-stone-500 block">Rate / Plate ($)</label>
                <input
                  type="number"
                  min={0}
                  value={calcData.kidsRate}
                  onChange={(e) => setCalcData({ ...calcData, kidsRate: parseInt(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                />
              </div>
              <div className="text-right text-[11px] font-bold text-stone-800 pt-1 border-t border-stone-200">
                {formatCurr(calcData.kidsCount * calcData.kidsRate)}
              </div>
            </div>

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
              <span className="font-bold text-stone-900 block">Vendor Crew Meals</span>
              <div>
                <label className="text-[10px] text-stone-500 block">Count (Photo, DJ, AV)</label>
                <input
                  type="number"
                  min={0}
                  value={calcData.vendorCount}
                  onChange={(e) => setCalcData({ ...calcData, vendorCount: parseInt(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-stone-500 block">Rate / Plate ($)</label>
                <input
                  type="number"
                  min={0}
                  value={calcData.vendorRate}
                  onChange={(e) => setCalcData({ ...calcData, vendorRate: parseInt(e.target.value) || 0 })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white"
                />
              </div>
              <div className="text-right text-[11px] font-bold text-stone-800 pt-1 border-t border-stone-200">
                {formatCurr(calcData.vendorCount * calcData.vendorRate)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-stone-700 block mb-1">Staff & Transport Fee ($)</label>
              <input
                type="number"
                min={0}
                value={calcData.staffTransportFee}
                onChange={(e) => setCalcData({ ...calcData, staffTransportFee: parseInt(e.target.value) || 0 })}
                placeholder="e.g. 6200"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white"
              />
            </div>
            <div>
              <label className="font-semibold text-stone-700 block mb-1">Service Gratuity (%)</label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={30}
                value={calcData.gratuityPercent}
                onChange={(e) => setCalcData({ ...calcData, gratuityPercent: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white"
              />
            </div>
            <div>
              <label className="font-semibold text-stone-700 block mb-1">Sales Tax (%)</label>
              <input
                type="number"
                step="0.125"
                min={0}
                max={15}
                value={calcData.salesTaxPercent}
                onChange={(e) => setCalcData({ ...calcData, salesTaxPercent: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white"
              />
            </div>
          </div>

          {/* Breakdown summary card */}
          {(() => {
            const foodSub =
              calcData.adultCount * calcData.adultRate +
              calcData.kidsCount * calcData.kidsRate +
              calcData.vendorCount * calcData.vendorRate;
            const gratuityAmt = Math.round(foodSub * (calcData.gratuityPercent / 100));
            const taxAmt = Math.round(foodSub * (calcData.salesTaxPercent / 100));
            const grandTotal = foodSub + calcData.staffTransportFee + gratuityAmt + taxAmt;

            return (
              <div className="p-4 rounded-2xl bg-stone-900 text-stone-100 space-y-2">
                <div className="flex justify-between text-xs text-stone-300">
                  <span>Food Plates Subtotal ({calcData.adultCount + calcData.kidsCount + calcData.vendorCount} total plates):</span>
                  <span className="font-semibold text-white">{formatCurr(foodSub)}</span>
                </div>
                <div className="flex justify-between text-xs text-stone-300">
                  <span>Staff Travel & Mobile Kitchen Transport:</span>
                  <span className="font-semibold text-white">{formatCurr(calcData.staffTransportFee)}</span>
                </div>
                <div className="flex justify-between text-xs text-stone-300">
                  <span>Service Gratuity ({calcData.gratuityPercent}%):</span>
                  <span className="font-semibold text-white">{formatCurr(gratuityAmt)}</span>
                </div>
                <div className="flex justify-between text-xs text-stone-300">
                  <span>Sales Tax ({calcData.salesTaxPercent}%):</span>
                  <span className="font-semibold text-white">{formatCurr(taxAmt)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-stone-700 text-sm font-bold">
                  <span className="text-amber-400">Grand Total Catering Commitment:</span>
                  <span className="text-amber-400 text-base">{formatCurr(grandTotal)}</span>
                </div>
              </div>
            );
          })()}

          <div className="pt-3 border-t border-stone-200 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsCalculatorOpen(false)}
              className="px-4 py-2 rounded-xl border border-stone-300 text-stone-600 hover:bg-stone-50 font-medium"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSaveCateringFromCalculator}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-rose-700 text-white font-semibold shadow-md shadow-rose-900/20 hover:opacity-95"
            >
              Save Catering Package to Budget
            </button>
          </div>
        </div>
      </Modal>

      {/* Shortlist Budget Scenario Simulator */}
      <ShortlistBudgetModal
        isOpen={isSimulatorOpen}
        onClose={() => setIsSimulatorOpen(false)}
      />

      {/* Record Payment Installment Modal */}
      {(() => {
        const livePayingItem = payingItem ? budgetItems.find((b) => b.id === payingItem.id) || payingItem : null;
        if (!livePayingItem) return null;
        return (
          <RecordPaymentModal
            isOpen={!!payingItem}
            onClose={() => setPayingItem(null)}
            target={{
              type: 'budget',
              id: livePayingItem.id,
              title: livePayingItem.title,
              category: livePayingItem.category,
              totalAmount: livePayingItem.actualCost,
              defaultPaidBy: livePayingItem.paidBy,
            }}
            installments={livePayingItem.installments || []}
          />
        );
      })()}
      {/* Unified Contract Cost & Payment Timeline Modal */}
      <ContractAndPaymentsModal
        isOpen={Boolean(contractModalTarget)}
        onClose={() => setContractModalTarget(null)}
        target={contractModalTarget}
      />

      {/* Wedding-Day Tipping & Cash Envelope Calculator */}
      <TippingCalculatorModal
        isOpen={isTippingOpen}
        onClose={() => setIsTippingOpen(false)}
      />
    </div>
  );
}
