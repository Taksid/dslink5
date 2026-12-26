export type HumanSupportDepartment =
  | 'Starlink Technical Support'
  | 'Hardware & Replacement'
  | 'Payment & Billing'
  | 'Order & Delivery'
  | 'Sales & Product'
  | 'Account & Subscription'
  | 'Refund & Cancellation';

export const HUMAN_SUPPORT_DEPARTMENTS: readonly HumanSupportDepartment[] = [
  'Starlink Technical Support',
  'Hardware & Replacement',
  'Payment & Billing',
  'Order & Delivery',
  'Sales & Product',
  'Account & Subscription',
  'Refund & Cancellation',
] as const;

export interface HumanSupportDepartmentMeta {
  id: string;
  name: HumanSupportDepartment;
  expertLabel: string;
  description: string;
}

export const HUMAN_SUPPORT_DEPARTMENT_META: readonly HumanSupportDepartmentMeta[] = [
  {
    id: 'tech-support',
    name: 'Starlink Technical Support',
    expertLabel: 'Technical Support Experts',
    description: 'Starlink connectivity, satellite alignment, signal, speed, and network issues',
  },
  {
    id: 'hardware-replacement',
    name: 'Hardware & Replacement',
    expertLabel: 'Hardware Experts',
    description: 'Dish, router, cable, power supply, damage, warranty, and hardware failure',
  },
  {
    id: 'payment-billing',
    name: 'Payment & Billing',
    expertLabel: 'Payment & Billing Experts',
    description: 'Payment verification, missing payments, TrxID checks, and invoices',
  },
  {
    id: 'order-delivery',
    name: 'Order & Delivery',
    expertLabel: 'Order & Delivery Experts',
    description: 'Shipping, courier tracking, missing, delayed, or incorrect orders',
  },
  {
    id: 'sales-product',
    name: 'Sales & Product',
    expertLabel: 'Sales Experts',
    description: 'Product pricing, purchasing guidance, bulk quotes, and availability',
  },
  {
    id: 'account-subscription',
    name: 'Account & Subscription',
    expertLabel: 'Account Experts',
    description: 'Account access, activation, login issues, roaming, and subscription plans',
  },
  {
    id: 'refund-cancellation',
    name: 'Refund & Cancellation',
    expertLabel: 'Refund & Cancellation Experts',
    description: 'Refund requests, order cancellations, returns, and billing credits',
  },
] as const;

export type HumanSupportAvailability = 'Available' | 'Busy' | 'Offline';

export const HUMAN_SUPPORT_AVAILABILITIES: readonly HumanSupportAvailability[] = [
  'Available',
  'Busy',
  'Offline',
] as const;

export type HumanSupportPermission =
  | 'view_assigned'
  | 'reply_customer'
  | 'add_notes'
  | 'update_status'
  | 'reassign_tickets'
  | 'resolve_tickets'
  | 'view_all_departments'
  | 'manage_team';

export const HUMAN_SUPPORT_PERMISSIONS: readonly {
  id: HumanSupportPermission;
  label: string;
}[] = [
  { id: 'view_assigned', label: 'View Assigned Tickets' },
  { id: 'reply_customer', label: 'Reply to Customers' },
  { id: 'add_notes', label: 'Add Internal Notes' },
  { id: 'update_status', label: 'Update Ticket Status' },
  { id: 'reassign_tickets', label: 'Reassign Tickets' },
  { id: 'resolve_tickets', label: 'Resolve & Close Tickets' },
  { id: 'view_all_departments', label: 'View All Departments' },
  { id: 'manage_team', label: 'Manage Team Roster' },
] as const;

export const DEFAULT_AGENT_PERMISSIONS: HumanSupportPermission[] = [
  'view_assigned',
  'reply_customer',
  'add_notes',
  'update_status',
  'reassign_tickets',
  'resolve_tickets',
];

export interface HumanSupportAgentRecord {
  agentId: string;
  name: string;
  email: string;
  phone?: string;
  whatsappDigits?: string;
  roleTitle: string;
  location: string;
  departments: HumanSupportDepartment[];
  availability: HumanSupportAvailability;
  isVerified: boolean;
  permissions: HumanSupportPermission[];
  lastAssignedAt?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HumanSupportAgentWithMetrics extends HumanSupportAgentRecord {
  metrics: {
    activeTickets: number;
    awaitingAcceptTickets: number;
    inProgressTickets: number;
    resolvedTickets: number;
    totalAssignedTickets: number;
  };
}

export interface SupportTeamNotificationRecord {
  id: string;
  type: 'agent_assigned' | 'unassigned_queue_alert' | 'ticket_accepted' | 'ticket_reassigned';
  ticketId: string;
  department: HumanSupportDepartment | string;
  targetAgentId?: string;
  targetAgentName?: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface BangladeshiRosterTemplate {
  code: string;
  name: string;
  department: HumanSupportDepartment;
  roleTitle: string;
  city: string;
}

/**
 * Sample Bangladeshi human support roster templates (35 profiles across the 7 specialized departments).
 * IMPORTANT: These are onboarding templates ONLY — they are NEVER inserted as active/online/verified
 * accounts automatically and NEVER receive real customer tickets until an administrator explicitly
 * verifies and onboards the real employee with their real work email and marks them Available.
 */
export const BANGLADESHI_ROSTER_TEMPLATES: readonly BangladeshiRosterTemplate[] = [
  // 1. Starlink Technical Support (5)
  { code: 'BD-TECH-01', name: 'Tanvir Ahmed', department: 'Starlink Technical Support', roleTitle: 'Senior Starlink Technical Specialist', city: 'Dhaka' },
  { code: 'BD-TECH-02', name: 'Mahmud Hasan', department: 'Starlink Technical Support', roleTitle: 'Satellite Connectivity Engineer', city: 'Dhaka' },
  { code: 'BD-TECH-03', name: 'Rakib Hossain', department: 'Starlink Technical Support', roleTitle: 'Network & Telemetry Specialist', city: 'Chattogram' },
  { code: 'BD-TECH-04', name: 'Arif Rahman', department: 'Starlink Technical Support', roleTitle: 'Technical Support Specialist', city: 'Sylhet' },
  { code: 'BD-TECH-05', name: 'Sakib Mahmud', department: 'Starlink Technical Support', roleTitle: 'Field Connectivity Advisor', city: 'Dhaka' },

  // 2. Hardware & Replacement (5)
  { code: 'BD-HW-01', name: 'Mehedi Hasan', department: 'Hardware & Replacement', roleTitle: 'Hardware Diagnostics Lead', city: 'Dhaka' },
  { code: 'BD-HW-02', name: 'Fahim Ahmed', department: 'Hardware & Replacement', roleTitle: 'Dish & Router Replacement Specialist', city: 'Gazipur' },
  { code: 'BD-HW-03', name: 'Imran Hossain', department: 'Hardware & Replacement', roleTitle: 'Warranty & RMA Engineer', city: 'Dhaka' },
  { code: 'BD-HW-04', name: 'Asif Rahman', department: 'Hardware & Replacement', roleTitle: 'Hardware Support Specialist', city: 'Khulna' },
  { code: 'BD-HW-05', name: 'Nayeem Islam', department: 'Hardware & Replacement', roleTitle: 'Power & Cable Inspection Specialist', city: 'Chattogram' },

  // 3. Payment & Billing (5)
  { code: 'BD-PAY-01', name: 'Shakil Ahmed', department: 'Payment & Billing', roleTitle: 'Billing Verification Lead', city: 'Dhaka' },
  { code: 'BD-PAY-02', name: 'Rafiul Islam', department: 'Payment & Billing', roleTitle: 'Payment Reconciliation Specialist', city: 'Dhaka' },
  { code: 'BD-PAY-03', name: 'Sabbir Hossain', department: 'Payment & Billing', roleTitle: 'Invoice & Settlement Analyst', city: 'Rajshahi' },
  { code: 'BD-PAY-04', name: 'Farhan Ahmed', department: 'Payment & Billing', roleTitle: 'MFS & Bank Verification Executive', city: 'Dhaka' },
  { code: 'BD-PAY-05', name: 'Abdullah Hasan', department: 'Payment & Billing', roleTitle: 'Payment Support Specialist', city: 'Cumilla' },

  // 4. Order & Delivery (5)
  { code: 'BD-ORD-01', name: 'Saif Rahman', department: 'Order & Delivery', roleTitle: 'Fulfillment & Dispatch Lead', city: 'Dhaka' },
  { code: 'BD-ORD-02', name: 'Masud Rana', department: 'Order & Delivery', roleTitle: 'Courier Tracking Coordinator', city: 'Narayanganj' },
  { code: 'BD-ORD-03', name: 'Kamrul Hasan', department: 'Order & Delivery', roleTitle: 'Logistics Operations Specialist', city: 'Chattogram' },
  { code: 'BD-ORD-04', name: 'Shuvo Ahmed', department: 'Order & Delivery', roleTitle: 'Order Accuracy & Delivery Executive', city: 'Sylhet' },
  { code: 'BD-ORD-05', name: 'Faisal Mahmud', department: 'Order & Delivery', roleTitle: 'Dispatch Support Specialist', city: 'Dhaka' },

  // 5. Sales & Product (5)
  { code: 'BD-SLS-01', name: 'Nusrat Jahan', department: 'Sales & Product', roleTitle: 'Senior Sales Advisor', city: 'Dhaka' },
  { code: 'BD-SLS-02', name: 'Sadia Islam', department: 'Sales & Product', roleTitle: 'Product Consultation Specialist', city: 'Dhaka' },
  { code: 'BD-SLS-03', name: 'Sumaiya Akter', department: 'Sales & Product', roleTitle: 'Enterprise & Bulk Quote Advisor', city: 'Chattogram' },
  { code: 'BD-SLS-04', name: 'Farzana Rahman', department: 'Sales & Product', roleTitle: 'Starlink Kit Specialist', city: 'Dhaka' },
  { code: 'BD-SLS-05', name: 'Tanjila Ahmed', department: 'Sales & Product', roleTitle: 'Sales Support Executive', city: 'Rajshahi' },

  // 6. Account & Subscription (5)
  { code: 'BD-ACC-01', name: 'Sharmin Sultana', department: 'Account & Subscription', roleTitle: 'Account Access & Activation Lead', city: 'Dhaka' },
  { code: 'BD-ACC-02', name: 'Tasnim Jahan', department: 'Account & Subscription', roleTitle: 'Subscription & Roaming Specialist', city: 'Dhaka' },
  { code: 'BD-ACC-03', name: 'Mim Akter', department: 'Account & Subscription', roleTitle: 'Account Support Executive', city: 'Mymensingh' },
  { code: 'BD-ACC-04', name: 'Jannatul Ferdous', department: 'Account & Subscription', roleTitle: 'Plan Renewal & Billing Advisor', city: 'Sylhet' },
  { code: 'BD-ACC-05', name: 'Tamanna Islam', department: 'Account & Subscription', roleTitle: 'Activation Verification Specialist', city: 'Dhaka' },

  // 7. Refund & Cancellation (5)
  { code: 'BD-REF-01', name: 'Ayesha Siddika', department: 'Refund & Cancellation', roleTitle: 'Refund & Dispute Lead', city: 'Dhaka' },
  { code: 'BD-REF-02', name: 'Rukaiya Hasan', department: 'Refund & Cancellation', roleTitle: 'Cancellation Review Specialist', city: 'Dhaka' },
  { code: 'BD-REF-03', name: 'Sohana Rahman', department: 'Refund & Cancellation', roleTitle: 'Credits & Returns Executive', city: 'Barishal' },
  { code: 'BD-REF-04', name: 'Mst. Rima Akter', department: 'Refund & Cancellation', roleTitle: 'Policy & Resolution Specialist', city: 'Rangpur' },
  { code: 'BD-REF-05', name: 'Afrin Sultana', department: 'Refund & Cancellation', roleTitle: 'Customer Retention & Refund Advisor', city: 'Dhaka' },
] as const;

export function normalizeDepartmentName(raw?: string | null): HumanSupportDepartment {
  const s = String(raw || '').toLowerCase();
  if (/(refund|cancel|return|credit|রিফান্ড|বাতিল)/i.test(s)) return 'Refund & Cancellation';
  if (/(hardware|warranty|replace|rma|dish|router|cable|power|হার্ডওয়্যার|ওয়ারেন্টি|রিপ্লেস)/i.test(s)) {
    return 'Hardware & Replacement';
  }
  if (/(payment|billing|invoice|trxid|bkash|nagad|পেমেন্ট|বিলিং|ইনভয়েস)/i.test(s)) {
    return 'Payment & Billing';
  }
  if (/(order|delivery|shipping|courier|logistics|track|অর্ডার|ডেলিভারি|কুরিয়ার)/i.test(s)) {
    return 'Order & Delivery';
  }
  if (/(sales|product|pricing|quote|bulk|বিক্রি|সেলস|দাম)/i.test(s)) {
    return 'Sales & Product';
  }
  if (/(account|subscription|activation|login|roam|অ্যাকাউন্ট|সাবস্ক্রিপশন|অ্যাক্টিভ)/i.test(s)) {
    return 'Account & Subscription';
  }
  return 'Starlink Technical Support';
}

export interface VirtualAgentPersona {
  id: string;
  name: string;
  roleTitle: 'DSLink Customer Support';
  department: HumanSupportDepartment;
  city: string;
  isVirtualAgent: true;
}

/**
 * Pool of 35 Bangladeshi AI-powered virtual support agent personas.
 * Kept strictly separate from real verified human employee accounts in humanSupportTeamServer.ts.
 */
export const VIRTUAL_SUPPORT_PERSONAS: readonly VirtualAgentPersona[] =
  BANGLADESHI_ROSTER_TEMPLATES.map((tpl) => ({
    id: tpl.code.toLowerCase(),
    name: tpl.name,
    roleTitle: 'DSLink Customer Support' as const,
    department: tpl.department,
    city: tpl.city,
    isVirtualAgent: true as const,
  }));

export function getVirtualAgentPersonaById(id?: string | null): VirtualAgentPersona | undefined {
  if (!id) return undefined;
  const clean = String(id).trim().toLowerCase();
  return VIRTUAL_SUPPORT_PERSONAS.find((p) => p.id === clean);
}

export function pickRandomVirtualAgentPersona(excludeId?: string | null): VirtualAgentPersona {
  const cleanExclude = String(excludeId || '').trim().toLowerCase();
  const pool = cleanExclude
    ? VIRTUAL_SUPPORT_PERSONAS.filter((p) => p.id !== cleanExclude)
    : VIRTUAL_SUPPORT_PERSONAS;
  const activePool = pool.length > 0 ? pool : VIRTUAL_SUPPORT_PERSONAS;
  return activePool[Math.floor(Math.random() * activePool.length)];
}

export function buildVirtualPersonaWelcome(personaName: string, lang: 'bn' | 'en'): string {
  const clean = String(personaName || '').trim() || VIRTUAL_SUPPORT_PERSONAS[0].name;
  return lang === 'bn'
    ? `হ্যালো! আমি ${clean}, DSLink Customer Support থেকে বলছি। কীভাবে সাহায্য করতে পারি?`
    : `Hi! I'm ${clean} from DSLink Customer Support. How can I help you today?`;
}

