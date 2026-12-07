import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  ExternalLink,
  Lock,
  PauseCircle,
  PlayCircle,
  PowerOff,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  ALLOWED_ORDER_STAGE_TRANSITIONS,
  type AIOpsActionAuditEntry,
  type AIOpsAgentRole,
  type AIOpsBackgroundJobRecord,
  type AIOpsOrderLifecycleStage,
  type AIOpsOrderPipelineRecord,
  type AIOpsTeamAndSupportSettings,
  type ArifErrorDraftFixRecord,
  type CourierConsignmentBookingRecord,
  type CourierExceptionTaskRecord,
  type DailyOperationsTotals,
  type FarahDailyCeoSummaryRecord,
  type InventorySkuLedgerItem,
  type NamedAIAgentProfile,
  type OmnichannelConversationRecord,
  type OwnerApprovalRequestRecord,
  type PaymentReviewRecord,
  type ProviderIntegrationStatus,
  type ServerOrderDraftRecord,
  type StockReservationRecord,
  type WhatsAppInboundQueueItem,
  type WhatsAppOutboundQueueItem,
  type WhatsAppWebPublicConnectionStatus,
} from '../lib/aiOpsTypes';
import type { SupportTicketRecord } from '../lib/supportTicketTypes';

interface AdminAIOperationsPanelProps {
  adminEmail: string;
  adminHeaders: () => Record<string, string>;
}

interface OwnerDashboardResponse {
  success: boolean;
  isAuthenticatedOwner?: boolean;
  dailyTotals: DailyOperationsTotals;
  providers: ProviderIntegrationStatus;
  whatsappWeb?: WhatsAppWebPublicConnectionStatus;
  whatsappOutboundQueue?: WhatsAppOutboundQueueItem[];
  whatsappUnresolvedFailures?: WhatsAppOutboundQueueItem[];
  whatsappInboundQueue?: WhatsAppInboundQueueItem[];
  agents: Array<{
    role: AIOpsAgentRole;
    labelEn: string;
    labelBn: string;
    responsibility: string;
    allowedTools: readonly string[];
  }>;
  namedTeam?: NamedAIAgentProfile[];
  teamSettings?: AIOpsTeamAndSupportSettings;
  workerStatus?: {
    workerId: string;
    workerOnline: boolean;
    lastTickAt: string;
    storefrontIndependentMode: boolean;
    pendingJobsCount: number;
    runningJobsCount: number;
    completedJobsCount: number;
    failedJobsCount: number;
    restoredUnfinishedJobsCount: number;
  };
  backgroundJobs?: AIOpsBackgroundJobRecord[];
  arifDraftFixes?: ArifErrorDraftFixRecord[];
  farahDailySummaries?: FarahDailyCeoSummaryRecord[];
  specialistHandoffs?: SupportTicketRecord[];
  websiteChatsCount?: {
    activeCount: number;
    archivedCount: number;
  };
  inventory: InventorySkuLedgerItem[];
  reservations: StockReservationRecord[];
  drafts: ServerOrderDraftRecord[];
  orders: AIOpsOrderPipelineRecord[];
  paymentReviews: PaymentReviewRecord[];
  ownerApprovals: OwnerApprovalRequestRecord[];
  consignments: CourierConsignmentBookingRecord[];
  courierTasks: CourierExceptionTaskRecord[];
  conversations: OmnichannelConversationRecord[];
  auditLogs: AIOpsActionAuditEntry[];
}

const ROLE_LABELS: Record<AIOpsAgentRole, string> = {
  customer_support: 'Customer Support',
  sales: 'Sales',
  technical_expert: 'Technical Expert',
  supervisor: 'Supervisor',
  developer: 'Developer',
  orders: 'Orders',
  payments: 'Payments',
  inventory: 'Inventory',
  courier: 'Courier',
  management: 'Management',
  ai_operations: 'AI Operations',
};

export const AdminAIOperationsPanel: React.FC<AdminAIOperationsPanelProps> = ({
  adminEmail,
  adminHeaders,
}) => {
  const [snapshot, setSnapshot] = useState<OwnerDashboardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<
    | 'overview'
    | 'whatsapp-connection'
    | 'conversations'
    | 'orders'
    | 'payments-approvals'
    | 'inventory-courier'
    | 'audit-log'
  >('overview');

  // Named AI Team & Specialist WhatsApp Config state
  const [specialistWhatsappInput, setSpecialistWhatsappInput] = useState('+880 1326-370218');
  const [ticketStaffReplyMap, setTicketStaffReplyMap] = useState<Record<string, string>>({});

  // WhatsApp Web Worker & Redis Queue test state
  const [waTestSenderPhone, setWaTestSenderPhone] = useState('01755667788');
  const [waTestCustomerName, setWaTestCustomerName] = useState('Mahmudul Hasan');
  const [waTestMessageText, setWaTestMessageText] = useState(
    'আসসালামু আলাইকুম, Starlink Mini বাংলাদেশ ভ্যারিয়েন্টের দাম ও স্টক জানাবেন?',
  );
  const [waTestProviderMsgId, setWaTestProviderMsgId] = useState(
    () => `WAMID-TEST-${Date.now().toString(36).toUpperCase()}`,
  );
  const [waPairedPhoneInput, setWaPairedPhoneInput] = useState('8801326370218');

  // Test simulator & action inputs
  const [selectedConversationId, setSelectedConversationId] = useState<string>('');
  const [staffReplyInput, setStaffReplyInput] = useState<string>('');
  const [simChannel, setSimChannel] = useState<
    'website_chat' | 'facebook_messenger' | 'facebook_comment' | 'whatsapp'
  >('website_chat');
  const [simMessage, setSimMessage] = useState<string>(
    'Starlink Mini বাংলাদেশ ভ্যারিয়েন্টের দাম কত এবং স্টকে আছে কি?',
  );
  const [simLanguage, setSimLanguage] = useState<'bn' | 'en' | 'ur' | 'hi'>('bn');
  const [simOutput, setSimOutput] = useState<string | null>(null);

  // Quick Order Draft & Confirmation creator
  const [newOrderProductId, setNewOrderProductId] = useState('starlink-mini-bd-residential');
  const [newOrderQty, setNewOrderQty] = useState(1);
  const [newOrderCustomerName, setNewOrderCustomerName] = useState('Tariqul Islam');
  const [newOrderPhone, setNewOrderPhone] = useState('01711223344');
  const [newOrderAddress, setNewOrderAddress] = useState('House 14, Road 7, Dhanmondi, Dhaka');
  const [newOrderRegion, setNewOrderRegion] = useState<
    'BD_DHAKA' | 'BD_OUTSIDE_DHAKA' | 'INTERNATIONAL'
  >('BD_DHAKA');
  const [newOrderPaymentMethod, setNewOrderPaymentMethod] = useState<
    'bangla_qr' | 'dslink_pay' | 'cod'
  >('bangla_qr');
  const [newOrderIncludeInstall, setNewOrderIncludeInstall] = useState(false);
  const [trxInputMap, setTrxInputMap] = useState<Record<string, string>>({});

  // Owner approval request creator
  const [approvalType, setApprovalType] = useState<
    'refund' | 'manual_payment_override' | 'price_exception' | 'arif_code_fix'
  >('refund');
  const [approvalOrderId, setApprovalOrderId] = useState('');
  const [approvalAmountBdt, setApprovalAmountBdt] = useState('15000');
  const [approvalReason, setApprovalReason] = useState(
    'Customer requested hardware return & refund verification',
  );

  const fetchDashboard = useCallback(
    async (probeFreeModel = false) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const res = await fetch(
          `/api/admin/ai-ops/dashboard${probeFreeModel ? '?probe=1' : ''}`,
          {
            headers: {
              ...adminHeaders(),
              'x-admin-email': adminEmail,
            },
          },
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(
            data.error || `Failed to load AI Operations Dashboard (HTTP ${res.status})`,
          );
        }
        setSnapshot(data);
        if (!selectedConversationId && data.conversations?.length > 0) {
          setSelectedConversationId(data.conversations[0].conversationId);
        }
      } catch (err: any) {
        setErrorMessage(err?.message || 'Could not load AI Operations Dashboard.');
      } finally {
        setLoading(false);
      }
    },
    [adminEmail, adminHeaders, selectedConversationId],
  );

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  const handleToggleAutomation = async (conversationId: string, aiPaused: boolean) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/ai-ops/conversations/${encodeURIComponent(conversationId)}/takeover`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
            'x-admin-email': adminEmail,
          },
          body: JSON.stringify({
            aiPaused,
            staffEmail: adminEmail,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update AI takeover state.');
      }
      setStatusMessage(
        aiPaused
          ? `AI automation paused on ${conversationId}. Staff takeover active.`
          : `AI automation resumed on ${conversationId}.`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error toggling AI automation.');
    }
  };

  const handleSendStaffReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConversationId || !staffReplyInput.trim()) return;
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/ai-ops/conversations/${encodeURIComponent(selectedConversationId)}/takeover`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
            'x-admin-email': adminEmail,
          },
          body: JSON.stringify({
            aiPaused: true,
            staffEmail: adminEmail,
            staffReply: staffReplyInput.trim(),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to send staff reply.');
      }
      setStaffReplyInput('');
      setStatusMessage(`Staff reply dispatched on ${selectedConversationId} (AI paused).`);
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error sending staff reply.');
    }
  };

  const handleRunAgentChatTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simMessage.trim()) return;
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/omnichannel/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: simChannel,
          preferredLanguage: simLanguage,
          message: simMessage.trim(),
          customerName: 'Test Customer',
          customerPhone: '01711223344',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'AI Agent test failed.');
      }
      setSimOutput(
        `[${ROLE_LABELS[data.agentRole as AIOpsAgentRole] || data.agentRole} · ${String(
          data.language || 'bn',
        ).toUpperCase()}]\n${data.reply}`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'AI Agent test error.');
    }
  };

  const handleCreateConfirmedPipelineOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      // Step 1: Create server-side draft with short reference
      const draftRes = await fetch('/api/ai-ops/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'website_chat',
          customerSessionId: `ADMIN-SESSION-${Date.now()}`,
          customerName: newOrderCustomerName,
          customerPhone: newOrderPhone,
          deliveryAddress: newOrderAddress,
          deliveryRegion: newOrderRegion,
          countryIso2: newOrderRegion === 'INTERNATIONAL' ? 'US' : 'BD',
          productId: newOrderProductId,
          quantity: newOrderQty,
          requestInstallation: newOrderIncludeInstall,
          paymentMethod: newOrderPaymentMethod,
        }),
      });
      const draftData = await draftRes.json();
      if (!draftRes.ok || !draftData.success) {
        throw new Error(draftData.error || 'Failed to create server order draft.');
      }

      // Step 2: Confirm order & reserve inventory atomically
      const confirmRes = await fetch('/api/ai-ops/orders/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftRef: draftData.draft.draftRef,
          customerPhone: newOrderPhone,
          accessPin: draftData.draft.accessPin,
          idempotencyKey: `ADMIN-CONFIRM-${draftData.draft.draftRef}`,
        }),
      });
      const confirmData = await confirmRes.json();
      if (!confirmRes.ok || !confirmData.success) {
        throw new Error(confirmData.error || 'Failed to confirm order.');
      }

      setStatusMessage(
        `Draft ${draftData.draft.draftRef} confirmed -> Order ${confirmData.order.orderId} (${confirmData.order.stage}) with atomic reservation ${confirmData.order.stockReservationId}.`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not create confirmed order.');
    }
  };

  const handleTransitionStage = async (
    orderId: string,
    targetStage: AIOpsOrderLifecycleStage,
  ) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/ai-ops/orders/${encodeURIComponent(orderId)}/transition`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
            'x-admin-email': adminEmail,
          },
          body: JSON.stringify({
            targetStage,
            actorName: adminEmail,
            note: `Transitioned to ${targetStage} from Owner AI Operations Dashboard`,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Cannot transition to ${targetStage}.`);
      }
      const courierNote = data.consignment
        ? ` | Courier Consignment ${data.consignment.consignmentId} & Pickup ${data.consignment.pickupReference} auto-requested.`
        : data.exceptionTask
        ? ` | Pickup exception task ${data.exceptionTask.taskId} created.`
        : '';
      setStatusMessage(`Order ${orderId} updated to ${data.order.stage}${courierNote}`);
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Order transition failed.');
    }
  };

  const handleSubmitTrxForReview = async (orderId: string) => {
    const transactionId =
      (trxInputMap[orderId] || '').trim() ||
      `TRX${Math.floor(10000000 + Math.random() * 90000000)}`;
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/payments/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          transactionId,
          channel: 'whatsapp',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not submit payment proof.');
      }
      setStatusMessage(
        `Payment review ${data.review.reviewId} opened for ${orderId} (TrxID: ${transactionId}).`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error submitting TrxID.');
    }
  };

  const handleVerifyPayment = async (orderId: string, reviewId?: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/payments/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          orderId,
          reviewId,
          actorName: adminEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Payment verification failed.');
      }
      setStatusMessage(`Payment verified for ${orderId} -> Stage: ${data.order.stage}.`);
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error verifying payment.');
    }
  };

  const handleCreateOwnerApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvalOrderId.trim()) return;
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/owner-approvals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          type: approvalType,
          orderId: approvalOrderId.trim(),
          amountBdt: Number(approvalAmountBdt) || 0,
          reason: approvalReason,
          requestedBy: adminEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not create owner approval request.');
      }
      setStatusMessage(`Owner approval request ${data.approval.approvalId} submitted.`);
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error creating owner approval.');
    }
  };

  const handleResolveOwnerApproval = async (
    approvalId: string,
    decision: 'approved' | 'rejected',
  ) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/ai-ops/owner-approvals/${encodeURIComponent(approvalId)}/resolve`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
            'x-admin-email': adminEmail,
          },
          body: JSON.stringify({
            decision,
            ownerEmail: adminEmail,
            note: `Owner ${decision} via AI Operations Dashboard`,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not resolve owner approval.');
      }
      setStatusMessage(`Owner approval ${approvalId} marked ${decision.toUpperCase()}.`);
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error resolving owner approval.');
    }
  };

  const handleRetryCourierPickup = async (orderId: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/ai-ops/courier/orders/${encodeURIComponent(orderId)}/retry-pickup`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
            'x-admin-email': adminEmail,
          },
          body: JSON.stringify({}),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Courier pickup retry failed.');
      }
      setStatusMessage(
        `Courier pickup retried for ${orderId}: Consignment ${
          data.consignment?.consignmentId || 'updated'
        }.`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Courier pickup retry failed.');
    }
  };

  const handleSweepInactiveTickets = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/admin/ai-ops/tickets/auto-close-sweep', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to sweep inactive tickets.');
      }
      setStatusMessage(
        `7-day inactivity sweep finished: ${
          data.autoClosedCount ?? 0
        } ticket(s) auto-closed (customer ticket link access preserved).`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error sweeping inactive tickets.');
    }
  };

  const handleSelectWhatsAppProvider = async (
    provider: 'disabled' | 'whatsapp_web' | 'meta_cloud' | 'aisensy',
  ) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/whatsapp/provider', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update WhatsApp provider.');
      }
      setStatusMessage(
        `WhatsApp provider set to ${provider.toUpperCase()} — initialized only the selected provider. Website, checkout, and AI agent remain fully operational.`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error updating WhatsApp provider.');
    }
  };

  const handleToggleWorkerOnline = async (workerOnline: boolean) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/whatsapp-web/worker-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          workerOnline,
          reason: workerOnline
            ? undefined
            : 'Dedicated WhatsApp Web worker is offline (Website, Checkout & AI Agent remain operational).',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update worker online/offline status.');
      }
      setStatusMessage(
        workerOnline
          ? 'WhatsApp Web worker marked ONLINE.'
          : 'WhatsApp Web worker marked OFFLINE — Website, Checkout & AI Agent remain operational.',
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error updating worker status.');
    }
  };

  const handleGenerateOwnerPairingQr = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/whatsapp-web/qr', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not generate WhatsApp pairing QR code.');
      }
      setStatusMessage('Generated fresh Owner-only WhatsApp Web pairing QR code.');
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error generating WhatsApp pairing QR.');
    }
  };

  const handleCompleteOwnerQrPairing = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/whatsapp-web/pair', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          ownerEmail: adminEmail,
          linkedPhoneDigits: waPairedPhoneInput.trim() || '8801326370218',
          deviceLabel: 'DSLink Always-On WhatsApp Web Worker (MD)',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to pair WhatsApp Web session.');
      }
      setStatusMessage(
        `WhatsApp Web paired to ${data.status.linkedPhoneDisplay}. Session encrypted (AES-256-GCM) and persisted. Flushed ${data.dispatchedAfterConnect} queued outbound message(s).`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error pairing WhatsApp Web session.');
    }
  };

  const handleRestartWhatsAppWorker = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/whatsapp-web/restart-worker', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Worker restart failed to restore encrypted session.');
      }
      setStatusMessage(
        `WhatsApp worker restarted and automatically restored encrypted session for ${data.status.linkedPhoneDisplay} (Restored count: ${data.status.sessionRestoredCount}, Reconciled sends: ${data.processedOutbound?.reconciledCount ?? 0}).`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error restarting WhatsApp worker.');
    }
  };

  const handleUnlinkWhatsAppSession = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/whatsapp-web/unlink', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          reason: 'WhatsApp unlinked device — Reconnect Required (outbound sends paused).',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to unlink WhatsApp session.');
      }
      setStatusMessage(
        'Device marked as Reconnect Required. Outbound sends paused until owner scans the new QR code.',
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error unlinking WhatsApp session.');
    }
  };

  const handleSendTestWhatsAppInbound = async (
    e: React.FormEvent,
    reuseSameProviderId = false,
  ) => {
    e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    const msgIdToUse = reuseSameProviderId
      ? waTestProviderMsgId
      : `WAMID-${Date.now().toString(36).toUpperCase()}`;
    if (!reuseSameProviderId) {
      setWaTestProviderMsgId(msgIdToUse);
    }
    try {
      const res = await fetch('/api/ai-ops/whatsapp-web/inbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerMessageId: msgIdToUse,
          senderPhone: waTestSenderPhone,
          customerName: waTestCustomerName,
          text: waTestMessageText,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to process inbound WhatsApp message.');
      }
      if (data.deduplicated) {
        setStatusMessage(
          `Duplicate inbound event (${msgIdToUse}) detected in Redis and skipped — 0 duplicate replies sent.`,
        );
      } else {
        setStatusMessage(
          `Inbound WhatsApp message (${msgIdToUse}) processed by ${
            ROLE_LABELS[data.agentRole as AIOpsAgentRole] || data.agentRole
          } -> Outbound reply ${data.outboundMessage?.stableMessageId || ''} [${
            data.outboundMessage?.status || 'queued'
          }].`,
        );
      }
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error sending test inbound WhatsApp event.');
    }
  };

  const handleRetryOutboundMessage = async (stableMessageId: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/ai-ops/whatsapp-web/outbound/${encodeURIComponent(stableMessageId)}/retry`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
            'x-admin-email': adminEmail,
          },
          body: JSON.stringify({ simulateSendOutcome: 'deliver_ok' }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.reason || data.error || 'Outbound retry failed.');
      }
      setStatusMessage(
        `Outbound message ${stableMessageId} reconciled/dispatched -> Status: ${data.status.toUpperCase()}.`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not retry outbound WhatsApp message.');
    }
  };

  const handleFlushOutboundQueue = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/whatsapp-web/outbound/flush', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({ ignoreBackoffSchedule: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to flush outbound Redis queue.');
      }
      setStatusMessage(
        `Redis outbound queue flushed: Sent ${data.sentCount}, Reconciled ${data.reconciledCount}, Expired ${data.expiredCount}.`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error flushing outbound queue.');
    }
  };

  const handleSaveSpecialistWhatsappNumber = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/team-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          specialistWhatsappDisplay: specialistWhatsappInput.trim() || '+880 1326-370218',
          updatedBy: adminEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not update Named AI Team settings.');
      }
      setStatusMessage(
        `Updated Specialist WhatsApp Handoff Number to ${data.settings.specialistWhatsappDisplay} (+${data.settings.specialistWhatsappDigits}).`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error saving Specialist WhatsApp Number.');
    }
  };

  const handleToggleTicketStaffTakeover = async (
    ticketId: string,
    staffTakeoverActive: boolean,
    writtenReply?: string,
  ) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/support/tickets/${encodeURIComponent(ticketId)}/takeover`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
            'x-admin-email': adminEmail,
          },
          body: JSON.stringify({
            staffTakeoverActive,
            staffEmail: adminEmail,
            staffReply: writtenReply?.trim() || undefined,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not update ticket staff takeover status.');
      }
      if (writtenReply) {
        setTicketStaffReplyMap((prev) => ({ ...prev, [ticketId]: '' }));
      }
      setStatusMessage(
        staffTakeoverActive
          ? `Staff takeover ACTIVE on Ticket ${ticketId}. AI replies paused on this ticket while staff control is active.`
          : `Staff takeover released on Ticket ${ticketId}. AI replies resumed.`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error updating ticket staff takeover.');
    }
  };

  const handleGenerateFarahDailySummary = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/farah/daily-summary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not generate Farah Daily CEO Summary.');
      }
      setStatusMessage(
        `Farah (AI CEO) compiled & dispatched Daily Executive Summary (${data.summary.summaryId}).`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error generating Farah Daily Summary.');
    }
  };

  const handleTriggerArifErrorDraftFix = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/arif/monitor-error', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          routeOrModule: '/api/ai-ops/courier/steadfast-webhook',
          errorMessage: 'Transient Steadfast webhook timeout spike detected during peak batch',
          rootCauseSummary:
            'Courier webhook handler waited synchronously on downstream receipt verification before returning HTTP 200.',
          proposedPatchSummary:
            'Move downstream receipt reconciliation into idempotent background job queue and return 202 Accepted immediately.',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not create Arif Draft Fix.');
      }
      setStatusMessage(
        `Arif (AI Developer) prepared draft fix ${data.draftFix.fixId} -> Queued for Owner Approval (${data.draftFix.ownerApprovalId}). Production changes blocked until approved.`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error running Arif Error Monitor.');
    }
  };

  const handleRunBackgroundWorkerTick = async (simulateStorefrontOffline = false) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai-ops/worker/tick', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          simulateStorefrontOffline,
          restoreUnfinishedJobs: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Background worker tick failed.');
      }
      setStatusMessage(
        `24/7 Background Worker tick completed (${
          simulateStorefrontOffline ? 'Storefront Offline Mode' : 'Normal Mode'
        }): Processed ${data.processedCount} job(s), Archived ${
          data.sweepResult?.archivedCount ?? 0
        } inactive website chat(s) (>5m).`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error running background worker tick.');
    }
  };

  const activeConversation = snapshot?.conversations?.find(
    (c) => c.conversationId === selectedConversationId,
  );

  return (
    <div className="space-y-5 text-xs">
      {/* Top Bar */}
      <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">
              Owner AI Operations Control Center (devsparksoft.com.bd)
            </h2>
          </div>
          <p className="text-neutral-400 mt-1">
            FreeModel Claude (`claude-haiku-5.5`) · 7 Role-Scoped AI Agents · Omnichannel
            (Website, Facebook, WhatsApp) · 9-Stage Order &amp; Courier Pipeline · Owner
            Approvals
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fetchDashboard(true)}
            disabled={loading}
            className="px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Verify FreeModel &amp; Refresh
          </button>
          <button
            type="button"
            onClick={handleSweepInactiveTickets}
            className="px-3.5 py-2 rounded-lg border border-white/20 hover:bg-white/10 text-neutral-200 font-semibold cursor-pointer"
          >
            Run 7-Day Ticket Auto-Close
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3.5 text-emerald-200 flex items-center justify-between">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-emerald-300 hover:text-white font-bold ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-3.5 text-red-200 flex items-center justify-between">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-red-300 hover:text-white font-bold ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Daily Totals KPI Strip */}
      {snapshot && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-4">
            <div className="text-neutral-400">Confirmed Orders Today</div>
            <div className="text-xl font-mono font-bold text-white mt-1 tabular-nums">
              {snapshot.dailyTotals.confirmedOrdersCount}
            </div>
            <div className="text-[11px] font-mono text-cyan-400 mt-0.5 tabular-nums">
              ৳{snapshot.dailyTotals.confirmedOrdersRevenueBdt.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-4">
            <div className="text-neutral-400">Verified Payments</div>
            <div className="text-xl font-mono font-bold text-emerald-400 mt-1 tabular-nums">
              {snapshot.dailyTotals.verifiedPaymentsCount}
            </div>
            <div className="text-[11px] font-mono text-emerald-300 mt-0.5 tabular-nums">
              ৳{snapshot.dailyTotals.verifiedPaymentsTotalBdt.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-4">
            <div className="text-neutral-400">Pending Payment Reviews</div>
            <div className="text-xl font-mono font-bold text-amber-300 mt-1 tabular-nums">
              {snapshot.dailyTotals.pendingPaymentReviewsCount}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">Screenshot / TrxID Queue</div>
          </div>
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-4">
            <div className="text-neutral-400">Pickups &amp; Deliveries</div>
            <div className="text-xl font-mono font-bold text-white mt-1 tabular-nums">
              {snapshot.dailyTotals.pickupsRequestedCount} / {snapshot.dailyTotals.deliveredCount}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">Requested / Delivered</div>
          </div>
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-4">
            <div className="text-neutral-400">Pickup Exceptions</div>
            <div className="text-xl font-mono font-bold text-rose-400 mt-1 tabular-nums">
              {snapshot.dailyTotals.unresolvedExceptionsCount}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">Staff tasks open</div>
          </div>
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-4">
            <div className="text-neutral-400">Pending Owner Approvals</div>
            <div className="text-xl font-mono font-bold text-amber-400 mt-1 tabular-nums">
              {snapshot.dailyTotals.pendingOwnerApprovalsCount}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">Refunds / Overrides</div>
          </div>
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/15 pb-3">
        {(
          [
            { id: 'overview', label: '1. Providers & 7 Role Agents' },
            { id: 'whatsapp-connection', label: '2. WhatsApp Connection & Redis Queue' },
            { id: 'conversations', label: '3. Omnichannel & Staff Takeover' },
            { id: 'orders', label: '4. Orders & 9-Stage Pipeline' },
            { id: 'payments-approvals', label: '5. Payment Reviews & Owner Approvals' },
            { id: 'inventory-courier', label: '6. Stock Reservations & Courier Pickup' },
            { id: 'audit-log', label: '7. AI & Staff Audit Log' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSubTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg font-bold transition-colors cursor-pointer ${
              activeSubTab === tab.id
                ? 'bg-white text-black'
                : 'bg-[#0b0b0e] text-neutral-300 border border-white/15 hover:bg-white/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 2: WHATSAPP WEB CONNECTION & REDIS MESSAGE QUEUE */}
      {activeSubTab === 'whatsapp-connection' && snapshot && (
        <div className="space-y-5">
          {/* Connection Status, Linked DSLink Number & Single-Worker Lock Banner */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Column 1: Owner-Only QR Pairing & Encrypted Session Card */}
            <div className="lg:col-span-2 rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <Smartphone className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      DSLink WhatsApp Web Connection (Dedicated Always-On Worker)
                    </h3>
                    <p className="text-[11px] text-neutral-400">
                      Owner-paired WhatsApp Web session · AES-256-GCM Encrypted Persistent Storage ·
                      Auto-Restores on Worker Restart
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-md font-mono font-bold text-[11px] ${
                      snapshot.whatsappWeb?.workerOnline !== false
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-950 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {snapshot.whatsappWeb?.workerOnline !== false
                      ? 'WORKER ONLINE'
                      : 'WORKER OFFLINE (WEBSITE OPERATIONAL)'}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-md font-mono font-bold text-[11px] ${
                      snapshot.whatsappWeb?.connectionStatus === 'connected'
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                        : snapshot.whatsappWeb?.connectionStatus === 'reconnect_required'
                        ? 'bg-rose-950 text-rose-300 border border-rose-500/40'
                        : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {snapshot.whatsappWeb?.connectionStatus === 'connected'
                      ? 'CONNECTED'
                      : snapshot.whatsappWeb?.connectionStatus === 'reconnect_required'
                      ? 'RECONNECT REQUIRED'
                      : snapshot.whatsappWeb?.connectionStatus === 'qr_ready'
                      ? 'QR READY FOR OWNER SCAN'
                      : 'DISCONNECTED'}
                  </span>
                  {snapshot.whatsappWeb?.outboundPaused && (
                    <span className="px-2.5 py-1 rounded-md bg-rose-950 text-rose-200 border border-rose-500/40 font-mono text-[11px] font-bold">
                      OUTBOUND PAUSED
                    </span>
                  )}
                </div>
              </div>

              {/* WhatsApp Provider Selector & Worker Offline Notice */}
              <div className="p-3.5 rounded-xl bg-black border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-white font-bold text-xs">
                    Active WhatsApp Provider:{' '}
                    <span className="font-mono text-cyan-300">
                      {snapshot.providers.whatsapp.provider.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-[11px] text-neutral-400 mt-0.5">
                    {snapshot.providers.whatsapp.setupStatusLabel ||
                      'Default is Disabled — only the selected WhatsApp provider is initialized.'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'disabled', label: 'Disabled (Default)' },
                      { id: 'whatsapp_web', label: 'WhatsApp Web (QR + Worker)' },
                      { id: 'meta_cloud', label: 'WhatsApp Cloud API' },
                      { id: 'aisensy', label: 'AiSensy' },
                    ] as const
                  ).map((opt) => {
                    const isSelected =
                      snapshot.providers.whatsapp.provider === opt.id ||
                      (opt.id === 'whatsapp_web' &&
                        snapshot.providers.whatsapp.provider === 'whatsapp_web_worker');
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectWhatsAppProvider(opt.id)}
                        className={`px-2.5 py-1.5 rounded-lg font-mono text-[11px] font-bold cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-cyan-400 text-[#04131a]'
                            : 'bg-[#0b0b0e] text-neutral-300 border border-white/15 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleWorkerOnline(
                        snapshot.whatsappWeb?.workerOnline === false,
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-amber-500/40 bg-amber-950/30 hover:bg-amber-900/40 text-amber-200 font-mono text-[11px] font-bold cursor-pointer"
                  >
                    {snapshot.whatsappWeb?.workerOnline === false
                      ? 'Set Worker Online'
                      : 'Simulate Worker Offline'}
                  </button>
                </div>
              </div>

              {snapshot.whatsappWeb?.workerOnline === false && (
                <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-950/30 text-amber-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    <div>
                      <div className="font-bold">
                        WhatsApp Web Worker is Offline — DSLink Website, Checkout &amp; AI Agent remain fully operational
                      </div>
                      <div className="text-[11px] text-amber-300">
                        Start the separate worker (`npm run worker:whatsapp`) or click &ldquo;Set Worker Online&rdquo; to resume WhatsApp Web transport.
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Connection Details Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-black border border-white/10">
                  <div className="text-neutral-400 text-[11px]">Linked DSLink Number</div>
                  <div className="text-sm font-mono font-bold text-white mt-1">
                    {snapshot.whatsappWeb?.linkedPhoneDisplay ||
                      `+${snapshot.whatsappWeb?.accountNumber || '8801326370218'}`}
                  </div>
                  <div className="text-[10px] text-emerald-400 mt-0.5">
                    {snapshot.whatsappWeb?.deviceLabel || 'Awaiting Owner QR Scan'}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-black border border-white/10">
                  <div className="text-neutral-400 text-[11px]">Encrypted Session &amp; Redis</div>
                  <div className="text-sm font-mono font-bold text-cyan-300 mt-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    {snapshot.whatsappWeb?.hasEncryptedSessionStored
                      ? 'AES-256-GCM STORED'
                      : 'NO SESSION'}
                  </div>
                  <div className="text-[10px] text-neutral-400 mt-0.5">
                    {snapshot.whatsappWeb?.redisSessionPersistenceActive
                      ? 'Redis Session Restore: Active'
                      : 'Optional Redis: Using Server Disk'}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-black border border-white/10">
                  <div className="text-neutral-400 text-[11px]">Single-Worker Redis Lock</div>
                  <div className="text-sm font-mono font-bold text-white mt-1 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-cyan-400" />
                    {snapshot.whatsappWeb?.workerLock.holderWorkerId || 'UNLOCKED'}
                  </div>
                  <div className="text-[10px] text-neutral-400 font-mono mt-0.5 truncate">
                    {snapshot.whatsappWeb?.workerLock.lockKey}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-black border border-white/10">
                  <div className="text-neutral-400 text-[11px]">Paired By Owner</div>
                  <div className="text-sm font-mono font-bold text-white mt-1 truncate">
                    {snapshot.whatsappWeb?.pairedByOwner || adminEmail}
                  </div>
                  <div className="text-[10px] text-neutral-400 mt-0.5">
                    {snapshot.whatsappWeb?.pairedAt
                      ? new Date(snapshot.whatsappWeb.pairedAt).toLocaleTimeString()
                      : 'Not paired yet'}
                  </div>
                </div>
              </div>

              {snapshot.whatsappWeb?.disconnectReason && (
                <div className="p-3.5 rounded-lg border border-rose-500/40 bg-rose-950/30 text-rose-200 flex items-center gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <div>
                    <div className="font-bold">Reconnect Required — Outbound Sends Paused</div>
                    <div className="text-[11px] text-rose-300">
                      {snapshot.whatsappWeb.disconnectReason}
                    </div>
                  </div>
                </div>
              )}

              {/* Owner-Only QR Pairing Display & Controls */}
              {snapshot.isAuthenticatedOwner !== false ? (
                <div className="p-4 rounded-xl border border-cyan-500/30 bg-black flex flex-col md:flex-row items-center justify-between gap-5">
                  <div className="flex items-center gap-4">
                    {snapshot.whatsappWeb?.qrCodeDataUrl ? (
                      <div className="p-2.5 bg-white rounded-xl border-2 border-cyan-400 shrink-0">
                        <img
                          src={snapshot.whatsappWeb.qrCodeDataUrl}
                          alt="Owner WhatsApp Web Pairing QR Code"
                          className="w-40 h-40 object-contain"
                        />
                      </div>
                    ) : (
                      <div className="w-40 h-40 rounded-xl border border-white/15 bg-[#0b0b0e] flex flex-col items-center justify-center text-center p-3 shrink-0">
                        <QrCode className="w-10 h-10 text-cyan-400 mb-2" />
                        <span className="text-[11px] font-bold text-white">
                          {snapshot.whatsappWeb?.connectionStatus === 'connected'
                            ? 'Device Linked & Active'
                            : 'Click Generate QR to Pair'}
                        </span>
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/30 font-mono text-[10px] font-bold">
                        OWNER-ONLY PAIRING GUARD ACTIVE
                      </div>
                      <h4 className="text-sm font-bold text-white">
                        {snapshot.whatsappWeb?.connectionStatus === 'connected'
                          ? `Linked to ${snapshot.whatsappWeb.linkedPhoneDisplay}`
                          : 'Scan Pairing QR with Owner DSLink WhatsApp'}
                      </h4>
                      <p className="text-neutral-400 text-[11px] max-w-md">
                        This pairing QR is restricted strictly to the authenticated DSLink Owner (
                        <span className="font-mono text-neutral-200">{adminEmail}</span>). Once
                        scanned, session keys are encrypted with AES-256-GCM and automatically
                        restored whenever the dedicated worker restarts.
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <label className="text-neutral-400 text-[11px]">DSLink Number:</label>
                        <input
                          type="text"
                          value={waPairedPhoneInput}
                          onChange={(e) => setWaPairedPhoneInput(e.target.value)}
                          className="bg-[#0b0b0e] border border-white/20 rounded px-2.5 py-1 text-white font-mono text-xs w-40"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 w-full md:w-auto shrink-0">
                    <button
                      type="button"
                      onClick={handleGenerateOwnerPairingQr}
                      className="px-4 py-2 rounded-lg border border-cyan-400/50 bg-cyan-950/40 hover:bg-cyan-900/50 text-cyan-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      Generate Pairing QR
                    </button>
                    <button
                      type="button"
                      onClick={handleCompleteOwnerQrPairing}
                      className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      Scan &amp; Link DSLink Number
                    </button>
                    <button
                      type="button"
                      onClick={handleRestartWhatsAppWorker}
                      className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Restart Worker (Verify Restore)
                    </button>
                    <button
                      type="button"
                      onClick={handleUnlinkWhatsAppSession}
                      className="px-4 py-2 rounded-lg border border-rose-500/40 bg-rose-950/30 hover:bg-rose-900/40 text-rose-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <PowerOff className="w-3.5 h-3.5" />
                      Simulate Device Unlink
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-950/20 text-amber-200">
                  <div className="font-bold">Owner Authentication Required for QR Pairing</div>
                  <p className="text-[11px] mt-1">
                    The WhatsApp Web pairing QR code is only visible to the authenticated DSLink
                    Owner account.
                  </p>
                </div>
              )}
            </div>

            {/* Column 2: Redis Queue Metrics & Test Customer Inbound Simulator */}
            <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">Redis Message Queue Telemetry</h3>
                  <p className="text-[11px] text-neutral-400">
                    Deduplication · Retry Scheduling · Unknown-Send Reconciliation
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleFlushOutboundQueue}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-[11px] cursor-pointer"
                >
                  Flush Queue
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-lg bg-black border border-white/10">
                  <div className="text-neutral-400 text-[11px]">Outbound Queue Depth</div>
                  <div className="text-lg font-mono font-bold text-white mt-0.5 tabular-nums">
                    {snapshot.whatsappWeb?.redisStatus.outboundQueueDepth ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-black border border-white/10">
                  <div className="text-neutral-400 text-[11px]">Retry Scheduled</div>
                  <div className="text-lg font-mono font-bold text-amber-300 mt-0.5 tabular-nums">
                    {snapshot.whatsappWeb?.redisStatus.retryScheduledCount ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-black border border-white/10">
                  <div className="text-neutral-400 text-[11px]">Deduplicated Inbound</div>
                  <div className="text-lg font-mono font-bold text-cyan-300 mt-0.5 tabular-nums">
                    {snapshot.whatsappWeb?.redisStatus.deduplicatedInboundCount ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-black border border-white/10">
                  <div className="text-neutral-400 text-[11px]">Reconciled Timeouts</div>
                  <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5 tabular-nums">
                    {snapshot.whatsappWeb?.redisStatus.reconciledTimeoutSendsCount ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-black border border-white/10">
                  <div className="text-neutral-400 text-[11px]">Expired Stale Replies</div>
                  <div className="text-lg font-mono font-bold text-rose-300 mt-0.5 tabular-nums">
                    {snapshot.whatsappWeb?.redisStatus.expiredStaleRepliesCount ?? 0}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-black border border-white/10">
                  <div className="text-neutral-400 text-[11px]">Unresolved Failures</div>
                  <div className="text-lg font-mono font-bold text-rose-400 mt-0.5 tabular-nums">
                    {snapshot.whatsappWeb?.redisStatus.unresolvedFailuresCount ?? 0}
                  </div>
                </div>
              </div>

              {/* Test Inbound WhatsApp Customer Message */}
              <form
                onSubmit={(e) => handleSendTestWhatsAppInbound(e, false)}
                className="p-3.5 rounded-xl bg-black border border-white/10 space-y-2.5"
              >
                <div className="font-bold text-white text-xs">
                  Send Test Inbound WhatsApp Message
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={waTestSenderPhone}
                    onChange={(e) => setWaTestSenderPhone(e.target.value)}
                    placeholder="Customer Phone"
                    className="bg-[#0b0b0e] border border-white/20 rounded px-2.5 py-1.5 text-white font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={waTestCustomerName}
                    onChange={(e) => setWaTestCustomerName(e.target.value)}
                    placeholder="Customer Name"
                    className="bg-[#0b0b0e] border border-white/20 rounded px-2.5 py-1.5 text-white text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={waTestMessageText}
                  onChange={(e) => setWaTestMessageText(e.target.value)}
                  placeholder="WhatsApp message or DRF-XXXXXX..."
                  className="w-full bg-[#0b0b0e] border border-white/20 rounded px-2.5 py-1.5 text-white text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 py-1.5 px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                  >
                    Send Inbound Event
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleSendTestWhatsAppInbound(e as any, true)}
                    className="py-1.5 px-3 rounded-lg border border-white/20 hover:bg-white/10 text-neutral-200 font-semibold cursor-pointer"
                    title="Re-sends the exact same providerMessageId to verify Redis deduplication"
                  >
                    Test Duplicate ID
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Unresolved Send Failures & Expired Stale Replies */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Unresolved WhatsApp Send Failures &amp; Expired Stale Replies (
                {snapshot.whatsappUnresolvedFailures?.length ?? 0})
              </h3>
              <span className="text-[11px] text-neutral-400">
                Reconciles against transport delivery ledger before retrying to prevent duplicate sends
              </span>
            </div>
            <div className="space-y-2">
              {(snapshot.whatsappUnresolvedFailures || []).map((item) => (
                <div
                  key={item.stableMessageId}
                  className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-950/15 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-rose-300">
                        {item.stableMessageId}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-black font-mono text-[10px] text-rose-200">
                        {item.status.toUpperCase()}
                      </span>
                      <span className="font-mono text-neutral-300">
                        To: +{item.recipientPhone}
                      </span>
                      <span className="font-mono text-neutral-400">
                        Attempts: {item.attempts}/{item.maxAttempts}
                      </span>
                    </div>
                    <div className="text-neutral-200 text-xs line-clamp-2">{item.text}</div>
                    {item.lastError && (
                      <div className="text-rose-300 text-[11px] font-mono">{item.lastError}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRetryOutboundMessage(item.stableMessageId)}
                    className="px-3.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                  >
                    Reconcile &amp; Retry Send
                  </button>
                </div>
              ))}
              {(!snapshot.whatsappUnresolvedFailures ||
                snapshot.whatsappUnresolvedFailures.length === 0) && (
                <div className="text-neutral-400 py-5 text-center border border-white/10 rounded-xl bg-black">
                  Zero unresolved WhatsApp send failures or expired stale replies.
                </div>
              )}
            </div>
          </div>

          {/* Outbound Redis Queue Ledger */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Outbound Redis Message Queue &amp; Delivery Ledger (
              {snapshot.whatsappOutboundQueue?.length ?? 0})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/15 text-neutral-400 uppercase text-[11px]">
                    <th className="py-2 px-3">Stable Message ID</th>
                    <th className="py-2 px-3">Category / Agent</th>
                    <th className="py-2 px-3">Recipient</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3">Attempts / Receipt</th>
                    <th className="py-2 px-3">Message / Tracking Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {(snapshot.whatsappOutboundQueue || []).map((msg) => (
                    <tr key={msg.stableMessageId}>
                      <td className="py-2.5 px-3 font-mono text-white">{msg.stableMessageId}</td>
                      <td className="py-2.5 px-3 font-mono text-cyan-300">
                        {msg.category}
                        {msg.agentRole ? ` (${msg.agentRole})` : ''}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-neutral-300">
                        +{msg.recipientPhone}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            msg.status === 'sent' || msg.status === 'reconciled_sent'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                              : msg.status === 'queued' || msg.status === 'retry_scheduled'
                              ? 'bg-amber-950 text-amber-300 border border-amber-500/30'
                              : 'bg-rose-950 text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          {msg.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-400">
                        {msg.attempts}/{msg.maxAttempts}
                        {msg.transportReceiptId ? ` · ${msg.transportReceiptId}` : ''}
                      </td>
                      <td className="py-2.5 px-3 text-neutral-200 max-w-md">
                        <div className="line-clamp-2">{msg.text}</div>
                        {msg.trackingLink && (
                          <a
                            href={msg.trackingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="text-cyan-400 hover:underline font-mono text-[11px] inline-flex items-center gap-1 mt-0.5"
                          >
                            {msg.trackingLink}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {(!snapshot.whatsappOutboundQueue ||
                snapshot.whatsappOutboundQueue.length === 0) && (
                <div className="text-neutral-400 py-6 text-center">
                  No outbound WhatsApp messages queued yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: OVERVIEW, PROVIDERS & 7 ROLE-SCOPED AGENTS */}
      {activeSubTab === 'overview' && snapshot && (
        <div className="space-y-5">
          {/* Provider Setup Status */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Independent Provider Setup &amp; Non-Blocking Startup Status
                </h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Facebook Messenger, WhatsApp Cloud API, AiSensy, and Redis are optional and
                  checked independently. Missing credentials never block Preview, Vercel, checkout,
                  order creation, or the website AI agent.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-neutral-400 text-[11px] mr-1">WhatsApp Provider:</span>
                {(
                  [
                    { id: 'disabled', label: 'Disabled (Default)' },
                    { id: 'whatsapp_web', label: 'WhatsApp Web' },
                    { id: 'meta_cloud', label: 'Cloud API (Meta)' },
                    { id: 'aisensy', label: 'AiSensy' },
                  ] as const
                ).map((opt) => {
                  const isSelected =
                    snapshot.providers.whatsapp.provider === opt.id ||
                    (opt.id === 'whatsapp_web' &&
                      snapshot.providers.whatsapp.provider === 'whatsapp_web_worker');
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectWhatsAppProvider(opt.id)}
                      className={`px-2.5 py-1 rounded-md font-mono text-[10px] font-bold cursor-pointer ${
                        isSelected
                          ? 'bg-cyan-400 text-[#04131a]'
                          : 'bg-black text-neutral-300 border border-white/15 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-lg border border-white/10 bg-black space-y-1">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>FreeModel Claude (Website AI)</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                      snapshot.providers.freemodelClaude.configured
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                        : 'bg-cyan-950 text-cyan-300 border border-cyan-500/30'
                    }`}
                  >
                    {snapshot.providers.freemodelClaude.configured
                      ? 'KEY CONFIGURED'
                      : 'CATALOG AI FALLBACK READY'}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-neutral-400">
                  Base: {snapshot.providers.freemodelClaude.baseUrl} · Model:{' '}
                  {snapshot.providers.freemodelClaude.model}
                </div>
                <div className="text-[10px] text-neutral-400">
                  {snapshot.providers.freemodelClaude.lastCheckNote}
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-white/10 bg-black space-y-1">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>WhatsApp ({snapshot.providers.whatsapp.provider})</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                      snapshot.providers.whatsapp.provider === 'disabled'
                        ? 'bg-white/10 text-neutral-200'
                        : snapshot.providers.whatsapp.workerOnline === false
                        ? 'bg-rose-950 text-rose-300 border border-rose-500/30'
                        : snapshot.providers.whatsapp.configured
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-950 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {snapshot.providers.whatsapp.provider === 'disabled'
                      ? 'OPTIONAL · DISABLED'
                      : snapshot.providers.whatsapp.workerOnline === false
                      ? 'WORKER OFFLINE'
                      : snapshot.providers.whatsapp.configured
                      ? 'READY'
                      : 'SETUP PENDING'}
                  </span>
                </div>
                <div className="text-[11px] text-neutral-300">
                  {snapshot.providers.whatsapp.setupStatusLabel ||
                    'Optional — Website, Checkout & AI Agent operational'}
                </div>
                {snapshot.providers.whatsapp.missingEnvVars.length > 0 && (
                  <div className="text-[10px] font-mono text-amber-300">
                    Missing ({snapshot.providers.whatsapp.provider} only):{' '}
                    {snapshot.providers.whatsapp.missingEnvVars.join(', ')}
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-lg border border-white/10 bg-black space-y-1">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>Facebook Messenger (Optional)</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                      snapshot.providers.facebookMeta.configured
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                        : 'bg-white/10 text-neutral-300'
                    }`}
                  >
                    {snapshot.providers.facebookMeta.configured
                      ? 'CONNECTED'
                      : 'OPTIONAL · NOT CONFIGURED'}
                  </span>
                </div>
                <div className="text-[11px] text-neutral-400">
                  {snapshot.providers.facebookMeta.setupStatusLabel ||
                    'Independent of WhatsApp & Website Checkout'}
                </div>
                {snapshot.providers.facebookMeta.missingEnvVars.length > 0 && (
                  <div className="text-[10px] font-mono text-neutral-500">
                    Optional vars: {snapshot.providers.facebookMeta.missingEnvVars.join(', ')}
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-lg border border-white/10 bg-black space-y-1">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>Redis Session &amp; Queue (Optional)</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                      snapshot.providers.redisQueue?.configured
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                        : 'bg-white/10 text-neutral-300'
                    }`}
                  >
                    {snapshot.providers.redisQueue?.configured
                      ? 'REDIS PERSISTENCE ACTIVE'
                      : 'OPTIONAL · DISK FALLBACK'}
                  </span>
                </div>
                <div className="text-[11px] text-neutral-400">
                  {snapshot.providers.redisQueue?.setupStatusLabel ||
                    'Persists WhatsApp Web session across worker restarts when configured'}
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-white/10 bg-black space-y-1">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>Steadfast Courier</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                    {snapshot.providers.steadfastCourier.configured ? 'LIVE API' : 'ADAPTER ACTIVE'}
                  </span>
                </div>
                <div className="text-[11px] text-neutral-400">
                  Auto-book &amp; Pickup Request on Packed · Invoice Deduplication Active
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-white/10 bg-black space-y-1">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>Supabase Database</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                    {snapshot.providers.supabaseDatabase.configured ? 'CONNECTED' : 'LOCAL FALLBACK'}
                  </span>
                </div>
                <div className="text-[11px] text-neutral-400">
                  Catalog, Orders, Reservations &amp; Tickets
                </div>
              </div>
            </div>
          </div>

          {/* 24/7 Named AI Team & Configurable Specialist WhatsApp Handoff */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  24/7 Named AI Team &amp; Configurable Specialist WhatsApp Handoff
                </h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Nadia (AI Live Support) · Sami (AI Sales) · Rafi (AI Technical Expert) · Tania (AI
                  Supervisor) · Arif (AI Developer) · Farah (AI CEO) · AI Operations
                </p>
              </div>
              <form
                onSubmit={handleSaveSpecialistWhatsappNumber}
                className="flex flex-wrap items-center gap-2"
              >
                <span className="text-[11px] text-neutral-400">Specialist WhatsApp:</span>
                <input
                  type="text"
                  value={specialistWhatsappInput}
                  onChange={(e) => setSpecialistWhatsappInput(e.target.value)}
                  placeholder={
                    snapshot.teamSettings?.specialistWhatsappDisplay || '+880 1326-370218'
                  }
                  className="bg-black border border-white/20 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs w-44"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                >
                  Save Handoff Number
                </button>
              </form>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {(snapshot.namedTeam || []).map((member) => (
                <div
                  key={member.agentId}
                  className="p-4 rounded-xl border border-white/10 bg-black flex flex-col justify-between space-y-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white text-sm">
                        {member.displayName}, {member.roleTitleEn}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                          member.enabled
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-950 text-rose-300'
                        }`}
                      >
                        {member.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-[11px] text-cyan-400 font-semibold mt-0.5">
                      {member.roleTitleBn}
                    </div>
                    <p className="text-neutral-400 text-[11px] mt-1">{member.responsibilityEn}</p>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1">
                      Permissions ({member.permissions.length})
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {member.permissions.slice(0, 4).map((perm) => (
                        <span
                          key={perm}
                          className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] text-neutral-300"
                        >
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Specialist Handoffs & Escalated Support Tickets (Staff Takeover) */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  WhatsApp Specialist Handoffs &amp; Staff Takeover Queue (
                  {snapshot.specialistHandoffs?.length ?? 0})
                </h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Escalated tickets (`DS-1234` format) routed via Tania / Rafi · Taking over pauses
                  AI replies on that ticket while staff control is active.
                </p>
              </div>
              <div className="text-[11px] font-mono text-cyan-300">
                Active Website Chats (5m window): {snapshot.websiteChatsCount?.activeCount ?? 0} ·
                Auto-Archived to Recents: {snapshot.websiteChatsCount?.archivedCount ?? 0}
              </div>
            </div>

            <div className="space-y-3">
              {(snapshot.specialistHandoffs || []).map((tkt) => (
                <div
                  key={tkt.ticketId}
                  className="p-4 rounded-xl border border-white/10 bg-black space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-cyan-400">
                        {tkt.ticketId}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-[10px] text-neutral-200">
                        Queue: {tkt.assignedQueue || 'specialist_support'}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono text-[10px]">
                        Handoff: {(tkt.handoffStatus || 'ticket_created').toUpperCase()}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                          tkt.staffTakeoverActive || tkt.aiPaused
                            ? 'bg-amber-950 text-amber-300 border border-amber-500/40'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                        }`}
                      >
                        {tkt.staffTakeoverActive || tkt.aiPaused
                          ? 'STAFF TAKEOVER ACTIVE (AI PAUSED)'
                          : 'AI ACTIVE'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={tkt.whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] hover:bg-emerald-900/50"
                      >
                        wa.me Link ({tkt.specialistWhatsappDisplay || '+880 1326-370218'})
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleTicketStaffTakeover(
                            tkt.ticketId,
                            !(tkt.staffTakeoverActive || tkt.aiPaused),
                          )
                        }
                        className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                          tkt.staffTakeoverActive || tkt.aiPaused
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-amber-400 hover:bg-amber-300 text-black'
                        }`}
                      >
                        {tkt.staffTakeoverActive || tkt.aiPaused
                          ? 'Release Staff Takeover (Resume AI)'
                          : 'Staff Take Over (Pause AI)'}
                      </button>
                    </div>
                  </div>
                  <div className="text-neutral-200 text-xs">{tkt.issueSummary}</div>
                  {tkt.troubleshootingCompleted && tkt.troubleshootingCompleted.length > 0 && (
                    <div className="text-[11px] text-neutral-400">
                      <span className="text-neutral-500 font-semibold">
                        Troubleshooting Completed:
                      </span>{' '}
                      {tkt.troubleshootingCompleted.join(' · ')}
                    </div>
                  )}
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={ticketStaffReplyMap[tkt.ticketId] || ''}
                      onChange={(e) =>
                        setTicketStaffReplyMap((prev) => ({
                          ...prev,
                          [tkt.ticketId]: e.target.value,
                        }))
                      }
                      placeholder="Send written staff reply on this ticket (automatically activates Staff Takeover & pauses AI)..."
                      className="flex-1 bg-[#0b0b0e] border border-white/15 rounded-lg px-3 py-1.5 text-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleTicketStaffTakeover(
                          tkt.ticketId,
                          true,
                          ticketStaffReplyMap[tkt.ticketId] || '',
                        )
                      }
                      className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                    >
                      Send Written Staff Reply
                    </button>
                  </div>
                </div>
              ))}
              {(!snapshot.specialistHandoffs || snapshot.specialistHandoffs.length === 0) && (
                <div className="text-neutral-400 py-5 text-center border border-white/10 rounded-xl bg-black">
                  No specialist handoffs queued yet. Escalations from Nadia, Rafi, or Tania appear
                  here with their DS-1234 ticket ID.
                </div>
              )}
            </div>
          </div>

          {/* Persistent Background Worker, Farah (AI CEO) & Arif (AI Developer) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Background Worker & Queue Health */}
            <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  24/7 Background Worker &amp; Queue Health
                </h3>
                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-bold">
                  STOREFRONT-INDEPENDENT
                </span>
              </div>
              <p className="text-[11px] text-neutral-400">
                Runs AI jobs, messaging webhooks, follow-ups, and 5-minute website chat timeout
                processing even when the browser is closed or the storefront is offline.
              </p>
              <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                <div className="p-2.5 rounded bg-black border border-white/10">
                  <div className="text-[10px] text-neutral-400">Pending / Running</div>
                  <div className="text-white font-bold mt-0.5">
                    {snapshot.workerStatus?.pendingJobsCount ?? 0} /{' '}
                    {snapshot.workerStatus?.runningJobsCount ?? 0}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-black border border-white/10">
                  <div className="text-[10px] text-neutral-400">Completed / Failed</div>
                  <div className="text-emerald-400 font-bold mt-0.5">
                    {snapshot.workerStatus?.completedJobsCount ?? 0} /{' '}
                    <span className="text-rose-400">
                      {snapshot.workerStatus?.failedJobsCount ?? 0}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleRunBackgroundWorkerTick(false)}
                  className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                >
                  Run Worker Tick
                </button>
                <button
                  type="button"
                  onClick={() => handleRunBackgroundWorkerTick(true)}
                  className="px-3 py-1.5 rounded-lg border border-white/20 hover:bg-white/10 text-neutral-200 font-semibold cursor-pointer"
                >
                  Test With Storefront Offline
                </button>
              </div>
            </div>

            {/* Farah, AI CEO Daily Summary */}
            <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Farah, AI CEO — Daily Summary</h3>
                <button
                  type="button"
                  onClick={handleGenerateFarahDailySummary}
                  className="px-2.5 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                >
                  Compile Summary
                </button>
              </div>
              {snapshot.farahDailySummaries && snapshot.farahDailySummaries.length > 0 ? (
                <div className="p-3 rounded-lg bg-black border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px] text-cyan-300">
                    <span>{snapshot.farahDailySummaries[0].summaryId}</span>
                    <span>{snapshot.farahDailySummaries[0].dateLabel}</span>
                  </div>
                  <div className="text-neutral-200 text-[11px] leading-relaxed">
                    {snapshot.farahDailySummaries[0].summaryBn}
                  </div>
                </div>
              ) : (
                <div className="text-neutral-400 text-[11px]">
                  Click &ldquo;Compile Summary&rdquo; for Farah to coordinate all agents and generate
                  today&apos;s executive report.
                </div>
              )}
            </div>

            {/* Arif, AI Developer Error Monitor & Draft Fixes */}
            <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  Arif, AI Developer — Draft Fixes ({snapshot.arifDraftFixes?.length ?? 0})
                </h3>
                <button
                  type="button"
                  onClick={handleTriggerArifErrorDraftFix}
                  className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-bold cursor-pointer"
                >
                  Simulate Error &amp; Draft Fix
                </button>
              </div>
              <p className="text-[11px] text-neutral-400">
                Monitors application errors and prepares draft patches. Requires Owner Approval
                before any production change.
              </p>
              {snapshot.arifDraftFixes && snapshot.arifDraftFixes.length > 0 && (
                <div className="p-3 rounded-lg bg-black border border-white/10 space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-amber-300">{snapshot.arifDraftFixes[0].fixId}</span>
                    <span className="text-cyan-300">
                      {snapshot.arifDraftFixes[0].status.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-white font-mono text-[11px] truncate">
                    {snapshot.arifDraftFixes[0].routeOrModule}
                  </div>
                  <div className="text-neutral-400 text-[11px] line-clamp-2">
                    {snapshot.arifDraftFixes[0].proposedPatchSummary}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 7 Specialized Agents Matrix */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              7 Role-Scoped AI Agents &amp; Enforced Backend Tool Permissions
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {snapshot.agents.map((ag) => (
                <div
                  key={ag.role}
                  className="p-4 rounded-xl border border-white/10 bg-black flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">{ag.labelEn}</span>
                      <span className="text-[11px] text-cyan-400 font-semibold">{ag.labelBn}</span>
                    </div>
                    <p className="text-neutral-400 text-[11px] mt-1">{ag.responsibility}</p>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1">
                      Scoped Tools ({ag.allowedTools.length})
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {ag.allowedTools.map((tool) => (
                        <span
                          key={tool}
                          className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] text-neutral-300"
                        >
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Role Agent Simulator */}
          <form
            onSubmit={handleRunAgentChatTest}
            className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-white">
              Test Multilingual Role-Scoped AI Agent (Bangla Default · English · Urdu · Hindi)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-neutral-400 mb-1">Channel</label>
                <select
                  value={simChannel}
                  onChange={(e) => setSimChannel(e.target.value as any)}
                  className="w-full bg-black border border-white/20 rounded-lg px-3 py-2 text-white"
                >
                  <option value="website_chat">Website Chat</option>
                  <option value="facebook_messenger">Facebook Messenger</option>
                  <option value="facebook_comment">Facebook Public Comment (PII Scrubbed)</option>
                  <option value="whatsapp">WhatsApp Business</option>
                </select>
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Language</label>
                <select
                  value={simLanguage}
                  onChange={(e) => setSimLanguage(e.target.value as any)}
                  className="w-full bg-black border border-white/20 rounded-lg px-3 py-2 text-white"
                >
                  <option value="bn">Bangla (বাংলা — Default)</option>
                  <option value="en">English</option>
                  <option value="ur">Urdu (اردو)</option>
                  <option value="hi">Hindi (हिंदी)</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full py-2 px-4 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                >
                  Run Agent Turn
                </button>
              </div>
            </div>
            <div>
              <input
                type="text"
                value={simMessage}
                onChange={(e) => setSimMessage(e.target.value)}
                placeholder="Enter customer message..."
                className="w-full bg-black border border-white/20 rounded-lg px-3 py-2 text-white"
              />
            </div>
            {simOutput && (
              <pre className="p-3.5 rounded-lg bg-black border border-cyan-500/30 text-neutral-200 whitespace-pre-wrap font-sans text-xs">
                {simOutput}
              </pre>
            )}
          </form>
        </div>
      )}

      {/* TAB 2: OMNICHANNEL CONVERSATIONS & STAFF TAKEOVER */}
      {activeSubTab === 'conversations' && snapshot && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Omnichannel Conversations ({snapshot.conversations.length})
            </h3>
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {snapshot.conversations.map((conv) => (
                <div
                  key={conv.conversationId}
                  onClick={() => setSelectedConversationId(conv.conversationId)}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedConversationId === conv.conversationId
                      ? 'border-cyan-400 bg-cyan-950/20'
                      : 'border-white/10 bg-black hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-white">{conv.conversationId}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        conv.aiPaused
                          ? 'bg-amber-950 text-amber-300 border border-amber-500/40'
                          : 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                      }`}
                    >
                      {conv.aiPaused ? 'STAFF TAKEOVER' : 'AI ACTIVE'}
                    </span>
                  </div>
                  <div className="text-neutral-300 mt-1">
                    {conv.customerName} ·{' '}
                    <span className="font-mono text-neutral-400">{conv.channel}</span>
                  </div>
                  <div className="text-[11px] text-neutral-400 mt-0.5 flex items-center justify-between">
                    <span>Agent: {ROLE_LABELS[conv.activeAgentRole]}</span>
                    <span>Lang: {conv.preferredLanguage.toUpperCase()}</span>
                  </div>
                </div>
              ))}
              {snapshot.conversations.length === 0 && (
                <div className="text-neutral-400 py-6 text-center">
                  No conversations recorded yet. Use the agent simulator or storefront chat to start
                  one.
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            {activeConversation ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-white">
                        {activeConversation.conversationId}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-[11px] text-cyan-300">
                        {activeConversation.channel}
                      </span>
                      {activeConversation.linkedDraftRef && (
                        <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 font-mono text-[11px]">
                          Draft: {activeConversation.linkedDraftRef}
                        </span>
                      )}
                    </div>
                    <div className="text-neutral-400 mt-0.5">
                      Customer: {activeConversation.customerName} (
                      {activeConversation.customerPhone || 'No phone'}) · Ticket:{' '}
                      {activeConversation.linkedTicketId || 'None'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleAutomation(
                          activeConversation.conversationId,
                          !activeConversation.aiPaused,
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer ${
                        activeConversation.aiPaused
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-amber-500 hover:bg-amber-400 text-black'
                      }`}
                    >
                      {activeConversation.aiPaused ? (
                        <>
                          <PlayCircle className="w-4 h-4" />
                          Resume AI Automation
                        </>
                      ) : (
                        <>
                          <PauseCircle className="w-4 h-4" />
                          Pause AI &amp; Take Over
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[380px] overflow-y-auto p-3 rounded-lg bg-black border border-white/10">
                  {activeConversation.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-lg border ${
                        m.sender === 'customer'
                          ? 'border-white/15 bg-white/5'
                          : m.sender === 'staff'
                          ? 'border-amber-500/40 bg-amber-950/20'
                          : 'border-cyan-500/30 bg-cyan-950/15'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-neutral-400 mb-1">
                        <span className="font-bold uppercase text-white">
                          {m.sender === 'ai_agent'
                            ? `AI (${ROLE_LABELS[m.agentRole || 'customer_support']})`
                            : m.sender.toUpperCase()}
                        </span>
                        <span className="font-mono">
                          {new Date(m.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      {m.voiceTranscript && (
                        <div className="text-[11px] text-amber-300 font-mono mb-1">
                          [Voice Note Transcript]: {m.voiceTranscript}
                        </div>
                      )}
                      <div className="text-neutral-100 whitespace-pre-wrap">{m.text}</div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSendStaffReply} className="flex gap-2">
                  <input
                    type="text"
                    value={staffReplyInput}
                    onChange={(e) => setStaffReplyInput(e.target.value)}
                    placeholder="Write a manual staff reply (automatically pauses AI on this thread)..."
                    className="flex-1 bg-black border border-white/20 rounded-lg px-3 py-2 text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Staff Reply
                  </button>
                </form>
              </>
            ) : (
              <div className="text-neutral-400 py-12 text-center">
                Select a conversation on the left to inspect messages or take over from AI.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ORDERS & 9-STAGE PIPELINE */}
      {activeSubTab === 'orders' && snapshot && (
        <div className="space-y-5">
          {/* Quick Draft -> Confirmed Order Form */}
          <form
            onSubmit={handleCreateConfirmedPipelineOrder}
            className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-white">
              Create &amp; Confirm New Order (Atomic Stock Reservation + 9-Stage Lifecycle)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-neutral-400 mb-1">Variant</label>
                <select
                  value={newOrderProductId}
                  onChange={(e) => setNewOrderProductId(e.target.value)}
                  className="w-full bg-black border border-white/20 rounded-lg px-2.5 py-2 text-white"
                >
                  <option value="starlink-mini-bd-residential">
                    Starlink Mini BD (৳15,000)
                  </option>
                  <option value="starlink-mini-roam">Starlink Mini Intl (৳21,500)</option>
                  <option value="starlink-standard-4x-bd-residential">
                    Starlink Standard 4X BD (৳25,000)
                  </option>
                  <option value="starlink-standard-4x-roam">
                    Starlink Standard 4X Intl (৳41,500)
                  </option>
                  <option value="starlink-standard-4x-rental">
                    Starlink Rental Kit (Prepaid Only)
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={newOrderQty}
                  onChange={(e) => setNewOrderQty(Number(e.target.value) || 1)}
                  className="w-full bg-black border border-white/20 rounded-lg px-2.5 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Customer Name</label>
                <input
                  type="text"
                  value={newOrderCustomerName}
                  onChange={(e) => setNewOrderCustomerName(e.target.value)}
                  className="w-full bg-black border border-white/20 rounded-lg px-2.5 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Phone</label>
                <input
                  type="text"
                  value={newOrderPhone}
                  onChange={(e) => setNewOrderPhone(e.target.value)}
                  className="w-full bg-black border border-white/20 rounded-lg px-2.5 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Region</label>
                <select
                  value={newOrderRegion}
                  onChange={(e) => setNewOrderRegion(e.target.value as any)}
                  className="w-full bg-black border border-white/20 rounded-lg px-2.5 py-2 text-white"
                >
                  <option value="BD_DHAKA">Dhaka (BD)</option>
                  <option value="BD_OUTSIDE_DHAKA">Outside Dhaka (BD)</option>
                  <option value="INTERNATIONAL">International</option>
                </select>
              </div>
              <div>
                <label className="block text-neutral-400 mb-1">Payment Method</label>
                <select
                  value={newOrderPaymentMethod}
                  onChange={(e) => setNewOrderPaymentMethod(e.target.value as any)}
                  className="w-full bg-black border border-white/20 rounded-lg px-2.5 py-2 text-white"
                >
                  <option value="bangla_qr">Bangla QR (Prepaid)</option>
                  <option value="dslink_pay">DSLink Pay (Prepaid)</option>
                  <option value="cod">Bangladesh COD (Purchase Only)</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <input
                  type="text"
                  value={newOrderAddress}
                  onChange={(e) => setNewOrderAddress(e.target.value)}
                  placeholder="Full delivery address"
                  className="w-80 bg-black border border-white/20 rounded-lg px-3 py-2 text-white"
                />
                <label className="flex items-center gap-2 text-neutral-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newOrderIncludeInstall}
                    onChange={(e) => setNewOrderIncludeInstall(e.target.checked)}
                  />
                  Include Installation
                </label>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold cursor-pointer"
              >
                Create Draft &amp; Confirm Order
              </button>
            </div>
          </form>

          {/* Pipeline Orders List */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Active Pipeline Orders ({snapshot.orders.length})
            </h3>
            <div className="space-y-3">
              {snapshot.orders.map((ord) => {
                const nextStages = ALLOWED_ORDER_STAGE_TRANSITIONS[ord.stage] || [];
                return (
                  <div
                    key={ord.orderId}
                    className="p-4 rounded-xl border border-white/10 bg-black space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-sm text-cyan-400">
                          {ord.orderId}
                        </span>
                        <span className="px-2.5 py-0.5 rounded bg-cyan-950 text-cyan-200 border border-cyan-500/30 font-bold">
                          Stage: {ord.stage}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-neutral-200">
                          {ord.paymentMethod.toUpperCase()} ·{' '}
                          {ord.paymentVerified
                            ? 'VERIFIED'
                            : ord.codApproved
                            ? 'COD APPROVED'
                            : 'AWAITING PAYMENT'}
                        </span>
                        <span className="font-mono font-bold text-emerald-400 tabular-nums">
                          ৳{ord.totalAmountBdt.toLocaleString()}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-neutral-400">
                        Draft: {ord.draftRef || 'Direct'} · Resv: {ord.stockReservationId || 'N/A'}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-neutral-300">
                      <div>
                        <span className="text-neutral-500">Customer:</span> {ord.customerName} (
                        {ord.customerPhone})
                      </div>
                      <div>
                        <span className="text-neutral-500">Product:</span> {ord.productName} ×{' '}
                        {ord.quantity}
                      </div>
                      <div>
                        <span className="text-neutral-500">Address:</span> {ord.deliveryAddress}
                      </div>
                    </div>

                    {ord.consignmentId && (
                      <div className="p-2.5 rounded-lg bg-emerald-950/20 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div>
                          <span className="font-bold text-emerald-300">Courier Booked:</span>{' '}
                          Consignment <span className="font-mono">{ord.consignmentId}</span> ·
                          Pickup Ref <span className="font-mono">{ord.pickupReference}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          {ord.trackingLink && (
                            <a
                              href={ord.trackingLink}
                              target="_blank"
                              rel="noreferrer"
                              className="text-cyan-300 hover:underline flex items-center gap-1"
                            >
                              Track Consignment <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {ord.labelUrl && (
                            <a
                              href={ord.labelUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-300 hover:underline"
                            >
                              Print Label
                            </a>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Actions bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-neutral-400 mr-1">Allowed Next Stages:</span>
                        {nextStages.map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleTransitionStage(ord.orderId, st)}
                            className="px-2.5 py-1 rounded bg-white/10 hover:bg-cyan-400 hover:text-[#04131a] text-white font-semibold transition-colors cursor-pointer"
                          >
                            → {st}
                          </button>
                        ))}
                      </div>

                      {!ord.paymentVerified && !ord.codApproved && (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={trxInputMap[ord.orderId] || ''}
                            onChange={(e) =>
                              setTrxInputMap((prev) => ({
                                ...prev,
                                [ord.orderId]: e.target.value,
                              }))
                            }
                            placeholder="TrxID (e.g. BKA982341)"
                            className="bg-black border border-white/20 rounded px-2 py-1 text-white font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => handleSubmitTrxForReview(ord.orderId)}
                            className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold cursor-pointer"
                          >
                            Submit TrxID
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyPayment(ord.orderId)}
                            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                          >
                            Verify Payment
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {snapshot.orders.length === 0 && (
                <div className="text-neutral-400 py-8 text-center">
                  No pipeline orders yet. Use the form above or confirm a draft via WhatsApp/Website
                  checkout.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PAYMENT REVIEWS & OWNER APPROVALS */}
      {activeSubTab === 'payments-approvals' && snapshot && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Payment Reviews Queue */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Payment Proof &amp; TrxID Reviews ({snapshot.paymentReviews.length})
            </h3>
            <div className="space-y-3">
              {snapshot.paymentReviews.map((rev) => (
                <div
                  key={rev.reviewId}
                  className="p-3.5 rounded-xl border border-white/10 bg-black flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-white">{rev.reviewId}</span>
                      <span className="font-mono text-cyan-400">{rev.orderId}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          rev.status === 'verified'
                            ? 'bg-emerald-950 text-emerald-300'
                            : 'bg-amber-950 text-amber-300'
                        }`}
                      >
                        {rev.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-neutral-300 mt-1">
                      TrxID:{' '}
                      <span className="font-mono font-bold">
                        {rev.transactionId || 'Screenshot'}
                      </span>{' '}
                      · Amount:{' '}
                      <span className="font-mono text-emerald-400">
                        ৳{rev.submittedAmountBdt.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  {rev.status === 'pending_review' && (
                    <button
                      type="button"
                      onClick={() => handleVerifyPayment(rev.orderId, rev.reviewId)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                    >
                      Verify &amp; Advance Order
                    </button>
                  )}
                </div>
              ))}
              {snapshot.paymentReviews.length === 0 && (
                <div className="text-neutral-400 py-6 text-center">
                  No payment reviews queued. Submitting a TrxID or screenshot opens a review item
                  here.
                </div>
              )}
            </div>
          </div>

          {/* Owner Approvals Queue */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Owner Approvals (Refunds, Manual Payment Overrides &amp; Price Exceptions)
            </h3>
            <form
              onSubmit={handleCreateOwnerApproval}
              className="p-3.5 rounded-lg bg-black border border-white/10 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={approvalType}
                  onChange={(e) => setApprovalType(e.target.value as any)}
                  className="bg-[#0b0b0e] border border-white/20 rounded px-2.5 py-1.5 text-white"
                >
                  <option value="refund">Refund Request</option>
                  <option value="manual_payment_override">Manual Payment Override</option>
                  <option value="price_exception">Price Exception</option>
                </select>
                <input
                  type="text"
                  value={approvalOrderId}
                  onChange={(e) => setApprovalOrderId(e.target.value)}
                  placeholder="Order ID (e.g. DSL-ORD-...)"
                  className="bg-[#0b0b0e] border border-white/20 rounded px-2.5 py-1.5 text-white font-mono"
                />
                <input
                  type="number"
                  value={approvalAmountBdt}
                  onChange={(e) => setApprovalAmountBdt(e.target.value)}
                  placeholder="Amount BDT"
                  className="bg-[#0b0b0e] border border-white/20 rounded px-2.5 py-1.5 text-white font-mono"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={approvalReason}
                  onChange={(e) => setApprovalReason(e.target.value)}
                  placeholder="Reason for Owner Approval"
                  className="flex-1 bg-[#0b0b0e] border border-white/20 rounded px-2.5 py-1.5 text-white"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-black font-bold cursor-pointer"
                >
                  Request Approval
                </button>
              </div>
            </form>

            <div className="space-y-2.5">
              {snapshot.ownerApprovals.map((apr) => (
                <div
                  key={apr.approvalId}
                  className="p-3.5 rounded-xl border border-white/10 bg-black flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-amber-300">{apr.approvalId}</span>
                      <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-[10px] text-white">
                        {apr.type.toUpperCase()}
                      </span>
                      <span className="font-mono text-cyan-400">{apr.orderId}</span>
                      <span className="font-mono font-bold text-white">
                        ৳{apr.amountBdt.toLocaleString()}
                      </span>
                    </div>
                    <div className="text-neutral-400 mt-1">{apr.reason}</div>
                  </div>
                  {apr.status === 'pending_owner' ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleResolveOwnerApproval(apr.approvalId, 'approved')}
                        className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                      >
                        Owner Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveOwnerApproval(apr.approvalId, 'rejected')}
                        className="px-3 py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white font-bold cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`px-2.5 py-1 rounded font-bold text-[11px] ${
                        apr.status === 'approved'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-950 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {apr.status.toUpperCase()} by {apr.resolvedByOwner}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: STOCK RESERVATIONS & COURIER PICKUP */}
      {activeSubTab === 'inventory-courier' && snapshot && (
        <div className="space-y-5">
          {/* Stock Ledger */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Atomic Inventory Ledger &amp; Reservations
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/15 text-neutral-400 uppercase text-[11px]">
                    <th className="py-2 px-3">SKU</th>
                    <th className="py-2 px-3">Product Name</th>
                    <th className="py-2 px-3 text-right">Unit Price (BDT)</th>
                    <th className="py-2 px-3 text-right">Available</th>
                    <th className="py-2 px-3 text-right">Reserved</th>
                    <th className="py-2 px-3 text-right">Sold / Dispatched</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 font-mono">
                  {snapshot.inventory.map((item) => (
                    <tr key={item.productId}>
                      <td className="py-2.5 px-3 text-cyan-400 font-bold">{item.sku}</td>
                      <td className="py-2.5 px-3 font-sans text-white">{item.productName}</td>
                      <td className="py-2.5 px-3 text-right text-white tabular-nums">
                        ৳{item.unitPriceBdt.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right text-emerald-400 font-bold tabular-nums">
                        {item.availableStock}
                      </td>
                      <td className="py-2.5 px-3 text-right text-amber-300 tabular-nums">
                        {item.reservedStock}
                      </td>
                      <td className="py-2.5 px-3 text-right text-neutral-300 tabular-nums">
                        {item.soldStock}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Courier Consignments & Pickup Exception Tasks */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">
                Courier Consignments &amp; Auto-Pickup Requests ({snapshot.consignments.length})
              </h3>
              <div className="space-y-2.5">
                {snapshot.consignments.map((con) => (
                  <div
                    key={con.consignmentId}
                    className="p-3.5 rounded-xl border border-white/10 bg-black space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-emerald-400">
                        {con.consignmentId}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono text-[10px]">
                        {con.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-neutral-300">
                      Order: <span className="font-mono text-white">{con.orderId}</span> · Pickup
                      Ref: <span className="font-mono text-cyan-300">{con.pickupReference}</span> ·
                      COD:{' '}
                      <span className="font-mono">
                        ৳{con.codCollectionAmountBdt.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] pt-1">
                      <a
                        href={con.trackingLink}
                        target="_blank"
                        rel="noreferrer"
                        className="text-cyan-400 hover:underline flex items-center gap-1"
                      >
                        Tracking Link <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={con.labelUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-400 hover:underline"
                      >
                        Label PDF/Print
                      </a>
                    </div>
                  </div>
                ))}
                {snapshot.consignments.length === 0 && (
                  <div className="text-neutral-400 py-6 text-center">
                    Mark an order as &ldquo;Packed&rdquo; to automatically book the courier
                    consignment and request pickup.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">
                Staff Pickup Exception Tasks ({snapshot.courierTasks.length})
              </h3>
              <div className="space-y-2.5">
                {snapshot.courierTasks.map((task) => (
                  <div
                    key={task.taskId}
                    className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-950/15 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-rose-300">{task.taskId}</span>
                        <span className="font-mono text-white">{task.orderId}</span>
                        <span className="px-2 py-0.5 rounded bg-black text-[10px] font-mono text-neutral-300">
                          {task.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-rose-200 text-[11px] mt-1">{task.providerError}</div>
                    </div>
                    {task.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => handleRetryCourierPickup(task.orderId)}
                        className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer"
                      >
                        Reconcile &amp; Retry Pickup
                      </button>
                    )}
                  </div>
                ))}
                {snapshot.courierTasks.length === 0 && (
                  <div className="text-neutral-400 py-6 text-center">
                    Zero open pickup exceptions. Any courier rejection or timeout automatically
                    creates a staff task here.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: AUDIT LOG */}
      {activeSubTab === 'audit-log' && snapshot && (
        <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
          <h3 className="text-sm font-bold text-white">
            Immutable AI Agent &amp; Staff Action Log ({snapshot.auditLogs.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-neutral-400 uppercase text-[11px]">
                  <th className="py-2 px-3">Timestamp</th>
                  <th className="py-2 px-3">Actor / Agent</th>
                  <th className="py-2 px-3">Action / Tool</th>
                  <th className="py-2 px-3">Reference</th>
                  <th className="py-2 px-3">Result</th>
                  <th className="py-2 px-3">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {snapshot.auditLogs.map((log) => (
                  <tr key={log.auditId}>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-400">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-white">
                      {log.actorName}
                      {log.agentRole ? ` (${log.agentRole})` : ''}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-cyan-300">
                      {log.toolName || log.actorType}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-emerald-300">{log.referenceId}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                          log.result === 'success'
                            ? 'bg-emerald-950 text-emerald-300'
                            : log.result === 'blocked_by_guardrail' ||
                              log.result === 'awaiting_owner_approval'
                            ? 'bg-amber-950 text-amber-300'
                            : 'bg-rose-950 text-rose-300'
                        }`}
                      >
                        {log.result.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-neutral-300">{log.actionSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
