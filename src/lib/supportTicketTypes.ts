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

export type DSLinkSupportIssueCategory =
  | 'Technical Troubleshooting'
  | 'Payment Dispute & Verification'
  | 'Hardware Replacement & Warranty'
  | 'Order & Delivery Inquiry'
  | 'Subscription & Roaming Eligibility'
  | 'Account & Billing Modification'
  | 'Human Assistance Request';

export interface DSLinkSupportConversationTurn {
  id: string;
  sender: 'user' | 'assistant' | 'system';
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
  channel: 'whatsapp';
  actor: 'customer' | 'admin';
  note: string;
}

export interface DSLinkSupportTicketRecord {
  ticketId: string; // e.g. DSL-SUP-20261202-0001
  accessToken: string; // random opaque token for secure staff/customer lookup without exposing secrets
  customerName: string;
  authenticatedCustomerId: string;
  customerPhone?: string;
  customerEmail?: string;
  orderId: string;
  productOrService: string;
  issueCategory: DSLinkSupportIssueCategory;
  issueSummary: string;
  troubleshootingPerformed: string;
  relevantErrorMessages: string;
  createdAt: string;
  updatedAt: string;
  status: DSLinkSupportTicketStatus;
  conversationReference: string;
  issueFingerprint: string; // used to prevent duplicate tickets for the same unresolved issue
  assignedAgent: string;
  secureTicketUrl: string;
  whatsappUrl: string;
  conversationHistory: DSLinkSupportConversationTurn[];
  internalNotes: DSLinkSupportInternalNote[];
  handoffEvents: DSLinkSupportHandoffEvent[];
}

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
    | 'technical_troubleshooting'
    | 'create_escalation_ticket';
  titleBn: string;
  titleEn: string;
  confirmedByBackend: boolean;
  data?: Record<string, any>;
}

export const OFFICIAL_SUPPORT_WHATSAPP_DIGITS = '8801326370218';
export const OFFICIAL_SUPPORT_WHATSAPP_DISPLAY = '+8801326370218';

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
 * Formats a date as YYYYMMDD (defaulting to 20261202 or current Dhaka date) for ticket IDs:
 * Example: DSL-SUP-20261202-0001
 */
export function formatTicketId(sequenceNumber: number, dateInput?: Date): string {
  const d = dateInput || new Date();
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const datePart = `${year}${month}${day}`;
  const seqPart = String(Math.max(1, sequenceNumber)).padStart(4, '0');
  return `DSL-SUP-${datePart}-${seqPart}`;
}

/**
 * Generates the exact dynamic WhatsApp click-to-chat link required by Section 6:
 * https://wa.me/8801326370218?text={URL_ENCODED_MESSAGE}
 */
export function buildSupportTicketWhatsAppUrl(params: {
  ticketId: string;
  issueSummary: string;
  troubleshootingPerformed: string;
  secureTicketUrl: string;
  productOrService?: string;
  orderId?: string;
}): string {
  const cleanIssue = sanitizeForSupportMessage(
    params.issueSummary || 'Customer support assistance required.',
  );
  const cleanTroubleshooting = sanitizeForSupportMessage(
    params.troubleshootingPerformed ||
      'AI troubleshooting completed, but the issue remains unresolved.',
  );

  const lines: string[] = [
    'Hello DEVSPARK LINK Support,',
    '',
    'I have been referred by the DSLink AI Support Agent.',
    '',
    `Ticket ID: ${params.ticketId}`,
    ...(params.productOrService
      ? [`Product/Service: ${sanitizeForSupportMessage(params.productOrService)}`]
      : []),
    ...(params.orderId && params.orderId !== 'N/A'
      ? [`Order ID: ${sanitizeForSupportMessage(params.orderId)}`]
      : []),
    '',
    `Issue: ${cleanIssue}`,
    '',
    `Troubleshooting: ${cleanTroubleshooting}`,
    '',
    'Please assist me with this issue.',
    '',
    `Ticket reference: ${params.secureTicketUrl}`,
  ];

  const fullMessage = lines.join('\n');
  return `https://wa.me/${OFFICIAL_SUPPORT_WHATSAPP_DIGITS}?text=${encodeURIComponent(fullMessage)}`;
}

/**
 * Generates the exact Human Support Escalation message required by Section 5
 * in Bengali or English.
 */
export function buildHumanEscalationAnnouncementText(
  ticketId: string,
  language: 'bn' | 'en',
): string {
  if (language === 'bn') {
    return [
      'আপনার সমস্যাটি সমাধানের জন্য আমাদের একজন হিউম্যান সাপোর্ট এজেন্টের সহযোগিতা প্রয়োজন।',
      '',
      'আপনার জন্য একটি সাপোর্ট টিকিট তৈরি করা হয়েছে। নিচের বাটনে ক্লিক করে সরাসরি WhatsApp-এ আমাদের সাপোর্ট এজেন্টের সঙ্গে কথা বলুন।',
      '',
      'আপনার সমস্যার বিস্তারিত তথ্য ইতোমধ্যে প্রস্তুত করা হয়েছে। আপনাকে পুনরায় সবকিছু লিখতে হবে না।',
      '',
      `Ticket ID: ${ticketId}`,
    ].join('\n');
  }

  return [
    'Your issue requires assistance from one of our human support agents.',
    '',
    'A support ticket has been created for you. Click the button below to speak directly with our support agent on WhatsApp.',
    '',
    'The full details of your issue have already been prepared. You will not need to rewrite everything.',
    '',
    `Ticket ID: ${ticketId}`,
  ].join('\n');
}
