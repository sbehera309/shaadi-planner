import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { WeddingProvider, useWedding } from '@/lib/store';

// Mock AuthContext so WeddingProvider runs cleanly in local mode without Firebase network calls
vi.mock('@/lib/authContext', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    signInWithGoogle: vi.fn(),
    signOut: vi.fn(),
  }),
}));

vi.mock('@/lib/firebase', () => ({
  isFirebaseConfigured: false,
  db: undefined,
  auth: undefined,
}));

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <WeddingProvider>{children}</WeddingProvider>
);

describe('Wedding Store — Vendor ↔ Budget & Payments Sync', () => {
  it('automatically creates a linked BudgetItem and initial deposit installment when adding a confirmed vendor', () => {
    const { result } = renderHook(() => useWedding(), { wrapper });

    let createdVendorId = '';
    act(() => {
      const v = result.current.addVendor({
        name: 'Royal Cinema Studio',
        category: 'Photographer & Cinematographer',
        contactPerson: 'Priya',
        phone: '555-123-4567',
        email: 'info@royalcinema.com',
        agreedAmount: 10000,
        depositPaid: 2500,
        status: 'confirmed',
        notes: 'Full wedding + reception coverage',
        deliverables: ['Edited Photos', 'Highlight Film'],
      });
      createdVendorId = v.id;
    });

    expect(result.current.vendors).toHaveLength(1);
    expect(result.current.budgetItems).toHaveLength(1);

    const linkedBudget = result.current.budgetItems[0];
    expect(linkedBudget.vendorId).toBe(createdVendorId);
    expect(linkedBudget.title).toBe('Royal Cinema Studio');
    expect(linkedBudget.category).toBe('Photography & Film');
    expect(linkedBudget.actualCost).toBe(10000);
    expect(linkedBudget.paidAmount).toBe(2500);
    expect(linkedBudget.status).toBe('partial');
    expect(linkedBudget.installments).toHaveLength(1);
    expect(linkedBudget.installments?.[0].amount).toBe(2500);
  });

  it('does NOT add a shortlisted vendor with $0 deposit to committed BudgetItems, and syncs once confirmed', () => {
    const { result } = renderHook(() => useWedding(), { wrapper });

    let vendorId = '';
    act(() => {
      const v = result.current.addVendor({
        name: 'Lotus Mandap Decor',
        category: 'Mandap & Floral Decorator',
        contactPerson: 'Asha',
        phone: '555-222-3333',
        agreedAmount: 22000,
        depositPaid: 0,
        status: 'shortlisted',
        notes: 'Candidate decorator',
        deliverables: [],
      });
      vendorId = v.id;
    });

    expect(result.current.budgetItems).toHaveLength(0);

    // Finalize contract + pay deposit
    act(() => {
      result.current.updateVendor(vendorId, {
        status: 'confirmed',
        agreedAmount: 20000,
        depositPaid: 5000,
      });
    });

    expect(result.current.budgetItems).toHaveLength(1);
    expect(result.current.budgetItems[0].category).toBe('Decor & Mandap');
    expect(result.current.budgetItems[0].actualCost).toBe(20000);
    expect(result.current.budgetItems[0].paidAmount).toBe(5000);
    expect(result.current.budgetItems[0].status).toBe('partial');
  });

  it('updates both BudgetItem and linked Vendor when editing or deleting a payment installment', () => {
    const { result } = renderHook(() => useWedding(), { wrapper });

    let vendorId = '';
    act(() => {
      const v = result.current.addVendor({
        name: 'Glam Bridal Studio',
        category: 'Bridal MUA & Hair',
        contactPerson: 'Neha',
        phone: '555-333-4444',
        agreedAmount: 4000,
        depositPaid: 1500,
        status: 'confirmed',
        notes: '',
        deliverables: [],
      });
      vendorId = v.id;
    });

    const budgetItem = result.current.budgetItems[0];
    const initialInstId = budgetItem.installments![0].id;

    // Edit installment amount to full $4,000 and change payer to bride_side
    act(() => {
      result.current.updatePaymentInstallment(
        { type: 'budget', id: budgetItem.id },
        initialInstId,
        { amount: 4000, paidBy: 'bride_side', paymentMethod: 'Zelle', referenceNote: 'Paid in full' }
      );
    });

    expect(result.current.budgetItems[0].paidAmount).toBe(4000);
    expect(result.current.budgetItems[0].status).toBe('paid');
    expect(result.current.budgetItems[0].installments?.[0].paidBy).toBe('bride_side');
    expect(result.current.vendors.find((v) => v.id === vendorId)?.depositPaid).toBe(4000);

    // Delete installment -> resets paidAmount to 0 and status to pending
    act(() => {
      result.current.deletePaymentInstallment(
        { type: 'budget', id: budgetItem.id },
        initialInstId
      );
    });

    expect(result.current.budgetItems[0].paidAmount).toBe(0);
    expect(result.current.budgetItems[0].status).toBe('pending');
    expect(result.current.vendors.find((v) => v.id === vendorId)?.depositPaid).toBe(0);
  });

  it('removes the linked BudgetItem when a vendor is deleted', () => {
    const { result } = renderHook(() => useWedding(), { wrapper });

    let vendorId = '';
    act(() => {
      const v = result.current.addVendor({
        name: 'Pulse DJ Crew',
        category: 'Choreographer & DJ',
        contactPerson: 'Vikram',
        phone: '555-888-9999',
        agreedAmount: 7500,
        depositPaid: 1500,
        status: 'confirmed',
        notes: '',
        deliverables: [],
      });
      vendorId = v.id;
    });

    expect(result.current.budgetItems).toHaveLength(1);
    expect(result.current.budgetItems[0].category).toBe('Music, Dhol & Entertainment');

    act(() => {
      result.current.deleteVendor(vendorId);
    });

    expect(result.current.vendors).toHaveLength(0);
    expect(result.current.budgetItems).toHaveLength(0);
  });
});
