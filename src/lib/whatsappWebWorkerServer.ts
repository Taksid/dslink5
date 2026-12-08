import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import QRCode from 'qrcode';
import {
  type AIOpsAgentRole,
  type AIOpsLanguage,
  type RealChannelConnectionStatus,
  type WhatsAppAccountChatMessage,
  type WhatsAppAccountChatThread,
  type WhatsAppInboundQueueItem,
  type WhatsAppLinkedAccountSummary,
  type WhatsAppOutboundMessageCategory,
  type WhatsAppOutboundQueueItem,
  type WhatsAppWebConnectionState,
  type WhatsAppWebPublicConnectionStatus,
  type WhatsAppWorkerLockStatus,
} from './aiOpsTypes';
import {
  persistWhatsAppMessageToSupabase,
  persistWhatsAppSessionToSupabase,
} from './supabaseServer';
import { upstashRedis } from './upstashRedisServer';

const DEFAULT_WORKER_ID =
  String(process.env.WHATSAPP_WORKER_ID || 'dslink-wa-worker-primary').trim() ||
  'dslink-wa-worker-primary';

const REDIS_STORE_PATH = path.resolve(os.tmpdir(), 'dslink-wa-redis-queue-store.json');
const BAILEYS_ACCOUNTS_BASE_DIR = path.resolve(os.tmpdir(), 'dslink-wa-baileys-accounts');
const ENCRYPTED_SESSIONS_BASE_DIR = path.resolve(os.tmpdir(), 'dslink-wa-encrypted-accounts');

const PROCESS_FALLBACK_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function sanitizeAccountId(rawId: string): string {
  const clean = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '');
  if (clean.length >= 3 && clean.length <= 48) {
    return clean;
  }
  return `wa_${crypto.randomBytes(5).toString('hex')}`;
}

function resolveConfinedPath(baseDir: string, childName: string): string {
  const safeChild = path.basename(String(childName || '').trim());
  if (!safeChild || safeChild === '.' || safeChild === '..') {
    throw new Error('Invalid session path identifier.');
  }
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, safeChild);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    throw new Error('Path confinement violation for WhatsApp session storage.');
  }
  return resolved;
}

function getBaileysAuthDirForAccount(accountId: string): string {
  const safeId = sanitizeAccountId(accountId);
  return resolveConfinedPath(BAILEYS_ACCOUNTS_BASE_DIR, safeId);
}

function getEncryptedSessionFilePathForAccount(accountId: string): string {
  const safeId = sanitizeAccountId(accountId);
  return resolveConfinedPath(ENCRYPTED_SESSIONS_BASE_DIR, `${safeId}.enc.json`);
}

// Dynamic ESM loader so esbuild CJS bundling (--format=cjs) never converts import() to synchronous require()
const dynamicImportEsm = new Function('specifier', 'return import(specifier)') as <T = any>(
  specifier: string,
) => Promise<T>;

// ============================================================================
// 1. AES-256-GCM ENCRYPTED PERSISTENT SESSION CREDENTIALS (PER ACCOUNT)
// ============================================================================

export interface DecryptedWhatsAppSessionCredentials {
  accountId: string;
  accountName: string;
  accountNumber: string;
  linkedPhoneDisplay: string;
  deviceLabel: string;
  clientToken: string;
  serverToken: string;
  noiseKeyFingerprint: string;
  pairedByOwner: string;
  pairedAt: string;
  sessionVersion: number;
  /** Snapshot of real Baileys multi-file auth state (creds.json + pre-keys/session keys) */
  baileysAuthFiles?: Record<string, string>;
}

export interface EncryptedSessionEnvelope {
  accountId: string;
  accountNumber: string;
  ciphertextBase64: string;
  ivBase64: string;
  authTagBase64: string;
  updatedAt: string;
}

function deriveSessionEncryptionKey(): Buffer {
  const rawSecret = String(
    process.env.WHATSAPP_SESSION_ENCRYPTION_KEY ||
      process.env.SESSION_SECRET ||
      PROCESS_FALLBACK_SESSION_SECRET,
  ).trim();
  return crypto.scryptSync(rawSecret, 'dslink-wa-session-salt-v2', 32);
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
    accountId: creds.accountId,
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

function hasRegisteredBaileysCredsSnapshot(files?: Record<string, string>): boolean {
  if (!files || !files['creds.json']) return false;
  try {
    const parsed = JSON.parse(files['creds.json']);
    return Boolean(parsed?.me?.id || parsed?.registered);
  } catch {
    return false;
  }
}

function snapshotBaileysAuthDir(authDir: string): Record<string, string> {
  const files: Record<string, string> = {};
  try {
    if (!fs.existsSync(authDir)) return files;
    const entries = fs.readdirSync(authDir);
    for (const name of entries) {
      const safeName = path.basename(name);
      const fullPath = resolveConfinedPath(authDir, safeName);
      if (fs.statSync(fullPath).isFile()) {
        files[safeName] = fs.readFileSync(fullPath, 'utf-8');
      }
    }
  } catch {
    // ignore fs read errors
  }
  return files;
}

function restoreBaileysAuthDirFromSnapshot(
  authDir: string,
  files?: Record<string, string>,
): boolean {
  if (!files || Object.keys(files).length === 0) return false;
  try {
    fs.mkdirSync(authDir, { recursive: true });
    for (const [name, content] of Object.entries(files)) {
      const safeName = path.basename(name);
      const targetPath = resolveConfinedPath(authDir, safeName);
      fs.writeFileSync(targetPath, content, 'utf-8');
    }
    return fs.existsSync(resolveConfinedPath(authDir, 'creds.json'));
  } catch {
    return false;
  }
}

function formatPhoneDisplay(cleanDigits: string): string {
  const digits = String(cleanDigits || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('880') && digits.length === 13) {
    return `+${digits.slice(0, 3)} ${digits.slice(3, 7)}-${digits.slice(7)}`;
  }
  return `+${digits}`;
}

function normalizePhoneDigits(rawPhone: string): string {
  const clean = String(rawPhone || '').replace(/\D/g, '');
  if (clean.startsWith('01') && clean.length === 11) {
    return `88${clean}`;
  }
  return clean;
}

function extractTextFromBaileysMessage(msgObj: any): string {
  if (!msgObj || typeof msgObj !== 'object') return '';
  return String(
    msgObj.conversation ||
      msgObj.extendedTextMessage?.text ||
      msgObj.imageMessage?.caption ||
      msgObj.videoMessage?.caption ||
      msgObj.documentMessage?.caption ||
      msgObj.buttonsResponseMessage?.selectedDisplayText ||
      msgObj.listResponseMessage?.title ||
      '',
  ).trim();
}

function mapInternalStateToRealStatus(
  state: WhatsAppWebConnectionState,
  hasLiveAccount: boolean,
): RealChannelConnectionStatus {
  if (state === 'connected' && hasLiveAccount) return 'Connected';
  if (state === 'qr_ready' || state === 'connecting') return 'Pending';
  if (state === 'reconnect_required') return 'Failed';
  return 'Disconnected';
}

// ============================================================================
// 2. MULTI-ACCOUNT RUNTIME & PERSISTENCE STRUCTURES
// ============================================================================

interface PersistedAccountMetadata {
  accountId: string;
  accountName: string;
  whatsappNumber: string | null;
  whatsappNumberDisplay: string | null;
  aiAutoReplyEnabled: boolean;
  lastConnectedAt: string | null;
  lastError: string | null;
  pairedByOwner: string | null;
  createdAt: string;
  chats: Record<string, WhatsAppAccountChatThread>;
}

interface AccountSessionRuntime {
  accountId: string;
  accountName: string;
  whatsappNumber: string | null;
  whatsappNumberDisplay: string | null;
  connectionStatus: WhatsAppWebConnectionState;
  aiAutoReplyEnabled: boolean;
  lastConnectedAt: string | null;
  lastError: string | null;
  pairedByOwner: string | null;
  createdAt: string;
  activeSession: DecryptedWhatsAppSessionCredentials | null;
  liveSocket: any;
  connecting: boolean;
  reconnectAttempts: number;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  currentQrDataUrl: string | null;
  currentQrRawPayload: string | null;
  currentQrExpiresAt: string | null;
  currentPairingCode: string | null;
  qrWaiters: Array<(res: { qr?: string; connected?: boolean; error?: string }) => void>;
  chats: Record<string, WhatsAppAccountChatThread>;
}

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
  accountsMetadata: Record<string, PersistedAccountMetadata>;
  encryptedSessions: Record<string, EncryptedSessionEnvelope>;
  inboundDedupSet: Record<string, string>;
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
    accountsMetadata: {},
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
  private accounts = new Map<string, AccountSessionRuntime>();
  private primaryAccountId: string | null = null;
  private activeWorkerId: string = DEFAULT_WORKER_ID;
  private initialized = false;
  private workerExplicitlyOffline = false;
  private pendingOwnerEmail = 'taksidwalid150@gmail.com';
  private inFlightInboundIds = new Set<string>();

  private liveInboundHandler:
    | ((params: {
        accountId: string;
        accountName: string;
        accountNumber: string;
        aiAutoReplyEnabled: boolean;
        providerMessageId: string;
        senderPhone: string;
        customerName: string;
        text: string;
      }) => Promise<any>)
    | null = null;

  private cloudApiOutboundHandler:
    | ((params: {
        recipientPhone: string;
        text: string;
      }) => Promise<{ ok: boolean; receiptId?: string; error?: string }>)
    | null = null;

  constructor() {
    this.loadRedisStateFromDisk();
    this.hydrateAccountRuntimesFromDiskSync();
  }

  public registerLiveInboundMessageHandler(
    handler: (params: {
      accountId: string;
      accountName: string;
      accountNumber: string;
      aiAutoReplyEnabled: boolean;
      providerMessageId: string;
      senderPhone: string;
      customerName: string;
      text: string;
    }) => Promise<any>,
  ): void {
    this.liveInboundHandler = handler;
  }

  public registerCloudApiOutboundHandler(
    handler: (params: {
      recipientPhone: string;
      text: string;
    }) => Promise<{ ok: boolean; receiptId?: string; error?: string }>,
  ): void {
    this.cloudApiOutboundHandler = handler;
  }

  public ensureInitialized(): void {
    if (this.initialized) return;
    this.initialized = true;
    this.loadRedisStateFromDisk();
    this.hydrateAccountRuntimesFromDiskSync();
  }

  public isInitialized(): boolean {
    return this.initialized;
  }

  public isExternalRedisConfigured(): boolean {
    return upstashRedis.isConfigured();
  }

  private getEnvironmentLimitationNote(): string | null {
    if (process.env.VERCEL === '1') {
      return 'Serverless environment detected (Vercel): Direct WhatsApp Web Linked-Device sockets require a persistent long-running Node.js server or dedicated worker process. Ephemeral serverless functions cannot keep a WhatsApp WebSocket open across requests.';
    }
    return null;
  }

  private loadRedisStateFromDisk() {
    try {
      if (fs.existsSync(REDIS_STORE_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(REDIS_STORE_PATH, 'utf-8'));
        if (parsed && typeof parsed === 'object') {
          this.redisState = {
            ...createInitialRedisStoreState(),
            ...parsed,
            accountsMetadata: parsed.accountsMetadata || {},
            encryptedSessions: parsed.encryptedSessions || {},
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
      const metadataMap: Record<string, PersistedAccountMetadata> = {};
      for (const [id, acc] of this.accounts.entries()) {
        // Cap persisted chats cleanly
        const sortedChatEntries = Object.entries(acc.chats)
          .sort((a, b) => b[1].lastMessageAt.localeCompare(a[1].lastMessageAt))
          .slice(0, 40);
        const boundedChats: Record<string, WhatsAppAccountChatThread> = {};
        for (const [k, thread] of sortedChatEntries) {
          boundedChats[k] = {
            ...thread,
            messages: thread.messages.slice(-40),
          };
        }
        metadataMap[id] = {
          accountId: acc.accountId,
          accountName: acc.accountName,
          whatsappNumber: acc.whatsappNumber,
          whatsappNumberDisplay: acc.whatsappNumberDisplay,
          aiAutoReplyEnabled: acc.aiAutoReplyEnabled,
          lastConnectedAt: acc.lastConnectedAt,
          lastError: acc.lastError,
          pairedByOwner: acc.pairedByOwner,
          createdAt: acc.createdAt,
          chats: boundedChats,
        };
      }
      this.redisState.accountsMetadata = metadataMap;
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

  private hydrateAccountRuntimesFromDiskSync() {
    for (const [rawId, meta] of Object.entries(this.redisState.accountsMetadata || {})) {
      const accountId = sanitizeAccountId(meta.accountId || rawId);
      if (this.accounts.has(accountId)) continue;

      let envelope: EncryptedSessionEnvelope | null =
        this.redisState.encryptedSessions[accountId] || null;
      if (!envelope) {
        try {
          const encPath = getEncryptedSessionFilePathForAccount(accountId);
          if (fs.existsSync(encPath)) {
            envelope = JSON.parse(fs.readFileSync(encPath, 'utf-8'));
          }
        } catch {
          envelope = null;
        }
      }

      let validCreds: DecryptedWhatsAppSessionCredentials | null = null;
      if (envelope) {
        const dec = decryptWhatsAppSessionCredentials(envelope);
        if (dec && hasRegisteredBaileysCredsSnapshot(dec.baileysAuthFiles)) {
          validCreds = dec;
          restoreBaileysAuthDirFromSnapshot(
            getBaileysAuthDirForAccount(accountId),
            dec.baileysAuthFiles,
          );
        }
      }

      // IMPORTANT: Never claim Connected until an actual live socket is open!
      const runtime: AccountSessionRuntime = {
        accountId,
        accountName: meta.accountName || validCreds?.accountName || 'WhatsApp Account',
        whatsappNumber: validCreds?.accountNumber || meta.whatsappNumber || null,
        whatsappNumberDisplay:
          validCreds?.linkedPhoneDisplay || meta.whatsappNumberDisplay || null,
        connectionStatus: 'disconnected',
        aiAutoReplyEnabled: meta.aiAutoReplyEnabled !== false,
        lastConnectedAt: meta.lastConnectedAt || validCreds?.pairedAt || null,
        lastError: meta.lastError || null,
        pairedByOwner: meta.pairedByOwner || validCreds?.pairedByOwner || null,
        createdAt: meta.createdAt || new Date().toISOString(),
        activeSession: validCreds,
        liveSocket: null,
        connecting: false,
        reconnectAttempts: 0,
        reconnectTimer: null,
        currentQrDataUrl: null,
        currentQrRawPayload: null,
        currentQrExpiresAt: null,
        currentPairingCode: null,
        qrWaiters: [],
        chats: meta.chats || {},
      };

      this.accounts.set(accountId, runtime);
      if (!this.primaryAccountId) {
        this.primaryAccountId = accountId;
      }
    }
  }

  private getPrimaryAccount(): AccountSessionRuntime | null {
    // Prefer an actively connected account
    for (const acc of this.accounts.values()) {
      if (acc.connectionStatus === 'connected' && acc.liveSocket?.user?.id) {
        return acc;
      }
    }
    if (this.primaryAccountId && this.accounts.has(this.primaryAccountId)) {
      return this.accounts.get(this.primaryAccountId) || null;
    }
    const first = this.accounts.values().next().value;
    return first || null;
  }

  private findAccountByIdOrNumber(accountId?: string): AccountSessionRuntime | null {
    if (accountId) {
      const direct = this.accounts.get(accountId);
      if (direct) return direct;
      const digits = accountId.replace(/\D/g, '');
      if (digits) {
        for (const acc of this.accounts.values()) {
          if (acc.whatsappNumber === digits) return acc;
        }
      }
    }
    return this.getPrimaryAccount();
  }

  private recordChatMessage(
    acc: AccountSessionRuntime,
    params: {
      remotePhone: string;
      customerName?: string;
      messageId: string;
      direction: 'inbound' | 'outbound';
      senderType: 'customer' | 'ai_agent' | 'staff';
      text: string;
      timestamp?: string;
      status?: 'received' | 'sent' | 'failed';
      conversationId?: string;
    },
  ) {
    const cleanPhone = normalizePhoneDigits(params.remotePhone);
    if (!cleanPhone || !params.text) return;
    const nowIso = params.timestamp || new Date().toISOString();
    let thread = acc.chats[cleanPhone];
    if (!thread) {
      thread = {
        chatId: cleanPhone,
        remoteJid: `${cleanPhone}@s.whatsapp.net`,
        customerName: params.customerName || formatPhoneDisplay(cleanPhone),
        customerPhone: cleanPhone,
        lastMessageText: params.text,
        lastMessageAt: nowIso,
        unreadCount: 0,
        conversationId: params.conversationId,
        messages: [],
      };
      acc.chats[cleanPhone] = thread;
    }

    if (
      params.customerName &&
      params.customerName !== 'WhatsApp Customer' &&
      !params.customerName.startsWith('+')
    ) {
      thread.customerName = params.customerName;
    }
    if (params.conversationId) {
      thread.conversationId = params.conversationId;
    }

    if (!thread.messages.some((m) => m.id === params.messageId)) {
      const msgRecord: WhatsAppAccountChatMessage = {
        id: params.messageId,
        direction: params.direction,
        senderType: params.senderType,
        text: params.text,
        timestamp: nowIso,
        status: params.status || (params.direction === 'inbound' ? 'received' : 'sent'),
      };
      thread.messages.push(msgRecord);
      thread.messages.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      if (thread.messages.length > 60) {
        thread.messages = thread.messages.slice(-60);
      }
    }

    const latest = thread.messages[thread.messages.length - 1];
    if (latest) {
      thread.lastMessageText = latest.text;
      thread.lastMessageAt = latest.timestamp;
    }
    if (params.direction === 'inbound') {
      thread.unreadCount += 1;
    }
  }

  private async saveEncryptedSessionForAccount(
    acc: AccountSessionRuntime,
    linkedDigits: string,
    ownerEmail: string,
    authDir: string,
  ): Promise<void> {
    const cleanDigits = normalizePhoneDigits(linkedDigits);
    const formattedDisplay = formatPhoneDisplay(cleanDigits);
    const baileysAuthFiles = snapshotBaileysAuthDir(authDir);

    const creds: DecryptedWhatsAppSessionCredentials = {
      accountId: acc.accountId,
      accountName: acc.accountName,
      accountNumber: cleanDigits,
      linkedPhoneDisplay: formattedDisplay,
      deviceLabel: acc.accountName,
      clientToken: crypto.randomBytes(24).toString('base64'),
      serverToken: crypto.randomBytes(24).toString('base64'),
      noiseKeyFingerprint: crypto.randomBytes(16).toString('hex').toUpperCase(),
      pairedByOwner: ownerEmail || acc.pairedByOwner || this.pendingOwnerEmail,
      pairedAt: acc.lastConnectedAt || new Date().toISOString(),
      sessionVersion: 3,
      baileysAuthFiles,
    };

    const envelope = encryptWhatsAppSessionCredentials(creds);
    this.redisState.encryptedSessions[acc.accountId] = envelope;
    try {
      fs.mkdirSync(ENCRYPTED_SESSIONS_BASE_DIR, { recursive: true });
      fs.writeFileSync(
        getEncryptedSessionFilePathForAccount(acc.accountId),
        JSON.stringify(envelope, null, 2),
        'utf-8',
      );
    } catch {
      // ignore disk error
    }

    acc.activeSession = creds;
    acc.whatsappNumber = cleanDigits;
    acc.whatsappNumberDisplay = formattedDisplay;
    acc.connectionStatus = 'connected';
    acc.lastConnectedAt = new Date().toISOString();
    acc.lastError = null;
    acc.pairedByOwner = creds.pairedByOwner;
    acc.currentQrDataUrl = null;
    acc.currentQrRawPayload = null;
    acc.currentQrExpiresAt = null;
    acc.currentPairingCode = null;
    acc.reconnectAttempts = 0;
    this.primaryAccountId = acc.accountId;

    this.persistRedisStateToDisk();
    void upstashRedis
      .setJson(`dslink:wa:encrypted_session:${acc.accountId}`, envelope, 30 * 86400)
      .catch(() => {});

    const lockRes = this.acquireWorkerLock(this.activeWorkerId, 60000);
    await persistWhatsAppSessionToSupabase({
      accountNumber: cleanDigits,
      connectionStatus: 'connected',
      linkedPhoneDisplay: formattedDisplay,
      deviceLabel: acc.accountName,
      pairedByOwner: creds.pairedByOwner,
      pairedAt: creds.pairedAt,
      encryptedSessionBlob: envelope.ciphertextBase64,
      encryptionIv: envelope.ivBase64,
      encryptionAuthTag: envelope.authTagBase64,
      activeWorkerId: this.activeWorkerId,
      workerLockExpiresAt: lockRes.lock.expiresAt,
      outboundPaused: false,
      disconnectReason: null,
    }).catch(() => {});
  }

  private resolveAllQrWaiters(
    acc: AccountSessionRuntime,
    payload: { qr?: string; connected?: boolean; error?: string },
  ) {
    const waiters = [...acc.qrWaiters];
    acc.qrWaiters = [];
    for (const resolve of waiters) {
      resolve(payload);
    }
  }

  private async startBaileysSocketForAccount(
    acc: AccountSessionRuntime,
    options?: { resetAuth?: boolean; ownerEmail?: string },
  ): Promise<void> {
    if (options?.ownerEmail) {
      this.pendingOwnerEmail = options.ownerEmail;
      acc.pairedByOwner = options.ownerEmail;
    }

    const authDir = getBaileysAuthDirForAccount(acc.accountId);

    if (acc.reconnectTimer) {
      clearTimeout(acc.reconnectTimer);
      acc.reconnectTimer = null;
    }

    if (options?.resetAuth) {
      if (acc.liveSocket) {
        try {
          acc.liveSocket.end(undefined);
        } catch {
          // ignore
        }
        acc.liveSocket = null;
      }
      acc.connecting = false;
      acc.activeSession = null;
      acc.currentQrDataUrl = null;
      acc.currentQrRawPayload = null;
      acc.currentQrExpiresAt = null;
      acc.currentPairingCode = null;
      acc.lastError = null;
      try {
        if (fs.existsSync(authDir)) {
          fs.rmSync(authDir, { recursive: true, force: true });
        }
      } catch {
        // ignore
      }
    } else if (acc.liveSocket && acc.connectionStatus === 'connected') {
      return;
    }

    if (acc.connecting) return;
    acc.connecting = true;
    acc.connectionStatus = 'connecting';

    try {
      fs.mkdirSync(authDir, { recursive: true });
      const baileysMod = await dynamicImportEsm<any>('@whiskeysockets/baileys');
      const pinoMod = await dynamicImportEsm<any>('pino');

      const makeWASocket = baileysMod.default || baileysMod.makeWASocket;
      const useMultiFileAuthState = baileysMod.useMultiFileAuthState;
      const fetchLatestBaileysVersion = baileysMod.fetchLatestBaileysVersion;
      const pino = pinoMod.default || pinoMod;

      if (typeof makeWASocket !== 'function' || typeof useMultiFileAuthState !== 'function') {
        throw new Error(
          'WhatsApp Web library (@whiskeysockets/baileys) failed to load in this Node.js runtime.',
        );
      }

      const { state, saveCreds } = await useMultiFileAuthState(authDir);
      let version: [number, number, number] = [2, 3000, 1057620564];
      try {
        const latest = await fetchLatestBaileysVersion();
        if (latest?.version) {
          version = latest.version;
        }
      } catch {
        // Fallback version if WhatsApp version check endpoint is unreachable
      }

      const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['DSLink WhatsApp Web', 'Chrome', '126.0.0'],
        syncFullHistory: true,
        markOnlineOnConnect: true,
        connectTimeoutMs: 15000,
      });

      acc.liveSocket = sock;
      this.acquireWorkerLock(this.activeWorkerId, 60000);

      sock.ev.on('creds.update', async () => {
        try {
          await saveCreds();
          if (acc.connectionStatus === 'connected' && acc.whatsappNumber) {
            await this.saveEncryptedSessionForAccount(
              acc,
              acc.whatsappNumber,
              acc.pairedByOwner || this.pendingOwnerEmail,
              authDir,
            );
          }
        } catch {
          // ignore
        }
      });

      sock.ev.on('connection.update', async (update: any) => {
        // Ignore events from superseded sockets
        if (acc.liveSocket && acc.liveSocket !== sock) return;

        const { connection, lastDisconnect, qr } = update || {};

        if (qr) {
          try {
            const qrCodeDataUrl = await QRCode.toDataURL(qr, {
              width: 280,
              margin: 2,
              color: {
                dark: '#04131a',
                light: '#ffffff',
              },
            });
            acc.currentQrRawPayload = qr;
            acc.currentQrDataUrl = qrCodeDataUrl;
            acc.currentQrExpiresAt = new Date(Date.now() + 60 * 1000).toISOString();
            acc.connectionStatus = 'qr_ready';
            acc.lastError = null;
            this.resolveAllQrWaiters(acc, { qr });
          } catch (qrErr: any) {
            const msg = qrErr?.message || 'Failed to render WhatsApp QR code image.';
            acc.lastError = msg;
            this.resolveAllQrWaiters(acc, { error: msg });
          }
        }

        if (connection === 'open') {
          const userJid = String(sock.user?.id || '');
          const linkedDigits = userJid.split(':')[0]?.split('@')[0]?.replace(/\D/g, '') || '';
          const pushName = String(sock.user?.name || '').trim();
          if (
            pushName &&
            (!acc.accountName ||
              acc.accountName === 'WhatsApp Account' ||
              acc.accountName.startsWith('WhatsApp Account '))
          ) {
            acc.accountName = pushName;
          }

          await saveCreds().catch(() => {});
          if (linkedDigits) {
            await this.saveEncryptedSessionForAccount(
              acc,
              linkedDigits,
              acc.pairedByOwner || this.pendingOwnerEmail,
              authDir,
            );
          } else {
            acc.connectionStatus = 'connected';
            acc.lastConnectedAt = new Date().toISOString();
            acc.lastError = null;
            acc.currentQrDataUrl = null;
            acc.currentQrRawPayload = null;
            this.persistRedisStateToDisk();
          }

          this.resolveAllQrWaiters(acc, { connected: true });
          await this.processOutboundQueueBatch({ workerId: this.activeWorkerId }).catch(() => {});
        }

        if (connection === 'close') {
          if (acc.liveSocket === sock) {
            acc.liveSocket = null;
          }
          const statusCode = Number(
            (lastDisconnect?.error as any)?.output?.statusCode ||
              (lastDisconnect?.error as any)?.data?.statusCode ||
              0,
          );
          const rawReason = String(
            (lastDisconnect?.error as any)?.output?.payload?.message ||
              (lastDisconnect?.error as any)?.message ||
              '',
          ).trim();

          // 401 = logged out / unlinked from WhatsApp mobile app
          if (statusCode === 401) {
            acc.activeSession = null;
            acc.connectionStatus = 'reconnect_required';
            acc.currentQrDataUrl = null;
            acc.currentQrRawPayload = null;
            acc.lastError =
              'WhatsApp device was logged out or unlinked from your phone (401). Click Reconnect to scan a new QR code.';
            delete this.redisState.encryptedSessions[acc.accountId];
            try {
              const encPath = getEncryptedSessionFilePathForAccount(acc.accountId);
              if (fs.existsSync(encPath)) fs.unlinkSync(encPath);
              if (fs.existsSync(authDir)) fs.rmSync(authDir, { recursive: true, force: true });
            } catch {
              // ignore
            }
            this.persistRedisStateToDisk();
            this.resolveAllQrWaiters(acc, { error: acc.lastError });
            return;
          }

          // 515 = WhatsApp requires stream restart immediately after QR handshake
          const hasCredsFile = fs.existsSync(resolveConfinedPath(authDir, 'creds.json'));
          if (
            !this.workerExplicitlyOffline &&
            (statusCode === 515 || (hasCredsFile && acc.activeSession && acc.reconnectAttempts < 5))
          ) {
            acc.reconnectAttempts += 1;
            const delayMs = statusCode === 515 ? 700 : Math.min(15000, 1500 * acc.reconnectAttempts);
            acc.connectionStatus = 'connecting';
            acc.reconnectTimer = setTimeout(() => {
              void this.startBaileysSocketForAccount(acc, { resetAuth: false }).catch(() => {});
            }, delayMs);
            return;
          }

          // Otherwise record the real technical error and mark failed/disconnected
          const errorSummary =
            statusCode || rawReason
              ? `WhatsApp Web connection closed${statusCode ? ` (status ${statusCode})` : ''}${
                  rawReason ? `: ${rawReason}` : ''
                }.`
              : 'WhatsApp Web connection closed before authentication completed.';
          acc.connectionStatus = 'reconnect_required';
          acc.currentQrDataUrl = null;
          acc.currentQrRawPayload = null;
          acc.lastError = errorSummary;
          this.persistRedisStateToDisk();
          this.resolveAllQrWaiters(acc, { error: errorSummary });
        }
      });

      // Capture synced conversation history where supported by WhatsApp Web
      sock.ev.on('messaging-history.set', (history: any) => {
        if (acc.liveSocket && acc.liveSocket !== sock) return;
        try {
          const messages = Array.isArray(history?.messages) ? history.messages : [];
          for (const msg of messages.slice(-120)) {
            const remoteJid = String(msg?.key?.remoteJid || '');
            if (!remoteJid || remoteJid.endsWith('@g.us') || remoteJid === 'status@broadcast') {
              continue;
            }
            const text = extractTextFromBaileysMessage(msg.message);
            if (!text) continue;
            const phone = remoteJid.split('@')[0]?.replace(/\D/g, '') || '';
            if (!phone) continue;
            const tsSec = Number(msg.messageTimestamp || 0);
            const timestamp =
              tsSec > 0 ? new Date(tsSec * 1000).toISOString() : new Date().toISOString();
            const fromMe = Boolean(msg.key?.fromMe);
            this.recordChatMessage(acc, {
              remotePhone: phone,
              customerName: !fromMe ? String(msg.pushName || '').trim() || undefined : undefined,
              messageId: String(msg.key?.id || `WA-HIST-${Date.now()}-${Math.random()}`),
              direction: fromMe ? 'outbound' : 'inbound',
              senderType: fromMe ? 'staff' : 'customer',
              text,
              timestamp,
            });
          }
          this.persistRedisStateToDisk();
        } catch {
          // ignore history sync parse error
        }
      });

      // Real-time incoming and outgoing messages for this specific WhatsApp account
      sock.ev.on('messages.upsert', async (event: any) => {
        if (acc.liveSocket && acc.liveSocket !== sock) return;
        if (!event || !Array.isArray(event.messages)) return;
        const upsertType = String(event.type || 'notify');
        for (const msg of event.messages) {
          try {
            if (!msg?.key) continue;
            const remoteJid = String(msg.key.remoteJid || '');
            if (!remoteJid || remoteJid.endsWith('@g.us') || remoteJid === 'status@broadcast') {
              continue;
            }
            const senderPhone = remoteJid.split('@')[0]?.replace(/\D/g, '') || '';
            const text = extractTextFromBaileysMessage(msg.message);
            if (!senderPhone || !text) continue;

            const providerMessageId = String(msg.key.id || `WA-LIVE-${Date.now()}`);
            const fromMe = Boolean(msg.key.fromMe);
            const customerName = !fromMe
              ? String(msg.pushName || 'WhatsApp Customer').trim()
              : undefined;
            const convId = `OMNI-WHA-${acc.accountId}-${normalizePhoneDigits(senderPhone)}`;

            this.recordChatMessage(acc, {
              remotePhone: senderPhone,
              customerName,
              messageId: providerMessageId,
              direction: fromMe ? 'outbound' : 'inbound',
              senderType: fromMe ? 'staff' : 'customer',
              text,
              conversationId: convId,
            });
            this.persistRedisStateToDisk();

            // Only route live customer messages (notify, not historical append, not self-sent) to AI Support
            if (fromMe || upsertType !== 'notify') continue;

            const inFlightKey = `${acc.accountId}:${providerMessageId}`;
            if (
              this.inFlightInboundIds.has(inFlightKey) ||
              Boolean(this.redisState.inboundDedupSet[providerMessageId])
            ) {
              continue;
            }

            this.inFlightInboundIds.add(inFlightKey);
            try {
              if (this.liveInboundHandler) {
                await this.liveInboundHandler({
                  accountId: acc.accountId,
                  accountName: acc.accountName,
                  accountNumber: acc.whatsappNumber || '',
                  aiAutoReplyEnabled: acc.aiAutoReplyEnabled,
                  providerMessageId,
                  senderPhone,
                  customerName: customerName || 'WhatsApp Customer',
                  text,
                });
              } else {
                this.checkAndRecordInboundMessage({
                  providerMessageId,
                  senderPhone,
                  senderName: customerName || 'WhatsApp Customer',
                  text,
                });
              }
            } finally {
              this.inFlightInboundIds.delete(inFlightKey);
            }
          } catch {
            // ignore individual message parse error
          }
        }
      });
    } catch (err: any) {
      const msg =
        err?.message ||
        'Direct WhatsApp Web integration could not connect to WhatsApp servers from this environment.';
      acc.connectionStatus = 'reconnect_required';
      acc.lastError = msg;
      this.persistRedisStateToDisk();
      this.resolveAllQrWaiters(acc, { error: msg });
    } finally {
      acc.connecting = false;
    }
  }

  // ==========================================================================
  // 3. MULTI-ACCOUNT PUBLIC API (CONNECT, QR, RECONNECT, DISCONNECT, MANAGE)
  // ==========================================================================

  public listAccounts(isAuthenticatedOwner: boolean): WhatsAppLinkedAccountSummary[] {
    this.ensureInitialized();
    const list: WhatsAppLinkedAccountSummary[] = [];
    for (const acc of this.accounts.values()) {
      const isLiveConnected = Boolean(
        acc.connectionStatus === 'connected' && acc.liveSocket?.user?.id,
      );
      const realStatus = mapInternalStateToRealStatus(acc.connectionStatus, isLiveConnected);
      list.push({
        accountId: acc.accountId,
        accountName: acc.accountName,
        whatsappNumber: acc.whatsappNumber,
        whatsappNumberDisplay: acc.whatsappNumberDisplay,
        connectionStatus: realStatus,
        internalState: acc.connectionStatus,
        liveSocketActive: Boolean(acc.liveSocket?.user?.id),
        aiAutoReplyEnabled: acc.aiAutoReplyEnabled,
        lastConnectedAt: acc.lastConnectedAt,
        lastError: acc.lastError,
        qrCodeDataUrl: isAuthenticatedOwner ? acc.currentQrDataUrl : null,
        qrExpiresAt: isAuthenticatedOwner ? acc.currentQrExpiresAt : null,
        chatCount: Object.keys(acc.chats).length,
        createdAt: acc.createdAt,
      });
    }
    return list.sort((a, b) => {
      if (a.connectionStatus === 'Connected' && b.connectionStatus !== 'Connected') return -1;
      if (b.connectionStatus === 'Connected' && a.connectionStatus !== 'Connected') return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  public async createOrStartAccountQrSession(params: {
    accountId?: string;
    accountName?: string;
    ownerEmail?: string;
  }): Promise<{
    ok: boolean;
    account: WhatsAppLinkedAccountSummary;
    qrCodeDataUrl: string | null;
    qrExpiresAt: string | null;
    error?: string;
    limitationNote?: string | null;
  }> {
    this.ensureInitialized();
    const limitationNote = this.getEnvironmentLimitationNote();

    let acc: AccountSessionRuntime | undefined;
    if (params.accountId) {
      acc = this.accounts.get(sanitizeAccountId(params.accountId));
    }

    if (!acc) {
      const accountId = sanitizeAccountId(
        params.accountId || `wa_${crypto.randomBytes(4).toString('hex')}`,
      );
      const nextIndex = this.accounts.size + 1;
      const cleanName =
        String(params.accountName || '').trim().slice(0, 60) ||
        `WhatsApp Account ${nextIndex}`;
      acc = {
        accountId,
        accountName: cleanName,
        whatsappNumber: null,
        whatsappNumberDisplay: null,
        connectionStatus: 'connecting',
        aiAutoReplyEnabled: true,
        lastConnectedAt: null,
        lastError: null,
        pairedByOwner: params.ownerEmail || this.pendingOwnerEmail,
        createdAt: new Date().toISOString(),
        activeSession: null,
        liveSocket: null,
        connecting: false,
        reconnectAttempts: 0,
        reconnectTimer: null,
        currentQrDataUrl: null,
        currentQrRawPayload: null,
        currentQrExpiresAt: null,
        currentPairingCode: null,
        qrWaiters: [],
        chats: {},
      };
      this.accounts.set(accountId, acc);
      if (!this.primaryAccountId) {
        this.primaryAccountId = accountId;
      }
      this.persistRedisStateToDisk();
    } else if (params.accountName && params.accountName.trim()) {
      acc.accountName = params.accountName.trim().slice(0, 60);
    }

    const waitResult = new Promise<{ qr?: string; connected?: boolean; error?: string }>(
      (resolve) => {
        const timer = setTimeout(() => {
          resolve({
            error:
              limitationNote ||
              'Timed out waiting for a genuine QR code from WhatsApp Web servers (wss://web.whatsapp.com). Ensure outbound WebSocket access is allowed and retry.',
          });
        }, 12000);
        acc!.qrWaiters.push((res) => {
          clearTimeout(timer);
          resolve(res);
        });
      },
    );

    await this.startBaileysSocketForAccount(acc, {
      resetAuth: true,
      ownerEmail: params.ownerEmail,
    });

    const outcome = acc.currentQrRawPayload
      ? { qr: acc.currentQrRawPayload }
      : await waitResult;

    const summary = this.listAccounts(true).find((a) => a.accountId === acc!.accountId)!;

    if (outcome.error && !acc.currentQrDataUrl && acc.connectionStatus !== 'connected') {
      acc.lastError = outcome.error;
      acc.connectionStatus = 'reconnect_required';
      this.persistRedisStateToDisk();
      return {
        ok: false,
        account: this.listAccounts(true).find((a) => a.accountId === acc!.accountId)!,
        qrCodeDataUrl: null,
        qrExpiresAt: null,
        error: outcome.error,
        limitationNote,
      };
    }

    return {
      ok: true,
      account: summary,
      qrCodeDataUrl: acc.currentQrDataUrl,
      qrExpiresAt: acc.currentQrExpiresAt,
      limitationNote,
    };
  }

  public async reconnectAccount(
    rawAccountId: string,
    ownerEmail?: string,
  ): Promise<{
    ok: boolean;
    requiresQrScan: boolean;
    account?: WhatsAppLinkedAccountSummary;
    qrCodeDataUrl?: string | null;
    error?: string;
  }> {
    this.ensureInitialized();
    const accountId = sanitizeAccountId(rawAccountId);
    const acc = this.accounts.get(accountId);
    if (!acc) {
      return { ok: false, requiresQrScan: false, error: 'WhatsApp account not found.' };
    }

    // Check if we have valid persisted Baileys credentials
    let hasValidCreds = hasRegisteredBaileysCredsSnapshot(acc.activeSession?.baileysAuthFiles);
    const authDir = getBaileysAuthDirForAccount(accountId);
    if (!hasValidCreds) {
      const env = this.redisState.encryptedSessions[accountId];
      if (env) {
        const dec = decryptWhatsAppSessionCredentials(env);
        if (dec && hasRegisteredBaileysCredsSnapshot(dec.baileysAuthFiles)) {
          acc.activeSession = dec;
          restoreBaileysAuthDirFromSnapshot(authDir, dec.baileysAuthFiles);
          hasValidCreds = true;
        }
      }
    }

    if (!hasValidCreds) {
      // No saved session -> start fresh QR login
      const qrRes = await this.createOrStartAccountQrSession({
        accountId,
        accountName: acc.accountName,
        ownerEmail,
      });
      return {
        ok: qrRes.ok,
        requiresQrScan: true,
        account: qrRes.account,
        qrCodeDataUrl: qrRes.qrCodeDataUrl,
        error: qrRes.error,
      };
    }

    // Try reconnecting with stored credentials first
    const waitResult = new Promise<{ qr?: string; connected?: boolean; error?: string }>(
      (resolve) => {
        const timer = setTimeout(() => {
          resolve({
            error:
              this.getEnvironmentLimitationNote() ||
              'Could not restore WhatsApp Web session within timeout. Click Connect to scan a new QR code.',
          });
        }, 12000);
        acc.qrWaiters.push((res) => {
          clearTimeout(timer);
          resolve(res);
        });
      },
    );

    await this.startBaileysSocketForAccount(acc, { resetAuth: false, ownerEmail });
    const outcome =
      acc.connectionStatus === 'connected' && acc.liveSocket?.user?.id
        ? { connected: true }
        : await waitResult;

    const summary = this.listAccounts(true).find((a) => a.accountId === accountId);

    if (outcome.connected) {
      this.redisState.metrics.sessionRestoredCount += 1;
      this.persistRedisStateToDisk();
      return {
        ok: true,
        requiresQrScan: false,
        account: summary,
        qrCodeDataUrl: null,
      };
    }

    if (outcome.qr && acc.currentQrDataUrl) {
      return {
        ok: true,
        requiresQrScan: true,
        account: summary,
        qrCodeDataUrl: acc.currentQrDataUrl,
      };
    }

    return {
      ok: false,
      requiresQrScan: true,
      account: summary,
      qrCodeDataUrl: acc.currentQrDataUrl,
      error: outcome.error || acc.lastError || 'Failed to reconnect WhatsApp account.',
    };
  }

  public async disconnectAccount(
    rawAccountId: string,
    options?: { remove?: boolean; reason?: string },
  ): Promise<{
    ok: boolean;
    removed: boolean;
    accountId: string;
    error?: string;
  }> {
    this.ensureInitialized();
    const accountId = sanitizeAccountId(rawAccountId);
    const acc = this.accounts.get(accountId);
    if (!acc) {
      return { ok: false, removed: false, accountId, error: 'WhatsApp account not found.' };
    }

    if (acc.reconnectTimer) {
      clearTimeout(acc.reconnectTimer);
      acc.reconnectTimer = null;
    }

    const sock = acc.liveSocket;
    acc.liveSocket = null;
    if (sock) {
      try {
        if (sock.user?.id && typeof sock.logout === 'function') {
          await sock.logout().catch(() => {});
        }
        sock.end(undefined);
      } catch {
        // ignore logout error
      }
    }

    acc.activeSession = null;
    acc.connectionStatus = 'disconnected';
    acc.currentQrDataUrl = null;
    acc.currentQrRawPayload = null;
    acc.currentQrExpiresAt = null;
    acc.currentPairingCode = null;
    acc.lastError = options?.reason || null;
    this.resolveAllQrWaiters(acc, { error: 'Disconnected by user.' });

    delete this.redisState.encryptedSessions[accountId];
    try {
      const encPath = getEncryptedSessionFilePathForAccount(accountId);
      if (fs.existsSync(encPath)) fs.unlinkSync(encPath);
      const authDir = getBaileysAuthDirForAccount(accountId);
      if (fs.existsSync(authDir)) fs.rmSync(authDir, { recursive: true, force: true });
    } catch {
      // ignore fs error
    }

    if (acc.whatsappNumber) {
      await persistWhatsAppSessionToSupabase({
        accountNumber: acc.whatsappNumber,
        connectionStatus: 'disconnected',
        outboundPaused: true,
        disconnectReason: options?.reason || 'Disconnected by owner.',
        encryptedSessionBlob: null,
        encryptionIv: null,
        encryptionAuthTag: null,
      }).catch(() => {});
    }

    let removed = false;
    if (options?.remove) {
      this.accounts.delete(accountId);
      removed = true;
      if (this.primaryAccountId === accountId) {
        this.primaryAccountId = this.accounts.keys().next().value || null;
      }
    }

    this.persistRedisStateToDisk();
    return { ok: true, removed, accountId };
  }

  public updateAccountSettings(
    rawAccountId: string,
    updates: { accountName?: string; aiAutoReplyEnabled?: boolean },
  ): { ok: boolean; account?: WhatsAppLinkedAccountSummary; error?: string } {
    this.ensureInitialized();
    const accountId = sanitizeAccountId(rawAccountId);
    const acc = this.accounts.get(accountId);
    if (!acc) {
      return { ok: false, error: 'WhatsApp account not found.' };
    }
    if (typeof updates.accountName === 'string' && updates.accountName.trim()) {
      acc.accountName = updates.accountName.trim().slice(0, 60);
    }
    if (typeof updates.aiAutoReplyEnabled === 'boolean') {
      acc.aiAutoReplyEnabled = updates.aiAutoReplyEnabled;
    }
    this.persistRedisStateToDisk();
    return {
      ok: true,
      account: this.listAccounts(true).find((a) => a.accountId === accountId),
    };
  }

  public getAccountChats(rawAccountId: string): {
    ok: boolean;
    account?: WhatsAppLinkedAccountSummary;
    chats: WhatsAppAccountChatThread[];
    error?: string;
  } {
    this.ensureInitialized();
    const accountId = sanitizeAccountId(rawAccountId);
    const acc = this.accounts.get(accountId);
    if (!acc) {
      return { ok: false, chats: [], error: 'WhatsApp account not found.' };
    }
    const chats = Object.values(acc.chats).sort((a, b) =>
      b.lastMessageAt.localeCompare(a.lastMessageAt),
    );
    return {
      ok: true,
      account: this.listAccounts(true).find((a) => a.accountId === accountId),
      chats,
    };
  }

  public async sendAccountMessage(params: {
    accountId?: string;
    recipientPhone: string;
    text: string;
    senderType?: 'staff' | 'ai_agent';
  }): Promise<{
    ok: boolean;
    messageId?: string;
    accountId?: string;
    accountNumber?: string;
    transport?: 'whatsapp_multi_device_socket';
    error?: string;
  }> {
    this.ensureInitialized();
    const acc = this.findAccountByIdOrNumber(params.accountId);
    if (!acc) {
      return {
        ok: false,
        error: 'No WhatsApp account connected. Click "Connect WhatsApp" and scan the QR code first.',
      };
    }

    const normalizedRecipient = normalizePhoneDigits(params.recipientPhone);
    if (!normalizedRecipient || normalizedRecipient.length < 10 || normalizedRecipient.length > 15) {
      return {
        ok: false,
        error: 'Enter a valid WhatsApp recipient number with country code (e.g. 8801711223344).',
      };
    }

    const cleanText = String(params.text || '').trim();
    if (!cleanText) {
      return { ok: false, error: 'Message text cannot be empty.' };
    }

    if (!acc.liveSocket || !acc.liveSocket.user?.id || typeof acc.liveSocket.sendMessage !== 'function') {
      return {
        ok: false,
        error: `WhatsApp account "${acc.accountName}" is not connected. Reconnect or scan the QR code first.`,
      };
    }

    try {
      const jid = `${normalizedRecipient}@s.whatsapp.net`;
      const sent = await acc.liveSocket.sendMessage(jid, { text: cleanText });
      const messageId = String(sent?.key?.id || `WA-MD-${Date.now()}`);
      acc.lastConnectedAt = new Date().toISOString();
      acc.lastError = null;

      this.recordChatMessage(acc, {
        remotePhone: normalizedRecipient,
        messageId,
        direction: 'outbound',
        senderType: params.senderType || 'staff',
        text: cleanText,
        status: 'sent',
      });
      this.persistRedisStateToDisk();

      return {
        ok: true,
        messageId,
        accountId: acc.accountId,
        accountNumber: acc.whatsappNumber || undefined,
        transport: 'whatsapp_multi_device_socket',
      };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Failed to send message over live WhatsApp Web connection.',
      };
    }
  }

  // ==========================================================================
  // 4. BACKWARD-COMPATIBLE SINGLE-WORKER LOCK & LEGACY METHODS
  // ==========================================================================

  public setWorkerOfflineState(
    offline: boolean,
    reason?: string,
  ): WhatsAppWebPublicConnectionStatus {
    this.workerExplicitlyOffline = offline;
    if (offline) {
      for (const acc of this.accounts.values()) {
        if (acc.reconnectTimer) {
          clearTimeout(acc.reconnectTimer);
          acc.reconnectTimer = null;
        }
        if (acc.liveSocket) {
          try {
            acc.liveSocket.end(undefined);
          } catch {
            // ignore
          }
          acc.liveSocket = null;
        }
        acc.connectionStatus = 'disconnected';
        if (reason) acc.lastError = reason;
      }
      this.persistRedisStateToDisk();
    } else {
      this.acquireWorkerLock(this.activeWorkerId, 60000);
    }
    return this.getPublicConnectionStatus(true);
  }

  public acquireWorkerLock(
    workerId: string,
    ttlMs = 30000,
    forceTakeoverIfExpired = true,
  ): {
    acquired: boolean;
    lock: WhatsAppWorkerLockStatus;
    error?: string;
  } {
    const primary = this.getPrimaryAccount();
    const lockScope = primary?.accountId || 'primary';
    const cleanWorkerId = String(workerId || this.activeWorkerId).trim();
    const lockKey = `dslink:wa:worker_lock:${lockScope}`;
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const existing = this.redisState.workerLocks[lockScope];

    if (
      existing &&
      existing.holderWorkerId !== cleanWorkerId &&
      existing.expiresAtMs > nowMs
    ) {
      return {
        acquired: false,
        lock: {
          accountNumber: primary?.whatsappNumber || '',
          lockKey,
          holderWorkerId: existing.holderWorkerId,
          acquiredAt: existing.acquiredAt,
          expiresAt: new Date(existing.expiresAtMs).toISOString(),
          isLocked: true,
          lastHeartbeatAt: existing.lastHeartbeatAt,
        },
        error: `LOCK_HELD_BY_ANOTHER_WORKER: Active worker "${existing.holderWorkerId}" holds the lock.`,
      };
    }

    if (existing && existing.holderWorkerId !== cleanWorkerId && !forceTakeoverIfExpired) {
      return {
        acquired: false,
        lock: this.getWorkerLockStatus(),
        error: 'LOCK_NOT_ACQUIRED',
      };
    }

    this.redisState.workerLocks[lockScope] = {
      accountNumber: primary?.whatsappNumber || '',
      holderWorkerId: cleanWorkerId,
      acquiredAt: existing?.holderWorkerId === cleanWorkerId ? existing.acquiredAt : nowIso,
      expiresAtMs: nowMs + Math.max(5000, ttlMs),
      lastHeartbeatAt: nowIso,
    };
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
    const primary = this.getPrimaryAccount();
    const lockScope = primary?.accountId || 'primary';
    const existing = this.redisState.workerLocks[lockScope];
    if (!existing) return { released: true };
    if (existing.holderWorkerId !== workerId && existing.expiresAtMs > Date.now()) {
      return {
        released: false,
        error: `Cannot release lock owned by another active worker (${existing.holderWorkerId}).`,
      };
    }
    delete this.redisState.workerLocks[lockScope];
    this.persistRedisStateToDisk();
    return { released: true };
  }

  public getWorkerLockStatus(): WhatsAppWorkerLockStatus {
    const primary = this.getPrimaryAccount();
    const lockScope = primary?.accountId || 'primary';
    const lockKey = `dslink:wa:worker_lock:${lockScope}`;
    const existing = this.redisState.workerLocks[lockScope];
    const nowMs = Date.now();
    if (!existing || existing.expiresAtMs <= nowMs) {
      return {
        accountNumber: primary?.whatsappNumber || '',
        lockKey,
        holderWorkerId: null,
        acquiredAt: null,
        expiresAt: null,
        isLocked: false,
        lastHeartbeatAt: existing?.lastHeartbeatAt || null,
      };
    }
    return {
      accountNumber: primary?.whatsappNumber || '',
      lockKey,
      holderWorkerId: existing.holderWorkerId,
      acquiredAt: existing.acquiredAt,
      expiresAt: new Date(existing.expiresAtMs).toISOString(),
      isLocked: true,
      lastHeartbeatAt: existing.lastHeartbeatAt,
    };
  }

  public async generatePairingQrForOwner(params?: {
    accountId?: string;
    accountName?: string;
    targetAccountDigits?: string;
    ownerEmail?: string;
    forceNewQr?: boolean;
  }): Promise<{
    accountId: string;
    qrCodeDataUrl: string | null;
    qrRawPayload: string | null;
    qrPayload: string | null;
    expiresAt: string | null;
    connectionStatus: WhatsAppWebConnectionState;
    liveSocketActive: boolean;
    error?: string;
  }> {
    const res = await this.createOrStartAccountQrSession({
      accountId: params?.accountId || this.getPrimaryAccount()?.accountId,
      accountName: params?.accountName,
      ownerEmail: params?.ownerEmail,
    });
    const acc = this.accounts.get(res.account.accountId);
    return {
      accountId: res.account.accountId,
      qrCodeDataUrl: res.qrCodeDataUrl,
      qrRawPayload: acc?.currentQrRawPayload || null,
      qrPayload: acc?.currentQrRawPayload || null,
      expiresAt: res.qrExpiresAt,
      connectionStatus: acc?.connectionStatus || 'disconnected',
      liveSocketActive: Boolean(acc?.liveSocket),
      error: res.error,
    };
  }

  public async requestLivePhonePairingCode(params: {
    accountId?: string;
    phoneNumberDigits: string;
    ownerEmail?: string;
  }): Promise<{
    ok: boolean;
    pairingCode?: string;
    phoneNumberDigits: string;
    status: WhatsAppWebPublicConnectionStatus;
    error?: string;
  }> {
    const cleanDigits = normalizePhoneDigits(params.phoneNumberDigits);
    if (cleanDigits.length < 10 || cleanDigits.length > 15) {
      return {
        ok: false,
        phoneNumberDigits: cleanDigits,
        status: this.getPublicConnectionStatus(true),
        error: 'Enter a valid WhatsApp phone number with country code (e.g., 8801326370218).',
      };
    }

    const qrRes = await this.createOrStartAccountQrSession({
      accountId: params.accountId || this.getPrimaryAccount()?.accountId,
      ownerEmail: params.ownerEmail,
    });
    const acc = this.accounts.get(qrRes.account.accountId);
    if (!acc?.liveSocket || typeof acc.liveSocket.requestPairingCode !== 'function') {
      return {
        ok: false,
        phoneNumberDigits: cleanDigits,
        status: this.getPublicConnectionStatus(true),
        error:
          qrRes.error ||
          'WhatsApp Web socket is not active yet. Use the live QR code or try again.',
      };
    }

    try {
      const rawCode = await acc.liveSocket.requestPairingCode(cleanDigits);
      const formatted =
        rawCode && rawCode.length === 8
          ? `${rawCode.slice(0, 4)}-${rawCode.slice(4)}`
          : String(rawCode || '');
      acc.currentPairingCode = formatted;
      return {
        ok: true,
        pairingCode: formatted,
        phoneNumberDigits: cleanDigits,
        status: this.getPublicConnectionStatus(true),
      };
    } catch (err: any) {
      return {
        ok: false,
        phoneNumberDigits: cleanDigits,
        status: this.getPublicConnectionStatus(true),
        error: err?.message || 'Could not request 8-digit pairing code from WhatsApp.',
      };
    }
  }

  public async completeOwnerQrPairing(params: {
    accountId?: string;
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
    const acc = this.findAccountByIdOrNumber(params.accountId);
    if (!acc || !acc.liveSocket?.user?.id) {
      return {
        ok: false,
        status: this.getPublicConnectionStatus(true),
        dispatchedAfterConnect: 0,
        error:
          'WhatsApp QR code has not been scanned yet. Scan the live QR code on your phone to complete authentication.',
      };
    }

    const flushRes = await this.processOutboundQueueBatch({ workerId: this.activeWorkerId });
    return {
      ok: true,
      status: this.getPublicConnectionStatus(true),
      dispatchedAfterConnect: flushRes.sentCount + flushRes.reconciledCount,
    };
  }

  public async restartWorkerAndRestoreSession(params?: {
    accountId?: string;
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
    this.ensureInitialized();
    const targets = params?.accountId
      ? [this.accounts.get(sanitizeAccountId(params.accountId))].filter(
          (a): a is AccountSessionRuntime => Boolean(a),
        )
      : Array.from(this.accounts.values());

    let anyRestored = false;
    let lastErr: string | undefined;

    for (const acc of targets) {
      const res = await this.reconnectAccount(acc.accountId, acc.pairedByOwner || undefined);
      if (res.ok && !res.requiresQrScan) {
        anyRestored = true;
      } else if (res.error) {
        lastErr = res.error;
      }
    }

    if (!anyRestored && targets.length === 0) {
      lastErr = 'No saved WhatsApp accounts found. Click "Connect WhatsApp" to scan a QR code.';
    }

    const processedOutbound = await this.processOutboundQueueBatch({
      workerId: params?.workerId || this.activeWorkerId,
    });

    return {
      restored: anyRestored,
      status: this.getPublicConnectionStatus(true),
      processedOutbound,
      error: anyRestored ? undefined : lastErr,
    };
  }

  public async handleDeviceUnlinkedOrExpired(
    reason = 'Disconnected by user.',
    accountId?: string,
  ): Promise<WhatsAppWebPublicConnectionStatus> {
    if (accountId) {
      await this.disconnectAccount(accountId, { remove: false, reason });
    } else {
      for (const id of Array.from(this.accounts.keys())) {
        await this.disconnectAccount(id, { remove: false, reason });
      }
    }
    return this.getPublicConnectionStatus(true);
  }

  // ==========================================================================
  // 5. INBOUND DEDUPLICATION & OUTBOUND QUEUE (MULTI-ACCOUNT ROUTED)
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
      return { deduplicated: true, inboundItem: existingItem };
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
    return { deduplicated: false, inboundItem: item };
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

  public async enqueueOutboundMessage(params: {
    stableMessageId: string;
    conversationId: string;
    accountId?: string;
    recipientPhone: string;
    category: WhatsAppOutboundMessageCategory;
    agentRole?: AIOpsAgentRole;
    text: string;
    language: AIOpsLanguage;
    referenceId?: string;
    trackingLink?: string;
    maxAttempts?: number;
    staleTtlMs?: number;
    simulateSendOutcome?: string;
    autoDispatchNow?: boolean;
  }): Promise<{
    deduplicated: boolean;
    item: WhatsAppOutboundQueueItem;
  }> {
    const stableId = String(params.stableMessageId || '').trim();
    const existing = this.redisState.outboundById[stableId];
    if (existing) {
      return { deduplicated: true, item: existing };
    }

    const targetAcc = this.findAccountByIdOrNumber(params.accountId);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const staleTtlMs =
      typeof params.staleTtlMs === 'number' ? params.staleTtlMs : 15 * 60 * 1000;

    const item: WhatsAppOutboundQueueItem = {
      stableMessageId: stableId,
      conversationId: params.conversationId,
      accountId: targetAcc?.accountId || params.accountId,
      recipientPhone: normalizePhoneDigits(params.recipientPhone),
      senderPhone: targetAcc?.whatsappNumber || '',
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
      });
    }

    return {
      deduplicated: false,
      item: this.redisState.outboundById[stableId],
    };
  }

  public async dispatchSingleOutboundItem(
    stableMessageId: string,
    options?: {
      workerId?: string;
      simulateSendOutcome?: string;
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
      return { ok: false, status: 'failed_unresolved', reason: 'Message not found in queue.' };
    }
    if (item.status === 'sent' || item.status === 'reconciled_sent') {
      return { ok: true, status: item.status, item };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const staleMs = new Date(item.staleExpiresAt).getTime();
    if (Number.isFinite(staleMs) && nowMs > staleMs) {
      item.status = 'expired_stale';
      item.lastError = 'Expired stale queued reply.';
      item.updatedAt = nowIso;
      this.redisState.metrics.expiredStaleRepliesCount += 1;
      this.persistRedisStateToDisk();
      return { ok: false, status: 'expired_stale', item, reason: item.lastError };
    }

    item.attempts += 1;
    item.submittedToTransportAt = nowIso;
    item.updatedAt = nowIso;

    const sendRes = await this.sendAccountMessage({
      accountId: item.accountId,
      recipientPhone: item.recipientPhone,
      text: item.text,
      senderType: item.category === 'staff_reply' ? 'staff' : 'ai_agent',
    });

    if (!sendRes.ok || !sendRes.messageId) {
      // Fallback to Cloud API handler only if configured
      if (this.cloudApiOutboundHandler) {
        const cloudRes = await this.cloudApiOutboundHandler({
          recipientPhone: item.recipientPhone,
          text: item.text,
        });
        if (cloudRes.ok && cloudRes.receiptId) {
          item.status = 'sent';
          item.transportReceiptId = cloudRes.receiptId;
          item.lastError = undefined;
          item.updatedAt = nowIso;
          this.persistRedisStateToDisk();
          return { ok: true, status: 'sent', item };
        }
      }

      item.status = 'failed_unresolved';
      item.lastError = sendRes.error || 'WhatsApp account is not connected.';
      item.updatedAt = nowIso;
      this.persistRedisStateToDisk();
      return { ok: false, status: item.status, item, reason: item.lastError };
    }

    this.redisState.transportSentLedger[item.stableMessageId] = {
      stableMessageId: item.stableMessageId,
      transportReceiptId: sendRes.messageId,
      recipientPhone: item.recipientPhone,
      deliveredAt: nowIso,
    };
    item.status = 'sent';
    item.transportReceiptId = sendRes.messageId;
    item.senderPhone = sendRes.accountNumber || item.senderPhone;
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
    }).catch(() => {});

    return { ok: true, status: 'sent', item };
  }

  public async sendLiveDirectMessage(params: {
    accountId?: string;
    recipientPhone: string;
    text: string;
  }): Promise<{
    ok: boolean;
    messageId?: string;
    accountId?: string;
    transport?: 'meta_cloud_api' | 'whatsapp_multi_device_socket';
    error?: string;
  }> {
    return this.sendAccountMessage({
      accountId: params.accountId,
      recipientPhone: params.recipientPhone,
      text: params.text,
      senderType: 'staff',
    });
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
    const hasConnectedAccount = Array.from(this.accounts.values()).some(
      (a) => a.connectionStatus === 'connected' && Boolean(a.liveSocket?.user?.id),
    );
    if (!hasConnectedAccount) {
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

    return { sentCount, reconciledCount, retriedCount, expiredCount, paused: false };
  }

  // ==========================================================================
  // 6. PUBLIC CONNECTION SNAPSHOT
  // ==========================================================================

  public getPublicConnectionStatus(
    isAuthenticatedOwner: boolean,
  ): WhatsAppWebPublicConnectionStatus {
    this.ensureInitialized();
    const accountsList = this.listAccounts(isAuthenticatedOwner);
    const connectedList = accountsList.filter((a) => a.connectionStatus === 'Connected');
    const pendingList = accountsList.filter((a) => a.connectionStatus === 'Pending');
    const failedList = accountsList.filter((a) => a.connectionStatus === 'Failed');

    const primary = this.getPrimaryAccount();
    const primarySummary =
      connectedList[0] ||
      pendingList[0] ||
      accountsList[0] ||
      null;

    const allOutbound = Object.values(this.redisState.outboundById);
    const queuedCount = allOutbound.filter(
      (i) => i.status === 'queued' || i.status === 'in_flight_unknown',
    ).length;
    const retryCount = allOutbound.filter((i) => i.status === 'retry_scheduled').length;
    const unresolvedCount = allOutbound.filter(
      (i) => i.status === 'failed_unresolved' || i.status === 'expired_stale',
    ).length;

    const lockStatus = this.getWorkerLockStatus();
    const isWorkerOnline =
      !this.workerExplicitlyOffline &&
      (connectedList.length > 0 || pendingList.length > 0 || lockStatus.isLocked);
    const externalRedis = this.isExternalRedisConfigured();

    let aggregateRealState: RealChannelConnectionStatus = 'Disconnected';
    if (connectedList.length > 0) {
      aggregateRealState = 'Connected';
    } else if (pendingList.length > 0) {
      aggregateRealState = 'Pending';
    } else if (failedList.length > 0) {
      aggregateRealState = 'Failed';
    }

    const aggregateInternalState: WhatsAppWebConnectionState =
      connectedList.length > 0
        ? 'connected'
        : pendingList.length > 0
        ? 'qr_ready'
        : failedList.length > 0
        ? 'reconnect_required'
        : 'disconnected';

    return {
      accountNumber: connectedList[0]?.whatsappNumber || '',
      accountName: connectedList[0]?.accountName || null,
      linkedPhoneDisplay: connectedList[0]?.whatsappNumberDisplay || null,
      deviceLabel: connectedList[0]?.accountName || null,
      connectionStatus: aggregateInternalState,
      realConnectionState: aggregateRealState,
      lastSyncedAt: primarySummary?.lastConnectedAt || null,
      lastError: primarySummary?.lastError || failedList[0]?.lastError || null,
      workerOnline: isWorkerOnline,
      workerStatus: isWorkerOnline ? 'online' : 'offline',
      liveSocketActive: connectedList.length > 0 || pendingList.length > 0,
      redisSessionPersistenceActive:
        externalRedis || Object.keys(this.redisState.encryptedSessions).length > 0,
      outboundPaused: connectedList.length === 0,
      hasEncryptedSessionStored: Object.keys(this.redisState.encryptedSessions).length > 0,
      sessionRestoredCount: this.redisState.metrics.sessionRestoredCount,
      pairedByOwner: primary?.pairedByOwner || null,
      pairedAt: primarySummary?.lastConnectedAt || null,
      disconnectReason: failedList[0]?.lastError || primary?.lastError || null,
      qrCodeDataUrl: isAuthenticatedOwner
        ? pendingList[0]?.qrCodeDataUrl || primary?.currentQrDataUrl || null
        : null,
      qrRawPayload: isAuthenticatedOwner ? primary?.currentQrRawPayload || null : null,
      qrExpiresAt: isAuthenticatedOwner
        ? pendingList[0]?.qrExpiresAt || primary?.currentQrExpiresAt || null
        : null,
      pairingCode: isAuthenticatedOwner ? primary?.currentPairingCode || null : null,
      accounts: accountsList,
      connectedAccountsCount: connectedList.length,
      environmentLimitationNote: this.getEnvironmentLimitationNote(),
      connectedAccounts: accountsList.map((a) => ({
        accountId: a.accountId,
        accountNumber: a.whatsappNumber || '',
        accountName: a.accountName,
        linkedPhoneDisplay: a.whatsappNumberDisplay,
        deviceLabel: a.accountName,
        connectionStatus: a.internalState,
        realConnectionState: a.connectionStatus,
        pairedAt: a.lastConnectedAt,
      })),
      workerLock: lockStatus,
      redisStatus: {
        mode: externalRedis ? 'external_redis' : 'embedded_server_redis',
        connected: true,
        inboundQueueDepth: this.redisState.inboundQueue.filter((i) => i.status === 'queued')
          .length,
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
