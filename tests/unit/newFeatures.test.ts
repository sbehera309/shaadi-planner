import { describe, it, expect } from 'vitest';
import {
  buildTippingEnvelopesFromVendors,
  calculateCashBillBreakdown,
  getSuggestedTipForVendor,
  buildDeadlineRadarItems,
  buildWhatsAppUrl,
  renderWhatsAppTemplate,
  generateLocalCopilotReply,
} from '@/lib/newFeaturesUtils';
import { BudgetItem, Vendor, WeddingEvent } from '@/lib/types';

const makeVendor = (overrides: Partial<Vendor>): Vendor => ({
  id: 'v1',
  weddingId: 'w1',
  name: 'Sample Vendor',
  category: 'Choreographer & DJ',
  contactPerson: 'Alex',
  phone: '555-0100',
  agreedAmount: 5000,
  depositPaid: 1000,
  status: 'confirmed',
  notes: '',
  deliverables: [],
  ...overrides,
});

describe('Wedding-Day Tipping & Cash Envelope Calculator', () => {
  it('detects mandatory gratuity in contract and avoids double-tipping', () => {
    const glamVendor = makeVendor({
      id: 'v_mua',
      name: 'Luxury Glam Studio',
      category: 'Bridal MUA & Hair',
      categoryDetails: { mandatoryGratuity: true },
    });
    const suggestion = getSuggestedTipForVendor(glamVendor);
    expect(suggestion.gratuityIncluded).toBe(true);
    expect(suggestion.suggestedTip).toBe(0);
  });

  it('suggests auspicious Dakshina for Pandit Ji and crew tips for DJ', () => {
    const pandit = getSuggestedTipForVendor(makeVendor({ category: 'Pandit Ji' }));
    expect(pandit.gratuityIncluded).toBe(false);
    expect(pandit.suggestedTip).toBe(101);

    const dj = getSuggestedTipForVendor(makeVendor({ category: 'Choreographer & DJ' }));
    expect(dj.suggestedTip).toBe(200);
  });

  it('computes exact bank teller bill breakdown excluding contract-included gratuities', () => {
    const vendors = [
      makeVendor({ id: 'v_dj', name: 'Metro DJ', category: 'Choreographer & DJ' }), // $200
      makeVendor({ id: 'v_pandit', name: 'Pandit Sharma', category: 'Pandit Ji' }), // $101
      makeVendor({
        id: 'v_mua',
        name: 'Glam Team',
        category: 'Bridal MUA & Hair',
        categoryDetails: { mandatoryGratuity: true },
      }), // $0 (excluded)
    ];

    const envelopes = buildTippingEnvelopesFromVendors(vendors, []);
    const breakdown = calculateCashBillBreakdown(envelopes);
    expect(breakdown.totalCash).toBe(301);
    expect(breakdown.hundreds).toBe(3);
    expect(breakdown.fifties).toBe(0);
    expect(breakdown.twenties).toBe(0);
    expect(breakdown.ones).toBe(1);
  });
});

describe('Master Contract & Deadline Radar', () => {
  const sampleVendors: Vendor[] = [
    makeVendor({
      id: 'v_mua',
      name: 'Bridal Glam Co',
      category: 'Bridal MUA & Hair',
      status: 'confirmed',
      categoryDetails: {
        keyDeadlines: 'Final headcount due 120d prior; final balance due 30 days before wedding.',
      },
    }),
  ];

  const sampleBudget: BudgetItem[] = [
    {
      id: 'b1',
      weddingId: 'w1',
      title: 'Grand Ballroom',
      category: 'Venue & Catering',
      estimatedCost: 50000,
      actualCost: 50000,
      paidAmount: 10000,
      dueDate: '2027-07-01',
      paidBy: 'split_50_50',
      status: 'partial',
      paymentSchedule: [
        {
          id: 'm1',
          label: '2nd Installment',
          amount: 15000,
          dueDate: '2027-06-15',
          status: 'scheduled',
          paidBy: 'split_50_50',
        },
      ],
    },
  ];

  const sampleEvents: WeddingEvent[] = [
    {
      id: 'e1',
      weddingId: 'w1',
      name: 'Sangeet Night',
      type: 'sangeet',
      date: '2027-09-02',
      startTime: '18:00',
      endTime: '23:00',
      venueName: 'Country Club',
      venueAddress: '123 Main St',
      dressCode: 'Indo-Western',
      colorTheme: 'Emerald',
      bannerGradient: 'from-rose-800 to-amber-700',
      description: 'Music & dance',
      coordinatorName: 'Maya',
      coordinatorPhone: '555-0199',
      checklist: [
        { id: 'c1', title: 'Finalize Sangeet track list', category: 'Music, Sound & FX', isArranged: false },
      ],
    },
  ];

  it('extracts 120d and 30d contract cutoffs, payments, and open checklists for Editors', () => {
    const items = buildDeadlineRadarItems({
      weddingDate: '2027-09-03',
      vendors: sampleVendors,
      budgetItems: sampleBudget,
      events: sampleEvents,
      isReadOnly: false,
      todayIso: '2027-06-01',
    });

    const contractItems = items.filter((i) => i.source === 'contract');
    expect(contractItems).toHaveLength(2);
    expect(contractItems.map((c) => c.dueDate)).toContain('2027-05-06'); // 120d before Sep 3
    expect(contractItems.map((c) => c.dueDate)).toContain('2027-08-04'); // 30d before Sep 3

    const paymentItems = items.filter((i) => i.source === 'payment');
    expect(paymentItems).toHaveLength(1);
    expect(paymentItems[0].urgency).toBe('urgent'); // 14 days from June 1 to June 15
    expect(paymentItems[0].amount).toBe(15000);
  });

  it('strictly hides payment milestones when isReadOnly is true', () => {
    const items = buildDeadlineRadarItems({
      weddingDate: '2027-09-03',
      vendors: sampleVendors,
      budgetItems: sampleBudget,
      events: sampleEvents,
      isReadOnly: true,
      todayIso: '2027-06-01',
    });

    expect(items.filter((i) => i.source === 'payment')).toHaveLength(0);
    expect(items.some((i) => typeof i.amount === 'number')).toBe(false);
    expect(items.filter((i) => i.source === 'contract')).toHaveLength(2);
  });
});

describe('WhatsApp RSVP Chaser Helpers', () => {
  it('normalizes 10-digit US phone numbers and interpolates tokens', () => {
    const msg = renderWhatsAppTemplate(
      'Hi {guestName}! RSVP for {coupleName} on {weddingDate}: {rsvpUrl}',
      { name: 'Aarav Shah', adultsCount: 2, kidsCount: 1 },
      { brideName: 'Ananya', groomName: 'Arjun', startDate: '2027-09-03', city: 'NJ', slug: 'ananya-arjun' },
      'https://example.com/invite/ananya-arjun'
    );
    expect(msg).toContain('Hi Aarav Shah!');
    expect(msg).toContain('Ananya & Arjun');
    expect(msg).toContain('https://example.com/invite/ananya-arjun');

    const url = buildWhatsAppUrl('(555) 234-5678', msg);
    expect(url.startsWith('https://wa.me/15552345678?text=')).toBe(true);
  });
});

describe('Ask Vivaah AI Copilot Local Intelligence', () => {
  const baseCtx = {
    coupleName: 'Ananya & Arjun',
    weddingDate: '2027-09-03',
    city: 'New Jersey',
    isReadOnly: false,
    totalBudget: 250000,
    totalCommitted: 150000,
    totalPaid: 40000,
    guestCount: 180,
    attendingHeadcount: 140,
    pendingRsvpCount: 30,
    eventTitles: ['Sangeet', 'Wedding Ceremony', 'Reception'],
    confirmedVendors: [{ name: 'Metro DJ', category: 'Choreographer & DJ' }],
    upcomingDeadlines: [{ title: 'Ballroom 2nd Installment', dueDate: '2027-06-15', daysUntil: 14 }],
  };

  it('computes budget what-if impact for adding extra guests', () => {
    const reply = generateLocalCopilotReply('What if we add 20 more guests to our budget?', baseCtx);
    expect(reply).toContain('+20 guests');
    expect(reply).toContain('$5,700'); // 20 * $285
    expect(reply).toContain('$100,000'); // remaining buffer
  });

  it('blocks financial answers for View-Only collaborators', () => {
    const reply = generateLocalCopilotReply('What is our remaining budget?', {
      ...baseCtx,
      isReadOnly: true,
      totalBudget: undefined,
      totalCommitted: undefined,
      totalPaid: undefined,
    });
    expect(reply).toContain('View-Only');
    expect(reply).not.toContain('$250,000');
  });

  it('drafts hotel room block outreach script', () => {
    const reply = generateLocalCopilotReply('Draft a hotel room block negotiation email', baseCtx);
    expect(reply).toContain('courtesy room block');
    expect(reply).toContain('Ananya & Arjun');
  });
});
