import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  Button,
  Card,
  Dropdown,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  ProgressBar,
  SearchInput,
  StatusIndicator,
  Tabs,
  Toast,
  Tooltip,
} from '../../src/components/ui';
import { Modal } from '../../src/components/common/Modal';

describe('UI Primitives & Core Components', () => {
  it('renders Button loading state cleanly and suppresses clicks when disabled/loading', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Sending Files
      </Button>
    );
    const btn = screen.getByRole('button', { name: /sending files/i });
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders IconButton with accessible label and handles click', () => {
    const onClick = vi.fn();
    render(
      <IconButton label="Refresh peer list" onClick={onClick}>
        <span>R</span>
      </IconButton>
    );
    const btn = screen.getByRole('button', { name: 'Refresh peer list' });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('clamps ProgressBar aria-valuenow bounds cleanly', () => {
    render(<ProgressBar value={145} max={100} label="Transfer progress" />);
    const bar = screen.getByRole('progressbar', { name: 'Transfer progress' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
  });

  it('renders Dropdown and triggers selection updates', () => {
    const onChange = vi.fn();
    render(
      <Dropdown
        ariaLabel="Filter transfers"
        value="all"
        onChange={onChange}
        options={[
          { value: 'all', label: 'All Transfers' },
          { value: 'completed', label: 'Completed Only' },
        ]}
      />
    );
    const select = screen.getByLabelText('Filter transfers');
    fireEvent.change(select, { target: { value: 'completed' } });
    expect(onChange).toHaveBeenCalledWith('completed');
  });

  it('handles SearchInput typing and one-click clear button', () => {
    const Wrapper = () => {
      const [val, setVal] = React.useState('invoice.pdf');
      return <SearchInput value={val} onChange={setVal} ariaLabel="Search history" />;
    };
    render(<Wrapper />);
    const input = screen.getByLabelText('Search history') as HTMLInputElement;
    expect(input.value).toBe('invoice.pdf');
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(input.value).toBe('');
  });

  it('switches Tabs cleanly with accessible aria-selected states', () => {
    const onChange = vi.fn();
    render(
      <Tabs
        ariaLabel="Transfer categories"
        activeId="active"
        onChange={onChange}
        tabs={[
          { id: 'all', label: 'All', count: 5 },
          { id: 'active', label: 'Active', count: 2 },
        ]}
      />
    );
    const activeTab = screen.getByRole('tab', { name: /active/i });
    const allTab = screen.getByRole('tab', { name: /all/i });
    expect(activeTab).toHaveAttribute('aria-selected', 'true');
    expect(allTab).toHaveAttribute('aria-selected', 'false');
    fireEvent.click(allTab);
    expect(onChange).toHaveBeenCalledWith('all');
  });

  it('displays ErrorState details toggle, retry action, and dismiss callback', () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    render(
      <ErrorState
        onRetry={onRetry}
        onDismiss={onDismiss}
        error={{
          id: 'err-1',
          title: 'Peer Connection Interrupted',
          message: 'TLS channel dropped before completion.',
          suggestion: 'Confirm both devices share the same LAN.',
          code: 'E_CONN_DROP',
          rawDetails: 'tcp_reset at chunk offset 1048576',
          retryable: true,
          timestamp: Date.now(),
        }}
      />
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('E_CONN_DROP')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /show technical diagnostics/i }));
    expect(screen.getByText(/tcp_reset at chunk offset/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /dismiss error/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('renders Card, StatusIndicator, Tooltip, LoadingState, EmptyState, Toast, and Modal cleanly', () => {
    const onClose = vi.fn();
    const onDismissToast = vi.fn();
    render(
      <div>
        <Card>
          <StatusIndicator status="online" label="Encrypted Peer" />
          <Tooltip content="AES-256-GCM / ChaCha20">
            <span>Info</span>
          </Tooltip>
        </Card>
        <LoadingState title="Scanning directories..." />
        <EmptyState
          icon={<span>*</span>}
          title="No Devices Online"
          description="Turn on BeamDrop on another device."
        />
        <Toast
          notification={{
            id: 'n1',
            category: 'transfer_completed',
            title: 'File Received',
            body: 'presentation.pdf saved safely.',
            level: 'success',
            timestamp: Date.now(),
            read: false,
          }}
          onDismiss={onDismissToast}
        />
        <Modal isOpen={true} onClose={onClose} title="Approve Incoming Files">
          <div>modal body content</div>
        </Modal>
      </div>
    );

    expect(screen.getByText('Encrypted Peer')).toBeInTheDocument();
    expect(screen.getByText('Scanning directories...')).toBeInTheDocument();
    expect(screen.getByText('No Devices Online')).toBeInTheDocument();
    expect(screen.getByText('File Received')).toBeInTheDocument();

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
