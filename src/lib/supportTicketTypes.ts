export type DSLinkSupportTicketStatus =
  | 'AI Investigating'
  | 'AI Resolved'
  | 'Awaiting Human Support'
  | 'WhatsApp Handoff Initiated'
  | 'Human Support In Progress'
  | 'Resolved'
  | 'Closed';

export const DSLINK_TICKET_STATUSES: readonly DSLinkSupportTicketStatus[] = [
  'AI Investigating',
  'AI Resolved',
  'Awaiting Human Support',
  'WhatsApp Handoff Initiated',
  'Human Support In Progress',
  'Resolved',
  'Closed',
] as const;

export type DSLinkSupportTicketPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export const DSLINK_TICKET_PRIORITIES: readonly DSLinkSupportTicketPriority[] = [
  'Low',
  'Medium',
  'High',
  'Critical',
] as const;

export type DSLinkSupportIssueCategory =
  | 'Technical Troubleshooting'
  | 'Payment Dispute & Verification'
  | 'Hardware Replacement & Warranty'
  | 'Order & Delivery Inquiry'
  | 'Subscription & Roaming Eligibility'
  | 'Account & Billing Modification'
  | 'Human Assistance Request'
  | 'Sales & Product Inquiry'
  | 'Order & Delivery'
  | 'Payment & Billing'
  | 'Technical Support'
  | 'Starlink Activation'
  | 'Warranty & Replacement'
  | 'Refund & Cancellation'
  | 'Account Problems'
  | 'Other Issues';

export interface DSLinkSupportConversationTurn {
  id?: string;
  sender?: 'user' | 'assistant' | 'staff' | 'system';
  role?: 'user' | 'assistant' | 'staff' | 'system';
  senderName?: string;
  staffName?: string;
  text: string;
  timestamp: string;
  attachmentName?: string;
}

export interface DSLinkSupportInternalNote {
  id: string;
  author: string;
  note: string;
  createdAt: string;
}

export interface DSLinkSupportHandoffEvent {
  timestamp: string;
  channel: 'whatsapp' | 'admin_dashboard' | 'website_chat';
  actor: 'customer' | 'admin' | 'human_agent' | 'system';
  note: string;
}

export type DSLinkTicketHandoffStatus =
  | 'not_escalated'
  | 'ticket_created'
  | 'whatsapp_handoff_clicked'
  | 'staff_takeover_active'
  | 'resolved';

export interface DSLinkSupportTicketRecord {
  ticketId: string; // e.g. DS-1234 (also backward compatible with DSL-SUP-...)
  accessToken: string; // random opaque token for secure staff/customer lookup without exposing secrets
  customerName: string;
  authenticatedCustomerId: string;
  customerPhone?: string;
  customerEmail?: string;
  orderId: string;
  productOrService: string;
  issueCategory: DSLinkSupportIssueCategory;
  priority?: DSLinkSupportTicketPriority;
  issueSummary: string;
  troubleshootingPerformed: string;
  troubleshootingCompleted?: string[];
  aiInvestigation?: string;
  attemptedSolutions?: string[];
  relevantErrorMessages: string;
  createdAt: string;
  updatedAt: string;
  status: DSLinkSupportTicketStatus;
  conversationReference: string;
  issueFingerprint: string; // used to prevent duplicate tickets for the same unresolved issue
  assignedAgent: string;
  assignedAgentName?: string;
  assignedAgentRoleTitle?: string;
  assignedQueue?: string;
  handoffStatus?: DSLinkTicketHandoffStatus;
  staffTakeoverActive?: boolean;
  aiPaused?: boolean;
  humanHandoffRequested?: boolean;
  humanAgentAccepted?: boolean;
  humanAgentAcceptedAt?: string;
  staffTakeoverBy?: string;
  staffTakeoverAt?: string;
  resolvedBy?: 'ai' | 'human';
  csatRating?: number;
  csatComment?: string;
  specialistWhatsappDisplay?: string;
  specialistWhatsappDigits?: string;
  secureTicketUrl: string;
  whatsappUrl: string;
  conversationHistory: DSLinkSupportConversationTurn[];
  internalNotes: DSLinkSupportInternalNote[];
  handoffEvents: DSLinkSupportHandoffEvent[];
}

export type SupportTicketRecord = DSLinkSupportTicketRecord;

export interface DSLinkClientActionDirective {
  type:
    | 'ADD_TO_CART'
    | 'UPDATE_CART_QUANTITY'
    | 'REMOVE_FROM_CART'
    | 'CLEAR_CART'
    | 'NAVIGATE';
  productId?: string;
  productName?: string;
  category?: 'purchase' | 'rental' | 'accessory' | 'roaming';
  quantity?: number;
  servicePlanId?: string;
  servicePlanName?: string;
  servicePlanFeeBdt?: number;
  unitPriceBdt?: number;
  path?: string;
}

export interface DSLinkWebsiteToolExecutionSummary {
  toolName:
    | 'search_knowledge_base'
    | 'check_product_price_and_stock'
    | 'recommend_starlink_kit'
    | 'compare_subscription_plans'
    | 'manage_shopping_cart'
    | 'create_customer_order'
    | 'check_order_and_delivery_status'
    | 'check_payment_and_invoice_status'
    | 'check_warranty_eligibility'
    | 'check_account_and_subscription'
    | 'cancel_order'
    | 'rental_renewal'
    | 'update_customer_info'
    | 'technical_troubleshooting'
    | 'create_escalation_ticket';
  titleBn: string;
  titleEn: string;
  confirmedByBackend: boolean;
  data?: Record<string, any>;
}

export const OFFICIAL_SUPPORT_WHATSAPP_DIGITS = '8801326370218';
export const OFFICIAL_SUPPORT_WHATSAPP_DISPLAY = '+880 1326-370218';

/**
 * Strips any potential sensitive tokens, card numbers, PINs, OTPs, or passwords
 * so they can NEVER appear in a WhatsApp click-to-chat message or ticket summary.
 */
export function sanitizeForSupportMessage(raw: string): string {
  return String(raw || '')
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, '[REDACTED-CARD]')
    .replace(/(password|pass|pin|otp|cvv|token|secret)\s*[:=-]?\s*\S+/gi, '$1: [REDACTED]')
    .trim();
}

/**
 * Formats a concise ticket ID (e.g. DS-1234).
 */
export function formatTicketId(sequenceNumber: number, _dateInput?: Date): string {
  const numericSeq = Math.max(1, Math.floor(Number(sequenceNumber) || 1));
  const code = numericSeq >= 1000 ? numericSeq : 1233 + numericSeq;
  return `DS-${code}`;
}

/**
 * Normalizes a display WhatsApp number (e.g. "+880 1326-370218") to digits ("8801326370218").
 */
export function normalizeSpecialistWhatsAppDigits(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return OFFICIAL_SUPPORT_WHATSAPP_DIGITS;
  if (digits.startsWith('01') && digits.length === 11) {
    return `88${digits}`;
  }
  return digits;
}

/**
 * Generates the specialist WhatsApp click-to-chat link:
 * https://wa.me/8801326370218?text={URL_ENCODED_MESSAGE}
 * Contains ONLY the ticket ID and a short, non-sensitive issue category.
 */
export function buildSupportTicketWhatsAppUrl(params: {
  ticketId: string;
  issueCategory?: string;
  issueSummary?: string;
  troubleshootingPerformed?: string;
  secureTicketUrl?: string;
  productOrService?: string;
  orderId?: string;
  specialistWhatsappDigits?: string;
}): string {
  const digits = normalizeSpecialistWhatsAppDigits(
    params.specialistWhatsappDigits || OFFICIAL_SUPPORT_WHATSAPP_DIGITS,
  );
  const shortCategory = sanitizeForSupportMessage(
    params.issueCategory || 'Technical & Customer Support',
  ).slice(0, 60);
  const message = `Ticket ID: ${params.ticketId} | Category: ${shortCategory}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates the natural specialist WhatsApp handoff message in Bangla or English.
 * Example: “এই সমস্যাটি আমাদের বিশেষজ্ঞ টিম দেখবে। WhatsApp-এ +880 1326-370218 নম্বরে মেসেজ করুন। আপনার টিকিট নম্বর DS-1234।”
 */
export function buildHumanEscalationAnnouncementText(
  ticketId: string,
  language: 'bn' | 'en',
  specialistWhatsappDisplay = OFFICIAL_SUPPORT_WHATSAPP_DISPLAY,
): string {
  if (language === 'bn') {
    return `এই সমস্যাটি আমাদের বিশেষজ্ঞ টিম দেখবে। WhatsApp-এ ${specialistWhatsappDisplay} নম্বরে মেসেজ করুন। আপনার টিকিট নম্বর ${ticketId}।`;
  }

  return `Our specialist team will look into this issue. Message us on WhatsApp at ${specialistWhatsappDisplay}. Your ticket number is ${ticketId}.`;
}

