import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { UpcomingPaymentsWidget } from '@/components/UpcomingPaymentsWidget';
import { Vendor } from '@/lib/types';

const mockSaveContractAndSchedule = vi.fn();

const mockVendors: Vendor[] = Array.from({ length: 7 }, (_, i) => ({
  id: `v-${i + 1}`,
  weddingId: 'w-1',
  name: `Vendor ${i + 1}`,
  category: 'Photographer & Cinematographer',
  contactPerson: 'Lead',
  phone: '',
  agreedAmount: 5000,
  depositPaid: 1000,
  status: 'confirmed',
  notes: '',
  deliverables: [],
  paymentSchedule: [
    {
      id: `ms-${i + 1}`,
      label: `Final Balance #${i + 1}`,
      amount: 4000,
      dueDate: `2027-08-0${i + 1}`,
      status: 'scheduled',
      paidBy: 'split_50_50',
    },
  ],
}));

vi.mock('@/lib/store', () => ({
  useWedding: () => ({
    venues: [],
    budgetItems: [],
    vendors: mockVendors,
    saveContractAndSchedule: mockSaveContractAndSchedule,
  }),
}));

describe('UpcomingPaymentsWidget Component', () => {
  beforeEach(() => {
    mockSaveContractAndSchedule.mockClear();
  });

  it('shows 6 reminders by default, expands all 7 via View All, and marks a reminder paid', () => {
    render(<UpcomingPaymentsWidget onOpenContractModal={vi.fn()} />);

    expect(screen.getByText('Upcoming Payment Reminders (7)')).toBeInTheDocument();
    expect(screen.getByText('Vendor 1')).toBeInTheDocument();
    expect(screen.queryByText('Vendor 7')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /View All \(7\)/i }));
    expect(screen.getByText('Vendor 7')).toBeInTheDocument();

    const markPaidButtons = screen.getAllByRole('button', { name: /Mark Paid/i });
    fireEvent.click(markPaidButtons[0]);

    expect(mockSaveContractAndSchedule).toHaveBeenCalledTimes(1);
    expect(mockSaveContractAndSchedule).toHaveBeenCalledWith(
      expect.objectContaining({
        targetType: 'vendor',
        targetId: 'v-1',
        paymentSchedule: [expect.objectContaining({ id: 'ms-1', status: 'paid' })],
      })
    );
  });
});
