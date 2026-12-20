import { describe, it, expect } from 'vitest';
import {
  GUEST_TIER_META,
  GUEST_CARD_COLORS,
  getEffectiveCardColor,
  getNextTier,
} from '@/lib/guestTiers';
import {
  formatFileSize,
  mapVendorCategoryToContractCategory,
  CONTRACT_CATEGORIES,
} from '@/lib/contractVault';
import { getVendorCategorySpec } from '@/lib/vendorCategorySpecs';
import { Guest } from '@/lib/types';

describe('Guest Tiers & Card Color Resolution', () => {
  const baseGuest: Guest = {
    id: 'g-1',
    weddingId: 'w-1',
    name: 'Aarav Shah',
    phone: '',
    side: 'groom',
    familyGroup: "Groom's Friends",
    adultsCount: 1,
    kidsCount: 0,
    dietaryPreference: 'Strict Veg',
    city: 'NJ',
    needsPickup: false,
    eventRsvps: {},
  };

  it('defines metadata for Tiers A, B, and C with distinct default colors', () => {
    expect(GUEST_TIER_META.A.defaultColor).toBe('emerald');
    expect(GUEST_TIER_META.B.defaultColor).toBe('amber');
    expect(GUEST_TIER_META.C.defaultColor).toBe('purple');
    expect(Object.keys(GUEST_CARD_COLORS)).toContain('rose');
  });

  it('resolves card color from explicit cardColor first, then tier default, then default', () => {
    expect(getEffectiveCardColor(baseGuest)).toBe('default');
    expect(getEffectiveCardColor({ ...baseGuest, tier: 'B' })).toBe('amber');
    expect(getEffectiveCardColor({ ...baseGuest, tier: 'C' })).toBe('purple');
    expect(getEffectiveCardColor({ ...baseGuest, tier: 'A', cardColor: 'sky' })).toBe('sky');
    expect(getNextTier(undefined)).toBe('A');
    expect(getNextTier('A')).toBe('B');
    expect(getNextTier('B')).toBe('C');
    expect(getNextTier('C')).toBeUndefined();
  });
});

describe('Contract Vault Helpers & Vendor Category Specs', () => {
  it('formats file sizes accurately across bytes, KB, and MB', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.00 MB');
  });

  it('maps every vendor category to the right Contract Vault category', () => {
    expect(mapVendorCategoryToContractCategory('Catering')).toBe('Catering');
    expect(mapVendorCategoryToContractCategory('Mandap & Floral Decorator')).toBe('Decor & Mandap');
    expect(mapVendorCategoryToContractCategory('Choreographer & DJ')).toBe('DJ, Lighting & AV');
    expect(mapVendorCategoryToContractCategory('Lighting & AV Production')).toBe('DJ, Lighting & AV');
    expect(mapVendorCategoryToContractCategory('Photographer & Cinematographer')).toBe('Photo & Video');
    expect(mapVendorCategoryToContractCategory('Bridal MUA & Hair')).toBe('Hair & Makeup');
    expect(mapVendorCategoryToContractCategory('Wedding Planner & Coordinator')).toBe('Day Coordinator');
    expect(CONTRACT_CATEGORIES).toContain('Hotel Room Block');
  });

  it('provides specialized contract fields for Hair & Makeup, Photo & Cinema, and DJ/Lighting', () => {
    const muaSpec = getVendorCategorySpec('Bridal MUA & Hair');
    const muaKeys = muaSpec.fields.map((f) => f.key);
    expect(muaKeys).toContain('leadArtist');
    expect(muaKeys).toContain('gratuityPolicy');
    expect(muaKeys).toContain('travelAndHotelPolicy');
    expect(muaKeys).toContain('keyDeadlines');
    expect(muaKeys).toContain('hotelRoomRequired');

    // Legacy Lighting & AV maps cleanly to merged DJ, Lighting & AV spec
    const avSpec = getVendorCategorySpec('Lighting & AV Production');
    expect(avSpec.sectionTitle).toContain('DJ, Lighting & AV');
  });
});
