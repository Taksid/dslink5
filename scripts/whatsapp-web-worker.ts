import 'dotenv/config';
import { whatsappWebWorkerRuntime } from '../src/lib/whatsappWebWorkerServer';
import { liveSupportCoordinator } from '../src/lib/aiLiveSupportCoordinatorServer';
import { aiOpsEngine } from '../src/lib/aiOpsEngineServer';

/**
 * Dedicated, Long-Running 24/7 AI Operations & WhatsApp Web Worker for DEVSPARK LINK (DSLink)
 * Runs on an always-on host (Railway / Render / VPS / Docker) while the DSLink website
 * and API routes remain on Vercel (https://devsparksoft.com.bd).
 *
 * Responsibilities:
 * 1. Acquires & renews the Redis distributed lock (`dslink:wa:worker_lock:<accountNumber>`)
 *    so only ONE active worker runs per WhatsApp account.
 * 2. Restores the AES-256-GCM encrypted persistent session and unfinished AI background jobs on startup / restart.
 * 3. Runs the 5-minute website chat inactivity sweep (archiving inactive website chats without closing linked support tickets)
 *    and processes queued AI operations jobs, follow-ups, and webhooks independently of the storefront or browser.
 * 4. Polls the Redis outbound queue, reconciles any unknown timeout sends against
 *    the transport ledger before retrying, expires stale queued replies, and dispatches
 *    replies/notifications from the owner's paired DSLink number (+880 1326-370218).
 */

const WORKER_ID =
  String(process.env.WHATSAPP_WORKER_ID || `dslink-wa-worker-${process.pid}`).trim();
const POLL_INTERVAL_MS = Math.max(
  1000,
  Number(process.env.WHATSAPP_WORKER_POLL_MS) || 3000,
);
const LOCK_TTL_MS = 30000;
const RUN_ONCE = process.argv.includes('--once');

async function runWorkerTick(): Promise<void> {
  // Always process 24/7 AI background jobs & 5-minute website chat timeout sweep even if storefront is offline
  liveSupportCoordinator.runWebsiteChatInactivityArchiveSweep();
  await liveSupportCoordinator.processPendingBackgroundJobs({
    simulateStorefrontOffline: false,
    onCreateOwnerApproval: (req) => {
      aiOpsEngine.createOwnerApprovalRequest({
        type: req.type,
        orderId: req.orderId,
        amountBdt: req.amountBdt,
        reason: req.reason,
        requestedBy: req.requestedBy,
      });
    },
  });

  const lockRes = whatsappWebWorkerRuntime.acquireWorkerLock(WORKER_ID, LOCK_TTL_MS);
  if (!lockRes.acquired) {
    console.warn(
      `[DSLink WhatsApp Worker] Lock held by another active worker (${lockRes.lock.holderWorkerId}). Standby...`,
    );
    return;
  }

  const status = whatsappWebWorkerRuntime.getPublicConnectionStatus(false);
  if (status.connectionStatus !== 'connected') {
    if (status.hasEncryptedSessionStored) {
      const restored = await whatsappWebWorkerRuntime.restartWorkerAndRestoreSession({
        workerId: WORKER_ID,
      });
      if (restored.restored) {
        console.log(
          `[DSLink WhatsApp Worker] Restored encrypted session for ${restored.status.linkedPhoneDisplay}.`,
        );
      }
    } else {
      // Outbound sends remain paused until owner scans QR on the Owner Dashboard
      return;
    }
  }

  await whatsappWebWorkerRuntime.processOutboundQueueBatch({
    workerId: WORKER_ID,
  });
}

async function startDedicatedWorker() {
  console.log(
    `[DSLink WhatsApp Worker] Starting worker "${WORKER_ID}" for account +${
      whatsappWebWorkerRuntime.getPublicConnectionStatus(false).accountNumber
    }...`,
  );

  await runWorkerTick();

  if (RUN_ONCE) {
    console.log('[DSLink WhatsApp Worker] Completed single tick (--once).');
    return;
  }

  const timer = setInterval(() => {
    runWorkerTick().catch((err) => {
      console.error('[DSLink WhatsApp Worker] Tick error:', err?.message || err);
    });
  }, POLL_INTERVAL_MS);

  const shutdown = () => {
    clearInterval(timer);
    whatsappWebWorkerRuntime.releaseWorkerLock(WORKER_ID);
    console.log(`[DSLink WhatsApp Worker] Released lock and stopped "${WORKER_ID}".`);
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startDedicatedWorker().catch((err) => {
  console.error('[DSLink WhatsApp Worker] Fatal startup error:', err);
  process.exit(1);
});
