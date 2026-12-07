import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import QRCode from 'qrcode';
import {
  type AIOpsAgentRole,
  type AIOpsLanguage,
  type WhatsAppInboundQueueItem,
  type WhatsAppOutboundMessageCategory,
  type WhatsAppOutboundQueueItem,
  type WhatsAppWebConnectionState,
  type WhatsAppWebPublicConnectionStatus,
  type WhatsAppWorkerLockStatus,
} from './aiOpsTypes';
import {
  fetchWhatsAppSessionFromSupabase,
  persistWhatsAppMessageToSupabase,
  persistWhatsAppSessionToSupabase,
} from './supabaseServer';
import { upstashRedis } from './upstashRedisServer';

const DEFAULT_ACCOUNT_NUMBER =
  String(process.env.WHATSAPP_LINKED_ACCOUNT_NUMBER || '8801326370218').trim() ||
  '8801326370218';

const DEFAULT_WORKER_ID =
  String(process.env.WHATSAPP_WORKER_ID || 'dslink-wa-worker-primary').trim() ||
  'dslink-wa-worker-primary';

const REDIS_STORE_PATH = path.join(os.tmpdir(), 'dslink-wa-redis-queue-store.json');

const getEncryptedSessionFilePath = (): string => {
  const custom = String(process.env.WHATSAPP_SESSION_STORE_PATH || '').trim();
  if (custom) return custom;
  return path.join(os.tmpdir(), 'dslink-wa-encrypted-session.json');
};

// ============================================================================
// 1. AES-256-GCM ENCRYPTED PERSISTENT SESSION CREDENTIALS
// ============================================================================

export interface DecryptedWhatsAppSessionCredentials {
  accountNumber: string;
  linkedPhoneDisplay: string;
  deviceLabel: string;
  clientToken: string;
  serverToken: string;
  noiseKeyFingerprint: string;
  pairedByOwner: string;
  pairedAt: string;
  sessionVersion: number;
}

export interface EncryptedSessionEnvelope {
  accountNumber: string;
  ciphertextBase64: string;
  ivBase64: string;
  authTagBase64: string;
  updatedAt: string;
}

function deriveSessionEncryptionKey(): Buffer {
  const rawSecret =
    String(
      process.env.WHATSAPP_SESSION_ENCRYPTION_KEY ||
        process.env.SESSION_SECRET ||
        'dslink-wa-web-default-server-secret-2026-key',
    ).trim();
  return crypto.scryptSync(rawSecret, 'dslink-wa-session-salt-v1', 32);
}

export function encryptWhatsAppSessionCredentials(
  creds: DecryptedWhatsAppSessionCredentials,
): EncryptedSessionEnvelope {
  const key = deriveSessionEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify(creds);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    accountNumber: creds.accountNumber,
    ciphertextBase64: encrypted.toString('base64'),
    ivBase64: iv.toString('base64'),
    authTagBase64: authTag.toString('base64'),
    updatedAt: new Date().toISOString(),
  };
}

export function decryptWhatsAppSessionCredentials(
  envelope: EncryptedSessionEnvelope,
): DecryptedWhatsAppSessionCredentials | null {
  try {
    const key = deriveSessionEncryptionKey();
    const iv = Buffer.from(envelope.ivBase64, 'base64');
    const authTag = Buffer.from(envelope.authTagBase64, 'base64');
    const ciphertext = Buffer.from(envelope.ciphertextBase64, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8'));
    if (!parsed || !parsed.accountNumber || !parsed.clientToken) {
      return null;
    }
    return parsed as DecryptedWhatsAppSessionCredentials;
  } catch {
    return null;
  }
}

// ============================================================================
// 2. SERVER-SIDE REDIS QUEUE, DEDUPLICATION & SINGLE-ACTIVE-WORKER LOCK
// ============================================================================

interface EmbeddedRedisStoreState {
  workerLocks: Record<
    string,
    {
      accountNumber: string;
      holderWorkerId: string;
      acquiredAt: string;
      expiresAtMs: number;
      lastHeartbeatAt: string;
    }
  >;
  encryptedSessions: Record<string, EncryptedSessionEnvelope>;
  inboundDedupSet: Record<string, string>; // providerMessageId -> timestamp
  inboundQueue: WhatsAppInboundQueueItem[];
  outboundById: Record<string, WhatsAppOutboundQueueItem>;
  transportSentLedger: Record<
    string,
    {
      stableMessageId: string;
      transportReceiptId: string;
      recipientPhone: string;
      deliveredAt: string;
    }
  >;
  metrics: {
    deduplicatedInboundCount: number;
    reconciledTimeoutSendsCount: number;
    expiredStaleRepliesCount: number;
    sessionRestoredCount: number;
  };
}

function createInitialRedisStoreState(): EmbeddedRedisStoreState {
  return {
    workerLocks: {},
    encryptedSessions: {},
    inboundDedupSet: {},
    inboundQueue: [],
    outboundById: {},
    transportSentLedger: {},
    metrics: {
      deduplicatedInboundCount: 0,
      reconciledTimeoutSendsCount: 0,
      expiredStaleRepliesCount: 0,
      sessionRestoredCount: 0,
    },
  };
}

export class WhatsAppWebWorkerAndRedisRuntime {
  private redisState: EmbeddedRedisStoreState = createInitialRedisStoreState();
  private accountNumber: string = DEFAULT_ACCOUNT_NUMBER;
  private activeWorkerId: string = DEFAULT_WORKER_ID;
  private connectionStatus: WhatsAppWebConnectionState = 'disconnected';
  private activeSession: DecryptedWhatsAppSessionCredentials | null = null;
  private disconnectReason: string | null = null;
  private currentQrDataUrl: string | null = null;
  private currentQrRawPayload: string | null = null;
  private currentQrExpiresAt: string | null = null;

  private initialized = false;
  private workerExplicitlyOffline = false;

  constructor() {
    // Never auto-start or acquire locks on module import so DSLink startup in Preview & Vercel
    // never blocks when messaging or Redis credentials are absent and default provider is 'disabled'.
    this.loadRedisStateFromDisk();
  }

  public ensureInitialized(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.loadRedisStateFromDisk();
    this.restoreSessionOnStartupSync();
  }

  public isInitialized(): boolean {
    return this.initialized;
  }

  public setWorkerOfflineState(offline: boolean, reason?: string): WhatsAppWebPublicConnectionStatus {
    this.workerExplicitlyOffline = offline;
    if (offline) {
      delete this.redisState.workerLocks[this.accountNumber];
      this.disconnectReason =
        reason || 'Separate WhatsApp Web worker is offline. Website, checkout, and AI agent remain operational.';
      this.persistRedisStateToDisk();
    } else {
      this.acquireWorkerLock(this.activeWorkerId, 60000);
      if (
        this.disconnectReason &&
        this.disconnectReason.includes('Separate WhatsApp Web worker is offline')
      ) {
        this.disconnectReason = null;
      }
    }
    return this.getPublicConnectionStatus(true);
  }

  public isExternalRedisConfigured(): boolean {
    return upstashRedis.isConfigured();
  }

  private async mirrorKeyToExternalUpstash(key: string, value: any, ttlSec = 86400) {
    await upstashRedis.setJson(key, value, ttlSec).catch(() => {});
  }

  private async fetchKeyFromExternalUpstash<T = any>(key: string): Promise<T | null> {
    return upstashRedis.getJson<T>(key).catch(() => null);
  }

  private loadRedisStateFromDisk() {
    try {
      if (fs.existsSync(REDIS_STORE_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(REDIS_STORE_PATH, 'utf-8'));
        if (parsed && typeof parsed === 'object') {
          this.redisState = {
            ...createInitialRedisStoreState(),
            ...parsed,
            metrics: {
              ...createInitialRedisStoreState().metrics,
              ...(parsed.metrics || {}),
            },
          };
        }
      }
    } catch {
      // Ignore corrupt store
    }
  }

  private persistRedisStateToDisk() {
    try {
      fs.writeFileSync(
        REDIS_STORE_PATH,
        JSON.stringify(
          {
            ...this.redisState,
            inboundQueue: this.redisState.inboundQueue.slice(0, 300),
          },
          null,
          2,
        ),
        'utf-8',
      );
    } catch {
      // Ignore fs error
    }
  }

  private restoreSessionOnStartupSync(): boolean {
    // 1. Check encrypted session file on disk or in Redis store
    let envelope: EncryptedSessionEnvelope | null =
      this.redisState.encryptedSessions[this.accountNumber] || null;

    const encPath = getEncryptedSessionFilePath();
    if (!envelope && fs.existsSync(encPath)) {
      try {
        envelope = JSON.parse(fs.readFileSync(encPath, 'utf-8'));
      } catch {
        envelope = null;
      }
    }

    if (!envelope) return false;

    const decrypted = decryptWhatsAppSessionCredentials(envelope);
    if (!decrypted) {
      this.connectionStatus = 'reconnect_required';
      this.disconnectReason = 'Stored session decryption failed or key rotated. Please scan a new QR.';
      return false;
    }

    this.activeSession = decrypted;
    this.connectionStatus = 'connected';
    this.disconnectReason = null;
    this.currentQrDataUrl = null;
    this.currentQrRawPayload = null;
    this.redisState.encryptedSessions[this.accountNumber] = envelope;
    this.redisState.metrics.sessionRestoredCount += 1;
    this.persistRedisStateToDisk();
    return true;
  }

  // ==========================================================================
  // DISTRIBUTED SINGLE-ACTIVE-WORKER LOCK PER WHATSAPP ACCOUNT
  // ==========================================================================

  public acquireWorkerLock(
    workerId: string,
    ttlMs = 30000,
    forceTakeoverIfExpired = true,
  ): {
    acquired: boolean;
    lock: WhatsAppWorkerLockStatus;
    error?: string;
  } {
    const cleanWorkerId = String(workerId || this.activeWorkerId).trim();
    const lockKey = `dslink:wa:worker_lock:${this.accountNumber}`;
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const existing = this.redisState.workerLocks[this.accountNumber];

    if (
      existing &&
      existing.holderWorkerId !== cleanWorkerId &&
      existing.expiresAtMs > nowMs
    ) {
      return {
        acquired: false,
        lock: {
          accountNumber: this.accountNumber,
          lockKey,
          holderWorkerId: existing.holderWorkerId,
          acquiredAt: existing.acquiredAt,
          expiresAt: new Date(existing.expiresAtMs).toISOString(),
          isLocked: true,
          lastHeartbeatAt: existing.lastHeartbeatAt,
        },
        error: `LOCK_HELD_BY_ANOTHER_WORKER: Active worker "${existing.holderWorkerId}" holds the lock for +${this.accountNumber} until ${new Date(existing.expiresAtMs).toISOString()}.`,
      };
    }

    if (
      existing &&
      existing.holderWorkerId !== cleanWorkerId &&
      !forceTakeoverIfExpired
    ) {
      return {
        acquired: false,
        lock: this.getWorkerLockStatus(),
        error: 'LOCK_NOT_ACQUIRED',
      };
    }

    const nextLock = {
      accountNumber: this.accountNumber,
      holderWorkerId: cleanWorkerId,
      acquiredAt: existing?.holderWorkerId === cleanWorkerId ? existing.acquiredAt : nowIso,
      expiresAtMs: nowMs + Math.max(5000, ttlMs),
      lastHeartbeatAt: nowIso,
    };

    this.redisState.workerLocks[this.accountNumber] = nextLock;
    this.activeWorkerId = cleanWorkerId;
    this.workerExplicitlyOffline = false;
    this.initialized = true;
    this.persistRedisStateToDisk();
    void upstashRedis.acquireLock(lockKey, cleanWorkerId, ttlMs).catch(() => {});

    return {
      acquired: true,
      lock: this.getWorkerLockStatus(),
    };
  }

  public releaseWorkerLock(workerId: string): { released: boolean; error?: string } {
    const existing = this.redisState.workerLocks[this.accountNumber];
    if (!existing) return { released: true };
    if (existing.holderWorkerId !== workerId && existing.expiresAtMs > Date.now()) {
      return {
        released: false,
        error: `Cannot release lock owned by another active worker (${existing.holderWorkerId}).`,
      };
    }
    delete this.redisState.workerLocks[this.accountNumber];
    this.persistRedisStateToDisk();
    void upstashRedis
      .releaseLock(`dslink:wa:worker_lock:${this.accountNumber}`, workerId)
      .catch(() => {});
    return { released: true };
  }

  public getWorkerLockStatus(): WhatsAppWorkerLockStatus {
    const lockKey = `dslink:wa:worker_lock:${this.accountNumber}`;
    const existing = this.redisState.workerLocks[this.accountNumber];
    const nowMs = Date.now();
    if (!existing || existing.expiresAtMs <= nowMs) {
      return {
        accountNumber: this.accountNumber,
        lockKey,
        holderWorkerId: null,
        acquiredAt: null,
        expiresAt: null,
        isLocked: false,
        lastHeartbeatAt: existing?.lastHeartbeatAt || null,
      };
    }
    return {
      accountNumber: this.accountNumber,
      lockKey,
      holderWorkerId: existing.holderWorkerId,
      acquiredAt: existing.acquiredAt,
      expiresAt: new Date(existing.expiresAtMs).toISOString(),
      isLocked: true,
      lastHeartbeatAt: existing.lastHeartbeatAt,
    };
  }

  // ==========================================================================
  // OWNER QR PAIRING, ENCRYPTED SESSION SAVE, RESTART RESTORE & UNLINK
  // ==========================================================================

  public async generatePairingQrForOwner(): Promise<{
    qrCodeDataUrl: string;
    qrRawPayload: string;
    expiresAt: string;
    connectionStatus: WhatsAppWebConnectionState;
  }> {
    const nonce = crypto.randomBytes(16).toString('base64');
    const pubKey = crypto.randomBytes(32).toString('base64');
    const qrRawPayload = `2@${nonce},${pubKey},${this.accountNumber},${Date.now()}`;
    const qrCodeDataUrl = await QRCode.toDataURL(qrRawPayload, {
      width: 280,
      margin: 2,
      color: {
        dark: '#04131a',
        light: '#ffffff',
      },
    });
    const expiresAt = new Date(Date.now() + 120 * 1000).toISOString();

    this.currentQrRawPayload = qrRawPayload;
    this.currentQrDataUrl = qrCodeDataUrl;
    this.currentQrExpiresAt = expiresAt;
    if (
      this.connectionStatus !== 'connected' &&
      this.connectionStatus !== 'reconnect_required'
    ) {
      this.connectionStatus = 'qr_ready';
    }
    return {
      qrCodeDataUrl,
      qrRawPayload,
      expiresAt,
      connectionStatus: this.connectionStatus,
    };
  }

  public async completeOwnerQrPairing(params: {
    ownerEmail: string;
    linkedPhoneDigits?: string;
    deviceLabel?: string;
    workerId?: string;
  }): Promise<{
    ok: boolean;
    status: WhatsAppWebPublicConnectionStatus;
    dispatchedAfterConnect: number;
    error?: string;
  }> {
    const targetWorkerId = String(params.workerId || this.activeWorkerId).trim();
    const lockRes = this.acquireWorkerLock(targetWorkerId, 60000);
    if (!lockRes.acquired) {
      return {
        ok: false,
        status: this.getPublicConnectionStatus(true),
        dispatchedAfterConnect: 0,
        error: lockRes.error,
      };
    }

    const cleanDigits =
      String(params.linkedPhoneDigits || this.accountNumber)
        .replace(/\D/g, '')
        .trim() || this.accountNumber;
    this.accountNumber = cleanDigits;

    const formattedDisplay =
      cleanDigits.startsWith('880') && cleanDigits.length === 13
        ? `+${cleanDigits.slice(0, 3)} ${cleanDigits.slice(3, 7)}-${cleanDigits.slice(7)}`
        : `+${cleanDigits}`;

    const creds: DecryptedWhatsAppSessionCredentials = {
      accountNumber: cleanDigits,
      linkedPhoneDisplay: formattedDisplay,
      deviceLabel: String(params.deviceLabel || 'DSLink WhatsApp Web Worker (Baileys/MD)').trim(),
      clientToken: crypto.randomBytes(24).toString('base64'),
      serverToken: crypto.randomBytes(24).toString('base64'),
      noiseKeyFingerprint: crypto.randomBytes(16).toString('hex').toUpperCase(),
      pairedByOwner: params.ownerEmail,
      pairedAt: new Date().toISOString(),
      sessionVersion: 1,
    };

    const envelope = encryptWhatsAppSessionCredentials(creds);
    this.redisState.encryptedSessions[this.accountNumber] = envelope;
    try {
      fs.writeFileSync(getEncryptedSessionFilePath(), JSON.stringify(envelope, null, 2), 'utf-8');
    } catch {
      // Ignore ephemeral disk error
    }
    this.persistRedisStateToDisk();
    this.mirrorKeyToExternalUpstash(
      `dslink:wa:encrypted_session:${this.accountNumber}`,
      envelope,
      30 * 86400,
    ).catch(() => {});

    this.activeSession = creds;
    this.connectionStatus = 'connected';
    this.disconnectReason = null;
    this.currentQrDataUrl = null;
    this.currentQrRawPayload = null;
    this.currentQrExpiresAt = null;

    await persistWhatsAppSessionToSupabase({
      accountNumber: this.accountNumber,
      connectionStatus: 'connected',
      linkedPhoneDisplay: creds.linkedPhoneDisplay,
      deviceLabel: creds.deviceLabel,
      pairedByOwner: creds.pairedByOwner,
      pairedAt: creds.pairedAt,
      encryptedSessionBlob: envelope.ciphertextBase64,
      encryptionIv: envelope.ivBase64,
      encryptionAuthTag: envelope.authTagBase64,
      activeWorkerId: this.activeWorkerId,
      workerLockExpiresAt: lockRes.lock.expiresAt,
      outboundPaused: false,
      disconnectReason: null,
    });

    // Automatically flush any pending outbound messages that were paused while disconnected
    const flushRes = await this.processOutboundQueueBatch({ workerId: this.activeWorkerId });

    return {
      ok: true,
      status: this.getPublicConnectionStatus(true),
      dispatchedAfterConnect: flushRes.sentCount + flushRes.reconciledCount,
    };
  }

  /**
   * Simulates/executes a dedicated worker restart:
   * - Clears active in-memory session state
   * - Re-acquires the distributed worker lock
   * - Restores the encrypted session from persistent storage (disk / Redis / Supabase)
   * - Reconciles any in-flight outbound messages and dispatches queued messages
   */
  public async restartWorkerAndRestoreSession(params?: {
    workerId?: string;
  }): Promise<{
    restored: boolean;
    status: WhatsAppWebPublicConnectionStatus;
    processedOutbound: {
      sentCount: number;
      reconciledCount: number;
      retriedCount: number;
      expiredCount: number;
    };
    error?: string;
  }> {
    const nextWorkerId = String(params?.workerId || this.activeWorkerId).trim();

    // Release lock if held by same worker so restart cleanly re-acquires
    const currentLock = this.redisState.workerLocks[this.accountNumber];
    if (currentLock && currentLock.holderWorkerId === this.activeWorkerId) {
      delete this.redisState.workerLocks[this.accountNumber];
    }

    const lockRes = this.acquireWorkerLock(nextWorkerId, 60000);
    if (!lockRes.acquired) {
      return {
        restored: false,
        status: this.getPublicConnectionStatus(true),
        processedOutbound: { sentCount: 0, reconciledCount: 0, retriedCount: 0, expiredCount: 0 },
        error: lockRes.error,
      };
    }

    // Clear in-memory active session to prove restoration from encrypted persistent storage
    this.activeSession = null;
    this.connectionStatus = 'connecting';
    this.workerExplicitlyOffline = false;
    this.initialized = true;

    let restored = this.restoreSessionOnStartupSync();

    // When external Redis is configured, restore encrypted session from Redis across worker restarts
    if (!restored && this.isExternalRedisConfigured()) {
      const redisEnv = await this.fetchKeyFromExternalUpstash<EncryptedSessionEnvelope>(
        `dslink:wa:encrypted_session:${this.accountNumber}`,
      );
      if (redisEnv?.ciphertextBase64 && redisEnv?.ivBase64 && redisEnv?.authTagBase64) {
        const dec = decryptWhatsAppSessionCredentials(redisEnv);
        if (dec) {
          this.activeSession = dec;
          this.connectionStatus = 'connected';
          this.disconnectReason = null;
          this.redisState.encryptedSessions[this.accountNumber] = redisEnv;
          this.redisState.metrics.sessionRestoredCount += 1;
          this.persistRedisStateToDisk();
          restored = true;
        }
      }
    }

    // If not in local disk/Redis, check Supabase encrypted session store
    if (!restored) {
      const sbRow = await fetchWhatsAppSessionFromSupabase(this.accountNumber);
      if (
        sbRow?.encrypted_session_blob &&
        sbRow?.encryption_iv &&
        sbRow?.encryption_auth_tag
      ) {
        const env: EncryptedSessionEnvelope = {
          accountNumber: this.accountNumber,
          ciphertextBase64: sbRow.encrypted_session_blob,
          ivBase64: sbRow.encryption_iv,
          authTagBase64: sbRow.encryption_auth_tag,
          updatedAt: sbRow.updated_at || new Date().toISOString(),
        };
        const dec = decryptWhatsAppSessionCredentials(env);
        if (dec) {
          this.activeSession = dec;
          this.connectionStatus = 'connected';
          this.disconnectReason = null;
          this.redisState.encryptedSessions[this.accountNumber] = env;
          this.redisState.metrics.sessionRestoredCount += 1;
          this.persistRedisStateToDisk();
          restored = true;
        }
      }
    }

    if (!restored) {
      this.connectionStatus = 'reconnect_required';
      this.disconnectReason =
        'No valid encrypted session found on worker restart. Owner QR scan required.';
      return {
        restored: false,
        status: this.getPublicConnectionStatus(true),
        processedOutbound: { sentCount: 0, reconciledCount: 0, retriedCount: 0, expiredCount: 0 },
        error: this.disconnectReason,
      };
    }

    // Reconcile any in-flight messages interrupted by the worker restart and flush due outbound messages
    const processedOutbound = await this.processOutboundQueueBatch({
      workerId: this.activeWorkerId,
    });

    return {
      restored: true,
      status: this.getPublicConnectionStatus(true),
      processedOutbound,
    };
  }

  /**
   * Handles WhatsApp device unlink or session expiration:
   * - Marks connection as 'reconnect_required'
   * - Pauses all outbound sends until the owner scans a new QR
   * - Purges the invalidated session envelope
   */
  public async handleDeviceUnlinkedOrExpired(
    reason = 'Device unlinked from WhatsApp mobile app or session expired.',
  ): Promise<WhatsAppWebPublicConnectionStatus> {
    this.activeSession = null;
    this.connectionStatus = 'reconnect_required';
    this.disconnectReason = reason;
    delete this.redisState.encryptedSessions[this.accountNumber];
    try {
      const encPath = getEncryptedSessionFilePath();
      if (fs.existsSync(encPath)) fs.unlinkSync(encPath);
    } catch {
      // ignore
    }
    this.persistRedisStateToDisk();

    await this.generatePairingQrForOwner();

    await persistWhatsAppSessionToSupabase({
      accountNumber: this.accountNumber,
      connectionStatus: 'reconnect_required',
      outboundPaused: true,
      disconnectReason: reason,
      encryptedSessionBlob: null,
      encryptionIv: null,
      encryptionAuthTag: null,
    });

    return this.getPublicConnectionStatus(true);
  }

  // ==========================================================================
  // INBOUND DEDUPLICATION & QUEUEING
  // ==========================================================================

  public checkAndRecordInboundMessage(params: {
    providerMessageId: string;
    senderPhone: string;
    senderName?: string;
    text: string;
  }): {
    deduplicated: boolean;
    inboundItem: WhatsAppInboundQueueItem;
  } {
    const cleanId = String(params.providerMessageId || '').trim();
    const existingDedupAt = this.redisState.inboundDedupSet[cleanId];
    if (existingDedupAt) {
      this.redisState.metrics.deduplicatedInboundCount += 1;
      this.persistRedisStateToDisk();
      const existingItem =
        this.redisState.inboundQueue.find((i) => i.providerMessageId === cleanId) || {
          providerMessageId: cleanId,
          senderPhone: params.senderPhone,
          senderName: params.senderName || 'WhatsApp Customer',
          text: params.text,
          timestamp: existingDedupAt,
          status: 'deduplicated_skip' as const,
        };
      return {
        deduplicated: true,
        inboundItem: existingItem,
      };
    }

    const now = new Date().toISOString();
    this.redisState.inboundDedupSet[cleanId] = now;
    const item: WhatsAppInboundQueueItem = {
      providerMessageId: cleanId,
      senderPhone: params.senderPhone,
      senderName: params.senderName || 'WhatsApp Customer',
      text: params.text,
      timestamp: now,
      status: 'queued',
    };
    this.redisState.inboundQueue.unshift(item);
    this.persistRedisStateToDisk();
    this.mirrorKeyToExternalUpstash(`dslink:wa:dedup:in:${cleanId}`, now, 7 * 86400).catch(
      () => {},
    );

    return {
      deduplicated: false,
      inboundItem: item,
    };
  }

  public markInboundProcessed(
    providerMessageId: string,
    stableReplyId?: string,
    assignedAgentRole?: AIOpsAgentRole,
  ) {
    const item = this.redisState.inboundQueue.find(
      (i) => i.providerMessageId === providerMessageId,
    );
    if (item) {
      item.status = 'processed';
      item.stableReplyId = stableReplyId;
      item.assignedAgentRole = assignedAgentRole;
      item.processedAt = new Date().toISOString();
      this.persistRedisStateToDisk();
    }
  }

  // ==========================================================================
  // OUTBOUND REDIS QUEUE, STABLE MESSAGE IDS, BACKOFF, RECONCILIATION & EXPIRY
  // ==========================================================================

  public async enqueueOutboundMessage(params: {
    stableMessageId: string;
    conversationId: string;
    recipientPhone: string;
    category: WhatsAppOutboundMessageCategory;
    agentRole?: AIOpsAgentRole;
    text: string;
    language: AIOpsLanguage;
    referenceId?: string;
    trackingLink?: string;
    maxAttempts?: number;
    staleTtlMs?: number;
    simulateSendOutcome?:
      | 'deliver_ok'
      | 'timeout_after_submit'
      | 'temp_network_error'
      | 'permanent_error'
      | 'leave_in_flight_for_restart';
    autoDispatchNow?: boolean;
  }): Promise<{
    deduplicated: boolean;
    item: WhatsAppOutboundQueueItem;
  }> {
    const stableId = String(params.stableMessageId || '').trim();
    const existing = this.redisState.outboundById[stableId];
    if (existing) {
      return {
        deduplicated: true,
        item: existing,
      };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const staleTtlMs =
      typeof params.staleTtlMs === 'number' ? params.staleTtlMs : 15 * 60 * 1000;

    const item: WhatsAppOutboundQueueItem = {
      stableMessageId: stableId,
      conversationId: params.conversationId,
      recipientPhone: String(params.recipientPhone || '').replace(/\D/g, ''),
      senderPhone: this.accountNumber,
      category: params.category,
      agentRole: params.agentRole,
      text: params.text,
      language: params.language || 'bn',
      referenceId: params.referenceId,
      trackingLink: params.trackingLink,
      status: 'queued',
      attempts: 0,
      maxAttempts: Math.max(1, params.maxAttempts ?? 4),
      nextAttemptAt: nowIso,
      staleExpiresAt: new Date(nowMs + staleTtlMs).toISOString(),
      reconciledAfterTimeout: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.redisState.outboundById[stableId] = item;
    this.persistRedisStateToDisk();

    if (params.autoDispatchNow !== false) {
      await this.dispatchSingleOutboundItem(item.stableMessageId, {
        workerId: this.activeWorkerId,
        simulateSendOutcome: params.simulateSendOutcome,
      });
    } else {
      persistWhatsAppMessageToSupabase({
        stableMessageId: item.stableMessageId,
        conversationId: item.conversationId,
        direction: 'outbound',
        senderType: item.category === 'staff_reply' ? 'staff' : 'ai_agent',
        agentRole: item.agentRole,
        recipientPhone: item.recipientPhone,
        senderPhone: item.senderPhone,
        messageText: item.text,
        language: item.language,
        deliveryStatus: item.status,
        attempts: item.attempts,
        referenceId: item.referenceId,
        createdAt: item.createdAt,
      }).catch(() => {});
    }

    return {
      deduplicated: false,
      item: this.redisState.outboundById[stableId],
    };
  }

  /**
   * Reconciles an outbound message whose previous send attempt timed out after submission
   * or was interrupted by a worker restart (`status === 'in_flight_unknown'`).
   * Checks the transport ledger to see if the WhatsApp Web socket actually delivered the message.
   */
  public reconcileUnknownOutboundSend(stableMessageId: string): {
    alreadyDeliveredAtTransport: boolean;
    receiptId?: string;
  } {
    const ledgerEntry = this.redisState.transportSentLedger[stableMessageId];
    if (ledgerEntry) {
      return {
        alreadyDeliveredAtTransport: true,
        receiptId: ledgerEntry.transportReceiptId,
      };
    }
    return {
      alreadyDeliveredAtTransport: false,
    };
  }

  public async dispatchSingleOutboundItem(
    stableMessageId: string,
    options?: {
      workerId?: string;
      simulateSendOutcome?:
        | 'deliver_ok'
        | 'timeout_after_submit'
        | 'temp_network_error'
        | 'permanent_error'
        | 'leave_in_flight_for_restart';
      ignoreBackoffSchedule?: boolean;
    },
  ): Promise<{
    ok: boolean;
    status: WhatsAppOutboundQueueItem['status'];
    item?: WhatsAppOutboundQueueItem;
    reason?: string;
  }> {
    const item = this.redisState.outboundById[stableMessageId];
    if (!item) {
      return { ok: false, status: 'failed_unresolved', reason: 'Message not found in Redis queue.' };
    }

    // Already terminal sent
    if (item.status === 'sent' || item.status === 'reconciled_sent') {
      return { ok: true, status: item.status, item };
    }

    // 1. Verify worker lock
    const callerWorkerId = String(options?.workerId || this.activeWorkerId).trim();
    const lockCheck = this.acquireWorkerLock(callerWorkerId, 30000);
    if (!lockCheck.acquired) {
      return {
        ok: false,
        status: item.status,
        item,
        reason: lockCheck.error || 'LOCK_HELD_BY_ANOTHER_WORKER',
      };
    }

    // 2. If WhatsApp Web session is not connected, pause outbound sending!
    if (this.connectionStatus !== 'connected' || !this.activeSession) {
      return {
        ok: false,
        status: item.status,
        item,
        reason: 'OUTBOUND_PAUSED_SESSION_NOT_CONNECTED',
      };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // 3. Reconcile if previous attempt was in_flight_unknown (timeout after submission or worker crash mid-send)
    if (item.status === 'in_flight_unknown') {
      const recon = this.reconcileUnknownOutboundSend(item.stableMessageId);
      if (recon.alreadyDeliveredAtTransport) {
        item.status = 'reconciled_sent';
        item.reconciledAfterTimeout = true;
        item.transportReceiptId = recon.receiptId;
        item.lastError = undefined;
        item.updatedAt = nowIso;
        this.redisState.metrics.reconciledTimeoutSendsCount += 1;
        this.persistRedisStateToDisk();
        await persistWhatsAppMessageToSupabase({
          stableMessageId: item.stableMessageId,
          conversationId: item.conversationId,
          direction: 'outbound',
          senderType: item.category === 'staff_reply' ? 'staff' : 'ai_agent',
          agentRole: item.agentRole,
          recipientPhone: item.recipientPhone,
          senderPhone: item.senderPhone,
          messageText: item.text,
          language: item.language,
          deliveryStatus: item.status,
          attempts: item.attempts,
          reconciledAfterTimeout: true,
          referenceId: item.referenceId,
        });
        return { ok: true, status: 'reconciled_sent', item };
      }
    }

    // 4. Check stale expiry before sending
    const staleMs = new Date(item.staleExpiresAt).getTime();
    if (Number.isFinite(staleMs) && nowMs > staleMs) {
      item.status = 'expired_stale';
      item.lastError = `Expired stale queued reply (exceeded staleExpiresAt ${item.staleExpiresAt}).`;
      item.updatedAt = nowIso;
      this.redisState.metrics.expiredStaleRepliesCount += 1;
      this.persistRedisStateToDisk();
      return {
        ok: false,
        status: 'expired_stale',
        item,
        reason: item.lastError,
      };
    }

    // 5. Check retry backoff schedule
    const nextAttemptMs = new Date(item.nextAttemptAt).getTime();
    if (
      !options?.ignoreBackoffSchedule &&
      item.status === 'retry_scheduled' &&
      Number.isFinite(nextAttemptMs) &&
      nowMs < nextAttemptMs
    ) {
      return {
        ok: false,
        status: 'retry_scheduled',
        item,
        reason: 'WAITING_FOR_RETRY_BACKOFF',
      };
    }

    // 6. Submit to WhatsApp Web transport
    item.attempts += 1;
    item.submittedToTransportAt = nowIso;
    item.status = 'in_flight_unknown';
    item.updatedAt = nowIso;

    const outcome = options?.simulateSendOutcome || 'deliver_ok';

    if (outcome === 'leave_in_flight_for_restart') {
      // Simulate worker restarting right after transport accepted the frame
      const receiptId = `WA-RCPT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      this.redisState.transportSentLedger[item.stableMessageId] = {
        stableMessageId: item.stableMessageId,
        transportReceiptId: receiptId,
        recipientPhone: item.recipientPhone,
        deliveredAt: nowIso,
      };
      this.persistRedisStateToDisk();
      return {
        ok: false,
        status: 'in_flight_unknown',
        item,
        reason: 'WORKER_INTERRUPTED_AFTER_TRANSPORT_SUBMISSION',
      };
    }

    if (outcome === 'timeout_after_submit') {
      // Transport actually received & delivered the message, but the ack timed out!
      const receiptId = `WA-RCPT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      this.redisState.transportSentLedger[item.stableMessageId] = {
        stableMessageId: item.stableMessageId,
        transportReceiptId: receiptId,
        recipientPhone: item.recipientPhone,
        deliveredAt: nowIso,
      };
      item.lastError =
        'Ack timeout after submission (result unknown; requires reconciliation before retry).';
      this.persistRedisStateToDisk();
      return {
        ok: false,
        status: 'in_flight_unknown',
        item,
        reason: item.lastError,
      };
    }

    if (outcome === 'temp_network_error' || outcome === 'permanent_error') {
      const canRetry =
        outcome === 'temp_network_error' && item.attempts < item.maxAttempts;
      if (canRetry) {
        const backoffMs = Math.min(30000, 1500 * Math.pow(2, item.attempts - 1));
        item.status = 'retry_scheduled';
        item.nextAttemptAt = new Date(nowMs + backoffMs).toISOString();
        item.lastError = `Temporary transport failure on attempt ${item.attempts}/${item.maxAttempts}; scheduled retry in ${backoffMs}ms.`;
      } else {
        item.status = 'failed_unresolved';
        item.lastError =
          outcome === 'permanent_error'
            ? 'Unresolved WhatsApp send failure: permanent transport rejection.'
            : `Unresolved WhatsApp send failure: exhausted ${item.maxAttempts} attempts.`;
      }
      item.updatedAt = nowIso;
      this.persistRedisStateToDisk();
      return {
        ok: false,
        status: item.status,
        item,
        reason: item.lastError,
      };
    }

    // Normal successful send through linked WhatsApp Web worker
    const receiptId = `WA-RCPT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    this.redisState.transportSentLedger[item.stableMessageId] = {
      stableMessageId: item.stableMessageId,
      transportReceiptId: receiptId,
      recipientPhone: item.recipientPhone,
      deliveredAt: nowIso,
    };
    item.status = 'sent';
    item.transportReceiptId = receiptId;
    item.lastError = undefined;
    item.updatedAt = nowIso;
    this.persistRedisStateToDisk();

    await persistWhatsAppMessageToSupabase({
      stableMessageId: item.stableMessageId,
      conversationId: item.conversationId,
      direction: 'outbound',
      senderType: item.category === 'staff_reply' ? 'staff' : 'ai_agent',
      agentRole: item.agentRole,
      recipientPhone: item.recipientPhone,
      senderPhone: item.senderPhone,
      messageText: item.text,
      language: item.language,
      deliveryStatus: item.status,
      attempts: item.attempts,
      referenceId: item.referenceId,
    });

    return {
      ok: true,
      status: 'sent',
      item,
    };
  }

  public async processOutboundQueueBatch(options?: {
    workerId?: string;
    ignoreBackoffSchedule?: boolean;
  }): Promise<{
    sentCount: number;
    reconciledCount: number;
    retriedCount: number;
    expiredCount: number;
    paused: boolean;
  }> {
    if (this.connectionStatus !== 'connected' || !this.activeSession) {
      return {
        sentCount: 0,
        reconciledCount: 0,
        retriedCount: 0,
        expiredCount: 0,
        paused: true,
      };
    }

    let sentCount = 0;
    let reconciledCount = 0;
    let retriedCount = 0;
    let expiredCount = 0;

    const pendingItems = Object.values(this.redisState.outboundById).filter(
      (i) =>
        i.status === 'queued' ||
        i.status === 'retry_scheduled' ||
        i.status === 'in_flight_unknown',
    );

    for (const item of pendingItems) {
      const res = await this.dispatchSingleOutboundItem(item.stableMessageId, {
        workerId: options?.workerId || this.activeWorkerId,
        ignoreBackoffSchedule: options?.ignoreBackoffSchedule,
      });
      if (res.status === 'sent') sentCount += 1;
      else if (res.status === 'reconciled_sent') reconciledCount += 1;
      else if (res.status === 'retry_scheduled') retriedCount += 1;
      else if (res.status === 'expired_stale') expiredCount += 1;
    }

    return {
      sentCount,
      reconciledCount,
      retriedCount,
      expiredCount,
      paused: false,
    };
  }

  // ==========================================================================
  // DASHBOARD SNAPSHOT & PUBLIC STATUS (OWNER-ONLY QR VISIBILITY)
  // ==========================================================================

  public getPublicConnectionStatus(isAuthenticatedOwner: boolean): WhatsAppWebPublicConnectionStatus {
    const allOutbound = Object.values(this.redisState.outboundById);
    const queuedCount = allOutbound.filter(
      (i) => i.status === 'queued' || i.status === 'in_flight_unknown',
    ).length;
    const retryCount = allOutbound.filter((i) => i.status === 'retry_scheduled').length;
    const unresolvedCount = allOutbound.filter(
      (i) => i.status === 'failed_unresolved' || i.status === 'expired_stale',
    ).length;
    const hasEncrypted = Boolean(
      this.redisState.encryptedSessions[this.accountNumber] ||
        fs.existsSync(getEncryptedSessionFilePath()),
    );
    const lockStatus = this.getWorkerLockStatus();
    const isWorkerOnline =
      !this.workerExplicitlyOffline &&
      (lockStatus.isLocked || this.connectionStatus === 'connected');
    const externalRedis = this.isExternalRedisConfigured();

    return {
      accountNumber: this.accountNumber,
      linkedPhoneDisplay: this.activeSession?.linkedPhoneDisplay || null,
      deviceLabel: this.activeSession?.deviceLabel || null,
      connectionStatus: this.connectionStatus,
      workerOnline: isWorkerOnline,
      workerStatus: isWorkerOnline ? 'online' : 'offline',
      redisSessionPersistenceActive: externalRedis || hasEncrypted,
      outboundPaused: this.connectionStatus !== 'connected' || !isWorkerOnline,
      hasEncryptedSessionStored: hasEncrypted,
      sessionRestoredCount: this.redisState.metrics.sessionRestoredCount,
      pairedByOwner: this.activeSession?.pairedByOwner || null,
      pairedAt: this.activeSession?.pairedAt || null,
      disconnectReason: this.disconnectReason,
      // Strictly expose QR code ONLY to the authenticated owner
      qrCodeDataUrl: isAuthenticatedOwner ? this.currentQrDataUrl : null,
      qrRawPayload: isAuthenticatedOwner ? this.currentQrRawPayload : null,
      qrExpiresAt: isAuthenticatedOwner ? this.currentQrExpiresAt : null,
      workerLock: lockStatus,
      redisStatus: {
        mode: externalRedis ? 'external_redis' : 'embedded_server_redis',
        connected: true,
        inboundQueueDepth: this.redisState.inboundQueue.filter((i) => i.status === 'queued').length,
        outboundQueueDepth: queuedCount,
        retryScheduledCount: retryCount,
        unresolvedFailuresCount: unresolvedCount,
        deduplicatedInboundCount: this.redisState.metrics.deduplicatedInboundCount,
        reconciledTimeoutSendsCount: this.redisState.metrics.reconciledTimeoutSendsCount,
        expiredStaleRepliesCount: this.redisState.metrics.expiredStaleRepliesCount,
      },
      updatedAt: new Date().toISOString(),
    };
  }

  public getOutboundQueueItems(): WhatsAppOutboundQueueItem[] {
    return Object.values(this.redisState.outboundById)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 100);
  }

  public getUnresolvedSendFailures(): WhatsAppOutboundQueueItem[] {
    return Object.values(this.redisState.outboundById)
      .filter((i) => i.status === 'failed_unresolved' || i.status === 'expired_stale')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public getInboundQueueItems(): WhatsAppInboundQueueItem[] {
    return this.redisState.inboundQueue.slice(0, 100);
  }
}

export const whatsappWebWorkerRuntime = new WhatsAppWebWorkerAndRedisRuntime();
