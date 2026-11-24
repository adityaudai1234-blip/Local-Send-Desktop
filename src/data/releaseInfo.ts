export const APP_NAME = 'BeamDrop';
export const APP_IDENTIFIER = 'com.beamdrop.app';
export const APP_VERSION = '1.0.0';
export const BUILD_NUMBER = 100;
export const RELEASE_DATE = '2026-11-23';
export const PROTOCOL_VERSION = 'beamdrop/1.0';
export const APP_LICENSE = 'MIT';
export const APP_WEBSITE = 'https://beamdrop.app';
export const APP_REPOSITORY = 'https://github.com/beamdrop-app/beamdrop';

export interface OpenSourceDependency {
  name: string;
  version: string;
  license: string;
  layer: 'Desktop Shell' | 'Rust Backend' | 'Cryptography' | 'Frontend UI';
}

export const OPEN_SOURCE_DEPENDENCIES: OpenSourceDependency[] = [
  { name: 'Tauri', version: '2.0.0', license: 'MIT OR Apache-2.0', layer: 'Desktop Shell' },
  { name: 'Tokio', version: '1.38', license: 'MIT', layer: 'Rust Backend' },
  { name: 'rusqlite (SQLite)', version: '0.31', license: 'MIT', layer: 'Rust Backend' },
  { name: 'mdns-sd', version: '0.11', license: 'MIT OR Apache-2.0', layer: 'Rust Backend' },
  { name: 'ed25519-dalek / x25519-dalek', version: '2.x', license: 'BSD-3-Clause', layer: 'Cryptography' },
  { name: 'chacha20poly1305 / aes-gcm', version: '0.10', license: 'MIT OR Apache-2.0', layer: 'Cryptography' },
  { name: 'hkdf / sha2', version: '0.12 / 0.10', license: 'MIT OR Apache-2.0', layer: 'Cryptography' },
  { name: 'React & React DOM', version: '19.0.1', license: 'MIT', layer: 'Frontend UI' },
  { name: 'Zustand', version: '5.0.16', license: 'MIT', layer: 'Frontend UI' },
  { name: 'Lucide React', version: '0.546.0', license: 'ISC', layer: 'Frontend UI' },
  { name: 'Tailwind CSS', version: '4.3.3', license: 'MIT', layer: 'Frontend UI' },
  { name: 'jsQR & qrcode.react', version: '1.4.0 / 4.2.0', license: 'Apache-2.0 / ISC', layer: 'Frontend UI' },
];

export const MIT_LICENSE_TEXT = `MIT License

Copyright (c) 2026 BeamDrop Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

export interface VersionReleaseNote {
  version: string;
  date: string;
  channel: 'stable' | 'beta' | 'development';
  summary: string;
  features: string[];
  securityFixes: string[];
  bugFixes: string[];
  breakingChanges: string[];
  knownIssues: string[];
}

export const RELEASE_NOTES: VersionReleaseNote[] = [
  {
    version: '1.0.0',
    date: '2026-11-23',
    channel: 'stable',
    summary:
      'First production release of BeamDrop with cross-platform desktop packaging, authenticated E2EE peer transfers, signed auto-update client infrastructure, and diagnostics.',
    features: [
      'Cross-platform mDNS peer discovery, QR/PIN pairing, and direct LAN transfers without cloud uploads.',
      'Streaming multi-GB file and recursive folder transfers with adaptive chunk sizing, priority queue, and crash recovery.',
      'Native desktop integration including system tray quick actions, desktop notifications, Light/Dark/System themes, and first-launch onboarding.',
      'Signed update client infrastructure supporting Stable, Beta, and Development release channels and version-specific release notes.',
      'Production Windows (NSIS/MSI), Linux (AppImage/DEB/RPM), and macOS (DMG/app) bundle targets with custom BeamDrop application icon assets.',
    ],
    securityFixes: [
      'Enforced ephemeral X25519 + HKDF-SHA256 session keys with fail-closed channel guards before outbound messages.',
      'Validated exact received byte counts prior to SHA-256 verification and atomic .part file commit.',
      'Removed SQL string interpolation in transfer history pagination and hardened SQLite corruption recovery.',
      'Enforced HTTPS-only release endpoints, Ed25519 update signature checks, downgrade protection, and strict Tauri CSP.',
      'Added automatic secret redaction across structured diagnostic logs and bundle exports.',
    ],
    bugFixes: [
      'Fixed tilde (~/) path expansion when selecting or inspecting download directories.',
      'Fixed mDNS background broadcast loop shutdown lifecycle and UTF-8 instance name truncation.',
      'Replaced stubbed IP ping probe with an async TCP connect check and hardened Mutex poison recovery.',
      'Synchronized semantic versioning cleanly across package, Cargo, Tauri, and UI About metadata.',
    ],
    breakingChanges: [],
    knownIssues: [
      'Remote auto-updates require configuring a hosted signed HTTPS update endpoint when self-hosting.',
      'Guest Wi-Fi networks with AP/client isolation block UDP mDNS multicast discovery and direct P2P sockets.',
      'macOS builds packaged without Apple Developer notarization require right-click Open on first launch under Gatekeeper.',
    ],
  },
];
