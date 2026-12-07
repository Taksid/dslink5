import 'dotenv/config';
import { whatsappWebWorkerRuntime } from '../src/lib/whatsappWebWorkerServer';
import { liveSupportCoordinator } from '../src/lib/aiLiveSupportCoordinatorServer';
import { aiOpsEngine } from '../src/lib/aiOpsEngineServer';

/**
 * Dedicated, Long-Running 24/7 AI Operations & Direct WhatsApp QR Login Worker for DEVSPARK LINK (DSLink)
 * Runs on an always-on host (Railway / Render / VPS / Docker) with ZERO WhatsApp API environment variables.
 *
 * Responsibilities:
 * 1. Acquires & renews the worker lock so only ONE active worker runs per instance.
 * 2. Restores all AES-256-GCM encrypted persistent multi-account WhatsApp Web sessions on startup / restart.
 * 3. Runs the 5-minute website chat inactivity sweep and processes queued AI operations jobs & follow-ups.
 * 4. Polls the outbound queue and dispatches real-time messages across all connected WhatsApp accounts.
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
  const disconnectedSavedAccounts = (status.accounts || []).filter(
    (a) => a.connectionStatus !== 'Connected' && a.hasSavedSession,
  );
  if (disconnectedSavedAccounts.length > 0) {
    const restored = await whatsappWebWorkerRuntime.restartWorkerAndRestoreSession({
      workerId: WORKER_ID,
    });
    if (restored.restored) {
      console.log(
        `[DSLink WhatsApp Worker] Restored encrypted WhatsApp Web session(s). Connected accounts: ${restored.status.connectedAccountsCount}.`,
      );
    }
  } else if ((status.connectedAccountsCount || 0) === 0) {
    // Outbound sends remain paused until owner scans a QR code on the Admin Dashboard
    return;
  }

  await whatsappWebWorkerRuntime.processOutboundQueueBatch({
    workerId: WORKER_ID,
  });
}

async function startDedicatedWorker() {
  const initialStatus = whatsappWebWorkerRuntime.getPublicConnectionStatus(false);
  console.log(
    `[DSLink WhatsApp Worker] Starting worker "${WORKER_ID}" (saved accounts: ${
      initialStatus.accounts?.length ?? 0
    }, connected: ${initialStatus.connectedAccountsCount ?? 0})...`,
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
