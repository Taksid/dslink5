export type DSLinkSupportTicketStatus =
  | 'Investigating'
  | 'Waiting for Support Agent'
  | 'Agent Assigned'
  | 'In Progress'
  | 'Waiting for Customer'
  | 'Resolved'
  | 'Closed'
  // Legacy compatibility statuses for previously stored records
  | 'AI Investigating'
  | 'AI Resolved'
  | 'Awaiting Human Support'
  | 'WhatsApp Handoff Initiated'
  | 'Human Support In Progress';

export const DSLINK_TICKET_STATUSES: readonly DSLinkSupportTicketStatus[] = [
  'Investigating',
  'Waiting for Support Agent',
  'Agent Assigned',
  'In Progress',
  'Waiting for Customer',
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
  | 'Other Issues'
  | 'Product / Sales'
  | 'Payment / Billing'
  | 'Order / Delivery'
  | 'Starlink Technical Support'
  | 'Hardware Replacement'
  | 'Refund / Cancellation'
  | 'Account Support'
  | 'Other Customer Complaints';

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
  recommendedSolution?: string;
  assignedDepartment?: string;
  relevantErrorMessages: string;
  createdAt: string;
  updatedAt: string;
  status: DSLinkSupportTicketStatus;
  createdSuccessfully?: boolean;
  conversationReference: string;
  issueFingerprint: string; // used to prevent duplicate tickets for the same unresolved issue
  assignedAgent: string;
  assignedAgentId?: string;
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
 * First production ticket serial number.
 */
export const TICKET_SEQUENCE_START = 13779;

/**
 * Formats a sequential production ticket ID starting from DS-13779 (DS-13780, DS-13781, ...).
 */
export function formatTicketId(sequenceNumber: number, _dateInput?: Date): string {
  const numericSeq = Math.max(
    TICKET_SEQUENCE_START,
    Math.floor(Number(sequenceNumber) || TICKET_SEQUENCE_START),
  );
  return `DS-${numericSeq}`;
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
 * Generates the official DSLink WhatsApp click-to-chat link:
 * https://wa.me/8801326370218?text={URL_ENCODED_MESSAGE}
 * Contains ticket ID, customer name (if available), sanitized issue summary,
 * and request for human support (never passwords/OTPs/PINs/cards).
 */
export function buildSupportTicketWhatsAppUrl(params: {
  ticketId: string;
  customerName?: string;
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
  const cleanTicketId = sanitizeForSupportMessage(params.ticketId || '').slice(0, 32);
  const rawName = sanitizeForSupportMessage(params.customerName || '').trim();
  const hasRealName = rawName && rawName.toLowerCase() !== 'website visitor';
  const cleanIssue = sanitizeForSupportMessage(
    params.issueSummary || params.issueCategory || 'Customer support issue',
  ).slice(0, 220);
  const cleanInvestigation = sanitizeForSupportMessage(
    params.troubleshootingPerformed ||
      'Initial AI troubleshooting performed by DSLink AI Support; unresolved.',
  ).slice(0, 260);

  const lines = [
    `Hello DSLink Support,`,
    ``,
    `I need help with my support ticket.`,
    ``,
    `Ticket ID: ${cleanTicketId}`,
    ...(hasRealName ? [``, `Name: ${rawName.slice(0, 60)}`] : []),
    ``,
    `Issue: ${cleanIssue}`,
    ``,
    `AI Investigation: ${cleanInvestigation}`,
    ``,
    `Please connect me with a support expert.`,
  ];
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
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

