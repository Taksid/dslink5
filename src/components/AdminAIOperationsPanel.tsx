import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  ExternalLink,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  Plus,
  PowerOff,
  QrCode,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { AdminAiIntelligenceTabs } from './AdminAiIntelligenceTabs';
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
  type WhatsAppAccountChatThread,
  type WhatsAppInboundQueueItem,
  type WhatsAppLinkedAccountSummary,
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
    | 'ai-analytics'
    | 'crm-leads'
    | 'ai-learning'
  >('overview');

  // Named AI Team & Specialist WhatsApp Config state
  const [specialistWhatsappInput, setSpecialistWhatsappInput] = useState('+880 1326-370218');
  const [ticketStaffReplyMap, setTicketStaffReplyMap] = useState<Record<string, string>>({});

  // Direct Multi-Account WhatsApp Web Login state
  const [showConnectWaPanel, setShowConnectWaPanel] = useState(false);
  const [newWaAccountName, setNewWaAccountName] = useState('');
  const [activeQrAccountId, setActiveQrAccountId] = useState<string | null>(null);
  const [waActionBusyId, setWaActionBusyId] = useState<string | null>(null);
  const [managedWaAccountId, setManagedWaAccountId] = useState<string | null>(null);
  const [managedWaChats, setManagedWaChats] = useState<WhatsAppAccountChatThread[]>([]);
  const [managedWaChatsLoading, setManagedWaChatsLoading] = useState(false);
  const [selectedWaChatPhone, setSelectedWaChatPhone] = useState('');
  const [waComposePhone, setWaComposePhone] = useState('');
  const [waComposeText, setWaComposeText] = useState('');
  const [waRenameInput, setWaRenameInput] = useState('');
  const [waSendingMsg, setWaSendingMsg] = useState(false);

  // Real Facebook OAuth 2.0 & Live Meta Graph API Page connection state
  const [fbAppIdInput, setFbAppIdInput] = useState('');
  const [fbAppSecretInput, setFbAppSecretInput] = useState('');
  const [fbWebhookTokenInput, setFbWebhookTokenInput] = useState('dslink_fb_verify_token');
  const [fbPageAccessTokenInput, setFbPageAccessTokenInput] = useState('');
  const [fbPageIdInput, setFbPageIdInput] = useState('');
  const [fbBusy, setFbBusy] = useState(false);
  const [fbDirectTestPsidInput, setFbDirectTestPsidInput] = useState('');
  const [fbDirectTestTextInput, setFbDirectTestTextInput] = useState(
    'DSLink Support live Facebook Messenger connectivity verification message.',
  );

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

  // Auto-poll while waiting for QR scan authentication on any WhatsApp account
  const hasPendingWhatsAppQr = Boolean(
    snapshot?.whatsappWeb?.accounts?.some((a) => a.connectionStatus === 'Pending'),
  );

  useEffect(() => {
    if (activeSubTab !== 'whatsapp-connection' || !hasPendingWhatsAppQr) {
      return;
    }
    const timer = window.setInterval(() => {
      fetchDashboard(false);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [activeSubTab, hasPendingWhatsAppQr, fetchDashboard]);

  // Automatically close QR panel when the active QR account finishes authenticating
  useEffect(() => {
    if (!activeQrAccountId || !snapshot?.whatsappWeb?.accounts) return;
    const acc = snapshot.whatsappWeb.accounts.find((a) => a.accountId === activeQrAccountId);
    if (acc && acc.connectionStatus === 'Connected') {
      setStatusMessage(
        `WhatsApp account "${acc.accountName}" (${acc.whatsappNumberDisplay || acc.whatsappNumber || 'Connected'}) is now live and connected.`,
      );
      setActiveQrAccountId(null);
      setShowConnectWaPanel(false);
    }
  }, [activeQrAccountId, snapshot?.whatsappWeb?.accounts]);

  // Listen for Meta Facebook OAuth 2.0 popup postMessage callbacks
  useEffect(() => {
    const handleOAuthMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') {
        return;
      }
      if (data.provider === 'facebook') {
        if (data.type === 'OAUTH_AUTH_SUCCESS') {
          setStatusMessage(
            `Connected Facebook Page "${data.pageName || 'Facebook Page'}" (ID: ${
              data.pageId || 'verified'
            }) via live Meta OAuth 2.0.`,
          );
          setErrorMessage(null);
          fetchDashboard(false);
        } else if (data.type === 'OAUTH_AUTH_ERROR') {
          setErrorMessage(
            data.message || 'Facebook OAuth login failed. Check your Meta App ID & Secret.',
          );
          fetchDashboard(false);
        }
      }
    };
    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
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

  const loadAccountChats = useCallback(
    async (accountId: string) => {
      setManagedWaChatsLoading(true);
      try {
        const res = await fetch(
          `/api/ai-ops/whatsapp-web/accounts/${encodeURIComponent(accountId)}/chats`,
          {
            headers: {
              ...adminHeaders(),
              'x-admin-email': adminEmail,
            },
          },
        );
        const data = await res.json();
        if (res.ok && data.success) {
          const chats: WhatsAppAccountChatThread[] = data.chats || [];
          setManagedWaChats(chats);
          if (!selectedWaChatPhone && chats.length > 0) {
            setSelectedWaChatPhone(chats[0].customerPhone);
            setWaComposePhone(chats[0].customerPhone);
          }
        }
      } catch {
        // ignore transient chat poll error
      } finally {
        setManagedWaChatsLoading(false);
      }
    },
    [adminEmail, adminHeaders, selectedWaChatPhone],
  );

  const handleConnectNewWhatsApp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    setShowConnectWaPanel(true);
    setWaActionBusyId('new');
    try {
      const res = await fetch('/api/ai-ops/whatsapp-web/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          accountName: newWaAccountName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.account?.accountId) {
        setActiveQrAccountId(data.account.accountId);
      }
      if (!res.ok || !data.success) {
        throw new Error(
          data.error ||
            data.limitationNote ||
            'Could not generate a live WhatsApp Web QR code from WhatsApp servers.',
        );
      }
      setNewWaAccountName('');
      setStatusMessage(
        'Genuine WhatsApp QR code ready. Open WhatsApp on your phone -> Linked Devices -> Link a Device and scan it.',
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'WhatsApp Web QR connection failed.');
      await fetchDashboard(false);
    } finally {
      setWaActionBusyId(null);
    }
  };

  const handleRefreshAccountQr = async (accountId: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    setShowConnectWaPanel(true);
    setActiveQrAccountId(accountId);
    setWaActionBusyId(accountId);
    try {
      const res = await fetch(
        `/api/ai-ops/whatsapp-web/accounts/${encodeURIComponent(accountId)}/qr`,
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
        throw new Error(data.error || 'Could not refresh WhatsApp QR code.');
      }
      setStatusMessage('Fresh WhatsApp QR code generated. Scan with your phone to authenticate.');
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to refresh WhatsApp QR code.');
      await fetchDashboard(false);
    } finally {
      setWaActionBusyId(null);
    }
  };

  const handleReconnectWhatsAppAccount = async (accountId: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    setWaActionBusyId(accountId);
    try {
      const res = await fetch(
        `/api/ai-ops/whatsapp-web/accounts/${encodeURIComponent(accountId)}/reconnect`,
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
      if (data.requiresQrScan) {
        setShowConnectWaPanel(true);
        setActiveQrAccountId(accountId);
      }
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to reconnect WhatsApp account.');
      }
      setStatusMessage(
        data.requiresQrScan
          ? 'Session expired or requires pairing. Scan the new QR code on your phone to reconnect.'
          : `Reconnected WhatsApp account "${data.account?.accountName || accountId}".`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error reconnecting WhatsApp account.');
      await fetchDashboard(false);
    } finally {
      setWaActionBusyId(null);
    }
  };

  const handleDisconnectWhatsAppAccount = async (accountId: string, remove = false) => {
    setStatusMessage(null);
    setErrorMessage(null);
    setWaActionBusyId(accountId);
    try {
      const res = await fetch(
        `/api/ai-ops/whatsapp-web/accounts/${encodeURIComponent(accountId)}/disconnect`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
            'x-admin-email': adminEmail,
          },
          body: JSON.stringify({ remove }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to disconnect WhatsApp account.');
      }
      if (activeQrAccountId === accountId) {
        setActiveQrAccountId(null);
      }
      if (remove && managedWaAccountId === accountId) {
        setManagedWaAccountId(null);
        setManagedWaChats([]);
      }
      setStatusMessage(
        remove
          ? 'WhatsApp account disconnected and removed.'
          : 'WhatsApp account disconnected cleanly.',
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error disconnecting WhatsApp account.');
    } finally {
      setWaActionBusyId(null);
    }
  };

  const handleOpenManageAccount = async (account: WhatsAppLinkedAccountSummary) => {
    if (managedWaAccountId === account.accountId) {
      setManagedWaAccountId(null);
      return;
    }
    setManagedWaAccountId(account.accountId);
    setWaRenameInput(account.accountName);
    setSelectedWaChatPhone('');
    setWaComposePhone('');
    setWaComposeText('');
    await loadAccountChats(account.accountId);
  };

  const handleSaveAccountSettings = async (
    accountId: string,
    updates: { accountName?: string; aiAutoReplyEnabled?: boolean },
  ) => {
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/ai-ops/whatsapp-web/accounts/${encodeURIComponent(accountId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
            'x-admin-email': adminEmail,
          },
          body: JSON.stringify(updates),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not update WhatsApp account settings.');
      }
      setStatusMessage('WhatsApp account settings updated.');
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error saving account settings.');
    }
  };

  const handleSendAccountMessage = async (e: React.FormEvent, accountId: string) => {
    e.preventDefault();
    if (!waComposePhone.trim() || !waComposeText.trim()) {
      setErrorMessage('Enter both a WhatsApp recipient phone number and a message.');
      return;
    }
    setStatusMessage(null);
    setErrorMessage(null);
    setWaSendingMsg(true);
    try {
      const res = await fetch(
        `/api/ai-ops/whatsapp-web/accounts/${encodeURIComponent(accountId)}/send`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...adminHeaders(),
            'x-admin-email': adminEmail,
          },
          body: JSON.stringify({
            recipientPhone: waComposePhone.trim(),
            text: waComposeText.trim(),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to send WhatsApp message.');
      }
      setWaComposeText('');
      if (Array.isArray(data.chats)) {
        setManagedWaChats(data.chats);
      }
      setStatusMessage(`Message sent via WhatsApp (ID: ${data.messageId || 'delivered'}).`);
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error sending WhatsApp message.');
    } finally {
      setWaSendingMsg(false);
    }
  };

  const handleSaveFacebookOAuthConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    setFbBusy(true);
    try {
      const res = await fetch('/api/ai-ops/facebook/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          appId: fbAppIdInput.trim(),
          appSecret: fbAppSecretInput.trim() || undefined,
          webhookVerifyToken: fbWebhookTokenInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not save Meta OAuth App configuration.');
      }
      setFbAppSecretInput('');
      setStatusMessage(
        'Saved Meta App ID & OAuth configuration on the server. You can now launch Facebook Login.',
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error saving Meta OAuth configuration.');
    } finally {
      setFbBusy(false);
    }
  };

  const handleStartFacebookOAuthPopup = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    setFbBusy(true);
    try {
      const qs = new URLSearchParams({
        origin: window.location.origin,
      });
      if (fbAppIdInput.trim()) {
        qs.set('appId', fbAppIdInput.trim());
      }
      const res = await fetch(`/api/ai-ops/facebook/oauth/url?${qs.toString()}`, {
        headers: {
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.url) {
        throw new Error(
          data.error ||
            'Could not construct Facebook OAuth URL. Save your Meta App ID first or connect with a Page Access Token below.',
        );
      }
      const popup = window.open(
        data.url,
        'dslink_facebook_oauth',
        'width=620,height=720,menubar=no,toolbar=no,location=yes,status=yes',
      );
      if (!popup) {
        throw new Error(
          'Popup window was blocked by the browser. Please allow popups for this site and try again.',
        );
      }
      setStatusMessage(
        'Opened official Meta Facebook Login in popup window. Complete authorization in the popup to link your Facebook Page.',
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error starting Facebook OAuth login.');
    } finally {
      setFbBusy(false);
    }
  };

  const handleConnectFacebookPageToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbPageAccessTokenInput.trim()) {
      setErrorMessage('Paste your Meta Facebook Page Access Token to verify with Graph API.');
      return;
    }
    setStatusMessage(null);
    setErrorMessage(null);
    setFbBusy(true);
    try {
      const res = await fetch('/api/ai-ops/facebook/connect-page', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          pageAccessToken: fbPageAccessTokenInput.trim(),
          pageId: fbPageIdInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.error ||
            'Meta Graph API rejected the Page Access Token. Connection was not marked active.',
        );
      }
      setFbPageAccessTokenInput('');
      setStatusMessage(
        `Verified live with Meta Graph API & connected Facebook Page "${data.page.pageName}" (ID: ${data.page.pageId}).`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Live Meta Graph API verification failed.');
      await fetchDashboard(false);
    } finally {
      setFbBusy(false);
    }
  };

  const handleDisconnectFacebookPage = async (pageId?: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    setFbBusy(true);
    try {
      const res = await fetch('/api/ai-ops/facebook/disconnect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({ pageId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not disconnect Facebook Page.');
      }
      setStatusMessage('Disconnected Facebook Page from DSLink Messenger integration.');
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error disconnecting Facebook Page.');
    } finally {
      setFbBusy(false);
    }
  };

  const handleSelectFacebookPage = async (pageId: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    setFbBusy(true);
    try {
      const res = await fetch('/api/ai-ops/facebook/select-page', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({ pageId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not connect Messenger to selected Facebook Page.');
      }
      setStatusMessage(`Connected Messenger to selected Facebook Page (ID: ${pageId}).`);
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error selecting Facebook Page.');
      await fetchDashboard(false);
    } finally {
      setFbBusy(false);
    }
  };

  const handleSyncFacebookConnection = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    setFbBusy(true);
    try {
      const res = await fetch('/api/ai-ops/facebook/sync', {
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
        throw new Error(
          data.error || 'Facebook Page synchronization failed against Meta Graph API.',
        );
      }
      setStatusMessage(
        `Synchronized Facebook Page "${data.page?.pageName}" (ID: ${data.page?.pageId}) via live Meta Graph API at ${new Date(
          data.syncedAt,
        ).toLocaleTimeString()}.`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error synchronizing Facebook Page.');
      await fetchDashboard(false);
    } finally {
      setFbBusy(false);
    }
  };

  const handleSendLiveFacebookTestMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbDirectTestPsidInput.trim()) {
      setErrorMessage('Enter a recipient Page-Scoped User ID (PSID) to test live Messenger delivery.');
      return;
    }
    setStatusMessage(null);
    setErrorMessage(null);
    setFbBusy(true);
    try {
      const res = await fetch('/api/ai-ops/facebook/test-send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
          'x-admin-email': adminEmail,
        },
        body: JSON.stringify({
          recipientPsid: fbDirectTestPsidInput.trim(),
          text: fbDirectTestTextInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Facebook Messenger live send test failed.');
      }
      setStatusMessage(
        `Live Facebook Messenger message delivered via Meta Graph API (Message ID: ${data.messageId}).`,
      );
      await fetchDashboard(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Facebook Messenger send test error.');
      await fetchDashboard(false);
    } finally {
      setFbBusy(false);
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
      <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">
              Owner AI Operations Control Center (devsparksoft.com.bd)
            </h2>
          </div>
          <p className="text-slate-400 mt-1">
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
            className="px-3.5 py-2 rounded-lg border border-slate-700 hover:bg-white/10 text-slate-200 font-semibold cursor-pointer"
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
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4">
            <div className="text-slate-400">Confirmed Orders Today</div>
            <div className="text-xl font-mono font-bold text-white mt-1 tabular-nums">
              {snapshot.dailyTotals.confirmedOrdersCount}
            </div>
            <div className="text-[11px] font-mono text-cyan-400 mt-0.5 tabular-nums">
              ৳{snapshot.dailyTotals.confirmedOrdersRevenueBdt.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4">
            <div className="text-slate-400">Verified Payments</div>
            <div className="text-xl font-mono font-bold text-emerald-400 mt-1 tabular-nums">
              {snapshot.dailyTotals.verifiedPaymentsCount}
            </div>
            <div className="text-[11px] font-mono text-emerald-300 mt-0.5 tabular-nums">
              ৳{snapshot.dailyTotals.verifiedPaymentsTotalBdt.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4">
            <div className="text-slate-400">Pending Payment Reviews</div>
            <div className="text-xl font-mono font-bold text-amber-300 mt-1 tabular-nums">
              {snapshot.dailyTotals.pendingPaymentReviewsCount}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Screenshot / TrxID Queue</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4">
            <div className="text-slate-400">Pickups &amp; Deliveries</div>
            <div className="text-xl font-mono font-bold text-white mt-1 tabular-nums">
              {snapshot.dailyTotals.pickupsRequestedCount} / {snapshot.dailyTotals.deliveredCount}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Requested / Delivered</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4">
            <div className="text-slate-400">Pickup Exceptions</div>
            <div className="text-xl font-mono font-bold text-rose-400 mt-1 tabular-nums">
              {snapshot.dailyTotals.unresolvedExceptionsCount}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Staff tasks open</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4">
            <div className="text-slate-400">Pending Owner Approvals</div>
            <div className="text-xl font-mono font-bold text-amber-400 mt-1 tabular-nums">
              {snapshot.dailyTotals.pendingOwnerApprovalsCount}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">Refunds / Overrides</div>
          </div>
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {(
          [
            { id: 'overview', label: '1. Providers & 7 Role Agents' },
            { id: 'whatsapp-connection', label: '2. WhatsApp & Facebook Live Connection' },
            { id: 'conversations', label: '3. Omnichannel & Staff Takeover' },
            { id: 'orders', label: '4. Orders & 9-Stage Pipeline' },
            { id: 'payments-approvals', label: '5. Payment Reviews & Owner Approvals' },
            { id: 'inventory-courier', label: '6. Stock Reservations & Courier Pickup' },
            { id: 'audit-log', label: '7. AI & Staff Audit Log' },
            { id: 'ai-analytics', label: '8. AI Support Metrics' },
            { id: 'crm-leads', label: '9. CRM Leads' },
            { id: 'ai-learning', label: '10. AI Learning & Gaps' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSubTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg font-bold transition-colors cursor-pointer ${
              activeSubTab === tab.id
                ? 'bg-white text-black'
                : 'bg-[#0b0f17] text-slate-300 border border-slate-800 hover:bg-white/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 2: WHATSAPP & FACEBOOK REAL CONNECTIVITY DASHBOARD */}
      {activeSubTab === 'whatsapp-connection' && snapshot && (
        <div className="space-y-5">
          {/* ==========================================================================
              DIRECT WHATSAPP LOGIN & MULTI-ACCOUNT MANAGER (NO API CREDENTIALS REQUIRED)
             ========================================================================== */}
          <div className="rounded-xl border border-emerald-500/30 bg-[#0b0f17] p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/70 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-emerald-400" />
                  <h3 className="text-base font-bold text-white">WhatsApp Accounts</h3>
                  <span className="px-2 py-0.5 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-bold">
                    {snapshot.whatsappWeb?.connectedAccountsCount ?? 0} CONNECTED
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Direct WhatsApp Web linked-device login — scan a QR code from your phone. No API
                  tokens, Meta App ID, or webhook setup required.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowConnectWaPanel(true);
                    setActiveQrAccountId(null);
                    setErrorMessage(null);
                  }}
                  disabled={waActionBusyId === 'new'}
                  className="px-4 py-2 rounded-lg bg-[#25D366] hover:bg-[#20bd5a] text-[#04131a] font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  Connect WhatsApp
                </button>
              </div>
            </div>

            {/* Honest technical limitation notice when running on ephemeral serverless */}
            {snapshot.whatsappWeb?.environmentLimitationNote && (
              <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-950/25 text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <div className="font-bold text-amber-300">Runtime Limitation Notice</div>
                  {snapshot.whatsappWeb.environmentLimitationNote}
                </div>
              </div>
            )}

            {/* Direct QR Login Panel (Shown when clicking + Connect WhatsApp or while scanning) */}
            {(() => {
              const waAccounts = snapshot.whatsappWeb?.accounts || [];
              const pendingQrAccount =
                waAccounts.find((a) => a.accountId === activeQrAccountId) ||
                waAccounts.find((a) => a.connectionStatus === 'Pending');
              const isQrPanelVisible = showConnectWaPanel || Boolean(pendingQrAccount);

              if (!isQrPanelVisible) return null;

              return (
                <div className="p-5 rounded-xl border border-cyan-500/30 bg-[#04070c] space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-cyan-400" />
                      <h4 className="text-sm font-bold text-white">
                        {pendingQrAccount
                          ? `Scan QR Code — ${pendingQrAccount.accountName}`
                          : 'Connect a New WhatsApp Account'}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowConnectWaPanel(false);
                        setActiveQrAccountId(null);
                      }}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                      title="Close QR Panel"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {snapshot.isAuthenticatedOwner === false ? (
                    <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-950/20 text-amber-200 text-xs">
                      Owner sign-in is required to link or scan a WhatsApp QR code.
                    </div>
                  ) : !pendingQrAccount || !pendingQrAccount.qrCodeDataUrl ? (
                    <form
                      onSubmit={handleConnectNewWhatsApp}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                    >
                      <input
                        type="text"
                        value={newWaAccountName}
                        onChange={(e) => setNewWaAccountName(e.target.value)}
                        placeholder="Account Name (optional, e.g. DSLink Support or Sales)"
                        className="flex-1 bg-[#0b0f17] border border-slate-700 rounded-lg px-3 py-2 text-white text-xs"
                      />
                      <button
                        type="submit"
                        disabled={waActionBusyId === 'new'}
                        className="px-4 py-2 rounded-lg bg-[#25D366] hover:bg-[#20bd5a] text-[#04131a] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <QrCode className="w-4 h-4" />
                        {waActionBusyId === 'new'
                          ? 'Connecting to WhatsApp Web...'
                          : 'Generate Live QR Code'}
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-col md:flex-row items-center gap-6">
                      <div className="p-3 bg-white rounded-xl border-2 border-[#25D366] shrink-0">
                        <img
                          src={pendingQrAccount.qrCodeDataUrl}
                          alt="Live WhatsApp Web QR Code"
                          className="w-52 h-52 object-contain"
                        />
                      </div>
                      <div className="space-y-3 flex-1">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-bold">
                          LIVE WHATSAPP WEB QR · AUTO-DETECTING SCAN
                        </div>
                        <ol className="space-y-1.5 text-xs text-slate-200 list-decimal list-inside">
                          <li>
                            Open <strong className="text-white">WhatsApp</strong> on your phone.
                          </li>
                          <li>
                            Tap <strong className="text-white">Menu / Settings → Linked Devices</strong>.
                          </li>
                          <li>
                            Tap <strong className="text-white">Link a Device</strong> and point your
                            camera at this QR code.
                          </li>
                          <li>
                            Once scanned, your WhatsApp number will appear under{' '}
                            <strong className="text-white">Connected Accounts</strong> automatically.
                          </li>
                        </ol>
                        <div className="text-[11px] text-slate-400">
                          Uses direct WhatsApp Web linked-device authentication (not the official
                          WhatsApp Business Cloud API).
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={waActionBusyId === pendingQrAccount.accountId}
                            onClick={() => handleRefreshAccountQr(pendingQrAccount.accountId)}
                            className="px-3 py-1.5 rounded-lg border border-cyan-400/40 bg-cyan-950/30 hover:bg-cyan-900/40 text-cyan-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                waActionBusyId === pendingQrAccount.accountId ? 'animate-spin' : ''
                              }`}
                            />
                            Refresh QR Code
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDisconnectWhatsAppAccount(pendingQrAccount.accountId, true)
                            }
                            className="px-3 py-1.5 rounded-lg border border-slate-800 hover:bg-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {pendingQrAccount?.lastError && (
                    <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-950/30 text-rose-200 text-xs">
                      <span className="font-bold text-rose-300">Connection Error: </span>
                      {pendingQrAccount.lastError}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Connected Accounts List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Connected Accounts ({snapshot.whatsappWeb?.accounts?.length ?? 0})
                </h4>
                <button
                  type="button"
                  onClick={() => fetchDashboard(false)}
                  className="text-[11px] text-cyan-300 hover:text-cyan-200 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Refresh Status
                </button>
              </div>

              {(!snapshot.whatsappWeb?.accounts ||
                snapshot.whatsappWeb.accounts.length === 0) && (
                <div className="p-8 rounded-xl border border-dashed border-slate-800 bg-[#04070c] text-center space-y-3">
                  <Smartphone className="w-8 h-8 text-neutral-500 mx-auto" />
                  <div className="text-sm font-bold text-white">No WhatsApp accounts connected</div>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Click <strong className="text-white">+ Connect WhatsApp</strong> to generate a
                    live QR code and link your WhatsApp number directly. You can link multiple
                    WhatsApp accounts separately.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleConnectNewWhatsApp()}
                    disabled={waActionBusyId === 'new'}
                    className="px-4 py-2 rounded-lg bg-[#25D366] hover:bg-[#20bd5a] text-[#04131a] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    Connect WhatsApp
                  </button>
                </div>
              )}

              {(snapshot.whatsappWeb?.accounts || []).map((acc) => {
                const isManaged = managedWaAccountId === acc.accountId;
                const isBusy = waActionBusyId === acc.accountId;
                const activeChat =
                  managedWaChats.find((c) => c.customerPhone === selectedWaChatPhone) ||
                  managedWaChats[0] ||
                  null;

                return (
                  <div
                    key={acc.accountId}
                    className="rounded-xl border border-slate-800 bg-[#04070c] overflow-hidden"
                  >
                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-white text-sm truncate">
                            {acc.accountName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                              acc.connectionStatus === 'Connected'
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                                : acc.connectionStatus === 'Pending'
                                ? 'bg-amber-950 text-amber-300 border border-amber-500/40'
                                : acc.connectionStatus === 'Failed'
                                ? 'bg-rose-950 text-rose-300 border border-rose-500/40'
                                : 'bg-white/10 text-slate-300 border border-slate-800'
                            }`}
                          >
                            {acc.connectionStatus}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                              acc.aiAutoReplyEnabled
                                ? 'bg-cyan-950/60 text-cyan-300 border border-cyan-500/30'
                                : 'bg-white/5 text-slate-400 border border-slate-800/70'
                            }`}
                          >
                            {acc.aiAutoReplyEnabled ? 'AI Support: Active' : 'AI Support: Off'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                          <span className="font-mono text-cyan-300 font-semibold">
                            {acc.whatsappNumberDisplay ||
                              (acc.connectionStatus === 'Pending'
                                ? 'Waiting for QR scan...'
                                : 'Not linked yet')}
                          </span>
                          <span className="text-slate-400 text-[11px]">
                            Last connected:{' '}
                            {acc.lastConnectedAt
                              ? new Date(acc.lastConnectedAt).toLocaleString()
                              : 'Never'}
                          </span>
                          <span className="text-slate-400 text-[11px]">
                            Chats: {acc.chatCount}
                          </span>
                        </div>
                        {acc.lastError && (
                          <div className="text-[11px] text-rose-300 font-mono break-words pt-0.5">
                            {acc.lastError}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {acc.connectionStatus === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowConnectWaPanel(true);
                              setActiveQrAccountId(acc.accountId);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04131a] font-bold text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            Show QR
                          </button>
                        )}
                        {acc.connectionStatus !== 'Connected' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleReconnectWhatsAppAccount(acc.accountId)}
                            className="px-3 py-1.5 rounded-lg border border-cyan-400/40 bg-cyan-950/30 hover:bg-cyan-900/40 text-cyan-200 font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                            Reconnect
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenManageAccount(acc)}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1 cursor-pointer ${
                            isManaged
                              ? 'bg-cyan-400 text-[#04131a]'
                              : 'bg-white/10 hover:bg-white/20 text-white'
                          }`}
                        >
                          <Settings2 className="w-3.5 h-3.5" />
                          Manage
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDisconnectWhatsAppAccount(acc.accountId, false)}
                          className="px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 hover:bg-rose-900/40 text-rose-200 font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <PowerOff className="w-3.5 h-3.5" />
                          Disconnect
                        </button>
                        {acc.connectionStatus !== 'Connected' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDisconnectWhatsAppAccount(acc.accountId, true)}
                            className="p-1.5 rounded-lg border border-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-300 cursor-pointer disabled:opacity-50"
                            title="Remove account"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Manage Workspace: Rename, AI Support Toggle, Live Chats & Send Message */}
                    {isManaged && (
                      <div className="border-t border-slate-800/70 bg-[#0b0f17] p-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/70">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={waRenameInput}
                              onChange={(e) => setWaRenameInput(e.target.value)}
                              placeholder="Account name"
                              className="bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs w-52"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleSaveAccountSettings(acc.accountId, {
                                  accountName: waRenameInput.trim(),
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-xs cursor-pointer"
                            >
                              Save Name
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleSaveAccountSettings(acc.accountId, {
                                  aiAutoReplyEnabled: !acc.aiAutoReplyEnabled,
                                })
                              }
                              className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 cursor-pointer ${
                                acc.aiAutoReplyEnabled
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-white/10 text-slate-300 border border-slate-800'
                              }`}
                            >
                              <Bot className="w-3.5 h-3.5" />
                              {acc.aiAutoReplyEnabled
                                ? 'AI Support Agent: Enabled'
                                : 'AI Support Agent: Paused'}
                            </button>
                            <button
                              type="button"
                              onClick={() => loadAccountChats(acc.accountId)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-800 hover:bg-white/10 text-slate-300 text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <RefreshCw
                                className={`w-3 h-3 ${managedWaChatsLoading ? 'animate-spin' : ''}`}
                              />
                              Sync Chats
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                          {/* Conversation History List */}
                          <div className="rounded-xl border border-slate-800/70 bg-[#04070c] p-3 space-y-2 max-h-72 overflow-y-auto">
                            <div className="text-[11px] font-bold text-slate-400 uppercase flex items-center gap-1.5">
                              <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                              Conversations ({managedWaChats.length})
                            </div>
                            {managedWaChats.length === 0 ? (
                              <div className="text-xs text-neutral-500 py-6 text-center">
                                No messages yet on this WhatsApp account. Incoming and sent
                                conversations appear here in real time.
                              </div>
                            ) : (
                              managedWaChats.map((chat) => (
                                <button
                                  key={chat.chatId}
                                  type="button"
                                  onClick={() => {
                                    setSelectedWaChatPhone(chat.customerPhone);
                                    setWaComposePhone(chat.customerPhone);
                                  }}
                                  className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                                    activeChat?.chatId === chat.chatId
                                      ? 'border-emerald-500/50 bg-emerald-950/20'
                                      : 'border-slate-800/70 hover:bg-white/5'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-white text-xs truncate">
                                      {chat.customerName}
                                    </span>
                                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                      {new Date(chat.lastMessageAt).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </span>
                                  </div>
                                  <div className="text-[10px] font-mono text-cyan-300">
                                    +{chat.customerPhone}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                    {chat.lastMessageText}
                                  </div>
                                </button>
                              ))
                            )}
                          </div>

                          {/* Selected Chat Messages + Send Outgoing Message */}
                          <div className="lg:col-span-2 rounded-xl border border-slate-800/70 bg-[#04070c] p-3.5 flex flex-col justify-between gap-3">
                            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                              {activeChat ? (
                                activeChat.messages.map((m) => (
                                  <div
                                    key={m.id}
                                    className={`flex ${
                                      m.direction === 'outbound' ? 'justify-end' : 'justify-start'
                                    }`}
                                  >
                                    <div
                                      className={`max-w-[82%] rounded-xl px-3 py-2 text-xs ${
                                        m.direction === 'outbound'
                                          ? 'bg-emerald-950/70 border border-emerald-500/30 text-emerald-50'
                                          : 'bg-[#121218] border border-slate-800/70 text-neutral-100'
                                      }`}
                                    >
                                      <div className="text-[10px] font-mono text-slate-400 mb-0.5">
                                        {m.direction === 'inbound'
                                          ? activeChat.customerName
                                          : m.senderType === 'ai_agent'
                                          ? 'DSLink AI Support'
                                          : acc.accountName}
                                        {' · '}
                                        {new Date(m.timestamp).toLocaleTimeString([], {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })}
                                      </div>
                                      <div className="whitespace-pre-wrap break-words">{m.text}</div>
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <div className="text-xs text-neutral-500 py-8 text-center">
                                  Select a conversation on the left or enter a WhatsApp phone number
                                  below to send a real-time message from{' '}
                                  <strong className="text-slate-300">{acc.accountName}</strong>.
                                </div>
                              )}
                            </div>

                            <form
                              onSubmit={(e) => handleSendAccountMessage(e, acc.accountId)}
                              className="pt-2 border-t border-slate-800/70 space-y-2"
                            >
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={waComposePhone}
                                  onChange={(e) => setWaComposePhone(e.target.value)}
                                  placeholder="Recipient number (e.g. 88017...)"
                                  className="sm:w-48 bg-[#0b0f17] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs"
                                />
                                <input
                                  type="text"
                                  value={waComposeText}
                                  onChange={(e) => setWaComposeText(e.target.value)}
                                  placeholder={
                                    acc.connectionStatus === 'Connected'
                                      ? 'Type a WhatsApp message...'
                                      : 'Connect this account to send messages'
                                  }
                                  disabled={acc.connectionStatus !== 'Connected'}
                                  className="flex-1 bg-[#0b0f17] border border-slate-700 rounded-lg px-3 py-1.5 text-white text-xs disabled:opacity-50"
                                />
                                <button
                                  type="submit"
                                  disabled={
                                    waSendingMsg || acc.connectionStatus !== 'Connected'
                                  }
                                  className="px-4 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#20bd5a] text-[#04131a] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  {waSendingMsg ? 'Sending...' : 'Send'}
                                </button>
                              </div>
                            </form>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ==========================================================================
              OFFICIAL META LOGIN / FACEBOOK OAUTH & PAGE MESSENGER INTEGRATION
             ========================================================================== */}
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/70 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Official Meta Login / Facebook OAuth &amp; Page Messenger Integration
                </h3>
                <p className="text-[11px] text-slate-400">
                  Authorizes Facebook account via official Meta Login · Retrieves eligible Facebook
                  Pages (<span className="font-mono text-slate-300">/me/accounts</span>) ·
                  Subscribes Messenger webhooks (
                  <span className="font-mono text-slate-300">/subscribed_apps</span>)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-1 rounded-md font-mono font-bold text-[11px] ${
                    snapshot.providers.facebookMeta.connectionState === 'Connected'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                      : snapshot.providers.facebookMeta.connectionState === 'Failed'
                      ? 'bg-rose-950 text-rose-300 border border-rose-500/40'
                      : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {(snapshot.providers.facebookMeta.connectionState || 'Disconnected').toUpperCase()}
                  {snapshot.providers.facebookMeta.activePageName
                    ? `: ${snapshot.providers.facebookMeta.activePageName}`
                    : ''}
                </span>
                <button
                  type="button"
                  disabled={fbBusy}
                  onClick={handleSyncFacebookConnection}
                  className="px-2.5 py-1 rounded-md border border-cyan-500/40 bg-cyan-950/30 hover:bg-cyan-900/40 text-cyan-200 font-mono text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  Reconnect / Sync
                </button>
                {snapshot.providers.facebookMeta.connectionState === 'Connected' && (
                  <button
                    type="button"
                    disabled={fbBusy}
                    onClick={() => handleDisconnectFacebookPage()}
                    className="px-2.5 py-1 rounded-md border border-rose-500/40 bg-rose-950/30 hover:bg-rose-900/40 text-rose-200 font-mono text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    Disconnect Page
                  </button>
                )}
              </div>
            </div>

            {/* Eligible Facebook Pages Retrieved from Meta Graph API */}
            {snapshot.providers.facebookMeta.connectedPages &&
              snapshot.providers.facebookMeta.connectedPages.length > 0 && (
                <div className="p-4 rounded-xl bg-[#04070c] border border-emerald-500/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-emerald-400 font-mono font-bold">
                        ELIGIBLE FACEBOOK PAGES RETRIEVED VIA META GRAPH API
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        Select a Facebook Page below to connect Messenger and subscribe Page webhook
                        events (`messages`, `messaging_postbacks`, `feed`).
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      Webhook:{' '}
                      <span className="text-slate-200">
                        {typeof window !== 'undefined'
                          ? `${window.location.origin}/api/webhooks/facebook`
                          : '/api/webhooks/facebook'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {snapshot.providers.facebookMeta.connectedPages.map((pg) => {
                      const isActivePage =
                        snapshot.providers.facebookMeta.activePageId === pg.pageId &&
                        snapshot.providers.facebookMeta.connectionState === 'Connected';
                      return (
                        <div
                          key={pg.pageId}
                          className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
                            isActivePage
                              ? 'bg-emerald-950/20 border-emerald-500/40'
                              : 'bg-[#0b0f17] border-slate-800'
                          }`}
                        >
                          <div>
                            <div className="font-bold text-white text-xs">{pg.pageName}</div>
                            <div className="font-mono text-[11px] text-cyan-300">
                              Account / Page ID: {pg.pageId}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Status: {isActivePage ? 'Connected (Active)' : 'Authorized'} ·
                              Messenger Webhook:{' '}
                              {pg.messengerSubscribed ? 'Subscribed' : 'Ready to Subscribe'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {!isActivePage && (
                              <button
                                type="button"
                                disabled={fbBusy}
                                onClick={() => handleSelectFacebookPage(pg.pageId)}
                                className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-bold text-[11px] cursor-pointer"
                              >
                                Connect Messenger
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={fbBusy}
                              onClick={() => handleDisconnectFacebookPage(pg.pageId)}
                              className="px-2.5 py-1 rounded border border-rose-500/40 bg-rose-950/30 hover:bg-rose-900/40 text-rose-200 font-bold text-[11px] cursor-pointer"
                            >
                              Disconnect
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Method 1: Official Meta Facebook OAuth 2.0 Popup Login */}
              <form
                onSubmit={handleSaveFacebookOAuthConfig}
                className="p-4 rounded-xl bg-[#04070c] border border-slate-800/70 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="font-bold text-white text-xs">
                    Method 1: Official Meta Login (Facebook OAuth)
                  </div>
                  <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/30 font-mono text-[10px]">
                    OAUTH 2.0
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Save your Meta App ID &amp; App Secret on the server and launch official Facebook
                  OAuth (`pages_show_list`, `pages_messaging`, `pages_read_engagement`,
                  `pages_manage_metadata`).
                </p>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={fbAppIdInput}
                    onChange={(e) => setFbAppIdInput(e.target.value)}
                    placeholder="Meta App ID (FB_APP_ID)"
                    className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono text-xs"
                  />
                  <input
                    type="password"
                    value={fbAppSecretInput}
                    onChange={(e) => setFbAppSecretInput(e.target.value)}
                    placeholder="Meta App Secret (FB_APP_SECRET)"
                    className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono text-xs"
                  />
                </div>
                <div className="text-[10px] text-slate-400 font-mono break-all">
                  Redirect URI:{' '}
                  <span className="text-cyan-300">
                    {typeof window !== 'undefined'
                      ? `${window.location.origin}/api/ai-ops/facebook/oauth/callback`
                      : '/api/ai-ops/facebook/oauth/callback'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={fbBusy}
                    className="px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-white/10 text-slate-200 font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Save App Config
                  </button>
                  <button
                    type="button"
                    disabled={fbBusy}
                    onClick={handleStartFacebookOAuthPopup}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    Login with Facebook
                  </button>
                </div>
              </form>

              {/* Method 2: Direct Page Access Token Live Verification against Meta Graph API */}
              <form
                onSubmit={handleConnectFacebookPageToken}
                className="p-4 rounded-xl bg-[#04070c] border border-slate-800/70 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="font-bold text-white text-xs">
                    Method 2: Live Meta Graph API Page Token
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30 font-mono text-[10px]">
                    GRAPH API v21.0
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Provide a Facebook User or Page Access Token. Server verifies live with{' '}
                  <span className="font-mono text-slate-200">graph.facebook.com/v21.0</span>,
                  retrieves eligible Pages, and subscribes Messenger webhooks.
                </p>
                <div className="space-y-2">
                  <input
                    type="password"
                    value={fbPageAccessTokenInput}
                    onChange={(e) => setFbPageAccessTokenInput(e.target.value)}
                    placeholder="EAAG... (Meta Access Token — Stored on Server)"
                    className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={fbPageIdInput}
                    onChange={(e) => setFbPageIdInput(e.target.value)}
                    placeholder="Target Page ID (optional)"
                    className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={fbBusy}
                  className="w-full py-1.5 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#04131a] font-bold cursor-pointer disabled:opacity-50"
                >
                  {fbBusy ? 'Verifying with Graph API...' : 'Verify & Connect Facebook Page'}
                </button>
              </form>

              {/* Live Facebook Messenger Send Verification */}
              <form
                onSubmit={handleSendLiveFacebookTestMessage}
                className="p-4 rounded-xl bg-[#04070c] border border-slate-800/70 space-y-3 flex flex-col justify-between"
              >
                <div>
                  <div className="font-bold text-white text-xs">
                    Live Facebook Messenger Outbound Send Test
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Dispatches a real Messenger reply via{' '}
                    <span className="font-mono text-slate-300">
                      POST /v21.0/&#123;PAGE_ID&#125;/messages
                    </span>{' '}
                    and verifies receipt from Meta Graph API.
                  </p>
                </div>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={fbDirectTestPsidInput}
                    onChange={(e) => setFbDirectTestPsidInput(e.target.value)}
                    placeholder="Recipient Page-Scoped User ID (PSID)"
                    className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono text-xs"
                  />
                  <input
                    type="text"
                    value={fbDirectTestTextInput}
                    onChange={(e) => setFbDirectTestTextInput(e.target.value)}
                    placeholder="Messenger test message..."
                    className="w-full bg-[#0b0f17] border border-slate-700 rounded px-2.5 py-1.5 text-white text-xs"
                  />
                  <button
                    type="submit"
                    disabled={fbBusy}
                    className="w-full py-1.5 px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold cursor-pointer disabled:opacity-50"
                  >
                    {fbBusy ? 'Sending via Graph API...' : 'Send Live Test Messenger Message'}
                  </button>
                </div>
              </form>
            </div>
          </div>

        </div>
      )}

      {/* TAB 1: OVERVIEW, PROVIDERS & 7 ROLE-SCOPED AGENTS */}
      {activeSubTab === 'overview' && snapshot && (
        <div className="space-y-5">
          {/* Provider Setup Status */}
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Independent Provider Setup &amp; Real Channel Connectivity Status
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  WhatsApp and Facebook never report Connected before backend verification.
                  Missing optional credentials never block Preview, Vercel, checkout, or the
                  website AI agent.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('whatsapp-connection')}
                  className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs cursor-pointer"
                >
                  Open WhatsApp &amp; Facebook Connection Dashboard
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-lg border border-slate-800/70 bg-[#04070c] space-y-1">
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
                <div className="text-[11px] font-mono text-slate-400">
                  Base: {snapshot.providers.freemodelClaude.baseUrl} · Model:{' '}
                  {snapshot.providers.freemodelClaude.model}
                </div>
                <div className="text-[10px] text-slate-400">
                  {snapshot.providers.freemodelClaude.lastCheckNote}
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-800/70 bg-[#04070c] space-y-1.5">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>WhatsApp (Direct QR Login)</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      snapshot.providers.whatsapp.connectionState === 'Connected'
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                        : snapshot.providers.whatsapp.connectionState === 'Pending'
                        ? 'bg-amber-950 text-amber-300 border border-amber-500/30'
                        : snapshot.providers.whatsapp.connectionState === 'Failed'
                        ? 'bg-rose-950 text-rose-300 border border-rose-500/30'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {(snapshot.providers.whatsapp.connectionState || 'Disconnected').toUpperCase()}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300">
                  {snapshot.whatsappWeb?.connectedAccountsCount
                    ? `${snapshot.whatsappWeb.connectedAccountsCount} connected account${
                        snapshot.whatsappWeb.connectedAccountsCount > 1 ? 's' : ''
                      }${
                        snapshot.providers.whatsapp.accountNumber
                          ? ` (${snapshot.providers.whatsapp.accountNumber})`
                          : ''
                      }`
                    : 'Not connected — Scan a QR code to link WhatsApp'}
                </div>
                {snapshot.providers.whatsapp.lastError && (
                  <div className="text-[10px] font-mono text-rose-300 truncate">
                    {snapshot.providers.whatsapp.lastError}
                  </div>
                )}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('whatsapp-connection')}
                    className="px-2.5 py-1 rounded bg-[#25D366] hover:bg-[#20bd5a] text-[#04131a] font-bold text-[10px] cursor-pointer"
                  >
                    {snapshot.whatsappWeb?.connectedAccountsCount
                      ? 'Manage WhatsApp Accounts'
                      : '+ Connect WhatsApp'}
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-800/70 bg-[#04070c] space-y-1.5">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>Facebook Page &amp; Messenger</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      snapshot.providers.facebookMeta.connectionState === 'Connected'
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                        : snapshot.providers.facebookMeta.connectionState === 'Pending'
                        ? 'bg-amber-950 text-amber-300 border border-amber-500/30'
                        : snapshot.providers.facebookMeta.connectionState === 'Failed'
                        ? 'bg-rose-950 text-rose-300 border border-rose-500/30'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {(snapshot.providers.facebookMeta.connectionState || 'Disconnected').toUpperCase()}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {snapshot.providers.facebookMeta.connectionState === 'Connected'
                    ? `${snapshot.providers.facebookMeta.activePageName} (ID: ${snapshot.providers.facebookMeta.activePageId})`
                    : snapshot.providers.facebookMeta.setupStatusLabel}
                </div>
                {snapshot.providers.facebookMeta.lastVerificationError && (
                  <div className="text-[10px] font-mono text-rose-300 truncate">
                    Error: {snapshot.providers.facebookMeta.lastVerificationError}
                  </div>
                )}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('whatsapp-connection')}
                    className="px-2.5 py-1 rounded bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold text-[10px] cursor-pointer"
                  >
                    {snapshot.providers.facebookMeta.connectionState === 'Connected'
                      ? 'Manage Connected Facebook Page'
                      : 'Connect Facebook Page (Live OAuth / Graph API)'}
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-800/70 bg-[#04070c] space-y-1">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>Redis Session &amp; Queue (Optional)</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                      snapshot.providers.redisQueue?.configured
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {snapshot.providers.redisQueue?.configured
                      ? 'REDIS PERSISTENCE ACTIVE'
                      : 'OPTIONAL · DISK FALLBACK'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {snapshot.providers.redisQueue?.setupStatusLabel ||
                    'Persists WhatsApp Web session across worker restarts when configured'}
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-800/70 bg-[#04070c] space-y-1">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>Steadfast Courier</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                    {snapshot.providers.steadfastCourier.configured ? 'LIVE API' : 'ADAPTER ACTIVE'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Auto-book &amp; Pickup Request on Packed · Invoice Deduplication Active
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-800/70 bg-[#04070c] space-y-1">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>Supabase Database</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                    {snapshot.providers.supabaseDatabase.configured ? 'CONNECTED' : 'LOCAL FALLBACK'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Catalog, Orders, Reservations &amp; Tickets
                </div>
              </div>
            </div>
          </div>

          {/* 24/7 Named AI Team & Configurable Specialist WhatsApp Handoff */}
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/70 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  24/7 Named AI Team &amp; Configurable Specialist WhatsApp Handoff
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Nadia (AI Live Support) · Sami (AI Sales) · Rafi (AI Technical Expert) · Tania (AI
                  Supervisor) · Arif (AI Developer) · Farah (AI CEO) · AI Operations
                </p>
              </div>
              <form
                onSubmit={handleSaveSpecialistWhatsappNumber}
                className="flex flex-wrap items-center gap-2"
              >
                <span className="text-[11px] text-slate-400">Specialist WhatsApp:</span>
                <input
                  type="text"
                  value={specialistWhatsappInput}
                  onChange={(e) => setSpecialistWhatsappInput(e.target.value)}
                  placeholder={
                    snapshot.teamSettings?.specialistWhatsappDisplay || '+880 1326-370218'
                  }
                  className="bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs w-44"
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
                  className="p-4 rounded-xl border border-slate-800/70 bg-[#04070c] flex flex-col justify-between space-y-2.5"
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
                    <p className="text-slate-400 text-[11px] mt-1">{member.responsibilityEn}</p>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1">
                      Permissions ({member.permissions.length})
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {member.permissions.slice(0, 4).map((perm) => (
                        <span
                          key={perm}
                          className="px-2 py-0.5 rounded bg-white/5 border border-slate-800/70 font-mono text-[10px] text-slate-300"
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
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  WhatsApp Specialist Handoffs &amp; Staff Takeover Queue (
                  {snapshot.specialistHandoffs?.length ?? 0})
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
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
                  className="p-4 rounded-xl border border-slate-800/70 bg-[#04070c] space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-cyan-400">
                        {tkt.ticketId}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-[10px] text-slate-200">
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
                  <div className="text-slate-200 text-xs">{tkt.issueSummary}</div>
                  {tkt.troubleshootingCompleted && tkt.troubleshootingCompleted.length > 0 && (
                    <div className="text-[11px] text-slate-400">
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
                      className="flex-1 bg-[#0b0f17] border border-slate-800 rounded-lg px-3 py-1.5 text-white text-xs"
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
                <div className="text-slate-400 py-5 text-center border border-slate-800/70 rounded-xl bg-[#04070c]">
                  No specialist handoffs queued yet. Escalations from Nadia, Rafi, or Tania appear
                  here with their DS-1234 ticket ID.
                </div>
              )}
            </div>
          </div>

          {/* Persistent Background Worker, Farah (AI CEO) & Arif (AI Developer) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Background Worker & Queue Health */}
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  24/7 Background Worker &amp; Queue Health
                </h3>
                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-bold">
                  STOREFRONT-INDEPENDENT
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Runs AI jobs, messaging webhooks, follow-ups, and 5-minute website chat timeout
                processing even when the browser is closed or the storefront is offline.
              </p>
              <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                <div className="p-2.5 rounded bg-[#04070c] border border-slate-800/70">
                  <div className="text-[10px] text-slate-400">Pending / Running</div>
                  <div className="text-white font-bold mt-0.5">
                    {snapshot.workerStatus?.pendingJobsCount ?? 0} /{' '}
                    {snapshot.workerStatus?.runningJobsCount ?? 0}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[#04070c] border border-slate-800/70">
                  <div className="text-[10px] text-slate-400">Completed / Failed</div>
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
                  className="px-3 py-1.5 rounded-lg border border-slate-700 hover:bg-white/10 text-slate-200 font-semibold cursor-pointer"
                >
                  Test With Storefront Offline
                </button>
              </div>
            </div>

            {/* Farah, AI CEO Daily Summary */}
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-3">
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
                <div className="p-3 rounded-lg bg-[#04070c] border border-slate-800/70 space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px] text-cyan-300">
                    <span>{snapshot.farahDailySummaries[0].summaryId}</span>
                    <span>{snapshot.farahDailySummaries[0].dateLabel}</span>
                  </div>
                  <div className="text-slate-200 text-[11px] leading-relaxed">
                    {snapshot.farahDailySummaries[0].summaryBn}
                  </div>
                </div>
              ) : (
                <div className="text-slate-400 text-[11px]">
                  Click &ldquo;Compile Summary&rdquo; for Farah to coordinate all agents and generate
                  today&apos;s executive report.
                </div>
              )}
            </div>

            {/* Arif, AI Developer Error Monitor & Draft Fixes */}
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-3">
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
              <p className="text-[11px] text-slate-400">
                Monitors application errors and prepares draft patches. Requires Owner Approval
                before any production change.
              </p>
              {snapshot.arifDraftFixes && snapshot.arifDraftFixes.length > 0 && (
                <div className="p-3 rounded-lg bg-[#04070c] border border-slate-800/70 space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-amber-300">{snapshot.arifDraftFixes[0].fixId}</span>
                    <span className="text-cyan-300">
                      {snapshot.arifDraftFixes[0].status.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-white font-mono text-[11px] truncate">
                    {snapshot.arifDraftFixes[0].routeOrModule}
                  </div>
                  <div className="text-slate-400 text-[11px] line-clamp-2">
                    {snapshot.arifDraftFixes[0].proposedPatchSummary}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 7 Specialized Agents Matrix */}
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              7 Role-Scoped AI Agents &amp; Enforced Backend Tool Permissions
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {snapshot.agents.map((ag) => (
                <div
                  key={ag.role}
                  className="p-4 rounded-xl border border-slate-800/70 bg-[#04070c] flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">{ag.labelEn}</span>
                      <span className="text-[11px] text-cyan-400 font-semibold">{ag.labelBn}</span>
                    </div>
                    <p className="text-slate-400 text-[11px] mt-1">{ag.responsibility}</p>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-neutral-500 mb-1">
                      Scoped Tools ({ag.allowedTools.length})
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {ag.allowedTools.map((tool) => (
                        <span
                          key={tool}
                          className="px-2 py-0.5 rounded bg-white/5 border border-slate-800/70 font-mono text-[10px] text-slate-300"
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
            className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-white">
              Test Multilingual Role-Scoped AI Agent (Bangla Default · English · Urdu · Hindi)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Channel</label>
                <select
                  value={simChannel}
                  onChange={(e) => setSimChannel(e.target.value as any)}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white"
                >
                  <option value="website_chat">Website Chat</option>
                  <option value="facebook_messenger">Facebook Messenger</option>
                  <option value="facebook_comment">Facebook Public Comment (PII Scrubbed)</option>
                  <option value="whatsapp">WhatsApp Business</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Language</label>
                <select
                  value={simLanguage}
                  onChange={(e) => setSimLanguage(e.target.value as any)}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white"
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
                className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white"
              />
            </div>
            {simOutput && (
              <pre className="p-3.5 rounded-lg bg-[#04070c] border border-cyan-500/30 text-slate-200 whitespace-pre-wrap font-sans text-xs">
                {simOutput}
              </pre>
            )}
          </form>
        </div>
      )}

      {/* TAB 2: OMNICHANNEL CONVERSATIONS & STAFF TAKEOVER */}
      {activeSubTab === 'conversations' && snapshot && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 space-y-3">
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
                      : 'border-slate-800/70 bg-[#04070c] hover:bg-white/5'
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
                  <div className="text-slate-300 mt-1">
                    {conv.customerName} ·{' '}
                    <span className="font-mono text-slate-400">{conv.channel}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 flex items-center justify-between">
                    <span>Agent: {ROLE_LABELS[conv.activeAgentRole]}</span>
                    <span>Lang: {conv.preferredLanguage.toUpperCase()}</span>
                  </div>
                </div>
              ))}
              {snapshot.conversations.length === 0 && (
                <div className="text-slate-400 py-6 text-center">
                  No conversations recorded yet. Use the agent simulator or storefront chat to start
                  one.
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            {activeConversation ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/70 pb-3">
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
                    <div className="text-slate-400 mt-0.5">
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

                <div className="space-y-2.5 max-h-[380px] overflow-y-auto p-3 rounded-lg bg-[#04070c] border border-slate-800/70">
                  {activeConversation.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-lg border ${
                        m.sender === 'customer'
                          ? 'border-slate-800 bg-white/5'
                          : m.sender === 'staff'
                          ? 'border-amber-500/40 bg-amber-950/20'
                          : 'border-cyan-500/30 bg-cyan-950/15'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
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
                    className="flex-1 bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white"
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
              <div className="text-slate-400 py-12 text-center">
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
            className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-white">
              Create &amp; Confirm New Order (Atomic Stock Reservation + 9-Stage Lifecycle)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Variant</label>
                <select
                  value={newOrderProductId}
                  onChange={(e) => setNewOrderProductId(e.target.value)}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-2 text-white"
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
                <label className="block text-slate-400 mb-1">Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={newOrderQty}
                  onChange={(e) => setNewOrderQty(Number(e.target.value) || 1)}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Customer Name</label>
                <input
                  type="text"
                  value={newOrderCustomerName}
                  onChange={(e) => setNewOrderCustomerName(e.target.value)}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Phone</label>
                <input
                  type="text"
                  value={newOrderPhone}
                  onChange={(e) => setNewOrderPhone(e.target.value)}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Region</label>
                <select
                  value={newOrderRegion}
                  onChange={(e) => setNewOrderRegion(e.target.value as any)}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                >
                  <option value="BD_DHAKA">Dhaka (BD)</option>
                  <option value="BD_OUTSIDE_DHAKA">Outside Dhaka (BD)</option>
                  <option value="INTERNATIONAL">International</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Payment Method</label>
                <select
                  value={newOrderPaymentMethod}
                  onChange={(e) => setNewOrderPaymentMethod(e.target.value as any)}
                  className="w-full bg-[#04070c] border border-slate-700 rounded-lg px-2.5 py-2 text-white"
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
                  className="w-80 bg-[#04070c] border border-slate-700 rounded-lg px-3 py-2 text-white"
                />
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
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
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Active Pipeline Orders ({snapshot.orders.length})
            </h3>
            <div className="space-y-3">
              {snapshot.orders.map((ord) => {
                const nextStages = ALLOWED_ORDER_STAGE_TRANSITIONS[ord.stage] || [];
                return (
                  <div
                    key={ord.orderId}
                    className="p-4 rounded-xl border border-slate-800/70 bg-[#04070c] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-sm text-cyan-400">
                          {ord.orderId}
                        </span>
                        <span className="px-2.5 py-0.5 rounded bg-cyan-950 text-cyan-200 border border-cyan-500/30 font-bold">
                          Stage: {ord.stage}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-slate-200">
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
                      <div className="text-[11px] font-mono text-slate-400">
                        Draft: {ord.draftRef || 'Direct'} · Resv: {ord.stockReservationId || 'N/A'}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-slate-300">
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
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/70">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-slate-400 mr-1">Allowed Next Stages:</span>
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
                            className="bg-[#04070c] border border-slate-700 rounded px-2 py-1 text-white font-mono"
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
                <div className="text-slate-400 py-8 text-center">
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
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Payment Proof &amp; TrxID Reviews ({snapshot.paymentReviews.length})
            </h3>
            <div className="space-y-3">
              {snapshot.paymentReviews.map((rev) => (
                <div
                  key={rev.reviewId}
                  className="p-3.5 rounded-xl border border-slate-800/70 bg-[#04070c] flex flex-wrap items-center justify-between gap-3"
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
                    <div className="text-slate-300 mt-1">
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
                <div className="text-slate-400 py-6 text-center">
                  No payment reviews queued. Submitting a TrxID or screenshot opens a review item
                  here.
                </div>
              )}
            </div>
          </div>

          {/* Owner Approvals Queue */}
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Owner Approvals (Refunds, Manual Payment Overrides &amp; Price Exceptions)
            </h3>
            <form
              onSubmit={handleCreateOwnerApproval}
              className="p-3.5 rounded-lg bg-[#04070c] border border-slate-800/70 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={approvalType}
                  onChange={(e) => setApprovalType(e.target.value as any)}
                  className="bg-[#0b0f17] border border-slate-700 rounded px-2.5 py-1.5 text-white"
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
                  className="bg-[#0b0f17] border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
                />
                <input
                  type="number"
                  value={approvalAmountBdt}
                  onChange={(e) => setApprovalAmountBdt(e.target.value)}
                  placeholder="Amount BDT"
                  className="bg-[#0b0f17] border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={approvalReason}
                  onChange={(e) => setApprovalReason(e.target.value)}
                  placeholder="Reason for Owner Approval"
                  className="flex-1 bg-[#0b0f17] border border-slate-700 rounded px-2.5 py-1.5 text-white"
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
                  className="p-3.5 rounded-xl border border-slate-800/70 bg-[#04070c] flex flex-wrap items-center justify-between gap-3"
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
                    <div className="text-slate-400 mt-1">{apr.reason}</div>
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
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              Atomic Inventory Ledger &amp; Reservations
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase text-[11px]">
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
                      <td className="py-2.5 px-3 text-right text-slate-300 tabular-nums">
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
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">
                Courier Consignments &amp; Auto-Pickup Requests ({snapshot.consignments.length})
              </h3>
              <div className="space-y-2.5">
                {snapshot.consignments.map((con) => (
                  <div
                    key={con.consignmentId}
                    className="p-3.5 rounded-xl border border-slate-800/70 bg-[#04070c] space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-emerald-400">
                        {con.consignmentId}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono text-[10px]">
                        {con.status.toUpperCase()}
                      </span>
                    </div>
                    <div className="text-slate-300">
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
                  <div className="text-slate-400 py-6 text-center">
                    Mark an order as &ldquo;Packed&rdquo; to automatically book the courier
                    consignment and request pickup.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-3">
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
                        <span className="px-2 py-0.5 rounded bg-[#04070c] text-[10px] font-mono text-slate-300">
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
                  <div className="text-slate-400 py-6 text-center">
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
        <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
          <h3 className="text-sm font-bold text-white">
            Immutable AI Agent &amp; Staff Action Log ({snapshot.auditLogs.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 uppercase text-[11px]">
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
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400">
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
                    <td className="py-2.5 px-3 text-slate-300">{log.actionSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(activeSubTab === 'ai-analytics' ||
        activeSubTab === 'crm-leads' ||
        activeSubTab === 'ai-learning') && (
        <AdminAiIntelligenceTabs mode={activeSubTab} adminHeaders={adminHeaders} />
      )}
    </div>
  );
};
