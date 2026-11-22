import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Check,
  Edit3,
  FolderPlus,
  Link,
  Network,
  Send,
  ShieldCheck,
  Trash2,
  Unlink,
} from 'lucide-react';
import { useDeviceStore } from '../../stores/deviceStore';
import { useConnectionStore } from '../../stores/connectionStore';
import { usePairingStore } from '../../stores/pairingStore';
import { useSecurityStore } from '../../stores/securityStore';
import { PlatformIcon } from '../common/PlatformIcon';
import { Button, Card, PageHeader, StatusIndicator } from '../ui';
import { formatBytes, formatDateTime, formatRelativeTime, getDeviceTypeLabel, getPlatformLabel } from '../../utils/formatters';
import { DiscoveredDevice } from '../../types/device';

interface DeviceDetailsViewProps {
  deviceId: string;
  onBack: () => void;
  onSendFiles: (device: DiscoveredDevice) => void;
}

export const DeviceDetailsView: React.FC<DeviceDetailsViewProps> = ({
  deviceId,
  onBack,
  onSendFiles,
}) => {
  const { discoveredDevices, removeDevice } = useDeviceStore();
  const { connections, connectDevice, disconnectDevice } = useConnectionStore();
  const { trustedDevices, init: refreshTrusted, removeTrustedDevice } = usePairingStore();
  const { trustedSecurity, verifyDeviceIdentity, revokeDevice } = useSecurityStore();

  const discovered = discoveredDevices.find((d) => d.id === deviceId) || null;
  const trusted = trustedDevices.find((d) => d.deviceId === deviceId) || null;
  const securityInfo = trustedSecurity.find((d) => d.deviceId === deviceId) || null;
  const connection = connections[deviceId] || null;

  const [isRenaming, setIsRenaming] = useState(false);
  const [nameInput, setNameInput] = useState(discovered?.name || trusted?.name || '');
  const [customAlias, setCustomAlias] = useState<string | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  useEffect(() => {
    refreshTrusted();
  }, [refreshTrusted]);

  const effectiveDevice: DiscoveredDevice | null = discovered
    ? { ...discovered, name: customAlias || discovered.name }
    : trusted
      ? {
          id: trusted.deviceId,
          name: customAlias || trusted.name,
          deviceModel: trusted.deviceModel,
          platform: trusted.platform,
          deviceType: 'desktop',
          version: '1.0.0',
          protocolVersion: '1.0',
          ipAddress: trusted.ipAddress,
          port: trusted.port,
          status: trusted.isOnline ? 'online' : 'offline',
          lastSeen: trusted.lastConnectedAt || trusted.firstPairedAt,
        }
      : null;

  if (!effectiveDevice) {
    return (
      <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
        <PageHeader
          title="Device Not Found"
          breadcrumbs={[
            { label: 'Nearby Devices', onClick: onBack },
            { label: 'Device Details' },
          ]}
          actions={
            <Button variant="outline" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={onBack}>
              Back to Devices
            </Button>
          }
        />
      </div>
    );
  }

  const isConnected = connection?.state === 'connected';
  const isConnecting = connection?.state === 'connecting' || connection?.state === 'authenticating';

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setCustomAlias(nameInput.trim());
    setIsRenaming(false);
  };

  const handleVerifyIdentity = async () => {
    if (!trusted) return;
    const verified = await verifyDeviceIdentity(trusted.deviceId, trusted.fingerprint);
    setVerifyMsg(
      verified
        ? 'Identity key matches pinned Ed25519 record.'
        : 'Warning: Pinned Ed25519 identity mismatch or device not trusted.'
    );
    setTimeout(() => setVerifyMsg(null), 4000);
  };

  const handleRemove = async () => {
    if (trusted) {
      await revokeDevice(trusted.deviceId, 'User removed device from details panel');
      await removeTrustedDevice(trusted.deviceId);
    }
    await removeDevice(effectiveDevice.id);
    onBack();
  };

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <PageHeader
        title={effectiveDevice.name}
        description={`${effectiveDevice.deviceModel} · ${getPlatformLabel(effectiveDevice.platform)} · ${effectiveDevice.ipAddress}:${effectiveDevice.port}`}
        breadcrumbs={[
          { label: 'Nearby Devices', onClick: onBack },
          { label: effectiveDevice.name },
        ]}
        actions={
          <>
            <Button variant="outline" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={onBack}>
              Back
            </Button>
            <Button
              variant="primary"
              leftIcon={<Send className="w-3.5 h-3.5" />}
              onClick={() => onSendFiles(effectiveDevice)}
            >
              Send Files
            </Button>
          </>
        }
      />

      {/* Device Hero Summary */}
      <Card className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-14 h-14 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center justify-center text-neutral-800 dark:text-neutral-200 shrink-0">
            <PlatformIcon
              platform={effectiveDevice.platform}
              deviceType={effectiveDevice.deviceType}
              className="w-7 h-7"
            />
          </div>
          <div className="min-w-0 space-y-1">
            {isRenaming ? (
              <form onSubmit={handleSaveName} className="flex items-center gap-2">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="px-2.5 py-1 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                  autoFocus
                />
                <Button type="submit" size="sm" leftIcon={<Check className="w-3 h-3" />}>
                  Save
                </Button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-neutral-900 dark:text-white truncate">
                  {effectiveDevice.name}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(effectiveDevice.name);
                    setIsRenaming(true);
                  }}
                  aria-label="Rename device label"
                  className="p-1 rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500">
              <StatusIndicator
                status={isConnected ? 'online' : isConnecting ? 'connecting' : 'offline'}
                label={isConnected ? 'Connected' : isConnecting ? 'Authenticating' : 'Discovered / Standby'}
                pulse={isConnecting}
              />
              <span aria-hidden="true">·</span>
              <span>{trusted ? 'Trusted Peer' : 'Untrusted Peer'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{effectiveDevice.id}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isConnected ? (
            <Button
              variant="outline"
              leftIcon={<Unlink className="w-3.5 h-3.5" />}
              onClick={() => disconnectDevice(effectiveDevice.id)}
            >
              Disconnect
            </Button>
          ) : (
            <Button
              variant="outline"
              loading={isConnecting}
              leftIcon={<Link className="w-3.5 h-3.5" />}
              onClick={() =>
                connectDevice({
                  id: effectiveDevice.id,
                  name: effectiveDevice.name,
                  platform: effectiveDevice.platform,
                  ipAddress: effectiveDevice.ipAddress,
                  port: effectiveDevice.port,
                })
              }
            >
              Connect
            </Button>
          )}

          {trusted && (
            <Button
              variant="outline"
              leftIcon={<ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />}
              onClick={handleVerifyIdentity}
            >
              Verify Identity
            </Button>
          )}
        </div>
      </Card>

      {verifyMsg && (
        <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{verifyMsg}</span>
        </div>
      )}

      {/* Details Two-Column Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="space-y-3 text-xs">
          <h4 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
            <Network className="w-4 h-4 text-cyan-500" />
            <span>Network &amp; Protocol Identity</span>
          </h4>
          <dl className="divide-y divide-neutral-100 dark:divide-neutral-800">
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-neutral-500">Device ID</dt>
              <dd className="font-mono text-neutral-800 dark:text-neutral-200 truncate">{effectiveDevice.id}</dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-neutral-500">Platform / Type</dt>
              <dd className="text-neutral-800 dark:text-neutral-200">
                {getPlatformLabel(effectiveDevice.platform)} · {getDeviceTypeLabel(effectiveDevice.deviceType)}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-neutral-500">IP Address &amp; Port</dt>
              <dd className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                {effectiveDevice.ipAddress}:{effectiveDevice.port}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-neutral-500">Last Seen</dt>
              <dd className="text-neutral-800 dark:text-neutral-200">
                {formatRelativeTime(effectiveDevice.lastSeen)} ({formatDateTime(effectiveDevice.lastSeen)})
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-neutral-500">Protocol Version</dt>
              <dd className="font-mono text-neutral-800 dark:text-neutral-200">
                v{effectiveDevice.version} / proto {effectiveDevice.protocolVersion}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="space-y-3 text-xs">
          <h4 className="text-sm font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-500" />
            <span>Trust, Fingerprint &amp; Connection Metrics</span>
          </h4>
          <dl className="divide-y divide-neutral-100 dark:divide-neutral-800">
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-neutral-500">Trust Status</dt>
              <dd className="font-medium text-neutral-900 dark:text-white">
                {trusted ? `Trusted (${trusted.trustStatus})` : 'Discovered only'}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-neutral-500">Ed25519 Fingerprint</dt>
              <dd className="font-mono text-neutral-800 dark:text-neutral-200">
                {trusted?.fingerprint || securityInfo?.fingerprint || 'Not pinned yet'}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-neutral-500">Last Connected</dt>
              <dd className="text-neutral-800 dark:text-neutral-200">
                {connection?.connectedAt
                  ? formatDateTime(connection.connectedAt)
                  : trusted?.lastConnectedAt
                    ? formatDateTime(trusted.lastConnectedAt)
                    : 'Never connected'}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-neutral-500">RTT Latency / Traffic</dt>
              <dd className="font-mono tabular-nums text-neutral-800 dark:text-neutral-200">
                {connection ? `${connection.latencyMs} ms · ${formatBytes(connection.txBytes + connection.rxBytes)}` : '—'}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <dt className="text-neutral-500">Replay Window / Key Pinning</dt>
              <dd className="text-neutral-800 dark:text-neutral-200">
                {securityInfo ? `${securityInfo.keyVersion > 0 ? `Key v${securityInfo.keyVersion}` : 'Pinned'}` : 'Standard E2EE'}
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Footer Actions */}
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-neutral-500">
          <FolderPlus className="w-4 h-4 text-amber-500" />
          <span>Tip: You can also drag and drop files or folders directly onto any device card to initiate a transfer.</span>
        </div>

        <Button
          variant="danger"
          size="sm"
          leftIcon={<Trash2 className="w-3.5 h-3.5" />}
          onClick={handleRemove}
        >
          {trusted ? 'Revoke & Forget Device' : 'Forget Device'}
        </Button>
      </Card>
    </div>
  );
};
