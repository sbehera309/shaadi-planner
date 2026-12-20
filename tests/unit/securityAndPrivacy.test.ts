import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  initialWeddingProfile,
  initialEvents,
  initialGuests,
  initialBudgetItems,
  initialVendors,
  initialShagunRecords,
  initialRooms,
  initialVenues,
  initialTourPlan,
} from '@/lib/mockData';
import { PRELOADED_CURATED_VENDORS } from '@/lib/preloadedVendors';

describe('Security, Privacy & New-User Isolation Guarantees', () => {
  it('starts every brand-new user with a completely blank slate (no pre-populated profile or user data)', () => {
    expect(initialWeddingProfile).toBeNull();
    expect(initialEvents).toEqual([]);
    expect(initialGuests).toEqual([]);
    expect(initialBudgetItems).toEqual([]);
    expect(initialVendors).toEqual([]);
    expect(initialShagunRecords).toEqual([]);
    expect(initialRooms).toEqual([]);
    expect(initialVenues).toEqual([]);
    expect(initialTourPlan).toBeNull();
  });

  it('enforces server-side private financial and contract isolation in firestore.rules', () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');

    // Personal user mirror strictly locked to owner UID
    expect(rules).toContain('match /users/{userId}/{document=**}');
    expect(rules).toContain('request.auth.uid == userId');

    // Private financials + contracts subcollection strictly locked to Owner & Editors
    expect(rules).toContain('match /private/{document=**}');
    expect(rules).toContain('allow read, write: if isFinancialAuthorized();');
  });

  it('curated vendor directory includes Day Coordinators and Bridal Hair & Makeup without leaking personal contract totals', () => {
    const coordinators = PRELOADED_CURATED_VENDORS.filter(
      (v) => v.category === 'Wedding Planner & Coordinator'
    );
    const mua = PRELOADED_CURATED_VENDORS.filter(
      (v) => v.category === 'Bridal MUA & Hair'
    );

    expect(coordinators.some((v) => v.name.includes('Detailed Affairs'))).toBe(true);
    expect(mua.some((v) => v.name.includes('Cinderella Bridez'))).toBe(true);

    // Ensure no personal client email/phone accidentally exists in curated vendors
    const serialized = JSON.stringify(PRELOADED_CURATED_VENDORS).toLowerCase();
    expect(serialized).not.toContain('shtlpatel');
    expect(serialized).not.toContain('sbehera');
    expect(serialized).not.toContain('956-4867');
  });
});
