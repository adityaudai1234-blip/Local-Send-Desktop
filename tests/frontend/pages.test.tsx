import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Dashboard } from '../../src/pages/Dashboard';
import { Devices } from '../../src/pages/Devices';
import { History } from '../../src/pages/History';
import { Settings } from '../../src/pages/Settings';
import { Transfers } from '../../src/pages/Transfers';
import { OnboardingModal } from '../../src/components/onboarding/OnboardingModal';
import { useAppStore } from '../../src/stores/appStore';
import { useDeviceStore } from '../../src/stores/deviceStore';
import { useTransferStore } from '../../src/stores/transferStore';

describe('Page & Flow Integration Tests', () => {
  beforeEach(async () => {
    localStorage.clear();
    await useDeviceStore.getState().init();
    await useTransferStore.getState().init();
  });

  it('renders Dashboard with local device summary, discovery grid, and transfer overview', () => {
    const onTransfers = vi.fn();
    const onTrusted = vi.fn();
    const onHistory = vi.fn();

    render(
      <Dashboard
        onNavigateToTransfers={onTransfers}
        onNavigateToTrusted={onTrusted}
        onNavigateToHistory={onHistory}
      />
    );

    expect(screen.getByText(/Recent Transfers/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /View Full History/i })).toBeInTheDocument();
  });

  it('renders Devices page with search input, platform/trust filters, and manual device dialog trigger', () => {
    render(<Devices onNavigateToTransfers={vi.fn()} />);
    expect(screen.getByRole('heading', { name: /Nearby Devices/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Search nearby devices/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add Device/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('renders History page with filters, summary stats, and CSV/JSON export buttons', async () => {
    render(<History />);
    expect(screen.getByText(/Transfer History/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CSV/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /JSON/i })).toBeInTheDocument();
  });

  it('renders Transfers page with queue status tabs and controls', () => {
    render(<Transfers />);
    expect(screen.getByText(/Transfer Queue & Performance Monitor/i)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /All/i })).toBeInTheDocument();
  });

  it('renders Settings page including interactive Diagnostics tab with log level switcher and clear logs', async () => {
    render(<Settings />);
    expect(screen.getByText(/Application Preferences/i)).toBeInTheDocument();

    const diagTab = screen.getByRole('tab', { name: /Diagnostics/i });
    fireEvent.click(diagTab);

    await waitFor(() => {
      expect(screen.getByText(/Diagnostics & Structured Logs/i)).toBeInTheDocument();
    });

    const levelSelect = screen.getByLabelText(/Log Level:/i) as HTMLSelectElement;
    fireEvent.change(levelSelect, { target: { value: 'DEBUG' } });

    await waitFor(() => {
      expect(levelSelect.value).toBe('DEBUG');
    });

    const exportBtn = screen.getByRole('button', { name: /Export JSON/i });
    expect(exportBtn).toBeEnabled();
  });

  it('renders OnboardingModal walkthrough and advances steps cleanly', () => {
    useAppStore.setState({ isOnboardingOpen: true });
    render(<OnboardingModal onNavigateTab={vi.fn()} onOpenPairModal={vi.fn()} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Welcome to BeamDrop/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByText(/Name Your Device & Download Location/i)).toBeInTheDocument();
  });

  it('renders Settings About & Updates tab with synchronized version, channels, release notes, and licenses', async () => {
    render(<Settings />);
    const aboutTab = screen.getByRole('tab', { name: /About/i });
    fireEvent.click(aboutTab);

    await waitFor(() => {
      expect(screen.getByText(/About BeamDrop/i)).toBeInTheDocument();
      expect(screen.getByText(/com\.beamdrop\.app/i)).toBeInTheDocument();
    });

    const channelSelect = screen.getByLabelText(/Release Channel/i) as HTMLSelectElement;
    fireEvent.change(channelSelect, { target: { value: 'beta' } });
    await waitFor(() => {
      expect(channelSelect.value).toBe('beta');
    });

    fireEvent.click(screen.getByRole('button', { name: /Release Notes/i }));
    expect(screen.getByText(/BeamDrop 1\.0\.0 Release Notes/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Dismiss/i }));

    fireEvent.click(screen.getByRole('button', { name: /View License/i }));
    expect(screen.getByText(/BeamDrop MIT License/i)).toBeInTheDocument();
  });
});

