import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BulkPasteGuestsModal } from '@/components/BulkPasteGuestsModal';

const mockBulkAddGuests = vi.fn();
const mockAddCustomGroup = vi.fn();
const mockEvents = [{ id: 'ev-1', name: 'Reception' }];

vi.mock('@/lib/store', () => ({
  useWedding: () => ({
    events: mockEvents,
    bulkAddGuests: mockBulkAddGuests,
    addCustomGuestGroup: mockAddCustomGroup,
  }),
}));

describe('BulkPasteGuestsModal Component', () => {
  beforeEach(() => {
    mockBulkAddGuests.mockClear();
    mockAddCustomGroup.mockClear();
  });

  it('strips numbered/bulleted prefixes, parses inline lists & family headcounts, and submits clean guests', () => {
    const onClose = vi.fn();
    render(
      <BulkPasteGuestsModal
        isOpen={true}
        onClose={onClose}
        availableGroups={["Bride's Friends", "Groom's Friends", 'Bridesmaids']}
        defaultGroup="Groom's Friends"
      />
    );

    const textarea = screen.getByPlaceholderText(/1\. Aarav/i);
    fireEvent.change(textarea, {
      target: {
        value: '1. Aarav\n2.Meera\n- 3) Kapoor Family (4)\n4. Priya 5. Kabir',
      },
    });

    // Live parsed preview should recognize 5 clean guests (8 total people) without leading numbers
    expect(screen.getByText(/Detected 5 guest cards \(8 people\)/i)).toBeInTheDocument();
    expect(screen.getByText('Aarav (1)')).toBeInTheDocument();
    expect(screen.getByText('Meera (1)')).toBeInTheDocument();
    expect(screen.getByText('Kapoor Family (4)')).toBeInTheDocument();
    expect(screen.getByText('Priya (1)')).toBeInTheDocument();
    expect(screen.getByText('Kabir (1)')).toBeInTheDocument();

    const addBtn = screen.getByRole('button', { name: /Add 5 Guest/i });
    fireEvent.click(addBtn);

    expect(mockBulkAddGuests).toHaveBeenCalledTimes(1);
    const addedGuests = mockBulkAddGuests.mock.calls[0][0];
    expect(addedGuests).toHaveLength(5);
    expect(addedGuests[0].name).toBe('Aarav');
    expect(addedGuests[1].name).toBe('Meera');
    expect(addedGuests[2]).toMatchObject({ name: 'Kapoor Family', adultsCount: 4 });
    expect(addedGuests[3].name).toBe('Priya');
    expect(addedGuests[4].name).toBe('Kabir');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
