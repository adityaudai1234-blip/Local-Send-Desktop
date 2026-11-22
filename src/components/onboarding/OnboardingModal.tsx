import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Folder,
  Laptop,
  Lock,
  Radio,
  Send,
  ShieldCheck,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../ui';
import { useAppStore } from '../../stores/appStore';
import { useDeviceStore } from '../../stores/deviceStore';
import { useTransferStore } from '../../stores/transferStore';

const STEPS = ['welcome', 'device_setup', 'network_permissions', 'security', 'ready'] as const;
type OnboardingStep = (typeof STEPS)[number];

interface OnboardingModalProps {
  onNavigateTab: (tab: string) => void;
  onOpenPairModal: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  onNavigateTab,
  onOpenPairModal,
}) => {
  const { isOnboardingOpen, onboardingStatus, updateOnboardingStatus } = useAppStore();
  const { localDevice, updateDeviceName } = useDeviceStore();
  const { downloadDirectory, setDownloadDirectory } = useTransferStore();

  const initialIdx = Math.max(
    0,
    STEPS.indexOf(onboardingStatus.currentStep as OnboardingStep)
  );
  const [stepIdx, setStepIdx] = useState(initialIdx);
  const [deviceName, setDeviceName] = useState(localDevice?.name || 'BeamDrop Desktop');
  const [saveDir, setSaveDir] = useState(downloadDirectory || '~/Downloads/BeamDrop');

  if (!isOnboardingOpen) return null;

  const step = STEPS[stepIdx] || 'welcome';

  const handleSaveDeviceSetup = async () => {
    if (deviceName.trim() && deviceName.trim() !== localDevice?.name) {
      await updateDeviceName(deviceName.trim());
    }
    if (saveDir.trim() && saveDir.trim() !== downloadDirectory) {
      await setDownloadDirectory(saveDir.trim());
    }
  };

  const handleNext = async () => {
    if (step === 'device_setup') {
      await handleSaveDeviceSetup();
    }
    const nextIdx = Math.min(STEPS.length - 1, stepIdx + 1);
    const completedSteps = Array.from(new Set([...onboardingStatus.completedSteps, step]));
    setStepIdx(nextIdx);
    await updateOnboardingStatus({
      completed: false,
      skipped: false,
      currentStep: STEPS[nextIdx],
      completedSteps,
      completedAt: null,
    });
  };

  const handleFinish = async () => {
    await handleSaveDeviceSetup();
    await updateOnboardingStatus({
      completed: true,
      skipped: false,
      currentStep: 'ready',
      completedSteps: [...STEPS],
      completedAt: Date.now(),
    });
  };

  const handleSkip = async () => {
    await updateOnboardingStatus({
      completed: false,
      skipped: true,
      currentStep: step,
      completedSteps: onboardingStatus.completedSteps,
      completedAt: Date.now(),
    });
  };

  return (
    <Modal
      isOpen={isOnboardingOpen}
      onClose={handleSkip}
      size="lg"
      title="Welcome to BeamDrop"
      description={`Step ${stepIdx + 1} of ${STEPS.length} · Direct peer-to-peer local network sharing`}
    >
      <div className="space-y-6 text-xs">
        {/* Step Progress Strip */}
        <div className="grid grid-cols-5 gap-1.5">
          {STEPS.map((s, idx) => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= stepIdx
                  ? 'bg-cyan-500'
                  : 'bg-neutral-200 dark:bg-neutral-800'
              }`}
            />
          ))}
        </div>

        {step === 'welcome' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-neutral-900 dark:text-white">
                  Fast Local File &amp; Folder Transfers Without Cloud Uploads
                </h4>
                <p className="text-neutral-600 dark:text-neutral-300 mt-1 leading-relaxed">
                  BeamDrop connects directly to phones and desktops on the same Wi-Fi or Ethernet subnet using mDNS discovery, authenticated pairing, and encrypted TCP/WebSocket streams.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-1">
                <Radio className="w-4 h-4 text-cyan-500" />
                <p className="font-semibold text-neutral-900 dark:text-white">Automatic Discovery</p>
                <p className="text-neutral-500">Finds compatible BeamDrop &amp; Android peers nearby.</p>
              </div>
              <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-1">
                <Lock className="w-4 h-4 text-emerald-500" />
                <p className="font-semibold text-neutral-900 dark:text-white">End-to-End Encrypted</p>
                <p className="text-neutral-500">Ed25519 identity pinning &amp; AEAD transport.</p>
              </div>
              <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-1">
                <Folder className="w-4 h-4 text-amber-500" />
                <p className="font-semibold text-neutral-900 dark:text-white">Recursive Folders</p>
                <p className="text-neutral-500">Streams full hierarchies &amp; multi-GB files cleanly.</p>
              </div>
            </div>
          </div>
        )}

        {step === 'device_setup' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Laptop className="w-4 h-4 text-cyan-500" />
              <h4 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Name Your Device &amp; Download Location
              </h4>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Device Broadcast Name
                </label>
                <input
                  type="text"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  maxLength={48}
                  className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                  placeholder="e.g. Studio Workstation"
                />
                <p className="text-[11px] text-neutral-500 mt-1">
                  Visible to nearby devices when LAN discovery is enabled.
                </p>
              </div>

              <div>
                <label className="block font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Default Save Directory
                </label>
                <input
                  type="text"
                  value={saveDir}
                  onChange={(e) => setSaveDir(e.target.value)}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white"
                />
                <p className="text-[11px] text-neutral-500 mt-1">
                  Incoming transfers write atomically inside this directory with SHA-256 verification.
                </p>
              </div>
            </div>
          </div>
        )}

        {step === 'network_permissions' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Wifi className="w-4 h-4 text-cyan-500" />
              <h4 className="text-sm font-semibold text-neutral-900 dark:text-white">
                Local Network &amp; Firewall Permissions
              </h4>
            </div>
            <p className="text-neutral-600 dark:text-neutral-300 leading-relaxed">
              BeamDrop uses UDP multicast port <span className="font-mono">5353</span> (mDNS) for discovery and TCP/HTTP/WebSocket port <span className="font-mono">53317</span> for direct device-to-device file transfer.
            </p>
            <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-800/40 space-y-2 text-neutral-600 dark:text-neutral-300">
              <p>• Ensure both your desktop and Android/remote device are on the same Wi-Fi or LAN subnet.</p>
              <p>• If prompted by macOS, Windows Defender, or Linux UFW, allow local network access for BeamDrop on port 53317.</p>
              <p>• Guest Wi-Fi networks with client isolation enabled block peer-to-peer sockets.</p>
            </div>
          </div>
        )}

        {step === 'security' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <h4 className="text-sm font-semibold text-neutral-900 dark:text-white">
                How Pairing &amp; Privacy Protection Work
              </h4>
            </div>
            <div className="space-y-2.5">
              <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-1">
                <p className="font-semibold text-neutral-900 dark:text-white">1. QR Code + Fingerprint Verification</p>
                <p className="text-neutral-500">Pair devices by scanning QR codes or verifying 6-digit visual codes with pinned Ed25519 keys.</p>
              </div>
              <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-1">
                <p className="font-semibold text-neutral-900 dark:text-white">2. Explicit Transfer Approval</p>
                <p className="text-neutral-500">Incoming transfers require confirmation before a single byte is written to disk.</p>
              </div>
              <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-1">
                <p className="font-semibold text-neutral-900 dark:text-white">3. Path Containment &amp; SHA-256 Checks</p>
                <p className="text-neutral-500">Every file is integrity-checked and isolated inside your chosen Downloads folder.</p>
              </div>
            </div>
          </div>
        )}

        {step === 'ready' && (
          <div className="space-y-4 text-center py-2">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-semibold text-neutral-900 dark:text-white">
                BeamDrop Is Ready
              </h4>
              <p className="text-neutral-500 mt-1 max-w-md mx-auto">
                Start by sending files directly on the Dashboard or pairing your Android phone with a QR code.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <Button
                variant="outline"
                leftIcon={<Send className="w-3.5 h-3.5" />}
                onClick={async () => {
                  await handleFinish();
                  onNavigateTab('dashboard');
                }}
              >
                Go to Dashboard
              </Button>
              <Button
                variant="primary"
                onClick={async () => {
                  await handleFinish();
                  onOpenPairModal();
                }}
              >
                Pair New Device (QR)
              </Button>
            </div>
          </div>
        )}

        {/* Footer navigation */}
        <div className="pt-4 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
          <button
            type="button"
            onClick={handleSkip}
            className="text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors"
          >
            Skip setup
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              >
                Back
              </Button>
            )}
            {stepIdx < STEPS.length - 1 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={handleNext}
              >
                <span>Next</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={handleFinish}>
                Finish Setup
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
