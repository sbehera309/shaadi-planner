import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PrivateFinancialLock } from '@/components/PrivateFinancialLock';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('PrivateFinancialLock Component', () => {
  it('renders privacy protection message for View-Only collaborators and links back to Overview', () => {
    render(<PrivateFinancialLock sectionName="Contracts Vault" />);

    expect(screen.getByText('Contracts Vault is Private')).toBeInTheDocument();
    expect(screen.getAllByText(/Edit Access/i).length).toBeGreaterThanOrEqual(1);
    const backLink = screen.getByRole('link', { name: /Back to Overview/i });
    expect(backLink).toHaveAttribute('href', '/dashboard');
  });
});
