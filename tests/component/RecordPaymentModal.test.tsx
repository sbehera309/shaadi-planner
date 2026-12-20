import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RecordPaymentModal } from '@/components/RecordPaymentModal';
import { PaymentInstallment } from '@/lib/types';

const mockAddInstallment = vi.fn();
const mockUpdateInstallment = vi.fn();
const mockDeleteInstallment = vi.fn();

vi.mock('@/lib/store', () => ({
  useWedding: () => ({
    wedding: { currency: 'USD' },
    addPaymentInstallment: mockAddInstallment,
    updatePaymentInstallment: mockUpdateInstallment,
    deletePaymentInstallment: mockDeleteInstallment,
  }),
}));

describe('RecordPaymentModal Component', () => {
  const sampleInstallments: PaymentInstallment[] = [
    {
      id: 'inst-1',
      amount: 2000,
      date: '2026-12-15',
      paidBy: 'split_50_50',
      paymentMethod: 'Zelle',
      referenceNote: 'Contract Deposit',
    },
    {
      id: 'inst-2',
      amount: 1000,
      date: '2026-12-06',
      paidBy: 'groom_side',
      paymentMethod: 'Check',
      referenceNote: 'Retainer',
    },
  ];

  beforeEach(() => {
    mockAddInstallment.mockClear();
    mockUpdateInstallment.mockClear();
    mockDeleteInstallment.mockClear();
  });

  it('displays contract progress, family split totals, and existing installments', () => {
    render(
      <RecordPaymentModal
        isOpen={true}
        onClose={vi.fn()}
        target={{
          type: 'budget',
          id: 'b-1',
          title: 'Royal Cinema Studio',
          category: 'Photography & Film',
          totalAmount: 10000,
          currencySymbol: '$',
        }}
        installments={sampleInstallments}
      />
    );

    expect(screen.getByText('Royal Cinema Studio')).toBeInTheDocument();
    expect(screen.getByText(/Paid: \$3,000 \(30%\)/)).toBeInTheDocument();
    expect(screen.getByText(/Remaining Due: \$7,000/)).toBeInTheDocument();
    // Bride paid: 50% of 2000 = $1,000; Groom paid: 50% of 2000 + 1000 = $2,000
    expect(screen.getAllByText('$1,000').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('$2,000').length).toBeGreaterThanOrEqual(1);
  });

  it('allows editing an existing payment installment and calls updatePaymentInstallment', () => {
    render(
      <RecordPaymentModal
        isOpen={true}
        onClose={vi.fn()}
        target={{
          type: 'budget',
          id: 'b-1',
          title: 'Royal Cinema Studio',
          category: 'Photography & Film',
          totalAmount: 10000,
          currencySymbol: '$',
        }}
        installments={sampleInstallments}
      />
    );

    const editButtons = screen.getAllByRole('button', { name: /Edit/i });
    fireEvent.click(editButtons[0]);

    expect(screen.getByText('Edit Payment Installment')).toBeInTheDocument();

    const amountInput = screen.getByPlaceholderText('e.g. 5000') as HTMLInputElement;
    expect(amountInput.value).toBe('2000');

    fireEvent.change(amountInput, { target: { value: '2500' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Payment/i }));

    expect(mockUpdateInstallment).toHaveBeenCalledTimes(1);
    expect(mockUpdateInstallment).toHaveBeenCalledWith(
      { type: 'budget', id: 'b-1' },
      'inst-1',
      expect.objectContaining({
        amount: 2500,
        date: '2026-12-15',
        paidBy: 'split_50_50',
      })
    );
  });

  it('records a brand-new payment installment via + Record Payment', () => {
    render(
      <RecordPaymentModal
        isOpen={true}
        onClose={vi.fn()}
        target={{
          type: 'vendor',
          id: 'v-1',
          title: 'Pulse DJ Crew',
          category: 'Choreographer & DJ',
          totalAmount: 8000,
          currencySymbol: '$',
        }}
        installments={sampleInstallments}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /\+ Record Payment/i }));
    const amountInput = screen.getByPlaceholderText('e.g. 5000');
    fireEvent.change(amountInput, { target: { value: '1500' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Payment Installment/i }));

    expect(mockAddInstallment).toHaveBeenCalledTimes(1);
    expect(mockAddInstallment).toHaveBeenCalledWith(
      { type: 'vendor', id: 'v-1' },
      expect.objectContaining({ amount: 1500 })
    );
  });
});
