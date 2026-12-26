/**
 * Shared TypeScript types and constants for the DSLink AI Operations System.
 * Pure TypeScript / data definitions (zero React/DOM imports) so this module
 * is safe for both server-side Express/Vercel bundles and frontend components.
 */

export type AIOpsLanguage = 'bn' | 'en' | 'ur' | 'hi';

export type NamedAIAgentId =
  | 'nadia'
  | 'sami'
  | 'rafi'
  | 'tania'
  | 'arif'
  | 'farah'
  | 'ai_operations';

export type AIOpsAgentRole =
  | 'customer_support'
  | 'sales'
  | 'technical_expert'
  | 'supervisor'
  | 'developer'
  | 'orders'
  | 'payments'
  | 'inventory'
  | 'courier'
  | 'management'
  | 'ai_operations';

export type AIOpsToolName =
  // Nadia (AI Live Support) tools
  | 'get_catalog_and_faqs'
  | 'get_order_public_status'
  | 'create_or_update_support_ticket'
  | 'route_to_specialist'
  | 'request_human_handoff'
  // Sami (AI Sales) tools
  | 'recommend_kit_and_plan'
  | 'calculate_order_quote'
  | 'create_order_draft'
  | 'generate_whatsapp_handoff'
  // Rafi (AI Technical Expert) tools
  | 'troubleshoot_starlink_kit'
  // Tania (AI Supervisor) tools
  | 'pause_or_resume_conversation_ai'
  // Arif (AI Developer) tools
  | 'monitor_application_errors'
  | 'prepare_draft_fix'
  // Farah (AI CEO) tools
  | 'get_daily_operations_summary'
  | 'send_owner_daily_summary'
  | 'list_owner_approvals'
  | 'resolve_owner_approval'
  | 'audit_log_query'
  // AI Operations (Orders, Payments, Inventory, Courier) tools
  | 'get_order_details'
  | 'verify_draft_association'
  | 'confirm_order_from_draft'
  | 'transition_order_state'
  | 'request_cancellation_or_return'
  | 'get_payment_config_and_status'
  | 'open_payment_review'
  | 'verify_prepaid_payment'
  | 'approve_bd_cod'
  | 'request_owner_approval'
  | 'check_stock_availability'
  | 'reserve_inventory'
  | 'release_inventory'
  | 'adjust_stock_level'
  | 'validate_parcel_and_address'
  | 'lookup_existing_consignment'
  | 'book_courier_consignment'
  | 'request_courier_pickup'
  | 'sync_courier_tracking'
  | 'create_pickup_exception_task';

export interface NamedAIAgentProfile {
  id: NamedAIAgentId;
  agentId: NamedAIAgentId;
  role: AIOpsAgentRole;
  name: string;
  displayName: string;
  roleTitleEn: string;
  roleTitleBn: string;
  labelEn: string;
  labelBn: string;
  greetingBn: string;
  greetingEn: string;
  responsibility: string;
  responsibilityEn: string;
  responsibilityBn: string;
  responsibilitiesEn: string[];
  responsibilitiesBn: string[];
  permissions: string[];
  allowedTools: AIOpsToolName[];
  enabled: boolean;
  requiresOwnerApprovalForChanges?: boolean;
  status: 'online' | 'busy' | 'paused';
}

export const NAMED_AI_TEAM_BY_ID: Record<NamedAIAgentId, NamedAIAgentProfile> = {
  nadia: {
    id: 'nadia',
    agentId: 'nadia',
    role: 'customer_support',
    name: 'Nadia',
    displayName: 'Nadia',
    roleTitleEn: 'AI Live Support',
    roleTitleBn: 'AI লাইভ সাপোর্ট',
    labelEn: 'Nadia, AI Live Support',
    labelBn: 'Nadia, AI লাইভ সাপোর্ট',
    greetingBn: 'হ্যালো, আমি Nadia, DSLink Support থেকে। কীভাবে সাহায্য করতে পারি?',
    greetingEn: "Hello, I'm Nadia from DSLink Support. How can I help you?",
    responsibility:
      'First contact for customers. Answers questions, creates support tickets, and routes issues to the right specialist.',
    responsibilityEn:
      'First contact for customers. Answers questions, creates support tickets, and routes issues to the right specialist.',
    responsibilityBn:
      'গ্রাহকদের প্রথম যোগাযোগ। প্রশ্নের উত্তর দেন, সাপোর্ট টিকিট তৈরি করেন এবং সঠিক বিশেষজ্ঞের কাছে রাউট করেন।',
    responsibilitiesEn: [
      'First contact for customers',
      'Answers questions & creates support tickets',
      'Routes issues to Sami, Rafi, Tania, or AI Operations',
    ],
    responsibilitiesBn: [
      'গ্রাহকদের প্রথম যোগাযোগ ও প্রশ্নের উত্তর প্রদান',
      'সাপোর্ট টিকিট তৈরি ও আপডেট',
      'সঠিক বিশেষজ্ঞের কাছে সমস্যা রাউট করা',
    ],
    permissions: [
      'Read public catalog & FAQs',
      'Create & update support tickets',
      'Route conversations to Sami, Rafi, Tania, or AI Operations',
      'Verify customer identity before private order lookup',
    ],
    allowedTools: [
      'get_catalog_and_faqs',
      'get_order_public_status',
      'create_or_update_support_ticket',
      'route_to_specialist',
      'request_human_handoff',
    ],
    enabled: true,
    status: 'online',
  },
  sami: {
    id: 'sami',
    agentId: 'sami',
    role: 'sales',
    name: 'Sami',
    displayName: 'Sami',
    roleTitleEn: 'AI Sales',
    roleTitleBn: 'AI সেলস',
    labelEn: 'Sami, AI Sales',
    labelBn: 'Sami, AI সেলস',
    greetingBn:
      'হ্যালো, আমি Sami, DSLink-এর AI সেলস। কোন Starlink কিট বা প্ল্যানটি আপনার জন্য সেরা হবে তা জানাতে সাহায্য করছি।',
    greetingEn:
      'Hello, I am Sami, DSLink AI Sales. I can help you compare Starlink kits and plans, check stock, and prepare an order draft.',
    responsibility:
      'Helps customers compare kits and plans, checks prices and stock, and prepares order drafts for customer confirmation.',
    responsibilityEn:
      'Helps customers compare kits and plans, checks prices and stock, and prepares order drafts for customer confirmation.',
    responsibilityBn:
      'কিট ও প্ল্যান তুলনা, দাম ও স্টক চেক এবং গ্রাহকের কনফার্মেশনের জন্য অর্ডার ড্রাফট প্রস্তুত করেন।',
    responsibilitiesEn: [
      'Compare Starlink kits and service plans',
      'Check live prices and SKU stock availability',
      'Prepare order drafts for customer confirmation',
    ],
    responsibilitiesBn: [
      'Starlink কিট ও সার্ভিস প্ল্যান তুলনা',
      'লাইভ দাম ও স্টক যাচাই',
      'গ্রাহকের কনফার্মেশনের জন্য অর্ডার ড্রাফট তৈরি',
    ],
    permissions: [
      'Read real-time product pricing & SKU stock',
      'Compare Starlink kits & monthly plans',
      'Create order drafts for customer confirmation',
      'Cannot mark orders paid or bypass checkout validation',
    ],
    allowedTools: [
      'get_catalog_and_faqs',
      'recommend_kit_and_plan',
      'check_stock_availability',
      'calculate_order_quote',
      'create_order_draft',
      'generate_whatsapp_handoff',
    ],
    enabled: true,
    status: 'online',
  },
  rafi: {
    id: 'rafi',
    agentId: 'rafi',
    role: 'technical_expert',
    name: 'Rafi',
    displayName: 'Rafi',
    roleTitleEn: 'AI Technical Expert',
    roleTitleBn: 'AI টেকনিক্যাল এক্সপার্ট',
    labelEn: 'Rafi, AI Technical Expert',
    labelBn: 'Rafi, AI টেকনিক্যাল এক্সপার্ট',
    greetingBn:
      'হ্যালো, আমি Rafi, DSLink-এর AI টেকনিক্যাল এক্সপার্ট। আপনার Starlink হার্ডওয়্যার, পাওয়ার, Wi-Fi বা কানেক্টিভিটি সমস্যাটি সমাধানে সাহায্য করছি।',
    greetingEn:
      'Hello, I am Rafi, DSLink AI Technical Expert. I can help troubleshoot your Starlink hardware, power, Wi-Fi, activation, and connectivity.',
    responsibility:
      'Troubleshoots Starlink hardware, power, Wi-Fi, activation, and connectivity using approved support guides.',
    responsibilityEn:
      'Troubleshoots Starlink hardware, power, Wi-Fi, activation, and connectivity using approved support guides.',
    responsibilityBn:
      'অনুমোদিত সাপোর্ট গাইড ব্যবহার করে Starlink হার্ডওয়্যার, পাওয়ার, Wi-Fi, অ্যাক্টিভেশন এবং কানেক্টিভিটি সমস্যা সমাধান করেন।',
    responsibilitiesEn: [
      'Troubleshoot Starlink dish, router, power, and cables',
      'Guide Wi-Fi setup, activation, and sky alignment',
      'Log completed troubleshooting steps onto support tickets',
    ],
    responsibilitiesBn: [
      'Starlink ডিশ, রাউটার, পাওয়ার ও ক্যাবল ট্রাবলশুটিং',
      'Wi-Fi সেটআপ, অ্যাক্টিভেশন ও সিগন্যাল গাইডেন্স',
      'সাপোর্ট টিকিটে সম্পন্ন ট্রাবলশুটিং ধাপ সংরক্ষণ',
    ],
    permissions: [
      'Run guided Starlink hardware, power, Wi-Fi & activation diagnostics',
      'Record completed troubleshooting steps on support tickets',
      'Escalate unresolved technical cases to Tania / Specialist Queue',
    ],
    allowedTools: [
      'get_catalog_and_faqs',
      'troubleshoot_starlink_kit',
      'create_or_update_support_ticket',
      'request_human_handoff',
    ],
    enabled: true,
    status: 'online',
  },
  tania: {
    id: 'tania',
    agentId: 'tania',
    role: 'supervisor',
    name: 'Tania',
    displayName: 'Tania',
    roleTitleEn: 'AI Supervisor',
    roleTitleBn: 'AI সুপারভাইজার',
    labelEn: 'Tania, AI Supervisor',
    labelBn: 'Tania, AI সুপারভাইজার',
    greetingBn:
      'হ্যালো, আমি Tania, DSLink-এর AI সুপারভাইজার। আপনার কেসটি আমি রিভিউ করেছি এবং বিশেষজ্ঞ টিমের কাছে হস্তান্তর করছি।',
    greetingEn:
      'Hello, I am Tania, DSLink AI Supervisor. I have reviewed your case and prepared a specialist handoff.',
    responsibility:
      'Reviews unresolved cases and hands off cases that require staff access or judgment.',
    responsibilityEn:
      'Reviews unresolved cases and hands off cases that require staff access or judgment.',
    responsibilityBn:
      'অমীমাংসিত কেস রিভিউ করেন এবং যেগুলোতে স্টাফ অ্যাক্সেস বা সিদ্ধান্ত প্রয়োজন সেগুলো বিশেষজ্ঞ টিমে হ্যান্ডঅফ করেন।',
    responsibilitiesEn: [
      'Review unresolved troubleshooting & support cases',
      'Create DS-1234 support tickets & trigger WhatsApp Specialist Handoff',
      'Coordinate staff takeover and pause AI replies while staff control is active',
    ],
    responsibilitiesBn: [
      'অমীমাংসিত কেস রিভিউ ও মূল্যায়ন',
      'DS-1234 টিকিট তৈরি ও বিশেষজ্ঞ WhatsApp হ্যান্ডঅফ',
      'স্টাফ টেকওভার চলাকালীন AI রিপ্লাই বিরত রাখা',
    ],
    permissions: [
      'Review unresolved customer conversations & tickets',
      'Assign tickets to specialist queues & trigger WhatsApp Specialist Handoff',
      'Coordinate staff takeover and pause AI automation on active staff threads',
    ],
    allowedTools: [
      'get_order_details',
      'create_or_update_support_ticket',
      'request_human_handoff',
      'pause_or_resume_conversation_ai',
      'generate_whatsapp_handoff',
    ],
    enabled: true,
    status: 'online',
  },
  arif: {
    id: 'arif',
    agentId: 'arif',
    role: 'developer',
    name: 'Arif',
    displayName: 'Arif',
    roleTitleEn: 'AI Developer',
    roleTitleBn: 'AI ডেভেলপার',
    labelEn: 'Arif, AI Developer',
    labelBn: 'Arif, AI ডেভেলপার',
    greetingBn:
      'হ্যালো, আমি Arif, DSLink-এর AI ডেভেলপার। আমি অ্যাপ্লিকেশন এরর মনিটর করি এবং ওনার অ্যাপ্রুভালের জন্য ড্রাফট ফিক্স প্রস্তুত করি।',
    greetingEn:
      'Hello, I am Arif, DSLink AI Developer. I monitor application errors and prepare draft fixes that require owner approval before production changes.',
    responsibility:
      'Monitors application errors and prepares draft fixes. Require owner approval for production changes.',
    responsibilityEn:
      'Monitors application errors and prepares draft fixes. Require owner approval for production changes.',
    responsibilityBn:
      'অ্যাপ্লিকেশন এরর মনিটর করেন এবং ড্রাফট ফিক্স প্রস্তুত করেন। প্রোডাকশন পরিবর্তনের জন্য ওনার অ্যাপ্রুভাল বাধ্যতামূলক।',
    responsibilitiesEn: [
      'Monitor application runtime & API errors',
      'Prepare root-cause analysis and draft fixes',
      'Require Owner Approval before any production change',
    ],
    responsibilitiesBn: [
      'অ্যাপ্লিকেশন ও API এরর মনিটরিং',
      'রুট-কজ বিশ্লেষণ ও ড্রাফট ফিক্স তৈরি',
      'প্রোডাকশন পরিবর্তনের আগে ওনার অ্যাপ্রুভাল নিশ্চিতকরণ',
    ],
    permissions: [
      'Monitor runtime & API application errors',
      'Prepare isolated draft code/configuration fixes',
      'Must request Owner Approval before any production change is applied',
    ],
    allowedTools: [
      'monitor_application_errors',
      'prepare_draft_fix',
      'request_owner_approval',
      'audit_log_query',
    ],
    enabled: true,
    requiresOwnerApprovalForChanges: true,
    status: 'online',
  },
  farah: {
    id: 'farah',
    agentId: 'farah',
    role: 'management',
    name: 'Farah',
    displayName: 'Farah',
    roleTitleEn: 'AI CEO',
    roleTitleBn: 'AI সিইও',
    labelEn: 'Farah, AI CEO',
    labelBn: 'Farah, AI সিইও',
    greetingBn:
      'হ্যালো, আমি Farah, DSLink-এর AI সিইও। আমি এজেন্টদের সমন্বয় করি এবং প্রতিদিনের অপারেশনস সামারি তদারকি করি।',
    greetingEn:
      'Hello, I am Farah, DSLink AI CEO. I coordinate all AI agents and compile daily owner summaries of sales, orders, support, inventory, and operational failures.',
    responsibility:
      'Coordinates agents and sends the owner daily summaries of sales, orders, support, inventory, and operational failures.',
    responsibilityEn:
      'Coordinates agents and sends the owner daily summaries of sales, orders, support, inventory, and operational failures.',
    responsibilityBn:
      'সব এজেন্টের সমন্বয় করেন এবং সেলস, অর্ডার, সাপোর্ট, ইনভেন্টরি ও অপারেশনাল ব্যর্থতার দৈনিক সামারি ওনারকে পাঠান।',
    responsibilitiesEn: [
      'Coordinate all Named AI Team agents & background queues',
      'Send owner daily summaries of sales, orders, support, inventory, and failures',
      'Oversee Owner Approval queue and operational SLA health',
    ],
    responsibilitiesBn: [
      'সকল AI এজেন্ট ও ব্যাকগ্রাউন্ড কিউ সমন্বয়',
      'সেলস, অর্ডার, সাপোর্ট, ইনভেন্টরি ও ব্যর্থতার দৈনিক সামারি প্রেরণ',
      'ওনার অ্যাপ্রুভাল ও অপারেশনাল হেলথ তদারকি',
    ],
    permissions: [
      'Coordinate all AI team agents & monitor queue health',
      'Generate & dispatch daily owner executive summaries',
      'Manage Owner Approval queues and audit logs',
    ],
    allowedTools: [
      'get_daily_operations_summary',
      'send_owner_daily_summary',
      'list_owner_approvals',
      'resolve_owner_approval',
      'pause_or_resume_conversation_ai',
      'audit_log_query',
    ],
    enabled: true,
    status: 'online',
  },
  ai_operations: {
    id: 'ai_operations',
    agentId: 'ai_operations',
    role: 'ai_operations',
    name: 'AI Operations',
    displayName: 'AI Operations',
    roleTitleEn: 'AI Operations',
    roleTitleBn: 'AI অপারেশনস',
    labelEn: 'AI Operations',
    labelBn: 'AI অপারেশনস',
    greetingBn:
      'হ্যালো, আমি DSLink AI Operations। পেমেন্ট ভেরিফিকেশন, কুরিয়ার পিকআপ, ট্র্যাকিং এবং ইনভেন্টরি রেকর্ড পরিচালনা করছি।',
    greetingEn:
      'Hello, I am DSLink AI Operations. I handle payment verification, eligible courier pickups, tracking updates, and inventory records.',
    responsibility:
      'Handles payment verification, eligible courier pickups, tracking updates, and inventory records through configured integrations.',
    responsibilityEn:
      'Handles payment verification, eligible courier pickups, tracking updates, and inventory records through configured integrations.',
    responsibilityBn:
      'কনফিগার করা ইন্টিগ্রেশনের মাধ্যমে পেমেন্ট ভেরিফিকেশন, উপযুক্ত কুরিয়ার পিকআপ, ট্র্যাকিং আপডেট এবং ইনভেন্টরি রেকর্ড পরিচালনা করে।',
    responsibilitiesEn: [
      'Verify payments and open payment proof reviews',
      'Book eligible courier pickups and sync tracking updates',
      'Maintain atomic inventory reservations and SKU records',
    ],
    responsibilitiesBn: [
      'পেমেন্ট ভেরিফিকেশন ও পেমেন্ট প্রুফ রিভিউ',
      'উপযুক্ত কুরিয়ার পিকআপ বুকিং ও ট্র্যাকিং আপডেট',
      'অ্যাটমিক ইনভেন্টরি রিজার্ভেশন ও স্টক রেকর্ড সংরক্ষণ',
    ],
    permissions: [
      'Verify prepaid payments & open screenshot/TrxID reviews',
      'Approve eligible Bangladesh hardware purchase COD',
      'Book Steadfast/carrier consignments & request pickups on Packed orders',
      'Maintain atomic SKU stock reservations & inventory ledger',
    ],
    allowedTools: [
      'get_order_details',
      'verify_draft_association',
      'confirm_order_from_draft',
      'transition_order_state',
      'request_cancellation_or_return',
      'get_payment_config_and_status',
      'open_payment_review',
      'verify_prepaid_payment',
      'approve_bd_cod',
      'request_owner_approval',
      'check_stock_availability',
      'reserve_inventory',
      'release_inventory',
      'adjust_stock_level',
      'validate_parcel_and_address',
      'lookup_existing_consignment',
      'book_courier_consignment',
      'request_courier_pickup',
      'sync_courier_tracking',
      'create_pickup_exception_task',
    ],
    enabled: true,
    status: 'online',
  },
};

export const DEFAULT_NAMED_AI_TEAM: NamedAIAgentProfile[] = [
  NAMED_AI_TEAM_BY_ID.nadia,
  NAMED_AI_TEAM_BY_ID.sami,
  NAMED_AI_TEAM_BY_ID.rafi,
  NAMED_AI_TEAM_BY_ID.tania,
  NAMED_AI_TEAM_BY_ID.arif,
  NAMED_AI_TEAM_BY_ID.farah,
  NAMED_AI_TEAM_BY_ID.ai_operations,
];

export const AGENT_ROLE_METADATA: Record<
  AIOpsAgentRole,
  {
    role: AIOpsAgentRole;
    agentId: NamedAIAgentId;
    name: string;
    roleTitleEn: string;
    roleTitleBn: string;
    labelEn: string;
    labelBn: string;
    responsibility: string;
    allowedTools: readonly AIOpsToolName[];
  }
> = {
  customer_support: {
    role: 'customer_support',
    agentId: 'nadia',
    name: NAMED_AI_TEAM_BY_ID.nadia.name,
    roleTitleEn: NAMED_AI_TEAM_BY_ID.nadia.roleTitleEn,
    roleTitleBn: NAMED_AI_TEAM_BY_ID.nadia.roleTitleBn,
    labelEn: NAMED_AI_TEAM_BY_ID.nadia.labelEn,
    labelBn: NAMED_AI_TEAM_BY_ID.nadia.labelBn,
    responsibility: NAMED_AI_TEAM_BY_ID.nadia.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.nadia.allowedTools,
  },
  sales: {
    role: 'sales',
    agentId: 'sami',
    name: NAMED_AI_TEAM_BY_ID.sami.name,
    roleTitleEn: NAMED_AI_TEAM_BY_ID.sami.roleTitleEn,
    roleTitleBn: NAMED_AI_TEAM_BY_ID.sami.roleTitleBn,
    labelEn: NAMED_AI_TEAM_BY_ID.sami.labelEn,
    labelBn: NAMED_AI_TEAM_BY_ID.sami.labelBn,
    responsibility: NAMED_AI_TEAM_BY_ID.sami.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.sami.allowedTools,
  },
  technical_expert: {
    role: 'technical_expert',
    agentId: 'rafi',
    name: NAMED_AI_TEAM_BY_ID.rafi.name,
    roleTitleEn: NAMED_AI_TEAM_BY_ID.rafi.roleTitleEn,
    roleTitleBn: NAMED_AI_TEAM_BY_ID.rafi.roleTitleBn,
    labelEn: NAMED_AI_TEAM_BY_ID.rafi.labelEn,
    labelBn: NAMED_AI_TEAM_BY_ID.rafi.labelBn,
    responsibility: NAMED_AI_TEAM_BY_ID.rafi.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.rafi.allowedTools,
  },
  supervisor: {
    role: 'supervisor',
    agentId: 'tania',
    name: NAMED_AI_TEAM_BY_ID.tania.name,
    roleTitleEn: NAMED_AI_TEAM_BY_ID.tania.roleTitleEn,
    roleTitleBn: NAMED_AI_TEAM_BY_ID.tania.roleTitleBn,
    labelEn: NAMED_AI_TEAM_BY_ID.tania.labelEn,
    labelBn: NAMED_AI_TEAM_BY_ID.tania.labelBn,
    responsibility: NAMED_AI_TEAM_BY_ID.tania.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.tania.allowedTools,
  },
  developer: {
    role: 'developer',
    agentId: 'arif',
    name: NAMED_AI_TEAM_BY_ID.arif.name,
    roleTitleEn: NAMED_AI_TEAM_BY_ID.arif.roleTitleEn,
    roleTitleBn: NAMED_AI_TEAM_BY_ID.arif.roleTitleBn,
    labelEn: NAMED_AI_TEAM_BY_ID.arif.labelEn,
    labelBn: NAMED_AI_TEAM_BY_ID.arif.labelBn,
    responsibility: NAMED_AI_TEAM_BY_ID.arif.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.arif.allowedTools,
  },
  management: {
    role: 'management',
    agentId: 'farah',
    name: NAMED_AI_TEAM_BY_ID.farah.name,
    roleTitleEn: NAMED_AI_TEAM_BY_ID.farah.roleTitleEn,
    roleTitleBn: NAMED_AI_TEAM_BY_ID.farah.roleTitleBn,
    labelEn: NAMED_AI_TEAM_BY_ID.farah.labelEn,
    labelBn: NAMED_AI_TEAM_BY_ID.farah.labelBn,
    responsibility: NAMED_AI_TEAM_BY_ID.farah.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.farah.allowedTools,
  },
  ai_operations: {
    role: 'ai_operations',
    agentId: 'ai_operations',
    name: NAMED_AI_TEAM_BY_ID.ai_operations.name,
    roleTitleEn: NAMED_AI_TEAM_BY_ID.ai_operations.roleTitleEn,
    roleTitleBn: NAMED_AI_TEAM_BY_ID.ai_operations.roleTitleBn,
    labelEn: NAMED_AI_TEAM_BY_ID.ai_operations.labelEn,
    labelBn: NAMED_AI_TEAM_BY_ID.ai_operations.labelBn,
    responsibility: NAMED_AI_TEAM_BY_ID.ai_operations.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.ai_operations.allowedTools,
  },
  orders: {
    role: 'orders',
    agentId: 'ai_operations',
    name: 'AI Operations',
    roleTitleEn: 'AI Operations (Orders)',
    roleTitleBn: 'AI অপারেশনস (অর্ডার)',
    labelEn: 'AI Operations (Orders)',
    labelBn: 'AI অপারেশনস (অর্ডার)',
    responsibility: NAMED_AI_TEAM_BY_ID.ai_operations.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.ai_operations.allowedTools,
  },
  payments: {
    role: 'payments',
    agentId: 'ai_operations',
    name: 'AI Operations',
    roleTitleEn: 'AI Operations (Payments)',
    roleTitleBn: 'AI অপারেশনস (পেমেন্ট)',
    labelEn: 'AI Operations (Payments)',
    labelBn: 'AI অপারেশনস (পেমেন্ট)',
    responsibility: NAMED_AI_TEAM_BY_ID.ai_operations.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.ai_operations.allowedTools,
  },
  inventory: {
    role: 'inventory',
    agentId: 'ai_operations',
    name: 'AI Operations',
    roleTitleEn: 'AI Operations (Inventory)',
    roleTitleBn: 'AI অপারেশনস (ইনভেন্টরি)',
    labelEn: 'AI Operations (Inventory)',
    labelBn: 'AI অপারেশনস (ইনভেন্টরি)',
    responsibility: NAMED_AI_TEAM_BY_ID.ai_operations.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.ai_operations.allowedTools,
  },
  courier: {
    role: 'courier',
    agentId: 'ai_operations',
    name: 'AI Operations',
    roleTitleEn: 'AI Operations (Courier)',
    roleTitleBn: 'AI অপারেশনস (কুরিয়ার)',
    labelEn: 'AI Operations (Courier)',
    labelBn: 'AI অপারেশনস (কুরিয়ার)',
    responsibility: NAMED_AI_TEAM_BY_ID.ai_operations.responsibility,
    allowedTools: NAMED_AI_TEAM_BY_ID.ai_operations.allowedTools,
  },
};

export type AIOpsOrderLifecycleStage =
  | 'Draft'
  | 'Awaiting Confirmation'
  | 'Awaiting Payment'
  | 'COD Approved'
  | 'Ready for Fulfillment'
  | 'Packed'
  | 'Pickup Requested'
  | 'Picked Up'
  | 'In Transit'
  | 'Delivered'
  | 'Cancelled'
  | 'Failed Delivery'
  | 'Returned'
  | 'Refunded';

export const CANONICAL_ORDER_LIFECYCLE_STAGES: readonly AIOpsOrderLifecycleStage[] = [
  'Draft',
  'Awaiting Confirmation',
  'Awaiting Payment',
  'COD Approved',
  'Ready for Fulfillment',
  'Packed',
  'Pickup Requested',
  'Picked Up',
  'In Transit',
  'Delivered',
] as const;

export const ALLOWED_ORDER_STAGE_TRANSITIONS: Record<
  AIOpsOrderLifecycleStage,
  readonly AIOpsOrderLifecycleStage[]
> = {
  Draft: ['Awaiting Confirmation', 'Cancelled'],
  'Awaiting Confirmation': ['Awaiting Payment', 'COD Approved', 'Cancelled'],
  'Awaiting Payment': ['Ready for Fulfillment', 'Cancelled'],
  'COD Approved': ['Ready for Fulfillment', 'Cancelled'],
  'Ready for Fulfillment': ['Packed', 'Cancelled'],
  Packed: ['Pickup Requested', 'Cancelled'],
  'Pickup Requested': ['Picked Up', 'Packed', 'Cancelled'],
  'Picked Up': ['In Transit', 'Failed Delivery', 'Returned'],
  'In Transit': ['Delivered', 'Failed Delivery', 'Returned'],
  Delivered: ['Returned', 'Refunded'],
  'Failed Delivery': ['Returned', 'Pickup Requested', 'Cancelled'],
  Returned: ['Refunded'],
  Cancelled: ['Refunded'],
  Refunded: [],
};

export type OmnichannelSource =
  | 'website_chat'
  | 'facebook_comment'
  | 'facebook_messenger'
  | 'whatsapp';

export interface OmnichannelMessageTurn {
  id: string;
  sender: 'customer' | 'ai_agent' | 'staff' | 'system';
  agentRole?: AIOpsAgentRole;
  staffActor?: string;
  text: string;
  language: AIOpsLanguage;
  isVoiceNote?: boolean;
  voiceTranscript?: string;
  attachmentUrl?: string;
  attachmentType?: 'image' | 'audio' | 'document';
  isPublicCommentReply?: boolean;
  timestamp: string;
}

export interface OmnichannelConversationRecord {
  conversationId: string;
  channel: OmnichannelSource;
  externalSenderId: string; // PSID, WhatsApp phone digits, or web session ID
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  preferredLanguage: AIOpsLanguage;
  activeAgentRole: AIOpsAgentRole;
  aiPaused: boolean;
  pausedByStaff?: string;
  pausedReason?: string;
  linkedDraftRef?: string;
  linkedOrderId?: string;
  linkedTicketId?: string;
  whatsappAccountId?: string;
  whatsappAccountName?: string;
  whatsappAccountNumber?: string;
  talkToHumanWhatsappUrl: string;
  lastActivityAt: string;
  createdAt: string;
  messages: OmnichannelMessageTurn[];
}

export interface ServerOrderDraftRecord {
  draftRef: string; // Short reference e.g. DRF-9K4M2X
  accessPin: string; // 4-digit PIN or session secret for customer association check
  customerSessionId: string;
  customerPhone?: string;
  customerName?: string;
  customerEmail?: string;
  channel: OmnichannelSource;
  productId: string;
  productName: string;
  variantLabel: string;
  isRental: boolean;
  quantity: number;
  servicePlanId?: string;
  servicePlanName?: string;
  servicePlanFeeBdt: number;
  installationFeeBdt: number;
  unitPriceBdt: number;
  hardwareSubtotalBdt: number;
  rentalActivationFeeBdt: number;
  deliveryRegion: 'BD_DHAKA' | 'BD_OUTSIDE_DHAKA' | 'INTERNATIONAL';
  countryIso2: string;
  deliveryAddress: string;
  shippingFeeBdt: number;
  totalPayableBdt: number;
  paymentMethod: 'bangla_qr' | 'dslink_pay' | 'cod' | 'card';
  stage: AIOpsOrderLifecycleStage;
  confirmedOrderId?: string;
  whatsappHandoffUrl: string;
  whatsappPrefilledText: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export interface InventorySkuLedgerItem {
  productId: string;
  sku: string;
  productName: string;
  isRental: boolean;
  unitPriceBdt: number;
  availableStock: number;
  reservedStock: number;
  soldStock: number;
  lowStockThreshold: number;
  updatedAt: string;
}

export interface StockReservationRecord {
  reservationId: string;
  orderId: string;
  draftRef?: string;
  productId: string;
  sku: string;
  quantity: number;
  status: 'active' | 'committed' | 'released';
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  releasedReason?: string;
}

export interface PaymentReviewRecord {
  reviewId: string; // e.g. PRM-20261204-0001
  orderId: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: 'bangla_qr' | 'dslink_pay' | 'bank_transfer' | 'cod';
  submittedAmountBdt: number;
  expectedAmountBdt: number;
  transactionId?: string;
  screenshotUrl?: string;
  customerMessage?: string;
  channel: OmnichannelSource;
  status: 'pending_review' | 'verified' | 'rejected' | 'awaiting_owner_override';
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type OwnerApprovalType =
  | 'refund'
  | 'manual_payment_override'
  | 'price_exception'
  | 'production_code_fix';

export interface OwnerApprovalRequestRecord {
  approvalId: string; // e.g. APR-20261204-0001
  type: OwnerApprovalType;
  orderId: string;
  requestedBy: string; // agent role or staff email
  amountBdt: number;
  originalAmountBdt?: number;
  reason: string;
  draftFixId?: string;
  proposedPatchSummary?: string;
  status: 'pending_owner' | 'approved' | 'rejected';
  resolvedByOwner?: string;
  resolutionNote?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface CourierConsignmentBookingRecord {
  bookingId: string;
  orderId: string;
  provider: 'steadfast' | 'dhl_intl';
  merchantInvoice: string;
  consignmentId: string;
  pickupReference: string;
  trackingCode: string;
  trackingLink: string;
  labelUrl: string;
  warehousePickupAddress: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  parcelSummary: string;
  codCollectionAmountBdt: number;
  orderTotalBdt: number;
  status:
    | 'Pickup Requested'
    | 'Picked Up'
    | 'In Transit'
    | 'Delivered'
    | 'Failed Delivery'
    | 'Returned'
    | 'Pickup Rejected';
  providerRawStatus: string;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CourierExceptionTaskRecord {
  taskId: string; // e.g. TASK-20261204-0001
  orderId: string;
  merchantInvoice: string;
  provider: string;
  failureStage: 'consignment_booking' | 'pickup_request' | 'delivery_exception';
  providerError: string;
  assignedTo: string;
  status: 'open' | 'in_progress' | 'resolved';
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AIOpsOrderPipelineRecord {
  orderId: string;
  draftRef?: string;
  idempotencyKey: string;
  customerAccessToken: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  productId: string;
  sku: string;
  productName: string;
  isRental: boolean;
  quantity: number;
  servicePlanId?: string;
  servicePlanName?: string;
  servicePlanFeeBdt: number;
  installationFeeBdt: number;
  unitPriceBdt: number;
  hardwareSubtotalBdt: number;
  rentalActivationFeeBdt: number;
  shippingFeeBdt: number;
  discountExceptionBdt: number;
  totalAmountBdt: number;
  paidAmountBdt: number;
  codCollectibleBdt: number;
  countryIso2: string;
  deliveryRegion: 'BD_DHAKA' | 'BD_OUTSIDE_DHAKA' | 'INTERNATIONAL';
  deliveryAddress: string;
  paymentMethod: 'bangla_qr' | 'dslink_pay' | 'cod' | 'card';
  paymentVerified: boolean;
  codApproved: boolean;
  stage: AIOpsOrderLifecycleStage;
  stockReservationId?: string;
  consignmentId?: string;
  pickupReference?: string;
  trackingCode?: string;
  trackingLink?: string;
  labelUrl?: string;
  courierStatus?: string;
  pickupExceptionTaskId?: string;
  customerNotifications: Array<{
    id: string;
    channel: 'whatsapp' | 'sms_or_email' | 'website';
    event: string;
    message: string;
    timestamp: string;
  }>;
  stageHistory: Array<{
    fromStage: AIOpsOrderLifecycleStage | 'NONE';
    toStage: AIOpsOrderLifecycleStage;
    actor: string;
    note: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface AIOpsActionAuditEntry {
  auditId: string;
  timestamp: string;
  actorType: 'ai_agent' | 'staff' | 'owner' | 'webhook' | 'customer';
  actorName: string; // e.g. "Orders Agent (claude-haiku-5.5)" or "taksidwalid150@gmail.com"
  agentRole?: AIOpsAgentRole;
  toolName?: AIOpsToolName | string;
  referenceId: string; // Order ID, Draft Ref, Ticket ID, or Approval ID
  actionSummary: string;
  result: 'success' | 'blocked_by_guardrail' | 'awaiting_owner_approval' | 'provider_error';
  details?: Record<string, any>;
}

export type WhatsAppSelectedProvider =
  | 'whatsapp_web'
  | 'meta_cloud'
  | 'disabled'
  | 'whatsapp_web_worker';

export type RealChannelConnectionStatus =
  | 'Connected'
  | 'Pending'
  | 'Disconnected'
  | 'Failed';

export interface ProviderIntegrationStatus {
  freemodelClaude: {
    configured: boolean;
    baseUrl: string;
    model: string;
    verifiedReachable: boolean;
    lastCheckAt?: string;
    lastCheckNote: string;
    missingEnvVars: string[];
  };
  geminiFallback: {
    configured: boolean;
    model: string;
  };
  whatsapp: {
    provider: WhatsAppSelectedProvider;
    enabled: boolean;
    optional: boolean;
    initialized: boolean;
    setupStatusLabel: string;
    configured: boolean;
    webhookVerifyConfigured: boolean;
    voiceNotesSupported: boolean;
    missingEnvVars: string[];
    webWorkerStatus?: WhatsAppWebConnectionState;
    workerOnline?: boolean;
    linkedNumber?: string | null;
    connectionState?: RealChannelConnectionStatus;
    accountName?: string | null;
    accountNumber?: string | null;
    wabaId?: string | null;
    phoneNumberId?: string | null;
    qualityRating?: string | null;
    officialChatQrUrl?: string | null;
    officialChatQrDataUrl?: string | null;
    lastSyncedAt?: string | null;
    lastError?: string | null;
    setupRequiredMessage?: string | null;
    lastTestSendAt?: string | null;
    lastTestSendVerified?: boolean;
    /** Optional separate Official WhatsApp Cloud API integration status (never required for Direct QR Login) */
    optionalCloudApi?: {
      configured: boolean;
      connectionState: RealChannelConnectionStatus;
      accountName?: string | null;
      accountNumber?: string | null;
      phoneNumberId?: string | null;
      wabaId?: string | null;
      lastSyncedAt?: string | null;
      lastError?: string | null;
    };
  };
  facebookMeta: {
    optional: boolean;
    enabled: boolean;
    setupStatusLabel: string;
    configured: boolean;
    publicCommentAutoReplySupported: boolean;
    messengerPrivateHandoffSupported: boolean;
    webhookVerifyConfigured: boolean;
    missingEnvVars: string[];
    oauthAppIdConfigured?: boolean;
    connectionState?: RealChannelConnectionStatus;
    activePageId?: string | null;
    activePageName?: string | null;
    activePageCategory?: string | null;
    connectedPages?: Array<{
      pageId: string;
      pageName: string;
      category?: string;
      connectedAt: string;
      verifiedViaGraphApi: boolean;
      messengerSubscribed?: boolean;
    }>;
    lastVerifiedAt?: string | null;
    lastSyncedAt?: string | null;
    lastVerificationError?: string | null;
    setupRequiredMessage?: string | null;
    tokenExpiredOrRevoked?: boolean;
    lastTestSendAt?: string | null;
    lastTestSendVerified?: boolean;
  };
  redisQueue?: {
    optional: boolean;
    configured: boolean;
    mode: 'external_redis' | 'embedded_server_redis';
    sessionPersistenceEnabled: boolean;
    setupStatusLabel: string;
    missingEnvVars: string[];
  };
  steadfastCourier: {
    configured: boolean;
    baseUrl: string;
    warehousePickupAddress: string;
    autoBookOnPackedEnabled: boolean;
    missingEnvVars: string[];
  };
  supabaseDatabase: {
    configured: boolean;
    projectHost?: string;
    missingEnvVars: string[];
  };
}

export interface DailyOperationsTotals {
  date: string;
  confirmedOrdersCount: number;
  confirmedOrdersRevenueBdt: number;
  verifiedPaymentsCount: number;
  verifiedPaymentsTotalBdt: number;
  pickupsRequestedCount: number;
  pickedUpCount: number;
  deliveredCount: number;
  unresolvedExceptionsCount: number;
  pendingPaymentReviewsCount: number;
  pendingOwnerApprovalsCount: number;
  activeStockReservationsCount: number;
  autoClosedTicketsCount: number;
}

// ============================================================================
// WHATSAPP WEB WORKER, ENCRYPTED SESSION & REDIS MESSAGE QUEUE TYPES
// ============================================================================

export type WhatsAppWebConnectionState =
  | 'disconnected'
  | 'qr_ready'
  | 'connecting'
  | 'connected'
  | 'reconnect_required';

export interface WhatsAppWorkerLockStatus {
  accountNumber: string;
  lockKey: string;
  holderWorkerId: string | null;
  acquiredAt: string | null;
  expiresAt: string | null;
  isLocked: boolean;
  lastHeartbeatAt: string | null;
}

export interface WhatsAppAccountChatMessage {
  id: string;
  direction: 'inbound' | 'outbound';
  senderType: 'customer' | 'ai_agent' | 'staff';
  text: string;
  timestamp: string;
  status?: 'received' | 'sent' | 'failed';
}

export interface WhatsAppAccountChatThread {
  chatId: string;
  remoteJid: string;
  customerName: string;
  customerPhone: string;
  lastMessageText: string;
  lastMessageAt: string;
  unreadCount: number;
  conversationId?: string;
  messages: WhatsAppAccountChatMessage[];
}

export interface WhatsAppLinkedAccountSummary {
  accountId: string;
  accountName: string;
  whatsappNumber: string | null;
  whatsappNumberDisplay: string | null;
  connectionStatus: RealChannelConnectionStatus;
  internalState: WhatsAppWebConnectionState;
  liveSocketActive: boolean;
  aiAutoReplyEnabled: boolean;
  lastConnectedAt: string | null;
  lastError: string | null;
  qrCodeDataUrl?: string | null;
  qrExpiresAt?: string | null;
  chatCount: number;
  createdAt: string;
}

export interface WhatsAppWebPublicConnectionStatus {
  accountNumber: string;
  accountName?: string | null;
  linkedPhoneDisplay: string | null;
  deviceLabel: string | null;
  connectionStatus: WhatsAppWebConnectionState;
  realConnectionState?: RealChannelConnectionStatus;
  lastSyncedAt?: string | null;
  lastError?: string | null;
  workerOnline: boolean;
  workerStatus: 'online' | 'offline';
  liveSocketActive?: boolean;
  redisSessionPersistenceActive: boolean;
  outboundPaused: boolean;
  hasEncryptedSessionStored: boolean;
  sessionRestoredCount: number;
  pairedByOwner: string | null;
  pairedAt: string | null;
  disconnectReason: string | null;
  qrCodeDataUrl?: string | null; // Strictly populated ONLY for authenticated Owner
  qrRawPayload?: string | null; // Strictly populated ONLY for authenticated Owner
  qrExpiresAt?: string | null;
  pairingCode?: string | null; // Live 8-character WhatsApp phone linking code (Owner-only)
  accounts: WhatsAppLinkedAccountSummary[];
  connectedAccountsCount: number;
  environmentLimitationNote?: string | null;
  connectedAccounts?: Array<{
    accountId?: string;
    accountNumber: string;
    accountName?: string | null;
    linkedPhoneDisplay: string | null;
    deviceLabel: string | null;
    connectionStatus: WhatsAppWebConnectionState;
    realConnectionState?: RealChannelConnectionStatus;
    pairedAt: string | null;
  }>;
  workerLock: WhatsAppWorkerLockStatus;
  redisStatus: {
    mode: 'external_redis' | 'embedded_server_redis';
    connected: boolean;
    inboundQueueDepth: number;
    outboundQueueDepth: number;
    retryScheduledCount: number;
    unresolvedFailuresCount: number;
    deduplicatedInboundCount: number;
    reconciledTimeoutSendsCount: number;
    expiredStaleRepliesCount: number;
  };
  updatedAt: string;
}

export type WhatsAppOutboundMessageCategory =
  | 'agent_reply'
  | 'staff_reply'
  | 'order_confirmation'
  | 'courier_update';

export type WhatsAppOutboundDeliveryState =
  | 'queued'
  | 'retry_scheduled'
  | 'in_flight_unknown'
  | 'sent'
  | 'reconciled_sent'
  | 'expired_stale'
  | 'failed_unresolved';

export interface WhatsAppOutboundQueueItem {
  stableMessageId: string; // Deterministic ID e.g. WA-OUT-REPLY-<providerMsgId> or WA-OUT-ORD-<orderId>
  conversationId: string;
  accountId?: string;
  recipientPhone: string;
  senderPhone: string;
  category: WhatsAppOutboundMessageCategory;
  agentRole?: AIOpsAgentRole;
  text: string;
  language: AIOpsLanguage;
  referenceId?: string; // Order ID, Draft Ref, or Ticket ID
  trackingLink?: string;
  status: WhatsAppOutboundDeliveryState;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string;
  staleExpiresAt: string;
  submittedToTransportAt?: string;
  transportReceiptId?: string;
  reconciledAfterTimeout: boolean;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppInboundQueueItem {
  providerMessageId: string;
  senderPhone: string;
  senderName: string;
  text: string;
  timestamp: string;
  status: 'queued' | 'processed' | 'deduplicated_skip' | 'failed';
  stableReplyId?: string;
  assignedAgentRole?: AIOpsAgentRole;
  processedAt?: string;
}

// ============================================================================
// WEBSITE CHAT 5-MINUTE INACTIVITY AUTO-ARCHIVE, RECENTS, ARIF & FARAH TYPES
// ============================================================================

export const WEBSITE_CHAT_INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

export interface WebsiteChatMessageItem {
  id: string;
  sender?: 'user' | 'assistant' | 'staff' | 'system';
  role?: 'user' | 'assistant' | 'staff' | 'system';
  text: string;
  timestamp?: string;
  createdAt: string;
  agentId?: NamedAIAgentId;
  agentName?: string;
  staffName?: string;
  displaySenderName?: string;
  agentRoleTitle?: string;
  isAi?: boolean;
  isAiGenerated?: boolean;
  isWelcomeGreeting?: boolean;
  ticketId?: string;
  ticket?: any;
  orderId?: string;
  orderSummary?: any;
  toolExecuted?: any;
  dynamicCards?: any;
  attachment?: {
    name: string;
    sizeBytes: number;
    mimeType: string;
  };
}

export interface WebsiteChatThreadRecord {
  conversationId: string;
  channel: 'website_chat';
  ownerAccountId?: string; // Signed-in customer account ID / email
  ownerBrowserSessionHash: string; // SHA-256 of guest browser session secret
  customerName?: string;
  customerPhone?: string;
  topic: string;
  status: 'active' | 'archived' | 'deleted';
  createdAt: string;
  lastCustomerMessageAt: string | null; // Strictly customer message timestamp; AI replies never reset timer
  lastActivityAt: string;
  archivedAt?: string;
  deletedAt?: string;
  activeAgentId: NamedAIAgentId;
  activeAgentName: string;
  activeAgentTitle?: string;
  activeAgentRoleTitle?: string;
  personaId?: string;
  personaName?: string;
  personaRoleTitle?: string;
  personaDepartment?: string;
  introducedAgents: NamedAIAgentId[];
  caseSummary: string;
  troubleshootingStepsCount?: number;
  troubleshootingCompleted?: string[];
  troubleshootingStepsCompleted?: string[];
  linkedTicketId?: string;
  linkedTicketStatus?: string;
  staffTakeoverActive?: boolean;
  staffTakeoverBy?: string;
  internalRoutingLog?: Array<{
    timestamp: string;
    fromAgentId?: NamedAIAgentId;
    toAgentId: NamedAIAgentId;
    reason?: string;
  }>;
  messages: WebsiteChatMessageItem[];
}

export interface ArifErrorDraftFixRecord {
  fixId: string;
  errorReference?: string;
  errorCode?: string;
  routeOrComponent?: string;
  routeOrModule?: string;
  errorMessage: string;
  rootCauseAnalysis: string;
  proposedFixSummaryBn?: string;
  proposedFixSummaryEn?: string;
  proposedPatchPreview?: string;
  proposedPatchSummary?: string;
  status:
    | 'pending_owner_approval'
    | 'approved_for_production'
    | 'rejected'
    | 'draft_pending_owner'
    | 'owner_approved_deployed'
    | 'owner_rejected';
  ownerApprovalId: string;
  approvedByOwner?: string;
  createdByAgent?: string;
  createdAt: string;
  updatedAt?: string;
  resolvedAt?: string;
  resolvedByOwner?: string;
}

export interface FarahDailyCeoSummaryRecord {
  summaryId: string;
  date: string;
  dateLabel?: string;
  generatedByAgent?: string;
  generatedBy?: string;
  headlineBn?: string;
  headlineEn?: string;
  summaryBn?: string;
  summaryEn?: string;
  metrics?: Record<string, number>;
  generatedAt: string;
}

export type AIOpsBackgroundJobType =
  | 'ai_reply'
  | 'messaging_webhook'
  | 'followup'
  | 'chat_timeout_sweep'
  | 'chat_timeout_archive'
  | 'courier_pickup'
  | 'arif_error_fix'
  | 'farah_daily_summary'
  | 'farah_daily_ceo_summary';

export interface AIOpsBackgroundJobRecord {
  jobId: string;
  idempotencyKey: string;
  jobType: AIOpsBackgroundJobType;
  agentId: NamedAIAgentId;
  assignedAgentId?: NamedAIAgentId;
  referenceId?: string;
  payloadSummary: string;
  status: 'queued' | 'running' | 'in_progress' | 'completed' | 'failed';
  attempts: number;
  maxAttempts: number;
  restoredAfterRestart: boolean;
  processedWhileStorefrontOffline?: boolean;
  lastError?: string;
  resultSummary?: string;
  createdAt: string;
  startedAt?: string;
  updatedAt?: string;
  completedAt?: string;
}

export interface AIOpsTeamAndSupportSettings {
  specialistWhatsappDisplay: string; // Default: "+880 1326-370218"
  specialistWhatsappDigits: string; // Default: "8801326370218"
  websiteChatTimeoutMs: number; // Default: 300000 (5 minutes)
  namedTeam: NamedAIAgentProfile[];
  updatedAt: string;
}


