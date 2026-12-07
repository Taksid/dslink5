import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * Server-only Upstash Redis REST Client & Resilient Fallback Adapter for DEVSPARK LINK (DSLink).
 *
 * SECURITY:
 * - Reads UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN strictly from server process.env.
 * - Never reads VITE_* variables and NEVER exposes credentials, URLs, or raw tokens in logs or API responses.
 *
 * RESPONSIBILITIES:
 * 1. Distributed job locks (worker locks, Steadfast courier booking locks).
 * 2. Deduplication / idempotency keys (prevent duplicate courier bookings or duplicate webhook/order processing).
 * 3. Five-minute website chat inactivity timer (`dslink:chat:inactivity:<conversationId>`).
 * 4. Encrypted WhatsApp Web session persistence across worker restarts.
 * 5. Resilient fallback: if Upstash Redis is unconfigured or temporarily unavailable, pending work is
 *    preserved locally for retry and surfaced cleanly in Admin health status without crashing startup or checkout.
 */

export interface UpstashRedisHealthStatus {
  provider: 'upstash_rest';
  configured: boolean;
  connected: boolean;
  mode: 'upstash_rest' | 'unavailable_fallback';
  latencyMs: number | null;
  lastCheckedAt: string | null;
  lastErrorSanitized: string | null;
  pendingFallbackRetryCount: number;
  activeLocalLocksCount: number;
  activeChatTimersCount: number;
}

export interface FallbackPendingWorkRecord {
  id: string;
  kind: 'lock' | 'idempotency' | 'chat_timer' | 'json_key' | 'order_dispatch';
  key: string;
  payload: any;
  ttlSec?: number;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

interface LocalFallbackStoreState {
  locks: Record<string, { holderId: string; expiresAtMs: number; updatedAt: string }>;
  idempotencyKeys: Record<string, { value: string; expiresAtMs: number }>;
  chatTimers: Record<
    string,
    {
      conversationId: string;
      lastCustomerMessageAt: string;
      expiresAtMs: number;
      timeoutMs: number;
    }
  >;
  kv: Record<string, { value: string; expiresAtMs: number | null }>;
  pendingRetryQueue: FallbackPendingWorkRecord[];
}

const FALLBACK_STORE_PATH = path.join(os.tmpdir(), 'dslink-upstash-fallback-state.json');

function sanitizeErrorMessage(err: any): string {
  const raw = String(err?.message || err || 'Upstash Redis request failed')
    .replace(/https?:\/\/[^\s]+/gi, '[REDACTED_URL]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/[A-Za-z0-9_-]{28,}/g, '[REDACTED_TOKEN]');
  return raw.split('\n')[0].slice(0, 180);
}

function createEmptyFallbackState(): LocalFallbackStoreState {
  return {
    locks: {},
    idempotencyKeys: {},
    chatTimers: {},
    kv: {},
    pendingRetryQueue: [],
  };
}

class UpstashRedisRestClient {
  private localState: LocalFallbackStoreState = createEmptyFallbackState();
  private lastConnected = false;
  private lastLatencyMs: number | null = null;
  private lastCheckedAt: string | null = null;
  private lastErrorSanitized: string | null = null;
  private forceUnavailableForTest = false;

  constructor() {
    this.loadLocalFallbackFromDisk();
  }

  private getCredentials(): { url: string; token: string } | null {
    if (this.forceUnavailableForTest) return null;
    if (typeof process === 'undefined' || !process.env) return null;
    const url = String(process.env.UPSTASH_REDIS_REST_URL || '')
      .trim()
      .replace(/\/+$/, '');
    const token = String(process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
    if (!url || !token) return null;
    return { url, token };
  }

  public isConfigured(): boolean {
    if (typeof process === 'undefined' || !process.env) return false;
    const url = String(process.env.UPSTASH_REDIS_REST_URL || '').trim();
    const token = String(process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
    return Boolean(url && token);
  }

  public setForceUnavailableForTest(unavailable: boolean): void {
    this.forceUnavailableForTest = unavailable;
    if (unavailable) {
      this.lastConnected = false;
      this.lastErrorSanitized = 'Simulated Upstash Redis unavailability (fallback preserving pending work).';
      this.lastCheckedAt = new Date().toISOString();
    }
  }

  private loadLocalFallbackFromDisk(): void {
    try {
      if (!fs.existsSync(FALLBACK_STORE_PATH)) return;
      const parsed = JSON.parse(fs.readFileSync(FALLBACK_STORE_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        this.localState = {
          ...createEmptyFallbackState(),
          ...parsed,
          pendingRetryQueue: Array.isArray(parsed.pendingRetryQueue)
            ? parsed.pendingRetryQueue
            : [],
        };
      }
    } catch {
      // Ignore unreadable temp file
    }
  }

  private persistLocalFallbackToDisk(): void {
    try {
      const nowMs = Date.now();
      // Prune expired local entries before saving
      for (const [k, v] of Object.entries(this.localState.locks)) {
        if (v.expiresAtMs <= nowMs) delete this.localState.locks[k];
      }
      for (const [k, v] of Object.entries(this.localState.idempotencyKeys)) {
        if (v.expiresAtMs <= nowMs) delete this.localState.idempotencyKeys[k];
      }
      this.localState.pendingRetryQueue = this.localState.pendingRetryQueue.slice(0, 500);
      fs.writeFileSync(FALLBACK_STORE_PATH, JSON.stringify(this.localState), 'utf-8');
    } catch {
      // Ignore ephemeral disk write errors (e.g. read-only dirs)
    }
  }

  private enqueueFallbackRetry(item: Omit<FallbackPendingWorkRecord, 'id' | 'createdAt' | 'attempts'>): void {
    const existingIdx = this.localState.pendingRetryQueue.findIndex(
      (x) => x.kind === item.kind && x.key === item.key,
    );
    const record: FallbackPendingWorkRecord = {
      id: `RRETRY-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      kind: item.kind,
      key: item.key,
      payload: item.payload,
      ttlSec: item.ttlSec,
      createdAt: new Date().toISOString(),
      attempts: 0,
    };
    if (existingIdx >= 0) {
      this.localState.pendingRetryQueue[existingIdx] = record;
    } else {
      this.localState.pendingRetryQueue.push(record);
    }
    this.persistLocalFallbackToDisk();
  }

  /**
   * Executes a single Redis command over Upstash HTTPS REST API (`POST ${UPSTASH_REDIS_REST_URL}`).
   */
  public async executeCommand<T = any>(
    command: Array<string | number>,
    timeoutMs = 3500,
  ): Promise<{ ok: boolean; result?: T; unavailable?: boolean; error?: string }> {
    const creds = this.getCredentials();
    if (!creds) {
      this.lastConnected = false;
      this.lastCheckedAt = new Date().toISOString();
      if (!this.isConfigured()) {
        this.lastErrorSanitized =
          'Upstash Redis REST is not configured (set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN on server).';
      }
      return {
        ok: false,
        unavailable: true,
        error: this.lastErrorSanitized || 'Upstash Redis REST unavailable.',
      };
    }

    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(creds.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${creds.token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(command.map((c) => String(c))),
        signal: controller.signal,
      });

      const latency = Date.now() - startedAt;
      const bodyText = await response.text();
      let parsed: any = null;
      try {
        parsed = bodyText ? JSON.parse(bodyText) : null;
      } catch {
        parsed = null;
      }

      if (!response.ok || parsed?.error) {
        this.lastConnected = false;
        this.lastLatencyMs = latency;
        this.lastCheckedAt = new Date().toISOString();
        this.lastErrorSanitized = sanitizeErrorMessage(
          parsed?.error || `Upstash REST returned HTTP ${response.status}`,
        );
        return {
          ok: false,
          unavailable: true,
          error: this.lastErrorSanitized,
        };
      }

      this.lastConnected = true;
      this.lastLatencyMs = latency;
      this.lastCheckedAt = new Date().toISOString();
      this.lastErrorSanitized = null;

      return {
        ok: true,
        result: parsed?.result as T,
      };
    } catch (err: any) {
      this.lastConnected = false;
      this.lastLatencyMs = Date.now() - startedAt;
      this.lastCheckedAt = new Date().toISOString();
      this.lastErrorSanitized = sanitizeErrorMessage(err);
      return {
        ok: false,
        unavailable: true,
        error: this.lastErrorSanitized,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  public async ping(): Promise<{
    ok: boolean;
    pong: boolean;
    latencyMs: number | null;
    mode: 'upstash_rest' | 'unavailable_fallback';
    error?: string;
  }> {
    const res = await this.executeCommand<string>(['PING']);
    if (res.ok && String(res.result || '').toUpperCase() === 'PONG') {
      // Replay any preserved fallback work when connection recovers
      void this.flushPendingFallbackWork().catch(() => {});
      return {
        ok: true,
        pong: true,
        latencyMs: this.lastLatencyMs,
        mode: 'upstash_rest',
      };
    }
    return {
      ok: false,
      pong: false,
      latencyMs: this.lastLatencyMs,
      mode: 'unavailable_fallback',
      error: res.error,
    };
  }

  public async getHealthStatus(options?: { probe?: boolean }): Promise<UpstashRedisHealthStatus> {
    if (options?.probe) {
      await this.ping();
    }
    const nowMs = Date.now();
    const activeLocalLocksCount = Object.values(this.localState.locks).filter(
      (l) => l.expiresAtMs > nowMs,
    ).length;
    const activeChatTimersCount = Object.values(this.localState.chatTimers).filter(
      (t) => t.expiresAtMs > nowMs,
    ).length;

    const configured = this.isConfigured();
    const connected = configured && !this.forceUnavailableForTest && this.lastConnected;

    return {
      provider: 'upstash_rest',
      configured,
      connected,
      mode: connected ? 'upstash_rest' : 'unavailable_fallback',
      latencyMs: this.lastLatencyMs,
      lastCheckedAt: this.lastCheckedAt,
      lastErrorSanitized: connected ? null : this.lastErrorSanitized,
      pendingFallbackRetryCount: this.localState.pendingRetryQueue.length,
      activeLocalLocksCount,
      activeChatTimersCount,
    };
  }

  // ==========================================================================
  // 1. DISTRIBUTED JOB LOCKS (Upstash SET NX PX + resilient fallback)
  // ==========================================================================

  public async acquireLock(
    lockKey: string,
    holderId: string,
    ttlMs = 30000,
  ): Promise<{
    acquired: boolean;
    holderId: string | null;
    mode: 'upstash_rest' | 'unavailable_fallback';
    expiresAt: string;
  }> {
    const safeTtlMs = Math.max(3000, Math.round(ttlMs));
    const nowMs = Date.now();
    const expiresAt = new Date(nowMs + safeTtlMs).toISOString();

    const remote = await this.executeCommand<string | null>([
      'SET',
      lockKey,
      holderId,
      'PX',
      safeTtlMs,
      'NX',
    ]);

    if (remote.ok) {
      if (remote.result === 'OK') {
        this.localState.locks[lockKey] = {
          holderId,
          expiresAtMs: nowMs + safeTtlMs,
          updatedAt: new Date(nowMs).toISOString(),
        };
        this.persistLocalFallbackToDisk();
        return { acquired: true, holderId, mode: 'upstash_rest', expiresAt };
      }

      // Check if we already hold the lock (re-entrant renewal)
      const currentHolderRes = await this.executeCommand<string | null>(['GET', lockKey]);
      const currentHolder = currentHolderRes.ok ? currentHolderRes.result || null : null;
      if (currentHolder === holderId) {
        await this.executeCommand(['PEXPIRE', lockKey, safeTtlMs]);
        this.localState.locks[lockKey] = {
          holderId,
          expiresAtMs: nowMs + safeTtlMs,
          updatedAt: new Date(nowMs).toISOString(),
        };
        this.persistLocalFallbackToDisk();
        return { acquired: true, holderId, mode: 'upstash_rest', expiresAt };
      }

      return {
        acquired: false,
        holderId: currentHolder,
        mode: 'upstash_rest',
        expiresAt,
      };
    }

    // Fallback lock when Upstash REST is unavailable: still enforces mutual exclusion locally
    this.loadLocalFallbackFromDisk();
    const existing = this.localState.locks[lockKey];
    if (existing && existing.expiresAtMs > nowMs && existing.holderId !== holderId) {
      return {
        acquired: false,
        holderId: existing.holderId,
        mode: 'unavailable_fallback',
        expiresAt: new Date(existing.expiresAtMs).toISOString(),
      };
    }

    this.localState.locks[lockKey] = {
      holderId,
      expiresAtMs: nowMs + safeTtlMs,
      updatedAt: new Date(nowMs).toISOString(),
    };
    this.persistLocalFallbackToDisk();

    return {
      acquired: true,
      holderId,
      mode: 'unavailable_fallback',
      expiresAt,
    };
  }

  public async releaseLock(lockKey: string, holderId: string): Promise<boolean> {
    const existing = this.localState.locks[lockKey];
    if (existing && existing.holderId === holderId) {
      delete this.localState.locks[lockKey];
      this.persistLocalFallbackToDisk();
    }

    // Atomic Lua compare-and-delete in Upstash Redis REST
    const lua = `if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) else return 0 end`;
    const res = await this.executeCommand<number>(['EVAL', lua, 1, lockKey, holderId]);
    if (res.ok) {
      return Number(res.result || 0) >= 0;
    }
    return true;
  }

  // ==========================================================================
  // 2. DEDUPLICATION / IDEMPOTENCY KEYS (Prevents duplicate courier bookings)
  // ==========================================================================

  public async claimIdempotencyKey(
    dedupKey: string,
    ttlSec = 86400 * 7,
    metadataValue?: string,
  ): Promise<{
    claimed: boolean;
    duplicate: boolean;
    mode: 'upstash_rest' | 'unavailable_fallback';
  }> {
    const val = metadataValue || new Date().toISOString();
    const safeTtlSec = Math.max(60, Math.round(ttlSec));
    const nowMs = Date.now();

    const remote = await this.executeCommand<string | null>([
      'SET',
      dedupKey,
      val,
      'EX',
      safeTtlSec,
      'NX',
    ]);

    if (remote.ok) {
      const claimed = remote.result === 'OK';
      this.localState.idempotencyKeys[dedupKey] = {
        value: val,
        expiresAtMs: nowMs + safeTtlSec * 1000,
      };
      this.persistLocalFallbackToDisk();
      return {
        claimed,
        duplicate: !claimed,
        mode: 'upstash_rest',
      };
    }

    // Fallback when Redis is unavailable: preserve in local persistent mirror + queue for sync
    this.loadLocalFallbackFromDisk();
    const existing = this.localState.idempotencyKeys[dedupKey];
    if (existing && existing.expiresAtMs > nowMs) {
      return {
        claimed: false,
        duplicate: true,
        mode: 'unavailable_fallback',
      };
    }

    this.localState.idempotencyKeys[dedupKey] = {
      value: val,
      expiresAtMs: nowMs + safeTtlSec * 1000,
    };
    this.enqueueFallbackRetry({
      kind: 'idempotency',
      key: dedupKey,
      payload: val,
      ttlSec: safeTtlSec,
    });

    return {
      claimed: true,
      duplicate: false,
      mode: 'unavailable_fallback',
    };
  }

  public async hasIdempotencyKey(dedupKey: string): Promise<boolean> {
    const remote = await this.executeCommand<string | null>(['GET', dedupKey]);
    if (remote.ok && remote.result !== null && remote.result !== undefined) {
      return true;
    }
    this.loadLocalFallbackFromDisk();
    const local = this.localState.idempotencyKeys[dedupKey];
    return Boolean(local && local.expiresAtMs > Date.now());
  }

  public async clearIdempotencyKey(dedupKey: string): Promise<void> {
    delete this.localState.idempotencyKeys[dedupKey];
    this.persistLocalFallbackToDisk();
    await this.executeCommand(['DEL', dedupKey]);
  }

  // ==========================================================================
  // 3. FIVE-MINUTE WEBSITE CHAT INACTIVITY TIMER
  // ==========================================================================

  public async touchWebsiteChatInactivityTimer(
    conversationId: string,
    timeoutMs = 5 * 60 * 1000,
    lastCustomerMessageAtIso?: string,
  ): Promise<{
    key: string;
    expiresAt: string;
    mode: 'upstash_rest' | 'unavailable_fallback';
  }> {
    const key = `dslink:chat:inactivity:${conversationId}`;
    const safeTimeoutMs = Math.max(60 * 1000, Math.round(timeoutMs));
    const nowMs = Date.now();
    const lastCustomerMessageAt = lastCustomerMessageAtIso || new Date(nowMs).toISOString();
    const expiresAtMs = nowMs + safeTimeoutMs;
    const payload = {
      conversationId,
      lastCustomerMessageAt,
      expiresAtMs,
      timeoutMs: safeTimeoutMs,
    };

    this.localState.chatTimers[conversationId] = payload;
    this.persistLocalFallbackToDisk();

    const remote = await this.executeCommand<string>([
      'SET',
      key,
      JSON.stringify(payload),
      'PX',
      safeTimeoutMs,
    ]);

    if (remote.ok) {
      return {
        key,
        expiresAt: new Date(expiresAtMs).toISOString(),
        mode: 'upstash_rest',
      };
    }

    this.enqueueFallbackRetry({
      kind: 'chat_timer',
      key,
      payload,
      ttlSec: Math.ceil(safeTimeoutMs / 1000),
    });

    return {
      key,
      expiresAt: new Date(expiresAtMs).toISOString(),
      mode: 'unavailable_fallback',
    };
  }

  public async isWebsiteChatInactivityExpired(
    conversationId: string,
    fallbackLastCustomerMessageAt?: string,
    timeoutMs = 5 * 60 * 1000,
    nowMs = Date.now(),
  ): Promise<{ expired: boolean; remainingMs: number; source: 'upstash_rest' | 'timestamp_fallback' }> {
    const key = `dslink:chat:inactivity:${conversationId}`;
    const remote = await this.executeCommand<number>(['PTTL', key]);
    if (remote.ok && typeof remote.result === 'number') {
      // PTTL returns -2 if key does not exist (expired), -1 if no TTL, or > 0 remaining ms
      if (remote.result > 0) {
        return { expired: false, remainingMs: remote.result, source: 'upstash_rest' };
      }
      if (remote.result === -2) {
        return { expired: true, remainingMs: 0, source: 'upstash_rest' };
      }
    }

    const lastIso =
      fallbackLastCustomerMessageAt ||
      this.localState.chatTimers[conversationId]?.lastCustomerMessageAt;
    if (!lastIso) {
      return { expired: false, remainingMs: timeoutMs, source: 'timestamp_fallback' };
    }
    const lastMs = new Date(lastIso).getTime();
    if (!Number.isFinite(lastMs)) {
      return { expired: false, remainingMs: timeoutMs, source: 'timestamp_fallback' };
    }
    const elapsed = nowMs - lastMs;
    const remaining = Math.max(0, timeoutMs - elapsed);
    return {
      expired: elapsed >= timeoutMs,
      remainingMs: remaining,
      source: 'timestamp_fallback',
    };
  }

  // ==========================================================================
  // 4. GENERIC JSON KEY-VALUE & FALLBACK RETRY FLUSH
  // ==========================================================================

  public async setJson(key: string, value: any, ttlSec = 86400): Promise<boolean> {
    const serialized = JSON.stringify(value);
    const expiresAtMs = ttlSec > 0 ? Date.now() + ttlSec * 1000 : null;
    this.localState.kv[key] = { value: serialized, expiresAtMs };
    this.persistLocalFallbackToDisk();

    const cmd =
      ttlSec > 0
        ? ['SET', key, serialized, 'EX', Math.max(10, Math.round(ttlSec))]
        : ['SET', key, serialized];
    const remote = await this.executeCommand(cmd);
    if (remote.ok) return true;

    this.enqueueFallbackRetry({
      kind: 'json_key',
      key,
      payload: serialized,
      ttlSec,
    });
    return false;
  }

  public async getJson<T = any>(key: string): Promise<T | null> {
    const remote = await this.executeCommand<string | null>(['GET', key]);
    if (remote.ok && typeof remote.result === 'string' && remote.result) {
      try {
        return JSON.parse(remote.result) as T;
      } catch {
        return null;
      }
    }

    this.loadLocalFallbackFromDisk();
    const local = this.localState.kv[key];
    if (!local) return null;
    if (local.expiresAtMs && local.expiresAtMs <= Date.now()) {
      delete this.localState.kv[key];
      return null;
    }
    try {
      return JSON.parse(local.value) as T;
    } catch {
      return null;
    }
  }

  public async deleteKey(key: string): Promise<void> {
    delete this.localState.kv[key];
    this.persistLocalFallbackToDisk();
    await this.executeCommand(['DEL', key]);
  }

  public preservePendingOrderWork(orderId: string, payload: Record<string, any>): FallbackPendingWorkRecord {
    const key = `dslink:pending:order:${orderId}`;
    this.enqueueFallbackRetry({
      kind: 'order_dispatch',
      key,
      payload,
      ttlSec: 86400,
    });
    return this.localState.pendingRetryQueue.find((r) => r.key === key)!;
  }

  public getPendingFallbackWork(): FallbackPendingWorkRecord[] {
    this.loadLocalFallbackFromDisk();
    return [...this.localState.pendingRetryQueue];
  }

  public async flushPendingFallbackWork(): Promise<{
    flushedCount: number;
    remainingCount: number;
  }> {
    this.loadLocalFallbackFromDisk();
    if (this.localState.pendingRetryQueue.length === 0) {
      return { flushedCount: 0, remainingCount: 0 };
    }

    const remaining: FallbackPendingWorkRecord[] = [];
    let flushedCount = 0;

    for (const item of this.localState.pendingRetryQueue) {
      item.attempts += 1;
      const serialized =
        typeof item.payload === 'string' ? item.payload : JSON.stringify(item.payload);
      const ttl = item.ttlSec && item.ttlSec > 0 ? Math.round(item.ttlSec) : 3600;
      const res = await this.executeCommand(['SET', item.key, serialized, 'EX', ttl]);
      if (res.ok) {
        flushedCount += 1;
      } else {
        item.lastError = res.error;
        remaining.push(item);
      }
    }

    this.localState.pendingRetryQueue = remaining;
    this.persistLocalFallbackToDisk();
    return { flushedCount, remainingCount: remaining.length };
  }
}

export const upstashRedis = new UpstashRedisRestClient();
