import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import JSZip from 'jszip';

export type CarrierAdapterId = 'soracom_vpg' | 'kore_radius_ipsec';

export interface SovereignOverlayViolation {
  control: string;
  guardrail: string;
  reason: string;
}

export interface SovereignConnectInput {
  carrierAdapter: CarrierAdapterId;
  boundaryId: string;
  ephemeralTokenTtlSeconds: number;
  iccid: string;
  imsi: string;
  assignedPrivateIp: string;
  publicBreakout: boolean;
  tunnelState: 'UP' | 'DOWN' | 'DEGRADED';
  enforceImeiLock: boolean;
  imei: string;
  expectedImei: string;
  apn: string;
  requireUsResidency: boolean;
  mcc: string;
  simulateS3WormFailure: boolean;
}

export interface SovereignConnectReceipt {
  sequence: number;
  decidedAtUtc: string;
  retainUntilUtc: string;
  objectLockMode: 'COMPLIANCE';
  checksumAlgorithm: 'SHA256';
  checksumSha256Base64: string;
  prevMerkleHash: string;
  merkleHash: string;
  s3Bucket: string;
  s3Key: string;
  carrierAdapter: CarrierAdapterId;
  iccid: string;
  privateIp: string;
  action: 'PERMIT_XDP_FORWARD' | 'QUARANTINE';
  allow: boolean;
  xdpAction: 'XDP_PASS' | 'XDP_DROP';
  carrierAction: 'NONE' | 'SORACOM_SIM_SUSPEND' | 'RFC5176_DISCONNECT_ACK';
  violations: SovereignOverlayViolation[];
}

export interface SovereignConnectEvaluationResult {
  action: 'PERMIT_XDP_FORWARD' | 'QUARANTINE';
  allow: boolean;
  violations: SovereignOverlayViolation[];
  xdpApplied: 'XDP_PASS' | 'XDP_DROP';
  xdpRolledBack: boolean;
  carrierSuspended: boolean;
  carrierActionLabel: string;
  tokenTtlEnforcedSeconds: number;
  boundaryVerified: boolean;
  wormWriteError: string | null;
  receipt: SovereignConnectReceipt | null;
  receipts: SovereignConnectReceipt[];
  merkleHeadSha256: string;
}

export interface SovereignConnectSandboxState {
  merkleHeadSha256: string;
  sequence: number;
  receipts: SovereignConnectReceipt[];
  lastUpdatedUtc: string;
}

const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';
const US_DOMESTIC_MCCS = new Set(['310', '311', '312', '313', '316']);
const APPROVED_APN_PREFIX = 'securebase.';
const WORM_BUCKET = 'securebase-mvno-edge-attestation-worm-prod';
const STORE_PATH = path.resolve(process.cwd(), '.sandbox', 'sovereign-connect-sandbox.json');

let mutationQueue: Promise<unknown> = Promise.resolve();

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = mutationQueue.then(fn, fn);
  mutationQueue = next.catch(() => undefined);
  return next;
}

function defaultState(): SovereignConnectSandboxState {
  return {
    merkleHeadSha256: GENESIS_HASH,
    sequence: 0,
    receipts: [],
    lastUpdatedUtc: new Date().toISOString()
  };
}

export async function readSovereignConnectState(): Promise<SovereignConnectSandboxState> {
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as SovereignConnectSandboxState;
    if (Array.isArray(parsed.receipts)) {
      return parsed;
    }
    return defaultState();
  } catch {
    return defaultState();
  }
}

async function persistState(state: SovereignConnectSandboxState): Promise<void> {
  await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
  const tmp = `${STORE_PATH}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(state, null, 2), 'utf-8');
  await fs.rename(tmp, STORE_PATH);
}

export async function resetSovereignConnectState(): Promise<SovereignConnectSandboxState> {
  return withLock(async () => {
    const fresh = defaultState();
    await persistState(fresh);
    return fresh;
  });
}

function evaluateFiveGuardrails(input: SovereignConnectInput): SovereignOverlayViolation[] {
  const violations: SovereignOverlayViolation[] = [];

  if (input.publicBreakout !== false) {
    violations.push({
      control: 'FFIEC-AIO-04 / NIST-SC-7',
      guardrail: 'public_breakout_disabled',
      reason: 'Public internet breakout is enabled or unverified: VPG and Private APN must disable internet gateway egress'
    });
  }

  if (input.tunnelState !== 'UP') {
    violations.push({
      control: 'NIST-AC-17',
      guardrail: 'tunnel_state_up',
      reason: `Sovereign VPC tunnel state is '${input.tunnelState}': active UP tunnel is required before XDP forwarding`
    });
  }

  if (input.enforceImeiLock) {
    const reported = (input.imei || '').trim();
    const expected = (input.expectedImei || '').trim();
    if (!reported || !expected || reported !== expected) {
      violations.push({
        control: 'HIPAA-164.312-D',
        guardrail: 'hardware_imei_lock',
        reason: `Hardware IMEI lock failed: reported='${reported}' expected='${expected}'`
      });
    }
  }

  const cleanApn = (input.apn || '').trim();
  if (!cleanApn.startsWith(APPROVED_APN_PREFIX) || cleanApn.length <= APPROVED_APN_PREFIX.length) {
    violations.push({
      control: 'HIPAA-164.312-E1',
      guardrail: 'approved_private_apn',
      reason: `APN '${cleanApn}' is not an approved private profile: must begin with 'securebase.'`
    });
  }

  if (input.requireUsResidency && !US_DOMESTIC_MCCS.has((input.mcc || '').trim())) {
    violations.push({
      control: 'FFIEC-GEO-01 / NIST-SC-7',
      guardrail: 'us_mcc_residency',
      reason: `MCC '${input.mcc}' violates domestic US residency requirement: allowed MCCs are 310, 311, 312, 313, 316`
    });
  }

  return violations.sort((a, b) => a.control.localeCompare(b.control) || a.guardrail.localeCompare(b.guardrail));
}

export async function evaluateSovereignConnectSession(
  rawInput: Partial<SovereignConnectInput>
): Promise<SovereignConnectEvaluationResult> {
  const ip = String(rawInput.assignedPrivateIp || '').trim();
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    throw new Error('assignedPrivateIp must be a valid private IPv4 address');
  }

  const iccid = String(rawInput.iccid || '').trim();
  if (!iccid) {
    throw new Error('iccid is required');
  }

  const carrierAdapter: CarrierAdapterId =
    rawInput.carrierAdapter === 'kore_radius_ipsec' ? 'kore_radius_ipsec' : 'soracom_vpg';

  const requestedTtl = Number(rawInput.ephemeralTokenTtlSeconds || 1800);
  const tokenTtlEnforcedSeconds = Math.max(60, Math.min(3600, Math.floor(requestedTtl)));

  const input: SovereignConnectInput = {
    carrierAdapter,
    boundaryId: String(rawInput.boundaryId || (carrierAdapter === 'soracom_vpg' ? 'vpg-sovereign-us-01' : 'bgp-kore-us-east-1')),
    ephemeralTokenTtlSeconds: tokenTtlEnforcedSeconds,
    iccid,
    imsi: String(rawInput.imsi || '310410123456789'),
    assignedPrivateIp: ip,
    publicBreakout: Boolean(rawInput.publicBreakout),
    tunnelState:
      rawInput.tunnelState === 'DOWN' || rawInput.tunnelState === 'DEGRADED' ? rawInput.tunnelState : 'UP',
    enforceImeiLock: rawInput.enforceImeiLock !== false,
    imei: String(rawInput.imei ?? ''),
    expectedImei: String(rawInput.expectedImei ?? ''),
    apn: String(rawInput.apn ?? ''),
    requireUsResidency: rawInput.requireUsResidency !== false,
    mcc: String(rawInput.mcc ?? ''),
    simulateS3WormFailure: Boolean(rawInput.simulateS3WormFailure)
  };

  return withLock(async () => {
    const state = await readSovereignConnectState();
    const violations = evaluateFiveGuardrails(input);
    const allow = violations.length === 0;
    const action: 'PERMIT_XDP_FORWARD' | 'QUARANTINE' = allow ? 'PERMIT_XDP_FORWARD' : 'QUARANTINE';
    const boundaryVerified = !input.publicBreakout && input.tunnelState === 'UP';

    const now = new Date();
    const retainUntil = new Date(now);
    retainUntil.setUTCFullYear(retainUntil.getUTCFullYear() + 7);

    // Fail-closed rollback if S3 COMPLIANCE WORM PutObject fails on allow path
    if (allow && input.simulateS3WormFailure) {
      return {
        action,
        allow,
        violations,
        xdpApplied: 'XDP_DROP',
        xdpRolledBack: true,
        carrierSuspended: false,
        carrierActionLabel: 'NONE (XDP PermitIP immediately rolled back via DropIP)',
        tokenTtlEnforcedSeconds,
        boundaryVerified,
        wormWriteError:
          'Simulated S3 COMPLIANCE PutObject failure: fail-closed XDP rollback executed (DropIP) and Merkle head preserved without gaps.',
        receipt: null,
        receipts: state.receipts,
        merkleHeadSha256: state.merkleHeadSha256
      };
    }

    const xdpAction: 'XDP_PASS' | 'XDP_DROP' = allow ? 'XDP_PASS' : 'XDP_DROP';
    const carrierAction: SovereignConnectReceipt['carrierAction'] = allow
      ? 'NONE'
      : carrierAdapter === 'soracom_vpg'
      ? 'SORACOM_SIM_SUSPEND'
      : 'RFC5176_DISCONNECT_ACK';

    const carrierActionLabel = allow
      ? 'None (Session Permitted)'
      : carrierAdapter === 'soracom_vpg'
      ? 'Soracom POST /v1/sims/{iccid}/suspend (200 OK)'
      : 'RFC 5176 UDP Disconnect-Request (Code 40) -> Disconnect-ACK (Code 41)';

    const nextSeq = state.sequence + 1;
    const canonicalDecision = JSON.stringify({
      iccid: input.iccid,
      imsi: input.imsi,
      imei: input.imei,
      private_ip: input.assignedPrivateIp,
      apn: input.apn,
      mcc: input.mcc,
      public_breakout: input.publicBreakout,
      tunnel_state: input.tunnelState,
      action,
      allow,
      xdp_action: xdpAction,
      carrier_action: carrierAction,
      violations,
      decided_at_utc: now.toISOString()
    });

    const merkleHash = crypto
      .createHash('sha256')
      .update(state.merkleHeadSha256 + canonicalDecision)
      .digest('hex');

    const dateSegment = now.toISOString().slice(0, 10).replace(/-/g, '/');
    const s3Key = `mvno-sovereign-connect/attestations/${dateSegment}/seq-${String(nextSeq).padStart(8, '0')}-${merkleHash.slice(0, 16)}.json`;

    const receiptBase = {
      sequence: nextSeq,
      decidedAtUtc: now.toISOString(),
      retainUntilUtc: retainUntil.toISOString(),
      objectLockMode: 'COMPLIANCE' as const,
      checksumAlgorithm: 'SHA256' as const,
      prevMerkleHash: state.merkleHeadSha256,
      merkleHash,
      s3Bucket: WORM_BUCKET,
      s3Key,
      carrierAdapter,
      iccid: input.iccid,
      privateIp: input.assignedPrivateIp,
      action,
      allow,
      xdpAction,
      carrierAction,
      violations
    };

    const checksumSha256Base64 = crypto
      .createHash('sha256')
      .update(JSON.stringify(receiptBase))
      .digest('base64');

    const receipt: SovereignConnectReceipt = {
      ...receiptBase,
      checksumSha256Base64
    };

    state.sequence = nextSeq;
    state.merkleHeadSha256 = merkleHash;
    state.receipts = [receipt, ...state.receipts].slice(0, 40);
    state.lastUpdatedUtc = now.toISOString();
    await persistState(state);

    return {
      action,
      allow,
      violations,
      xdpApplied: xdpAction,
      xdpRolledBack: false,
      carrierSuspended: !allow,
      carrierActionLabel,
      tokenTtlEnforcedSeconds,
      boundaryVerified,
      wormWriteError: null,
      receipt,
      receipts: state.receipts,
      merkleHeadSha256: state.merkleHeadSha256
    };
  });
}

const SOVEREIGN_CONNECT_BUNDLE_FILES: ReadonlyArray<{ srcRel: string; archivePath: string }> = [
  {
    srcRel: 'securebase-mvno/internal/gatekeeper/gatekeeper.go',
    archivePath: 'internal/gatekeeper/gatekeeper.go'
  },
  {
    srcRel: 'securebase-mvno/policies/mvno_overlay.rego',
    archivePath: 'policies/mvno_overlay.rego'
  },
  {
    srcRel: 'src/server/mvnoStore.ts',
    archivePath: 'src/server/mvnoStore.ts'
  },
  {
    srcRel: 'src/server/sovereignConnectStore.ts',
    archivePath: 'src/server/sovereignConnectStore.ts'
  }
];

export async function buildSovereignConnectCodeZip(): Promise<{
  buffer: Buffer;
  filename: string;
  fileCount: number;
  manifestSha256: string;
}> {
  const zip = new JSZip();
  const rootFolder = zip.folder('securebase-connect-admission');
  const entries: Array<{ path: string; bytes: number; sha256: string }> = [];

  for (const item of SOVEREIGN_CONNECT_BUNDLE_FILES) {
    const absPath = path.resolve(process.cwd(), item.srcRel);
    const content = await fs.readFile(absPath);
    const sha256 = crypto.createHash('sha256').update(content).digest('hex');
    rootFolder?.file(item.archivePath, content, { unixPermissions: '644' });
    entries.push({
      path: item.archivePath,
      bytes: content.byteLength,
      sha256
    });
  }

  const manifestPayload = {
    packageName: 'securebase-connect-admission-files',
    generatedAtUtc: new Date().toISOString(),
    fileCount: entries.length,
    files: entries
  };
  const manifestJson = JSON.stringify(manifestPayload, null, 2);
  const manifestSha256 = crypto.createHash('sha256').update(manifestJson).digest('hex');
  rootFolder?.file('SHA256_MANIFEST.json', manifestJson, { unixPermissions: '644' });

  const buffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });

  return {
    buffer,
    filename: 'securebase-connect-admission-files.zip',
    fileCount: entries.length + 1,
    manifestSha256
  };
}
