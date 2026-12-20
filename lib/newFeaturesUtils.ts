import {
  BudgetItem,
  TippingEnvelopePlan,
  Vendor,
  WeddingEvent,
  WeddingProfile,
  Guest,
} from './types';

export interface BillBreakdown {
  totalCash: number;
  hundreds: number;
  fifties: number;
  twenties: number;
  tens: number;
  fives: number;
  ones: number;
}

/**
 * Compute optimal bank-teller bill counts ($100, $50, $20, $10, $5, $1)
 * for all cash tipping envelopes.
 */
export function calculateCashBillBreakdown(
  envelopes: Pick<TippingEnvelopePlan, 'tipAmount' | 'gratuityIncludedInContract'>[]
): BillBreakdown {
  let hundreds = 0;
  let fifties = 0;
  let twenties = 0;
  let tens = 0;
  let fives = 0;
  let ones = 0;
  let totalCash = 0;

  for (const env of envelopes) {
    if (env.gratuityIncludedInContract) continue;
    let amt = Math.max(0, Math.round(env.tipAmount || 0));
    if (amt <= 0) continue;
    totalCash += amt;

    hundreds += Math.floor(amt / 100);
    amt %= 100;
    fifties += Math.floor(amt / 50);
    amt %= 50;
    twenties += Math.floor(amt / 20);
    amt %= 20;
    tens += Math.floor(amt / 10);
    amt %= 10;
    fives += Math.floor(amt / 5);
    amt %= 5;
    ones += amt;
  }

  return { totalCash, hundreds, fifties, twenties, tens, fives, ones };
}

/**
 * Suggest standard Desi-American wedding tip & detect if mandatory gratuity
 * is already baked into the vendor's signed contract (prevents double-tipping!).
 */
export function getSuggestedTipForVendor(vendor: Vendor): {
  suggestedTip: number;
  gratuityIncluded: boolean;
  rationale: string;
} {
  const details = vendor.categoryDetails || {};
  const notesLower = `${vendor.notes || ''} ${String(details.cancellationPolicy || '')} ${String(details.extraCharges || '')}`.toLowerCase();
  const hasMandatoryGratuity =
    details.mandatoryGratuity === true ||
    String(details.mandatoryGratuity || '').toLowerCase() === 'true' ||
    /mandatory\s+gratuity|gratuity\s+(is\s+)?included|service\s+charge\s+included|20%\s+gratuity\s+added/i.test(
      notesLower
    );

  if (hasMandatoryGratuity) {
    return {
      suggestedTip: 0,
      gratuityIncluded: true,
      rationale: 'Gratuity is already included in the signed contract — no extra cash tip required.',
    };
  }

  switch (vendor.category) {
    case 'Choreographer & DJ':
    case 'Lighting & AV Production':
      return {
        suggestedTip: 200,
        gratuityIncluded: false,
        rationale: 'Standard DJ/MC & AV crew tip ($150–$300 total or $50–$100 per crew member).',
      };
    case 'Photographer & Cinematographer':
      return {
        suggestedTip: 300,
        gratuityIncluded: false,
        rationale: 'Typical multi-crew photo/video tip ($75–$100 per shooter/assistant).',
      };
    case 'Wedding Planner & Coordinator':
      return {
        suggestedTip: 300,
        gratuityIncluded: false,
        rationale: 'Day-of coordinator & assistant team ($200–$500 based on multi-day workload).',
      };
    case 'Mandap & Floral Decorator':
      return {
        suggestedTip: 200,
        gratuityIncluded: false,
        rationale: 'Setup & strike crew tip ($25–$50 per floral/mandap installer).',
      };
    case 'Catering':
      return {
        suggestedTip: 250,
        gratuityIncluded: false,
        rationale: 'Catering captain & live-station chefs (verify service charge on invoice first).',
      };
    case 'Bridal MUA & Hair':
      return {
        suggestedTip: 150,
        gratuityIncluded: false,
        rationale: '15%–20% for hair & makeup artists if not already in contract.',
      };
    case 'Pandit Ji':
      return {
        suggestedTip: 101,
        gratuityIncluded: false,
        rationale: 'Auspicious Dakshina cash envelope ($101 / $151 / $251) handed after Pheras.',
      };
    case 'Baraat & Farewell Transport':
      return {
        suggestedTip: 100,
        gratuityIncluded: false,
        rationale: '15%–20% for Baraat horse handler, vintage car chauffeur, or shuttle driver.',
      };
    case 'Mehendi Artist':
      return {
        suggestedTip: 100,
        gratuityIncluded: false,
        rationale: '15%–20% tip for bridal & guest Mehendi artists.',
      };
    default:
      return {
        suggestedTip: 100,
        gratuityIncluded: false,
        rationale: 'Standard wedding-day appreciation envelope.',
      };
  }
}

export function buildTippingEnvelopesFromVendors(
  vendors: Vendor[],
  existingInput: TippingEnvelopePlan[] | Record<string, TippingEnvelopePlan>
): TippingEnvelopePlan[] {
  const existing = Array.isArray(existingInput)
    ? existingInput
    : Object.values(existingInput || {});
  const existingByVendorId = new Map<string, TippingEnvelopePlan>();
  for (const plan of existing) {
    if (plan.vendorId) existingByVendorId.set(plan.vendorId, plan);
  }

  const confirmedVendors = vendors.filter(
    (v) => v.status === 'confirmed' || v.status === 'completed' || v.status === 'negotiating'
  );

  const synced: TippingEnvelopePlan[] = confirmedVendors.map((v) => {
    const saved = existingByVendorId.get(v.id);
    const suggestion = getSuggestedTipForVendor(v);
    if (saved) {
      return {
        ...saved,
        id: saved.id || `tip_${v.id}`,
        vendorId: v.id,
        vendorName: v.name,
        category: v.category,
        suggestedTip: suggestion.suggestedTip,
        gratuityIncludedInContract: Boolean(saved.gratuityIncludedInContract || suggestion.gratuityIncluded),
      };
    }
    return {
      id: `tip_${v.id}`,
      vendorId: v.id,
      vendorName: v.name,
      category: v.category,
      suggestedTip: suggestion.suggestedTip,
      tipAmount: suggestion.suggestedTip,
      gratuityIncludedInContract: suggestion.gratuityIncluded,
      assignedTo: 'Best Man / Coordinator',
      notes: suggestion.rationale,
      handedOut: false,
      packed: false,
    };
  });

  // Preserve custom envelopes not tied to a vendorId
  const customOnly = existing.filter((e) => !e.vendorId);
  return [...synced, ...customOnly];
}

// ---------------------------------------------------------------------------
// Master Contract Deadline & Countdown Radar
// ---------------------------------------------------------------------------

export interface DeadlineRadarItem {
  id: string;
  title: string;
  subtitle: string;
  dueDate: string; // YYYY-MM-DD
  daysUntil: number;
  urgency: 'overdue' | 'urgent' | 'upcoming' | 'later';
  source: 'payment' | 'contract' | 'checklist';
  amount?: number;
  href: string;
}

function diffDays(targetIso: string, todayIso: string): number {
  const t = new Date(`${targetIso}T12:00:00`).getTime();
  const n = new Date(`${todayIso}T12:00:00`).getTime();
  if (Number.isNaN(t) || Number.isNaN(n)) return 999;
  return Math.round((t - n) / (1000 * 60 * 60 * 24));
}

function subtractDaysIso(baseIso: string, days: number): string | null {
  const d = new Date(`${baseIso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
}

function classifyUrgency(daysUntil: number): DeadlineRadarItem['urgency'] {
  if (daysUntil < 0) return 'overdue';
  if (daysUntil <= 14) return 'urgent';
  if (daysUntil <= 45) return 'upcoming';
  return 'later';
}

/**
 * Aggregates upcoming payment milestones, contract cutoffs (e.g. "120d prior", "30 days before"),
 * and incomplete ceremony checklist tasks into a single urgency-sorted radar.
 * Strictly strips financial payment milestones & dollar figures when `isReadOnly` is true.
 */
export function buildDeadlineRadarItems(params: {
  weddingDate?: string;
  vendors: Vendor[];
  budgetItems: BudgetItem[];
  events: WeddingEvent[];
  isReadOnly: boolean;
  todayIso?: string;
}): DeadlineRadarItem[] {
  const todayIso = params.todayIso || new Date().toISOString().split('T')[0];
  const items: DeadlineRadarItem[] = [];

  // 1. Payment milestones (Owner / Editors ONLY — hidden from View-Only collaborators!)
  if (!params.isReadOnly) {
    for (const b of params.budgetItems) {
      for (const m of b.paymentSchedule || []) {
        if (m.status === 'paid' || !m.dueDate) continue;
        const d = diffDays(m.dueDate, todayIso);
        items.push({
          id: `pay_${b.id}_${m.id}`,
          title: `${b.title} — ${m.label}`,
          subtitle: `Payment milestone due ${m.dueDate}`,
          dueDate: m.dueDate,
          daysUntil: d,
          urgency: classifyUrgency(d),
          source: 'payment',
          amount: m.amount,
          href: '/dashboard/budget',
        });
      }
    }
  }

  // 2. Contract deadlines parsed from vendor keyDeadlines / notes (e.g. "120d prior", "60 days before")
  if (params.weddingDate) {
    for (const v of params.vendors) {
      if (v.status !== 'confirmed' && v.status !== 'negotiating') continue;
      const keyDeadlinesStr = String(v.categoryDetails?.keyDeadlines || '');
      const cancelStr = String(v.categoryDetails?.cancellationPolicy || '');
      const text = `${keyDeadlinesStr} ${cancelStr}`;
      if (!text.trim()) continue;

      // Match phrases like "120d prior", "60 days before", "30-day cutoff"
      const regex = /(\d{1,3})\s*(?:d|day|days)[-\s]*(?:prior|before|out|cutoff|notice)/gi;
      const seenDays = new Set<number>();
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        const daysBefore = parseInt(match[1], 10);
        if (!Number.isFinite(daysBefore) || daysBefore <= 0 || daysBefore > 365 || seenDays.has(daysBefore)) {
          continue;
        }
        seenDays.add(daysBefore);
        const dueDate = subtractDaysIso(params.weddingDate, daysBefore);
        if (!dueDate) continue;
        const d = diffDays(dueDate, todayIso);
        items.push({
          id: `contract_${v.id}_${daysBefore}`,
          title: `${v.name} — ${daysBefore}-Day Contract Cutoff`,
          subtitle: keyDeadlinesStr.slice(0, 90) || `Verify headcount/schedule ${daysBefore} days prior`,
          dueDate,
          daysUntil: d,
          urgency: classifyUrgency(d),
          source: 'contract',
          href: '/dashboard/contracts',
        });
      }
    }
  }

  // 3. Incomplete ceremony checklists (only when event has a date)
  for (const ev of params.events) {
    if (!ev.date) continue;
    const incomplete = (ev.checklist || []).filter((c) => !c.isArranged);
    if (incomplete.length === 0) continue;
    // Target completing checklist 14 days before the ceremony
    const targetDate = subtractDaysIso(ev.date, 14) || ev.date;
    const d = diffDays(targetDate, todayIso);
    items.push({
      id: `check_${ev.id}`,
      title: `${ev.name} — ${incomplete.length} Checklist Item${incomplete.length > 1 ? 's' : ''} Open`,
      subtitle: `Next: ${incomplete[0].title}`,
      dueDate: targetDate,
      daysUntil: d,
      urgency: classifyUrgency(d),
      source: 'checklist',
      href: '/dashboard/itinerary',
    });
  }

  return items.sort((a, b) => a.daysUntil - b.daysUntil);
}

// ---------------------------------------------------------------------------
// WhatsApp RSVP Chaser & Broadcast Helper
// ---------------------------------------------------------------------------

export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const normalized = digits.length === 10 ? `1${digits}` : digits;
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function renderWhatsAppTemplate(
  template: string,
  guest: Pick<Guest, 'name' | 'adultsCount' | 'kidsCount'>,
  wedding: Pick<WeddingProfile, 'brideName' | 'groomName' | 'startDate' | 'city' | 'slug'> | null,
  rsvpUrl?: string
): string {
  const coupleName = wedding ? `${wedding.brideName} & ${wedding.groomName}` : 'our wedding';
  const weddingDate = wedding?.startDate || 'our wedding weekend';
  const venueCity = wedding?.city || 'the venue';
  const partySize = (guest.adultsCount || 1) + (guest.kidsCount || 0);
  return template
    .replace(/\{guestName\}/g, guest.name)
    .replace(/\{partySize\}/g, String(partySize))
    .replace(/\{coupleName\}/g, coupleName)
    .replace(/\{weddingDate\}/g, weddingDate)
    .replace(/\{venueCity\}/g, venueCity)
    .replace(/\{rsvpUrl\}/g, rsvpUrl || '');
}

// ---------------------------------------------------------------------------
// Ask Vivaah AI Copilot — Deterministic Local Intelligence Engine
// ---------------------------------------------------------------------------

export interface VivaahCopilotContext {
  coupleName: string;
  weddingDate: string;
  city: string;
  isReadOnly: boolean;
  totalBudget?: number;
  totalCommitted?: number;
  totalPaid?: number;
  guestCount: number;
  attendingHeadcount: number;
  pendingRsvpCount: number;
  eventTitles: string[];
  confirmedVendors: { name: string; category: string }[];
  upcomingDeadlines: { title: string; dueDate: string; daysUntil: number }[];
}

export function generateLocalCopilotReply(question: string, ctx: VivaahCopilotContext): string {
  const q = question.toLowerCase();

  // Privacy guard for View-Only collaborators
  if (
    ctx.isReadOnly &&
    /\b(budget|cost|price|paid|deposit|tip|gratuity|spend|money|dollar|balance)\b/i.test(q)
  ) {
    return `You are currently viewing ${ctx.coupleName}'s plan in **View-Only** mode, so budgets, contract prices, and payment details are private to the couple and editors. I can still help with event timelines, guest counts (${ctx.guestCount} invited), ceremony checklists, and day-of logistics!`;
  }

  // 1. Budget / What-if questions
  if (/\b(budget|buffer|remaining|afford|cost|guest|per plate|what if|add \d+)\b/i.test(q)) {
    const budget = ctx.totalBudget || 0;
    const committed = ctx.totalCommitted || 0;
    const paid = ctx.totalPaid || 0;
    const remaining = Math.max(0, budget - committed);
    const addGuestsMatch = q.match(/(\d+)\s*(?:more\s*)?guests?/i);
    if (addGuestsMatch) {
      const extra = parseInt(addGuestsMatch[1], 10);
      const estPerGuest = 285;
      const impact = extra * estPerGuest;
      return `**Guest Count What-If (+${extra} guests)**\n\n- Estimated all-in Desi catering + bar + decor impact (~$${estPerGuest}/guest): **+$${impact.toLocaleString()}**\n- Your current remaining budget buffer: **$${remaining.toLocaleString()}** (Committed: $${committed.toLocaleString()} of $${budget.toLocaleString()})\n- Projected buffer after adding ${extra} guests: **$${Math.max(0, remaining - impact).toLocaleString()}**${remaining - impact < 0 ? ' (exceeds target budget — consider moving some guests to Tier B first!)' : ' (fits within your target budget!)'}`;
    }
    return `**Budget Snapshot for ${ctx.coupleName}**\n\n- **Target Budget:** $${budget.toLocaleString()}\n- **Committed Contracts:** $${committed.toLocaleString()}\n- **Paid to Date:** $${paid.toLocaleString()}\n- **Remaining Buffer:** $${remaining.toLocaleString()}\n- **Confirmed Vendors (${ctx.confirmedVendors.length}):** ${ctx.confirmedVendors.map((v) => v.name).join(', ') || 'None confirmed yet'}.\n\nTip: Check **Budget & Payments → Tipping & Cash Envelopes** to plan day-of cash envelopes without double-tipping contracts that already include mandatory gratuity.`;
  }

  // 2. Hotel room block / negotiation email
  if (/\b(hotel|room block|shuttle|negotiate|email|script|outreach)\b/i.test(q)) {
    return `**Hotel Room Block Outreach Email Draft**\n\nSubject: Wedding Room Block Inquiry — ${ctx.coupleName} (${ctx.weddingDate || 'Upcoming Weekend'})\n\nHi Sales Team,\n\nWe are hosting our South Asian wedding celebration in ${ctx.city || 'your area'} around ${ctx.weddingDate || 'our wedding weekend'} with approximately ${ctx.guestCount || 200} guests, many traveling from out of town.\n\nCould you please share availability and group rates for a **courtesy room block** of 20–30 rooms? Specifically, we'd love to know:\n1. Attrition terms (we prefer a courtesy block with zero penalty on unbooked rooms)\n2. Complimentary suite upgrade for the couple based on pickup\n3. Complimentary shuttle or discounted guest parking\n4. Early check-in / late checkout for Baraat morning & Reception night\n\nThank you!\n${ctx.coupleName}`;
  }

  // 3. Deadlines / next steps
  if (/\b(deadline|due|next|urgent|priority|todo|focus|behind)\b/i.test(q)) {
    const top = ctx.upcomingDeadlines.slice(0, 4);
    const list =
      top.length > 0
        ? top
            .map(
              (d) =>
                `- **${d.title}** — ${d.dueDate} (${d.daysUntil < 0 ? `${Math.abs(d.daysUntil)}d overdue` : `in ${d.daysUntil}d`})`
            )
            .join('\n')
        : '- No urgent contract or payment deadlines logged yet. Upload signed PDFs in **Contracts Vault** to auto-extract deadlines!';
    return `**Top Priorities for ${ctx.coupleName}**\n\n${list}\n\n- **Pending RSVPs:** ${ctx.pendingRsvpCount} guest households still awaiting response — use **Guests → WhatsApp Chaser** to send 1-click reminders.`;
  }

  // 4. Sangeet / Baraat / Reception timeline or Day-of advice
  if (/\b(baraat|sangeet|reception|timeline|schedule|entrance|mc|photo|shot)\b/i.test(q)) {
    return `**Day-Of Execution Checklist for ${ctx.coupleName}**\n\n- **Events Scheduled (${ctx.eventTitles.length}):** ${ctx.eventTitles.join(', ') || 'None added yet'}\n- **Baraat Tip:** Confirm mobile sound/Dhol arrival 30 minutes before Baraat start, and keep bottled water + safety pins with the Groom's Captain.\n- **Sangeet Tip:** Lock song tracks & MC intros in **Day-Of Studio → Sangeet Show** at least 7 days prior so your DJ gets one clean MP3/link sheet.\n- **Family Photos:** Group immediate family shots immediately after the ceremony using **Day-Of Studio → Photo Shot List** to avoid delaying Cocktail Hour.`;
  }

  // Default helpful summary
  return `Hi! I'm **Vivaah Copilot**, connected to **${ctx.coupleName}'s** live wedding plan (${ctx.eventTitles.length} ceremonies, ${ctx.guestCount} guests, ${ctx.confirmedVendors.length} confirmed vendors).\n\nHere are a few things you can ask me right now:\n- *"What if we add 25 more guests to our budget?"*\n- *"Draft a hotel room block negotiation email asking for a free shuttle"*\n- *"What are our most urgent upcoming deadlines?"*\n- *"Give me a Baraat & Reception day-of execution checklist"*`;
}
