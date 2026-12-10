import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import LandingZoneEstimator from '../LandingZoneEstimator';

vi.mock('react-chartjs-2', () => ({
  Doughnut: () => <div data-testid="mock-doughnut-chart" />,
}));

vi.mock('../../telemetry/demoBeacon', () => ({
  trackDemoEvent: vi.fn(),
}));

describe('LandingZoneEstimator', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('renders baseline AWS multi-cloud simulator and default pricing CTA', () => {
    render(<LandingZoneEstimator releaseTag="test-sha" />);

    expect(screen.getByText(/Multi-Cloud Landing Zone & EDP Commit Simulator/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Build test-sha/i)).toHaveLength(2);

    const cta = screen.getByRole('link', { name: /Ready to Deploy\? See Pricing & EDP Options/i });
    expect(cta).toHaveAttribute('href', expect.stringContaining('https://securebase.tximhotep.com/pricing'));
    expect(cta).toHaveAttribute('href', expect.stringContaining('cloud=aws'));
  });

  it('switches to GCP Phase 7 Preview when GCP pill is clicked', () => {
    render(<LandingZoneEstimator />);

    fireEvent.click(screen.getByTestId('provider-pill-gcp'));

    expect(screen.getByText(/GCP Landing Zone \(Phase 7 Multi-Cloud Preview\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Isolated GCP Projects/i)).toBeInTheDocument();
  });

  it('routes Banking / FFIEC selections to /contact-sales per CLAUDE.md guardrails', () => {
    render(<LandingZoneEstimator />);

    const complianceSelect = screen.getByLabelText(/Compliance Framework/i);
    fireEvent.change(complianceSelect, { target: { value: 'FFIEC' } });

    const cta = screen.getByRole('link', { name: /Request FFIEC \/ Banking Architecture Review/i });
    expect(cta).toHaveAttribute('href', expect.stringContaining('https://securebase.tximhotep.com/contact-sales'));
    expect(cta).toHaveAttribute('href', expect.stringContaining('vertical=banking'));
  });

  it('saves revision snapshots and rolls back state cleanly', () => {
    render(<LandingZoneEstimator />);

    // Apply Enterprise AI preset (12 units)
    fireEvent.click(screen.getByText(/Enterprise AI/i));
    expect(screen.getByText(/tenant_enclave_count\s+=\s+12/i)).toBeInTheDocument();

    // Save v2 snapshot
    fireEvent.click(screen.getByRole('button', { name: /Save Revision Snapshot/i }));
    expect(screen.getByText('v2')).toBeInTheDocument();

    // Roll back to v1 baseline (6 units)
    const rollbackButtons = screen.getAllByRole('button', { name: /Rollback/i });
    fireEvent.click(rollbackButtons[0]);
    expect(screen.getByText(/tenant_enclave_count\s+=\s+6/i)).toBeInTheDocument();
  });
});
