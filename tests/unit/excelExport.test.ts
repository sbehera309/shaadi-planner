import { describe, it, expect } from 'vitest';
import { buildWeddingWorkbook, ExportWeddingData } from '@/lib/exportWorkbook';

const sampleExportData: ExportWeddingData = {
  wedding: {
    id: 'w-test-1',
    ownerId: 'u-1',
    brideName: 'Ananya',
    groomName: 'Arjun',
    slug: 'ananya-arjun',
    tradition: 'traditional_desi',
    startDate: '2027-10-14',
    endDate: '2027-10-15',
    city: 'New Jersey',
    venueName: 'Grand Estate',
    currency: 'USD',
    targetBudget: 200000,
    story: '',
    hashtag: '#AnanyaArjun',
    isConfigured: true,
  },
  events: [
    {
      id: 'ev-1',
      weddingId: 'w-test-1',
      name: 'Reception',
      type: 'reception',
      date: '2027-10-15',
      startTime: '18:30',
      endTime: '23:30',
      venueName: 'Grand Estate',
      venueAddress: '100 Main St, NJ',
      dressCode: 'Black Tie',
      colorTheme: '#6366F1',
      bannerGradient: '',
      description: 'Reception celebration',
      coordinatorName: 'Lead Planner',
      coordinatorPhone: '555-000-1111',
      checklist: [{ id: 'c1', title: 'Sound check', category: 'Music, Sound & FX', assignedTo: 'DJ', isArranged: true }],
      runOfShow: [
        { id: 'seg-1', title: 'Grand Entrances', durationMinutes: 20, category: 'entrance', location: 'Ballroom' },
        { id: 'seg-2', title: 'Cocktail Portraits', durationMinutes: 20, category: 'photo', runsInParallel: true },
      ],
    },
  ],
  budgetItems: [
    {
      id: 'b-1',
      weddingId: 'w-test-1',
      title: 'Royal Cinema Studio',
      category: 'Photography & Film',
      estimatedCost: 10000,
      actualCost: 10000,
      paidAmount: 2500,
      dueDate: '2027-09-15',
      paidBy: 'split_50_50',
      status: 'partial',
      installments: [
        { id: 'i-1', amount: 2500, date: '2027-01-15', paidBy: 'split_50_50', paymentMethod: 'Zelle', referenceNote: 'Retainer' },
      ],
    },
  ],
  guests: [
    {
      id: 'g-1',
      weddingId: 'w-test-1',
      name: 'Aarav Shah',
      phone: '555-111-2222',
      side: 'groom',
      familyGroup: "Groom's Friends",
      adultsCount: 2,
      kidsCount: 1,
      dietaryPreference: 'Strict Veg',
      city: 'NJ',
      needsPickup: false,
      tier: 'A',
      eventRsvps: { 'ev-1': 'attending' },
    },
  ],
  vendors: [
    {
      id: 'v-1',
      weddingId: 'w-test-1',
      name: 'Royal Cinema Studio',
      category: 'Photographer & Cinematographer',
      contactPerson: 'Priya',
      phone: '555-333-4444',
      email: 'info@royalcinema.com',
      agreedAmount: 10000,
      depositPaid: 2500,
      status: 'confirmed',
      notes: '10h coverage',
      deliverables: ['Edited Photos', 'Highlight Film'],
      paymentSchedule: [
        { id: 'ms-1', label: 'Final Balance', amount: 7500, dueDate: '2027-10-15', status: 'scheduled', paidBy: 'split_50_50' },
      ],
    },
  ],
  shagunRecords: [
    {
      id: 's-1',
      weddingId: 'w-test-1',
      giverName: 'Mehta Family',
      relationship: 'Uncle',
      side: 'bride',
      city: 'NJ',
      type: 'cash_lifafa',
      receivedAtEvent: 'Reception',
      amount: 501,
      giftDescription: 'Silver coin',
      thankYouSent: true,
      date: '2027-10-15',
    },
  ],
  rooms: [
    {
      id: 'r-1',
      weddingId: 'w-test-1',
      hotelName: 'Hyatt Regency',
      roomNumber: '402',
      roomType: 'Suite',
      capacity: 4,
      checkInDate: '2027-10-14',
      checkOutDate: '2027-10-16',
      assignedGuestIds: ['g-1'],
    },
  ],
  venues: [],
  contracts: [
    {
      id: 'ctr-1',
      weddingId: 'w-test-1',
      title: 'Royal Cinema — Signed Contract',
      fileName: 'Royal_Cinema.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 204800,
      category: 'Photo & Video',
      linkedType: 'vendor',
      linkedId: 'v-1',
      linkedName: 'Royal Cinema Studio',
      uploadedAt: '2027-01-15T12:00:00Z',
      chunkCount: 1,
    },
  ],
};

describe('Styled Excel & Google Sheets Workbook Exporter (ExcelJS)', () => {
  it('builds a full multi-sheet styled workbook with tab colors, frozen headers, autofilters, semantic pills, and live formulas', async () => {
    const wb = await buildWeddingWorkbook(sampleExportData);
    const names = wb.worksheets.map((ws) => ws.name);

    expect(names).toEqual(
      expect.arrayContaining([
        'Overview & Summary',
        'Events & Itinerary',
        'Event Timelines',
        'Budget & Payments',
        'Payment Schedule',
        'Vendors Directory',
        'Venues',
        'Guest List',
        'Rooms & Logistics',
        'Contracts Vault',
        'Gifts & Shagun',
      ])
    );

    // Budget sheet: verify frozen header, autofilter, currency format, live formulas & cached results, and styled totals row
    const budgetWs = wb.getWorksheet('Budget & Payments')!;
    expect(budgetWs.properties.tabColor?.argb).toBe('FF047857');
    expect(budgetWs.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
    expect(budgetWs.autoFilter).toBeDefined();

    // Header styling
    const headerFill = budgetWs.getCell('A1').fill as any;
    expect(headerFill?.fgColor?.argb).toBe('FF292524');

    // Row 2 remaining formula (D2-E2) with cached result 7500
    const remCell = budgetWs.getCell('F2').value as any;
    expect(remCell.formula).toBe('D2-E2');
    expect(remCell.result).toBe(7500);
    expect(budgetWs.getCell('F2').numFmt).toBe('$#,##0');

    // Row 2 status pill ("Partial" -> amber fill)
    const statusFill = budgetWs.getCell('I2').fill as any;
    expect(statusFill?.fgColor?.argb).toBe('FFFEF3C7');

    // Row 3 totals row with double-underline accounting border and SUM formula
    const totalActual = budgetWs.getCell('D3').value as any;
    expect(totalActual.formula).toBe('SUM(D2:D2)');
    expect(totalActual.result).toBe(10000);
    expect(budgetWs.getCell('D3').border?.bottom?.style).toBe('double');

    // Verify valid XLSX binary buffer serialization
    const buf = await wb.xlsx.writeBuffer();
    expect(buf.byteLength).toBeGreaterThan(5000);
  });

  it('enforces View-Only financial privacy by omitting private financial sheets and pricing columns', async () => {
    const wb = await buildWeddingWorkbook({ ...sampleExportData, isReadOnly: true });
    const names = wb.worksheets.map((ws) => ws.name);

    expect(names).not.toContain('Budget & Payments');
    expect(names).not.toContain('Payment Schedule');
    expect(names).not.toContain('Contracts Vault');
    expect(names).not.toContain('Gifts & Shagun');

    const vendorWs = wb.getWorksheet('Vendors Directory')!;
    const headerRowValues = (vendorWs.getRow(1).values as any[]).filter(Boolean);
    expect(headerRowValues).not.toContain('Agreed Contract');
    expect(headerRowValues).not.toContain('Deposit Paid');
  });
});
