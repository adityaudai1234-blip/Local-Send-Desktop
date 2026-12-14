# Pairing Devices

While discovery lets devices see one another on the subnet, **QR Pairing** establishes a long-term cryptographically pinned relationship between trusted peers using Ed25519 identity keys and a visual 6-digit Short Authentication String (SAS).

## Pairing Methods

Open **Trusted Devices** from the sidebar to access both pairing workflows:

1. **Show My QR (`PairingModal`)** — displays a temporary QR code and copyable JSON pairing token on this computer.
2. **Scan QR (`QrScannerModal`)** — uses your webcam (`jsQR`) or pasted JSON token to verify and request pairing with another device.

## Step 1: Generating a Pairing QR Code

When you click **Show My QR**:

- BeamDrop creates an ephemeral pairing session valid for **5 minutes (`300 seconds`)** (`src-tauri/src/pairing/`).
- The encoded `beamdrop-pairing` v`1.0` JSON payload includes:
  - `sessionId` and `expiresAt`
  - `deviceId`, `deviceName`, `ipAddress`, and listening `port` (`53317`)
  - Local `publicKey` (Ed25519), human-readable `fingerprint`, and 6-digit `verificationCode`
- A live countdown timer warns when fewer than 30 seconds remain and invalidates the session automatically when expired.
- Use **Copy Pairing Token** if a peer cannot use a camera and needs to paste the payload manually.

<ScreenshotPlaceholder
  title="Pairing QR Code & 6-Digit Verification Screen (Placeholder)"
  routeLabel="Tab: Trusted Devices → Show My QR"
  filename="pairing-qr.png"
  dimensions="1000 × 700"
  caption="Add a real screenshot of PairingModal showing the QR code, countdown timer, 6-digit visual verification code, and local fingerprint."
  :highlights="[
    '300-second countdown timer and copyable pairing JSON token',
    '6-digit Short Authentication String (SAS) paired with local Ed25519 fingerprint'
  ]"
/>

## Step 2: Scanning or Pasting a Token

On the scanning device (**Scan QR**):

- **Camera Scanner**: Grant webcam permission and center the peer's QR code inside the scan frame. `jsQR` decodes the payload locally inside the app—no cloud QR service is used.
- **Paste Payload**: Switch to **Paste Payload**, paste the copied JSON token, and click **Verify Payload**.
- Before sending the pairing request, inspect the preview card confirming the peer's name, IP:port, **Security Fingerprint**, and 6-digit **Verification Code**.

## Step 3: Approving & Verifying the SAS Code

When a peer submits a pairing request (`PairingRequestModal`):

1. Compare the **6-digit Visual Verification Code** and **Key Fingerprint** displayed on both devices side by side.
2. Click **Accept & Trust Device** only if both screens match identically.
3. Both devices store the peer's Ed25519 public key and fingerprint inside SQLite (`trusted_devices`) as a pinned identity.

::: warning If Codes Do Not Match
Never accept a pairing request if the 6-digit verification code or key fingerprint differs between screens. Decline immediately and check that you are connecting to the intended device on your local network.
:::

## Next Steps After Pairing

- View and manage pinned peers under [Trusted Devices](/user-guide/trusted-devices).
- Inspect how Ed25519 identity pinning and X25519 session keys protect every handshake in [End-to-End Encryption](/security/encryption).
