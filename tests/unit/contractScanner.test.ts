import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/scan-contract/route';

function makeJsonRequest(body: Record<string, any>) {
  return new NextRequest('http://localhost:3000/api/scan-contract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('Contract Scanner API (/api/scan-contract)', () => {
  beforeEach(() => {
    // Ensure deterministic smart-parser path runs cleanly without external network calls
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', '');
    vi.stubEnv('AI_GATEWAY_API_KEY', '');
    vi.stubEnv('VERCEL_OIDC_TOKEN', '');
  });

  it('extracts Hair & Makeup contract totals, retainer, gratuity, clauses, and explicit payment reminders', async () => {
    const sampleContractText = `
      CONTRACT AGREEMENT
      Cinderella Bridez Team: Barbie
      EVENT DATE: 10.15.2027
      Elite: Double Diamond Package — TWO EVENTS Makeup Trial & Hair Trial, Ceremony Makeup and Hair, Reception Makeup and Hair, Wardrobe Draping & Jewelry Assistance, False Eyelashes & Airbrush
      SUB-TOTAL $3,500.00
      GRATUITY (20%) $700.00
      GRAND TOTAL $4,200.00
      Retainer: A non-refundable retainer of 50% of the total cost is due upon signing.
      ZELLE: Send payment to payments@cinderellabridez.com
      All cancellations must be emailed to info@cinderellabridez.com
      Hotel room required if start time is earlier than 9:30 AM.
      CINDERELLA BRIDEZ LLC will NOT work in the same room as another group of artists.
      Final counts due 120 days prior to event date.
      Balance payment due 30 days prior to first event date ($75 late fee).
      On Jan 15, 2027, in the amount of $2,100.00
      On Sep 15, 2027, in the amount of $2,100.00
      Signatures
    `;

    const res = await POST(
      makeJsonRequest({
        extractedText: sampleContractText,
        fileName: 'Cinderella_Bridez_Contract.pdf',
        mimeType: 'application/pdf',
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.extracted.name).toBe('Cinderella Bridez');
    expect(json.extracted.category).toBe('Bridal MUA & Hair');
    expect(json.extracted.agreedAmount).toBe(4200);
    expect(json.extracted.depositPaid).toBe(2100);
    expect(json.extracted.status).toBe('confirmed');
    expect(json.extracted.email).toBe('info@cinderellabridez.com');
    expect(json.extracted.categoryDetails.trialIncluded).toBe(true);
    expect(json.extracted.categoryDetails.includesDraping).toBe(true);
    expect(json.extracted.categoryDetails.hotelRoomRequired).toBe(true);
    expect(json.extracted.categoryDetails.mandatoryGratuity).toBe(true);
    expect(json.extracted.categoryDetails.exclusiveRoomRule).toBe(true);

    expect(json.extracted.paymentSchedule).toHaveLength(2);
    expect(json.extracted.paymentSchedule[0]).toMatchObject({
      dueDate: '2027-01-15',
      amount: 2100,
    });
    expect(json.extracted.paymentSchedule[1]).toMatchObject({
      dueDate: '2027-09-15',
      amount: 2100,
    });
  });

  it('creates an event-day Final Balance payment reminder when contract says remaining balance is paid on the event day', async () => {
    const photoContractText = `
      PHOTOGRAPHY SERVICES CONTRACT AGREEMENT
      Urban Phulkari Films
      10 hours of photography and cinematic videography with drone coverage and all RAW photos included.
      Online photo gallery included.
      The remaining balance will be paid on the event day.
      Signatures
    `;

    const res = await POST(
      makeJsonRequest({
        extractedText: photoContractText,
        fileName: 'Urban_Phulkari_Contract.pdf',
        mimeType: 'application/pdf',
        weddingDate: '2027-09-03',
        existingAgreedAmount: 10000,
        existingDepositPaid: 2500,
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.extracted.name).toBe('Urban Phulkari Films');
    expect(json.extracted.category).toBe('Photographer & Cinematographer');
    expect(json.extracted.categoryDetails.includesDrone).toBe(true);
    expect(json.extracted.categoryDetails.includesRawPhotos).toBe(true);
    expect(json.extracted.paymentSchedule).toHaveLength(1);
    expect(json.extracted.paymentSchedule[0]).toMatchObject({
      label: 'Final Balance (Due on Event Day)',
      amount: 7500,
      dueDate: '2027-09-03',
      status: 'scheduled',
    });
  });

  it('computes relative balance due dates (e.g. 30 days prior to event)', async () => {
    const djContractText = `
      DJ, MC & LIGHTING PRODUCTION AGREEMENT
      Platinum Roadshow
      EVENT DATE: 10/15/2027
      TOTAL CONTRACT: $8,000.00
      Retainer of 25% due upon signing.
      Remaining balance due 30 days prior to the event.
    `;

    const res = await POST(
      makeJsonRequest({
        extractedText: djContractText,
        fileName: 'DJ_Contract.pdf',
        mimeType: 'application/pdf',
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.extracted.category).toBe('Choreographer & DJ');
    expect(json.extracted.agreedAmount).toBe(8000);
    expect(json.extracted.depositPaid).toBe(2000);
    expect(json.extracted.paymentSchedule).toHaveLength(1);
    expect(json.extracted.paymentSchedule[0]).toMatchObject({
      amount: 6000,
      dueDate: '2027-09-15',
      status: 'scheduled',
    });
  });

  it('creates a default 30-day fallback balance reminder when no due date clause is present', async () => {
    const simpleContract = `
      DECOR AGREEMENT
      Nirali Decor
      Mandap, floral centerpieces, and sweetheart stage draping.
      Total: $18,000
      Deposit paid: $4,500
    `;

    const res = await POST(
      makeJsonRequest({
        extractedText: simpleContract,
        fileName: 'Nirali_Decor.pdf',
        mimeType: 'application/pdf',
        weddingDate: '2027-10-15',
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.extracted.category).toBe('Mandap & Floral Decorator');
    expect(json.extracted.agreedAmount).toBe(18000);
    expect(json.extracted.depositPaid).toBe(4500);
    expect(json.extracted.paymentSchedule).toHaveLength(1);
    expect(json.extracted.paymentSchedule[0].amount).toBe(13500);
    expect(json.extracted.paymentSchedule[0].dueDate).toBe('2027-09-15');
  });

  it('rejects requests without a file when using multipart form data', async () => {
    const fd = new FormData();
    const req = new NextRequest('http://localhost:3000/api/scan-contract', {
      method: 'POST',
      body: fd,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});
