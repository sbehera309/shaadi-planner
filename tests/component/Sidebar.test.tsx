import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Sidebar } from '@/components/Sidebar';

let mockIsReadOnly = false;

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/lib/store', () => ({
  useWedding: () => ({
    wedding: {
      id: 'w-1',
      brideName: 'Ananya',
      groomName: 'Arjun',
      city: 'NJ',
      hashtag: '#AnanyaArjun',
      isConfigured: true,
    },
    vendors: [
      { id: 'v1', category: 'Catering' },
      { id: 'v2', category: 'Bridal MUA & Hair' },
      { id: 'v3', category: 'Wedding Planner & Coordinator' },
    ],
    contracts: [{ id: 'c1' }, { id: 'c2' }],
    collaborators: [],
    userRole: mockIsReadOnly ? 'viewer' : 'owner',
    isReadOnly: mockIsReadOnly,
  }),
}));

vi.mock('@/components/EditWeddingModal', () => ({ EditWeddingModal: () => null }));
vi.mock('@/components/ExcelSyncModal', () => ({ ExcelSyncModal: () => null }));
vi.mock('@/components/ShareCollaboratorsModal', () => ({ ShareCollaboratorsModal: () => null }));

describe('Sidebar Navigation & Role-Based Privacy', () => {
  beforeEach(() => {
    mockIsReadOnly = false;
  });

  it('renders all 7 vendor tabs plus Budget, Contracts Vault, and Gifts for Owners/Editors', () => {
    render(<Sidebar />);

    expect(screen.getByText('Catering')).toBeInTheDocument();
    expect(screen.getByText('Mandap & Decor')).toBeInTheDocument();
    expect(screen.getByText('DJ, Lighting & AV')).toBeInTheDocument();
    expect(screen.getByText('Photo & Video')).toBeInTheDocument();
    expect(screen.getByText('Hair & Makeup')).toBeInTheDocument();
    expect(screen.getByText('Day Coordinator')).toBeInTheDocument();
    expect(screen.getByText('Other Vendors')).toBeInTheDocument();

    expect(screen.getByText('Budget & Payments')).toBeInTheDocument();
    expect(screen.getByText('Contracts Vault')).toBeInTheDocument();
    expect(screen.getByText('Gifts')).toBeInTheDocument();
    expect(screen.getByText('Event Timelines')).toBeInTheDocument();
  });

  it('hides Budget & Payments, Contracts Vault, and Gifts for View-Only collaborators', () => {
    mockIsReadOnly = true;
    render(<Sidebar />);

    expect(screen.queryByText('Budget & Payments')).not.toBeInTheDocument();
    expect(screen.queryByText('Contracts Vault')).not.toBeInTheDocument();
    expect(screen.queryByText('Gifts')).not.toBeInTheDocument();

    // Non-financial sections remain accessible
    expect(screen.getByText('Overview')).toBeInTheDocument();
    expect(screen.getByText('Guests & RSVPs')).toBeInTheDocument();
    expect(screen.getByText('Event Timelines')).toBeInTheDocument();
  });
});
