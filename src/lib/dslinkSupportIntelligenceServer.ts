import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import type { DSLinkKnowledgeBaseRecord } from './knowledgeBaseConfig';
import type {
  DSLinkSupportConversationTurn,
  DSLinkSupportIssueCategory,
  DSLinkSupportTicketPriority,
  DSLinkSupportTicketRecord,
} from './supportTicketTypes';

export type KbDocumentCategory =
  | 'Products & Specs'
  | 'Pricing & Offers'
  | 'Orders & Payments'
  | 'Delivery & Tracking'
  | 'Installation & Activation'
  | 'Troubleshooting'
  | 'Warranty & Returns'
  | 'Accounts & Subscriptions'
  | 'FAQs'
  | 'Company & Policies'
  | 'Resolved Tickets';

export interface KbDocumentRecord {
  id: string;
  title: string;
  category: KbDocumentCategory;
  language: 'en' | 'bn' | 'both';
  content: string;
  tags: string[];
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  active: boolean;
}

export interface KbVersionSnapshot {
  version: number;
  note: string;
  author: string;
  createdAt: string;
  documents: KbDocumentRecord[];
}

export type CrmLeadStatus =
  | 'New Lead'
  | 'Interested'
  | 'Qualified'
  | 'Follow-up Required'
  | 'Converted'
  | 'Lost';

export const CRM_LEAD_STATUSES: readonly CrmLeadStatus[] = [
  'New Lead',
  'Interested',
  'Qualified',
  'Follow-up Required',
  'Converted',
  'Lost',
] as const;

export interface CrmLeadRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  interestedProduct: string;
  quantity: number;
  deliveryLocation: string;
  purchaseIntent: 'low' | 'medium' | 'high';
  budget: string;
  highIntent: boolean;
  status: CrmLeadStatus;
  conversationId: string;
  source: string;
  notes: string;
  salesNotified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface KbGapRecord {
  id: string;
  query: string;
  language: 'bn' | 'en';
  category: KbDocumentCategory;
  occurrences: number;
  sampleConversationId: string;
  status: 'open' | 'approved' | 'dismissed';
  suggestedAnswer: string;
  approvedDocId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversationMetricEntry {
  conversationId: string;
  language: 'bn' | 'en';
  provider: 'rag_instant' | 'gemini_helium_stream' | 'freemodel_claude' | 'fallback_kb' | 'human';
  firstTokenMs: number;
  totalMs: number;
  ragHits: number;
  escalated: boolean;
  resolvedBy?: 'ai' | 'human' | 'unresolved';
  csatRating?: number; // 1..5
  csatComment?: string;
  queryPreview: string;
  createdAt: string;
}

export interface SupportIntelligenceSnapshot {
  version: number;
  kbDocuments: KbDocumentRecord[];
  kbVersions: KbVersionSnapshot[];
  crmLeads: CrmLeadRecord[];
  kbGaps: KbGapRecord[];
  metrics: ConversationMetricEntry[];
}

export interface RagRetrievalMatch {
  id: string;
  sourceType: 'kb_document' | 'live_catalog' | 'published_faq' | 'resolved_ticket';
  title: string;
  category: string;
  snippet: string;
  score: number;
}

export interface RagRetrievalResult {
  matches: RagRetrievalMatch[];
  contextText: string;
  confidence: 'high' | 'medium' | 'low';
  topScore: number;
  elapsedMs: number;
}

const MAX_VERSIONS = 30;
const MAX_GAPS = 400;
const MAX_LEADS = 1000;
const MAX_METRICS = 2000;

function nowIso(): string {
  return new Date().toISOString();
}

function buildSeedDocuments(): KbDocumentRecord[] {
  const ts = nowIso();
  return [
    {
      id: 'kb-starlink-models-specs',
      title: 'Starlink Models, Hardware Specs & Accessories',
      category: 'Products & Specs',
      language: 'both',
      tags: ['starlink', 'standard', 'mini', 'gen3', 'gen 3', '4x', 'router', 'accessories', 'specs', 'dish', 'cable', 'mount', 'wifi'],
      content: [
        'Starlink Standard / Standard 4X (Bangladesh & International variants): Designed for homes, offices, SMEs, and fixed installations. Includes phased-array dish, kickstand/mount base, Gen 3 Wi-Fi 6 router (dual-band 3x3 MU-MIMO), power supply, and Starlink cable. Weather-resistant IP67 outdoor rating.',
        'Starlink Mini: Ultra-portable compact kit with built-in Wi-Fi router and low power draw (DC compatible), ideal for travel, roaming, remote sites, fieldwork, and backup internet.',
        'Starlink Gen 3 Router & Accessories: Tri-band Wi-Fi 6 mesh-capable router, replacement power cables (15m/45m), pipe adapters, wall mounts, pivot mounts, Ethernet adapters, and Mini carry cases. Availability and current pricing are checked live from the DSLink catalog.',
        'বাংলা সারাংশ: Starlink Standard 4X বাসা/অফিসের জন্য এবং Starlink Mini ভ্রমণ ও পোর্টেবল ব্যবহারের জন্য। Gen 3 রাউটার, কেবল, অ্যাডাপ্টার ও মাউন্ট এক্সেসরিজ স্টক অনুযায়ী পাওয়া যায়।',
      ].join('\n'),
      updatedBy: 'system_seed',
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      active: true,
    },
    {
      id: 'kb-pricing-offers-rules',
      title: 'Live Pricing, Rental Kit & Subscription Guidance',
      category: 'Pricing & Offers',
      language: 'both',
      tags: ['price', 'cost', 'dam', 'koto', 'offer', 'discount', 'rental', 'monthly', 'plan', 'residential', 'roam', 'lite', 'bdt', 'দাম', 'কত', 'ভাড়া', 'রেন্টাল', 'মাসিক'],
      content: [
        'Always quote exact prices from the live DSLink pricing catalog and published Knowledge Base — never invent discounts or outdated figures.',
        'Hardware purchase prices are one-time charges; monthly service plans (Residential Lite, Residential, Roam) are recurring monthly subscriptions billed separately.',
        'Rental Kit pricing separates the one-time advance rental activation fee (currently BDT 3,000 in catalog) from the chosen monthly service plan (e.g., Residential Lite or Residential). Never confuse the advance fee with the monthly plan.',
        '8-Step Rental Workflow: 1) Select package -> 2) Collect name, phone & delivery address -> 3) Create order -> 4) Collect advance fee -> 5) Verify payment -> 6) Deliver kit -> 7) Activate monthly plan -> 8) Recurring monthly billing.',
      ].join('\n'),
      updatedBy: 'system_seed',
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      active: true,
    },
    {
      id: 'kb-orders-payments-refunds',
      title: 'Orders, Payments, Invoices, Cancellation & Refunds',
      category: 'Orders & Payments',
      language: 'both',
      tags: ['order', 'payment', 'invoice', 'pay', 'bkash', 'nagad', 'bank', 'bangla qr', 'card', 'refund', 'cancel', 'trxid', 'bill', 'অর্ডার', 'পেমেন্ট', 'ইনভয়েস', 'রিফান্ড', 'বাতিল', 'বিকাশ', 'নগদ'],
      content: [
        'Accepted payment methods include DSLink Pay (bKash, Nagad, Bank Transfer, Bangla QR, and supported card/gateway options where enabled). Customers can track orders and download official invoices on /track using their Order ID.',
        'Never mark a payment as verified from a screenshot alone — payment verification always requires checking the connected payment system or authorized admin confirmation.',
        'Cancellations & Refunds: Always check payment status and shipping/dispatch status first. Authorized admin approval is mandatory before issuing any cancellation on a paid/dispatched order or any refund. Escalate refund requests to human billing support with a ticket.',
        'Never ask customers for passwords, OTPs, PINs, CVV, or card numbers in chat.',
      ].join('\n'),
      updatedBy: 'system_seed',
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      active: true,
    },
    {
      id: 'kb-delivery-shipping-tracking',
      title: 'Delivery Coverage, Shipping Time & Order Tracking',
      category: 'Delivery & Tracking',
      language: 'both',
      tags: ['delivery', 'shipping', 'courier', 'steadfast', 'track', 'tracking', 'dhaka', 'bangladesh', 'worldwide', 'time', 'days', 'ডেলিভারি', 'কুরিয়ার', 'ট্র্যাকিং', 'কবে পাবো'],
      content: [
        'Nationwide Bangladesh delivery typically takes 24–72 hours after payment verification depending on district and courier availability (Steadfast Courier / partner logistics).',
        'Worldwide delivery options are available for eligible international variants — confirm destination country and customs/lead time with our sales team via ticket or WhatsApp.',
        'Customers can check real-time order & courier status at /track using their Order ID (e.g., ORD-...) or by sharing their Order ID with the assistant.',
      ].join('\n'),
      updatedBy: 'system_seed',
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      active: true,
    },
    {
      id: 'kb-installation-activation',
      title: 'Installation & Starlink Activation Guide',
      category: 'Installation & Activation',
      language: 'both',
      tags: ['install', 'installation', 'setup', 'activate', 'activation', 'app', 'sky', 'obstruction', 'mount', 'সেটআপ', 'ইনস্টল', 'অ্যাক্টিভেট', 'অ্যাক্টিভেশন'],
      content: [
        'Step 1 (Placement): Place the Starlink dish outdoors with a clear, unobstructed view of the sky (no trees, walls, or tall roofs blocking overhead arc). Use the Obstruction tool in the Starlink app.',
        'Step 2 (Connections): Securely seat the dish cable into the dish port and power/router port. Connect the router power adapter to a stable AC source (surge protector/UPS strongly recommended in Bangladesh).',
        'Step 3 (Power On & Wi-Fi): Wait 3–5 minutes for the dish to orient and boot. Connect your phone to the default STARLINK Wi-Fi network, open the Starlink app, and set a strong custom Wi-Fi name and password.',
        'Step 4 (Activation): Activate the kit using the DSLink-provided account/kit serial instructions or subscription portal. If activation shows "Restricted" or "No Active Subscription", check payment verification status or create a support ticket with the Kit Serial / Order ID.',
      ].join('\n'),
      updatedBy: 'system_seed',
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      active: true,
    },
    {
      id: 'kb-troubleshooting-tech',
      title: 'Starlink Technical Troubleshooting Playbook',
      category: 'Troubleshooting',
      language: 'both',
      tags: ['offline', 'slow', 'disconnect', 'red light', 'no internet', 'booting', 'searching', 'cable', 'router', 'reset', 'speed', 'ping', 'issue', 'problem', 'সমস্যা', 'স্লো', 'অফলাইন', 'নেট নেই', 'কাজ করছে না', 'ডিসকানেক্ট'],
      content: [
        'No Internet / Offline: 1) Confirm clear sky view & check Starlink app status (Searching/Booting/Offline/Disconnected). 2) Power-cycle dish & router by unplugging for 30 seconds, then check both cable ends are clicked firmly with no bends/water. 3) Wait up to 5–10 minutes to reconnect.',
        'Slow Speed / High Ping / Drops: 1) Run the Starlink app Advanced Speed Test (device-to-router vs router-to-internet). 2) Check obstruction map and switch devices to 5GHz Wi-Fi closer to the router. 3) Bypass third-party routers briefly to isolate LAN/Wi-Fi bottlenecks.',
        'Factory Reset (if Wi-Fi unreachable): Power-cycle the Gen 3 router using its reset pinhole or 6 rapid unplug/plug cycles (2–3 sec intervals) depending on model, then reconfigure SSID.',
        'When to Escalate: If status remains "Disconnected" after cable reseating/power-cycle, visible hardware/cable damage exists, or account shows "Suspended/Restricted", gather Order ID + Kit Serial + exact Starlink app error message and create a Technical Support ticket.',
      ].join('\n'),
      updatedBy: 'system_seed',
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      active: true,
    },
    {
      id: 'kb-warranty-replacement-returns',
      title: 'Warranty, Replacement & Return Policies',
      category: 'Warranty & Returns',
      language: 'both',
      tags: ['warranty', 'replace', 'replacement', 'return', 'defect', 'damaged', 'claim', 'ওয়ারেন্টি', 'রিপ্লেসমেন্ট', 'রিটার্ন', 'নষ্ট'],
      content: [
        'DSLink supports hardware warranty registration and claims via /warranty. Always keep the original packaging, Kit Serial/UTID, and official invoice.',
        'Claims require verification of purchase source, serial match, and defect type (physical damage, lightning/power surge, or unauthorized modification may affect eligibility).',
        'For damaged-on-arrival kits, request unboxing photo/video and escalate immediately to Warranty & Replacement queue with High priority.',
      ].join('\n'),
      updatedBy: 'system_seed',
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      active: true,
    },
    {
      id: 'kb-accounts-subscriptions',
      title: 'Customer Accounts, Subscriptions, Roaming & Top-Up',
      category: 'Accounts & Subscriptions',
      language: 'both',
      tags: ['account', 'login', 'subscription', 'renew', 'topup', 'top up', 'roam', 'roaming', 'pause', 'wifi billing', 'wifibill', 'অ্যাকাউন্ট', 'সাবস্ক্রিপশন', 'রিনিউ', 'রোমিং', 'টপ আপ'],
      content: [
        'Customers manage orders, warranty registrations, and subscription renewals via their DSLink account and /top-up-starlink or /track portals.',
        'Roaming eligibility depends on the Starlink hardware variant (Bangladesh vs International) and active Roam plan. Verify kit variant before promising cross-border roaming.',
        'DSLink WiFi Billing (/wifibill) provides ISP/hotspot merchants with captive portals, voucher packages, cover banners, and integrated billing.',
      ].join('\n'),
      updatedBy: 'system_seed',
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      active: true,
    },
    {
      id: 'kb-company-policies',
      title: 'DSLink Company Info & Support Transparency Policy',
      category: 'Company & Policies',
      language: 'both',
      tags: ['company', 'about', 'dslink', 'devspark', 'contact', 'whatsapp', 'support', 'hours', 'legal', 'privacy', 'কোম্পানি', 'ঠিকানা', 'যোগাযোগ', 'হোয়াটসঅ্যাপ'],
      content: [
        'Official Business Name: DS Softbank Corp. | Parent Company: DEV SPARK SOFT LIMITED | Bangladesh Operating Brand: DSLink (DevSpark Link) | Website: https://devsparksoft.com.bd.',
        'Official Support WhatsApp: +880 1326-370218. Website chat is handled first by DSLink AI Support (AI assistant). If unresolved after troubleshooting, DSLink AI Support automatically creates a real sequential support ticket (starting from DS-13779) and routes it to the right specialized human expert team (Starlink Technical Support, Hardware & Replacement, Payment & Billing, Order & Delivery, Sales & Product, Account & Subscription, or Refund & Cancellation).',
        'Transparency Rule: Always be honest that DSLink AI Support is an AI assistant. Never pretend to be a human employee or claim a human agent joined until a verified specialist actually accepts the ticket.',
      ].join('\n'),
      updatedBy: 'system_seed',
      createdAt: ts,
      updatedAt: ts,
      version: 1,
      active: true,
    },
  ];
}

// Common typo, Banglish & Bengali-to-English synonym expansion for resilient RAG
const SYNONYM_MAP: Record<string, string[]> = {
  starlnik: ['starlink'],
  strlink: ['starlink'],
  starlnk: ['starlink'],
  priec: ['price', 'cost', 'pricing'],
  prise: ['price', 'cost', 'pricing'],
  pric: ['price', 'cost', 'pricing'],
  dam: ['price', 'cost', 'pricing'],
  koto: ['price', 'cost', 'how much'],
  tk: ['bdt', 'price'],
  দাম: ['price', 'pricing', 'cost'],
  কত: ['price', 'pricing', 'cost'],
  খরচ: ['price', 'cost', 'fee'],
  মিনি: ['mini'],
  স্ট্যান্ডার্ড: ['standard', '4x'],
  gen3: ['gen 3', 'router', 'standard'],
  ordar: ['order'],
  ordr: ['order'],
  অর্ডার: ['order'],
  delivry: ['delivery', 'shipping'],
  delivary: ['delivery', 'shipping'],
  ডেলিভারি: ['delivery', 'shipping', 'courier'],
  কুরিয়ার: ['courier', 'delivery', 'steadfast'],
  waranty: ['warranty'],
  warrenty: ['warranty'],
  ওয়ারেন্টি: ['warranty', 'replacement'],
  ওয়ারেন্টি: ['warranty', 'replacement'],
  রিটার্ন: ['return', 'replacement'],
  রিফান্ড: ['refund', 'cancel'],
  refnd: ['refund'],
  cancl: ['cancel', 'cancellation'],
  instl: ['install', 'installation', 'setup'],
  activat: ['activate', 'activation'],
  অ্যাক্টিভ: ['activation', 'activate'],
  রেন্টাল: ['rental', 'rent'],
  ভাড়া: ['rental', 'rent'],
  ভাড়া: ['rental', 'rent'],
  প্ল্যান: ['plan', 'subscription', 'monthly'],
  মাসিক: ['monthly', 'plan', 'subscription'],
  রোমিং: ['roam', 'roaming'],
  পেমেন্ট: ['payment', 'pay', 'invoice'],
  বিকাশ: ['bkash', 'payment'],
  নগদ: ['nagad', 'payment'],
  ইনভয়েস: ['invoice', 'bill', 'payment'],
  সমস্যা: ['issue', 'problem', 'troubleshooting'],
  স্লো: ['slow', 'speed', 'troubleshooting'],
  অফলাইন: ['offline', 'disconnect', 'troubleshooting'],
  ডিসকানেক্ট: ['disconnect', 'offline', 'troubleshooting'],
  রাউটার: ['router', 'wifi', 'gen 3'],
  রিপোর্ট: ['ticket', 'issue'],
  ট্র্যাক: ['track', 'tracking', 'order'],
  ট্র্যাকিং: ['track', 'tracking', 'order'],
  যোগাযোগ: ['contact', 'whatsapp', 'support'],
};

class DSLinkSupportIntelligenceStore {
  private kbDocuments: KbDocumentRecord[] = buildSeedDocuments();
  private kbVersions: KbVersionSnapshot[] = [];
  private crmLeads: CrmLeadRecord[] = [];
  private kbGaps: KbGapRecord[] = [];
  private metrics: ConversationMetricEntry[] = [];
  private currentVersion = 1;
  private initializedSeedVersion = false;

  constructor() {
    this.recordVersionSnapshot('Initial DSLink Knowledge Base seed', 'system_seed');
  }

  private recordVersionSnapshot(note: string, author: string) {
    if (this.initializedSeedVersion) {
      this.currentVersion += 1;
    } else {
      this.initializedSeedVersion = true;
    }
    const snapshot: KbVersionSnapshot = {
      version: this.currentVersion,
      note: String(note || 'Knowledge Base update').slice(0, 160),
      author: String(author || 'admin').slice(0, 80),
      createdAt: nowIso(),
      documents: this.kbDocuments.map((d) => ({ ...d, tags: [...d.tags] })),
    };
    this.kbVersions.unshift(snapshot);
    if (this.kbVersions.length > MAX_VERSIONS) {
      this.kbVersions.length = MAX_VERSIONS;
    }
  }

  exportSnapshot(): SupportIntelligenceSnapshot {
    return {
      version: this.currentVersion,
      kbDocuments: this.kbDocuments,
      kbVersions: this.kbVersions.slice(0, MAX_VERSIONS),
      crmLeads: this.crmLeads.slice(0, MAX_LEADS),
      kbGaps: this.kbGaps.slice(0, MAX_GAPS),
      metrics: this.metrics.slice(0, MAX_METRICS),
    };
  }

  hydrateSnapshot(raw: any): void {
    if (!raw || typeof raw !== 'object') return;
    if (Array.isArray(raw.kbDocuments) && raw.kbDocuments.length > 0) {
      this.kbDocuments = raw.kbDocuments.filter(
        (d: any) => d && typeof d.id === 'string' && typeof d.title === 'string' && typeof d.content === 'string',
      );
    }
    if (Array.isArray(raw.kbVersions) && raw.kbVersions.length > 0) {
      this.kbVersions = raw.kbVersions.slice(0, MAX_VERSIONS);
    }
    if (Array.isArray(raw.crmLeads)) {
      this.crmLeads = raw.crmLeads.slice(0, MAX_LEADS);
    }
    if (Array.isArray(raw.kbGaps)) {
      this.kbGaps = raw.kbGaps.slice(0, MAX_GAPS);
    }
    if (Array.isArray(raw.metrics)) {
      this.metrics = raw.metrics.slice(0, MAX_METRICS);
    }
    if (typeof raw.version === 'number' && raw.version >= 1) {
      this.currentVersion = raw.version;
    }
  }

  getKbVersion(): number {
    return this.currentVersion;
  }

  // ---- KB Documents CRUD ----
  listDocuments(search?: string, category?: string): KbDocumentRecord[] {
    const q = String(search || '').trim().toLowerCase();
    const cat = String(category || '').trim();
    return this.kbDocuments.filter((doc) => {
      if (cat && cat !== 'ALL' && doc.category !== cat) return false;
      if (!q) return true;
      const hay = `${doc.title} ${doc.category} ${doc.tags.join(' ')} ${doc.content}`.toLowerCase();
      return hay.includes(q);
    });
  }

  createDocument(input: {
    title: string;
    category: KbDocumentCategory;
    language?: 'en' | 'bn' | 'both';
    content: string;
    tags?: string[];
    active?: boolean;
    updatedBy?: string;
  }): KbDocumentRecord {
    const ts = nowIso();
    const cleanTitle = String(input.title || '').trim().slice(0, 180);
    const cleanContent = String(input.content || '').trim().slice(0, 12000);
    const tags = Array.isArray(input.tags)
      ? input.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 30)
      : [];
    const doc: KbDocumentRecord = {
      id: `kb-${crypto.randomBytes(5).toString('hex')}`,
      title: cleanTitle,
      category: input.category || 'FAQs',
      language: input.language || 'both',
      content: cleanContent,
      tags,
      updatedBy: String(input.updatedBy || 'admin').slice(0, 80),
      createdAt: ts,
      updatedAt: ts,
      version: this.currentVersion + 1,
      active: input.active !== false,
    };
    this.kbDocuments.unshift(doc);
    this.recordVersionSnapshot(`Added KB document: ${cleanTitle}`, doc.updatedBy);
    doc.version = this.currentVersion;
    return doc;
  }

  updateDocument(
    id: string,
    patch: Partial<Pick<KbDocumentRecord, 'title' | 'category' | 'language' | 'content' | 'tags' | 'active'>>,
    updatedBy = 'admin',
  ): KbDocumentRecord | null {
    const idx = this.kbDocuments.findIndex((d) => d.id === id);
    if (idx === -1) return null;
    const prev = this.kbDocuments[idx];
    const next: KbDocumentRecord = {
      ...prev,
      title: patch.title !== undefined ? String(patch.title).trim().slice(0, 180) : prev.title,
      category: patch.category !== undefined ? patch.category : prev.category,
      language: patch.language !== undefined ? patch.language : prev.language,
      content: patch.content !== undefined ? String(patch.content).trim().slice(0, 12000) : prev.content,
      tags: Array.isArray(patch.tags)
        ? patch.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 30)
        : prev.tags,
      active: patch.active !== undefined ? Boolean(patch.active) : prev.active,
      updatedBy: String(updatedBy || 'admin').slice(0, 80),
      updatedAt: nowIso(),
      version: this.currentVersion + 1,
    };
    this.kbDocuments[idx] = next;
    this.recordVersionSnapshot(`Updated KB document: ${next.title}`, next.updatedBy);
    next.version = this.currentVersion;
    return next;
  }

  deleteDocument(id: string, actor = 'admin'): boolean {
    const idx = this.kbDocuments.findIndex((d) => d.id === id);
    if (idx === -1) return false;
    const removed = this.kbDocuments[idx];
    this.kbDocuments.splice(idx, 1);
    this.recordVersionSnapshot(`Deleted KB document: ${removed.title}`, actor);
    return true;
  }

  listVersions(): KbVersionSnapshot[] {
    return this.kbVersions.map((v) => ({
      ...v,
      documents: v.documents.map((d) => ({ ...d, tags: [...d.tags] })),
    }));
  }

  restoreVersion(versionNumber: number, actor = 'admin'): KbVersionSnapshot | null {
    const target = this.kbVersions.find((v) => v.version === versionNumber);
    if (!target) return null;
    this.kbDocuments = target.documents.map((d) => ({ ...d, tags: [...d.tags] }));
    this.recordVersionSnapshot(`Restored KB from v${versionNumber}`, actor);
    return this.kbVersions[0] || null;
  }

  // ---- Fast Resilient RAG Retrieval ----
  private tokenizeQuery(raw: string): string[] {
    const cleaned = String(raw || '')
      .toLowerCase()
      .replace(/[?!.,।;:"'()[\]{}]/g, ' ')
      .trim();
    if (!cleaned) return [];
    const baseTokens = cleaned.split(/\s+/).filter((t) => t.length >= 2);
    const expanded = new Set<string>();
    const stopWords = new Set(['the', 'and', 'for', 'are', 'you', 'how', 'what', 'can', 'with', 'this', 'that', 'from', 'have', 'will', 'please', 'tell', 'about', 'want', 'need', 'কী', 'কি', 'আর', 'এর', 'ও', 'করে', 'হয়', 'হবে', 'আমি', 'আমার', 'আপনি', 'জানতে', 'চাই']);
    for (const tok of baseTokens) {
      if (stopWords.has(tok)) continue;
      expanded.add(tok);
      if (SYNONYM_MAP[tok]) {
        for (const syn of SYNONYM_MAP[tok]) expanded.add(syn);
      }
      // Prefix fuzzy check for common English typos
      for (const [key, syns] of Object.entries(SYNONYM_MAP)) {
        if (key.length >= 4 && tok.length >= 4 && (key.startsWith(tok) || tok.startsWith(key))) {
          for (const syn of syns) expanded.add(syn);
        }
      }
    }
    return Array.from(expanded).slice(0, 28);
  }

  retrieveRelevantKnowledge(params: {
    query: string;
    liveKb: DSLinkKnowledgeBaseRecord;
    tickets?: DSLinkSupportTicketRecord[];
    topK?: number;
  }): RagRetrievalResult {
    const startMs = Date.now();
    const topK = Math.min(8, Math.max(2, params.topK || 5));
    const tokens = this.tokenizeQuery(params.query);
    const rawLower = String(params.query || '').toLowerCase();

    const candidates: RagRetrievalMatch[] = [];

    const scoreText = (title: string, tags: string[], body: string): number => {
      if (tokens.length === 0) return 0;
      const titleLower = title.toLowerCase();
      const bodyLower = body.toLowerCase();
      const tagText = tags.join(' ').toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (titleLower.includes(tok)) score += 4.2;
        if (tagText.includes(tok)) score += 3.5;
        if (bodyLower.includes(tok)) score += 1.6;
      }
      if (rawLower.length >= 4 && bodyLower.includes(rawLower)) score += 5.0;
      return score;
    };

    // 1. Admin-managed Knowledge Base Documents
    for (const doc of this.kbDocuments) {
      if (!doc.active) continue;
      const score = scoreText(doc.title, doc.tags, doc.content);
      if (score > 0) {
        candidates.push({
          id: doc.id,
          sourceType: 'kb_document',
          title: doc.title,
          category: doc.category,
          snippet: doc.content.slice(0, 900),
          score,
        });
      }
    }

    // 2. Live Catalog Kits & Monthly Plans
    if (Array.isArray(params.liveKb.kits)) {
      const kitSummary = params.liveKb.kits
        .map(
          (k) =>
            `${k.nameEn} (${k.nameBn}): BDT ${k.oneTimePriceBdt.toLocaleString('en-US')} one-time | Best for: ${k.bestForEn}`,
        )
        .join('\n');
      const kitScore = scoreText(
        'Starlink Kit Live Prices',
        ['price', 'pricing', 'cost', 'kit', 'mini', 'standard', '4x', 'hardware', 'buy', 'starlink', 'দাম', 'কত', 'কিট'],
        kitSummary,
      );
      if (kitScore > 0) {
        candidates.push({
          id: 'live-catalog-kits',
          sourceType: 'live_catalog',
          title: 'Live Starlink Kit Pricing Catalog',
          category: 'Pricing & Offers',
          snippet: kitSummary,
          score: kitScore + 2.5,
        });
      }
    }

    if (Array.isArray(params.liveKb.plans)) {
      const planSummary = params.liveKb.plans
        .map(
          (p) =>
            `${p.nameEn} (${p.nameBn}): BDT ${p.monthlyPriceBdt.toLocaleString('en-US')}/month (${p.planType}) | ${p.usageScopeEn}`,
        )
        .join('\n');
      const planScore = scoreText(
        'Starlink Monthly Subscription Plans',
        ['plan', 'monthly', 'subscription', 'residential', 'roam', 'roaming', 'lite', 'প্ল্যান', 'মাসিক', 'রোমিং', 'price'],
        planSummary,
      );
      if (planScore > 0) {
        candidates.push({
          id: 'live-catalog-plans',
          sourceType: 'live_catalog',
          title: 'Live Monthly Subscription Plans',
          category: 'Pricing & Offers',
          snippet: planSummary,
          score: planScore + 2.0,
        });
      }
    }

    if (params.liveKb.rental) {
      const r = params.liveKb.rental;
      const rentalSummary = `Rental Kit One-Time Advance Fee: BDT ${r.activationFeeBdt.toLocaleString('en-US')} | Monthly Kit Rent: BDT ${(r.monthlyKitRentBdt || 0).toLocaleString('en-US')} (plus selected monthly plan such as Residential Lite or Residential).`;
      const rentalScore = scoreText(
        'Starlink Rental Kit Live Pricing',
        ['rental', 'rent', 'monthly', 'advance', 'fee', 'রেন্টাল', 'ভাড়া', 'ভাড়া'],
        rentalSummary,
      );
      if (rentalScore > 0) {
        candidates.push({
          id: 'live-catalog-rental',
          sourceType: 'live_catalog',
          title: 'Live Starlink Rental Kit Pricing',
          category: 'Pricing & Offers',
          snippet: rentalSummary,
          score: rentalScore + 2.0,
        });
      }
    }

    // 3. Published FAQs
    if (Array.isArray(params.liveKb.faqs)) {
      for (const f of params.liveKb.faqs) {
        const s = scoreText(
          `${f.qEn} ${f.qBn}`,
          ['faq'],
          `${f.aEn}\n${f.aBn}`,
        );
        if (s > 0) {
          candidates.push({
            id: `faq-${f.id}`,
            sourceType: 'published_faq',
            title: f.qEn || f.qBn,
            category: 'FAQs',
            snippet: `Q: ${f.qEn} | A: ${f.aEn}\nবাংলা: ${f.aBn}`.slice(0, 650),
            score: s + 0.5,
          });
        }
      }
    }

    // 4. Resolved Support Tickets (past real answers)
    if (Array.isArray(params.tickets)) {
      const resolved = params.tickets.filter(
        (t) => (t.status === 'Resolved' || t.status === 'Closed') && Array.isArray(t.conversationHistory) && t.conversationHistory.length > 0,
      );
      for (const t of resolved.slice(0, 60)) {
        const staffReplies = t.conversationHistory
          .filter((m) => (m.role || m.sender) === 'staff' && String(m.text || '').trim().length > 10)
          .map((m) => String(m.text || '').trim())
          .slice(-2)
          .join(' | ');
        if (!staffReplies) continue;
        const s = scoreText(
          `${t.issueCategory} ${t.productOrService}`,
          [],
          `${t.issueSummary} ${staffReplies}`,
        );
        if (s >= 5.0) {
          candidates.push({
            id: `ticket-${t.ticketId}`,
            sourceType: 'resolved_ticket',
            title: `Resolved Case (${t.issueCategory})`,
            category: 'Resolved Tickets',
            snippet: `Issue: ${t.issueSummary.slice(0, 140)} | Verified resolution: ${staffReplies.slice(0, 320)}`,
            score: s * 0.85,
          });
        }
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    const matches = candidates.slice(0, topK);
    const topScore = matches[0]?.score || 0;
    const confidence: 'high' | 'medium' | 'low' =
      topScore >= 7.5 ? 'high' : topScore >= 3.5 ? 'medium' : 'low';

    const contextText = matches
      .map(
        (m, i) => `[Source ${i + 1}: ${m.title} (${m.category})]\n${m.snippet}`,
      )
      .join('\n\n');

    return {
      matches,
      contextText,
      confidence,
      topScore: Math.round(topScore * 100) / 100,
      elapsedMs: Date.now() - startMs,
    };
  }

  // ---- Smart Categorization, Department Routing & Priority ----
  classifySupportTicket(message: string): {
    category: DSLinkSupportIssueCategory;
    department: string;
    priority: DSLinkSupportTicketPriority;
    queue: string;
    recommendedSolution: string;
  } {
    const m = String(message || '').toLowerCase();

    let priority: DSLinkSupportTicketPriority = 'Medium';
    if (/(urgent|emergency|critical|fraud|scam|double charged|broken|damaged on arrival|water damage|fire|burnt|জরুরি|ভুয়া|দুইবার কেটেছে|ভাঙা|পুড়ে গেছে|পানি ঢুকেছে)/i.test(m)) {
      priority = 'Critical';
    } else if (/(refund|cancel|offline|no internet|disconnected|payment failed|not working|restricted|suspended|red light|রিফান্ড|বাতিল|অফলাইন|নেট নেই|কাজ করছে না|পেমেন্ট হয়নি|রেড লাইট)/i.test(m)) {
      priority = 'High';
    } else if (/(price|specs|info|compare|delivery time|question|দাম|কত|তথ্য)/i.test(m)) {
      priority = 'Low';
    }

    if (/(refund|cancel|money back|return order|রিফান্ড|বাতিল|টাকা ফেরত)/i.test(m)) {
      return {
        category: 'Refund / Cancellation',
        department: 'Refund & Cancellation',
        priority: priority === 'Low' ? 'High' : priority,
        queue: 'refund-cancellation',
        recommendedSolution: 'Verify order payment & dispatch status against DSLink refund/cancellation policy; request manager approval before processing.',
      };
    }
    if (/(warranty|replace|replacement|defect|damaged|broken|burnt|rma|power supply|no power|won'?t turn on|completely dead|hardware fail|dish (is )?(broken|dead|damaged)|router (is )?(broken|dead|damaged)|cable (is )?(cut|broken|damaged)|ওয়ারেন্টি|ওয়ারেন্টি|রিপ্লেসমেন্ট|ভাঙা|নষ্ট|কেবল কাটা|পাওয়ার নেই|পাওয়ার নেই)/i.test(m)) {
      return {
        category: 'Hardware Replacement',
        department: 'Hardware & Replacement',
        priority: priority === 'Low' ? 'High' : priority,
        queue: 'hardware-replacement',
        recommendedSolution: 'Collect Kit Serial/UTID, invoice number, and photo/video evidence; inspect power supply/cable/router/dish fault and warranty eligibility.',
      };
    }
    if (/(offline|slow|disconnect|red light|no internet|net nei|kaj korche na|kaj hoyni|booting|searching|ping|speed|troubleshoot|satellite|network|restricted|obstruction|অফলাইন|স্লো|নেট নেই|সমস্যা|ডিসকানেক্ট|রেড লাইট|সিগন্যাল|নেটওয়ার্ক|ইনস্টল|সেটআপ)/i.test(m)) {
      return {
        category: 'Starlink Technical Support',
        department: 'Starlink Technical Support',
        priority: priority === 'Low' ? 'High' : priority,
        queue: 'tech-support',
        recommendedSolution: 'Confirm power-cycle, cable seating, clear sky view, and Starlink App status; escalate account/telemetry check if still offline.',
      };
    }
    if (/(payment|paid|bkash|nagad|invoice|bill|trxid|charge|deducted|টাকা কেটে|পেমেন্ট|বিকাশ|নগদ|ইনভয়েস|বিল)/i.test(m)) {
      return {
        category: 'Payment / Billing',
        department: 'Payment & Billing',
        priority,
        queue: 'payment-billing',
        recommendedSolution: 'Cross-check TrxID / invoice number inside DSLink Pay ledger and verify gateway settlement manually.',
      };
    }
    if (/(order|delivery|shipping|courier|track|steadfast|late|not received|missing order|incorrect order|কুরিয়ার|ডেলিভারি|ট্র্যাক|অর্ডার|আসেনি)/i.test(m)) {
      return {
        category: 'Order & Delivery',
        department: 'Order & Delivery',
        priority,
        queue: 'order-delivery',
        recommendedSolution: 'Check order fulfillment stage and Steadfast Courier tracking code; follow up with hub if delayed.',
      };
    }
    if (/(account|login|password|email|subscription|activat|pause|renew|locked|disabled|অ্যাকাউন্ট|লগইন|পাসওয়ার্ড|সাবস্ক্রিপশন|অ্যাক্টিভ)/i.test(m)) {
      return {
        category: 'Account Support',
        department: 'Account & Subscription',
        priority,
        queue: 'account-subscription',
        recommendedSolution: 'Verify account ownership via registered phone/email and inspect activation or active subscription status.',
      };
    }
    if (/(price|buy|purchase|quote|bulk|discount|mini|standard|4x|rental|interested|দাম|কিনতে|কত|রেন্টাল)/i.test(m)) {
      return {
        category: 'Product / Sales',
        department: 'Sales & Product',
        priority: priority === 'Medium' ? 'Low' : priority,
        queue: 'sales-product',
        recommendedSolution: 'Share live catalog pricing and variant recommendation; follow up with a custom quote if bulk/corporate.',
      };
    }
    return {
      category: 'Starlink Technical Support',
      department: 'Starlink Technical Support',
      priority,
      queue: 'tech-support',
      recommendedSolution: 'Review full conversation transcript, acknowledge customer concern empathetically, and respond with resolution steps.',
    };
  }

  // ---- Multi-Turn Intelligent Escalation Readiness ----
  assessConversationEscalationReadiness(params: {
    latestMessage: string;
    messages: Array<{ role?: string; sender?: string; text?: string }>;
    forceEscalate?: boolean;
  }): {
    shouldCreateTicket: boolean;
    reason: 'explicit_request' | 'unresolved_after_troubleshooting' | 'critical_issue' | 'dispute_with_details' | 'none';
    classification: ReturnType<DSLinkSupportIntelligenceStore['classifySupportTicket']>;
    problemSummary: string;
  } {
    const latest = String(params.latestMessage || '').trim();
    const userMessages = (params.messages || [])
      .filter((m) => (m.role || m.sender) === 'user')
      .map((m) => String(m.text || '').trim())
      .filter(Boolean);
    const fullUserText = [...userMessages, latest].filter(Boolean).join('\n');
    const classification = this.classifySupportTicket(fullUserText || latest);
    const problemSummary = userMessages.length > 0
      ? [...userMessages.slice(-3)].join(' | ').slice(0, 420)
      : latest.slice(0, 420);

    // 0. NEVER create tickets when the customer confirms their problem is resolved!
    const problemResolved =
      /(it('?s| is) working now|works now|working fine now|fixed now|everything is working|problem (is )?solved|issue (is )?resolved|all good now|back online|thanks,? it works|thank you,? it('?s| is) fixed|got it working|কাজ করছে এখন|এখন কাজ করছে|ঠিক হয়ে গেছে|সমাধান হয়ে গেছে|সমাধান হয়েছে|চালু হয়েছে|ধন্যবাদ ঠিক হয়েছে|kaj korche ekhon|thik hoye geche|solve hoye geche)/i.test(
        latest,
      );
    if (problemResolved && !params.forceEscalate) {
      return { shouldCreateTicket: false, reason: 'none', classification, problemSummary };
    }

    // 1. Explicit request for human agent or ticket creation
    const explicitHuman =
      Boolean(params.forceEscalate) ||
      /(talk to human|human agent|live agent|support agent|escalate|create ticket|open ticket|connect (me )?(to|with) (a )?human|real person|হিউম্যান এজেন্ট|মানুষের সাথে কথা|সাপোর্ট এজেন্ট|টিকিট খুলুন|টিকিট তৈরি|এজেন্টের সাথে)/i.test(
        latest,
      );
    if (explicitHuman) {
      return { shouldCreateTicket: true, reason: 'explicit_request', classification, problemSummary };
    }

    // 2. NEVER create tickets for greetings, general info, or ordinary product price inquiries
    const isSimpleGreetingOrPriceQuery =
      /^(hi|hello|hey|salam|slm|hlw|assalamu alaikum|good (morning|afternoon|evening)|হ্যালো|হাই|সালাম|আসসালামু আলাইকুম|কেমন আছেন|কি অবস্থা|thanks|thank you|ধন্যবাদ|ok|okay|ঠিক আছে)[!?.।,\s]*$/i.test(
        latest,
      ) ||
      (/(price|cost|koto|dam|দাম|কত|খরচ|compare|পার্থক্য|তুলনা|specs|spec|বিস্তারিত|ফিচার|plan|প্ল্যান|monthly|মাসিক)/i.test(latest) &&
        !/(paid|deducted|not working|broken|offline|refund|cancel|complaint|problem|issue|সমস্যা|নষ্ট|কাটছে|হয়নি|কাজ করছে না|অভিযোগ)/i.test(latest));

    if (isSimpleGreetingOrPriceQuery) {
      return { shouldCreateTicket: false, reason: 'none', classification, problemSummary };
    }

    // 3. Confirmed unresolved issue after customer already tried steps
    const confirmsStillUnresolved =
      /(still not working|still doesn'?t work|still won'?t (turn on|power|work|connect)|still no (power|internet|signal|connection|light)|still offline|still dead|still (having|same) (issue|problem)|everything is connected.*still|checked.*(cable|power|supply).*still|tried (reboot|restart|everything|that)|already (restarted|rebooted|checked|reset|tried)|not resolved|didn'?t work|doesn'?t work|nothing worked|কাজ হচ্ছে না এখনো|রিস্টার্ট দিয়েও কাজ হয়নি|চেষ্টা করেছি কিন্তু হয়নি|সমাধান হয়নি|একই সমস্যা|এখনো অফলাইন|এখনো ঠিক হয়নি|এখনো পাওয়ার নেই|এখনো কাজ করছে না|kono kaj hoyni|ekhono kaj korche na|still kaj korche na)/i.test(
        latest,
      );

    // 4. Critical hardware damage / double charge / fraud report with clear details
    const criticalImmediate =
      /(damaged on arrival|arrived broken|burnt|fire|water damage|double charged|charged twice|scam|fraud|দুইবার কেটেছে|ভাঙা এসেছে|পুড়ে গেছে|পানি ঢুকেছে)/i.test(
        latest,
      );
    if (criticalImmediate) {
      return { shouldCreateTicket: true, reason: 'critical_issue', classification, problemSummary };
    }

    // Count distinct non-welcome turns where the agent and customer engaged (prevents premature first-turn escalation!)
    const nonWelcomeAssistantTurns = (params.messages || []).filter((m) => {
      const role = m.role || m.sender;
      if (role !== 'assistant') return false;
      const txt = String((m as any).text || '').trim();
      const id = String((m as any).id || '');
      const isWelcome =
        id === 'welcome-msg' ||
        id.startsWith('MSG-INIT-') ||
        (m as any).isWelcomeGreeting === true ||
        /^(হ্যালো!\s*আমি\s+.+,\s*DSLink|Hi!\s*I'm\s+.+\s+from\s+DSLink)/i.test(txt);
      return !isWelcome;
    }).length;
    const customerTurnCount = new Set(userMessages.concat(latest).map((s) => s.toLowerCase())).size;

    if (confirmsStillUnresolved && (nonWelcomeAssistantTurns >= 1 || customerTurnCount >= 2)) {
      return { shouldCreateTicket: true, reason: 'unresolved_after_troubleshooting', classification, problemSummary };
    }

    // 5. Payment dispute / refund / complaint when customer has provided concrete identifier (TrxID / Order ID / Phone)
    const hasConcreteRef =
      /\b(DSL-[A-Z0-9-]+|ORD-[A-Z0-9-]+|INV-[A-Z0-9-]+|REQ-[A-Z0-9-]+)\b/i.test(fullUserText) ||
      /(?:\+?88)?01[3-9]\d{8}/.test(fullUserText) ||
      /\btrxid[:\s-]*[A-Z0-9]{6,}\b/i.test(fullUserText);
    const isActionRequiringHumanDept =
      classification.category === 'Payment / Billing' ||
      classification.category === 'Refund / Cancellation' ||
      classification.category === 'Hardware Replacement' ||
      classification.category === 'Account Support' ||
      classification.category === 'Other Customer Complaints';

    if (isActionRequiringHumanDept && hasConcreteRef && customerTurnCount >= 2) {
      return { shouldCreateTicket: true, reason: 'dispute_with_details', classification, problemSummary };
    }

    // Otherwise: stay in human-like diagnostic conversation (ask one question at a time, check KB, try to solve first!)
    return { shouldCreateTicket: false, reason: 'none', classification, problemSummary };
  }

  // ---- Natural Progressive Lead Extraction & CRM ----
  extractAndUpsertLeadFromConversation(params: {
    conversationId: string;
    messages: Array<{ role?: string; sender?: string; text?: string }>;
    customerContext?: Record<string, any>;
  }): { lead: CrmLeadRecord | null; isNewHighIntent: boolean } {
    const userTexts = (params.messages || [])
      .filter((m) => (m.role || m.sender) === 'user')
      .map((m) => String(m.text || '').trim())
      .filter(Boolean);
    const combined = userTexts.join('\n');
    if (!combined) return { lead: null, isNewHighIntent: false };

    const buyingSignal =
      /(buy|purchase|order|book|want to get|need\s+\d+|quote|bulk|corporate|price|rental|rent|mini|standard|4x|কিনব|কিনতে চাই|অর্ডার করব|দাম|রেন্টাল|ভাড়া|ভাড়া|নিতে চাই|কোটেশন)/i.test(
        combined,
      );

    const phoneMatch =
      combined.match(/(?:\+?88)?01[3-9]\d{8}/) ||
      String(params.customerContext?.customerPhone || '').match(/(?:\+?88)?01[3-9]\d{8}/);
    const emailMatch =
      combined.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/) ||
      String(params.customerContext?.customerEmail || '').match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);

    if (!buyingSignal && !phoneMatch && !emailMatch) {
      return { lead: null, isNewHighIntent: false };
    }

    const nameMatch = combined.match(/(?:my name is|i am|name\s*[:=-]|আমার নাম|নাম\s*[:=-])\s*([A-Za-z\u0980-\u09FF][A-Za-z\u0980-\u09FF\s]{1,35})/i);
    const qtyMatch = combined.match(/\b(\d{1,3})\s*(?:starlink\s+)?(?:mini|standard(?:\s*4x)?|router)?\s*(?:pcs|pc|units|unit|kits|kit|টি|টা|পিস)\b/i);
    const budgetMatch = combined.match(/(?:budget|বাজেট)\s*[:=-]?\s*([৳\d,.\s]+(?:k|K|bdt|BDT|টাকা)?)/i);
    const locMatch = combined.match(/(?:location|address|city|district|deliver to|ঢাকা|চট্টগ্রাম|সিলেট|রাজশাহী|খুলনা|বরিশাল|রংপুর|ময়মনসিংহ|ময়মনসিংহ|কুমিল্লা|গাজীপুর|নারায়ণগঞ্জ|dhaka|chattogram|chittagong|sylhet|rajshahi|khulna|barishal|rangpur|mymensingh|comilla|gazipur|narayanganj)/i);

    let product = '';
    if (/mini|মিনি/i.test(combined)) product = 'Starlink Mini';
    else if (/standard\s*4x|4x|স্ট্যান্ডার্ড/i.test(combined)) product = 'Starlink Standard 4X';
    else if (/rental|rent|রেন্টাল|ভাড়া|ভাড়া/i.test(combined)) product = 'Starlink Rental Kit';
    else if (/router|রাউটার/i.test(combined)) product = 'Starlink Gen 3 Router';
    else if (/roam|রোমিং/i.test(combined)) product = 'Starlink Roam Plan';
    else if (/starlink|স্টারলিংক/i.test(combined)) product = 'Starlink Kit';

    const strongIntent = /(buy now|want to buy|place order|confirm order|order korbo|kinbo|bulk|corporate|\d+\s*(?:kits|units|টি|পিস)|কিনব|অর্ডার করব|কিনতে চাই|বুক করতে)/i.test(combined);
    const hasContact = Boolean(phoneMatch || emailMatch);
    const purchaseIntent: 'low' | 'medium' | 'high' =
      strongIntent || (hasContact && buyingSignal)
        ? 'high'
        : hasContact || (product && /price|rental|দাম|রেন্টাল/i.test(combined))
        ? 'medium'
        : 'low';

    const existing = this.crmLeads.find((l) => l.conversationId === params.conversationId);
    const ts = nowIso();

    if (existing) {
      const wasHigh = existing.highIntent;
      if (!existing.name && (nameMatch?.[1] || params.customerContext?.customerName)) {
        existing.name = String(nameMatch?.[1] || params.customerContext?.customerName).trim().slice(0, 80);
      }
      if (!existing.phone && phoneMatch?.[0]) existing.phone = phoneMatch[0];
      if (!existing.email && emailMatch?.[0]) existing.email = emailMatch[0];
      if (!existing.interestedProduct && product) existing.interestedProduct = product;
      if (qtyMatch?.[1]) existing.quantity = Math.max(1, Math.min(500, parseInt(qtyMatch[1], 10) || 1));
      if (!existing.deliveryLocation && locMatch?.[0]) existing.deliveryLocation = locMatch[0].slice(0, 80);
      if (!existing.budget && budgetMatch?.[1]) existing.budget = budgetMatch[1].trim().slice(0, 50);
      if (purchaseIntent === 'high' || (purchaseIntent === 'medium' && existing.purchaseIntent === 'low')) {
        existing.purchaseIntent = purchaseIntent;
      }
      existing.highIntent = existing.purchaseIntent === 'high';
      if (existing.status === 'New Lead' && (existing.highIntent || (existing.phone && existing.interestedProduct))) {
        existing.status = 'Qualified';
      } else if (existing.status === 'New Lead' && existing.interestedProduct) {
        existing.status = 'Interested';
      }
      existing.updatedAt = ts;
      const isNewHighIntent = !wasHigh && existing.highIntent;
      if (isNewHighIntent) existing.salesNotified = true;
      return { lead: existing, isNewHighIntent };
    }

    const newLead: CrmLeadRecord = {
      id: `LEAD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      name: String(nameMatch?.[1] || params.customerContext?.customerName || 'Website Visitor').trim().slice(0, 80),
      phone: phoneMatch?.[0] || '',
      email: emailMatch?.[0] || '',
      interestedProduct: product || 'Starlink Inquiry',
      quantity: qtyMatch?.[1] ? Math.max(1, Math.min(500, parseInt(qtyMatch[1], 10) || 1)) : 1,
      deliveryLocation: locMatch?.[0] ? locMatch[0].slice(0, 80) : '',
      purchaseIntent,
      budget: budgetMatch?.[1] ? budgetMatch[1].trim().slice(0, 50) : '',
      highIntent: purchaseIntent === 'high',
      status: purchaseIntent === 'high' && hasContact ? 'Qualified' : product ? 'Interested' : 'New Lead',
      conversationId: params.conversationId,
      source: 'dslink_ai_chat',
      notes: userTexts.slice(-2).join(' | ').slice(0, 280),
      salesNotified: purchaseIntent === 'high',
      createdAt: ts,
      updatedAt: ts,
    };
    this.crmLeads.unshift(newLead);
    if (this.crmLeads.length > MAX_LEADS) this.crmLeads.length = MAX_LEADS;
    return { lead: newLead, isNewHighIntent: newLead.highIntent };
  }

  listLeads(status?: string): CrmLeadRecord[] {
    if (!status || status === 'ALL') return this.crmLeads;
    return this.crmLeads.filter((l) => l.status === status);
  }

  createManualLead(input: Partial<CrmLeadRecord>): CrmLeadRecord {
    const ts = nowIso();
    const lead: CrmLeadRecord = {
      id: `LEAD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      name: String(input.name || 'Prospect').trim().slice(0, 80),
      phone: String(input.phone || '').trim().slice(0, 30),
      email: String(input.email || '').trim().slice(0, 120),
      interestedProduct: String(input.interestedProduct || 'Starlink Kit').trim().slice(0, 100),
      quantity: Math.max(1, Math.min(500, Number(input.quantity) || 1)),
      deliveryLocation: String(input.deliveryLocation || '').trim().slice(0, 100),
      purchaseIntent: input.purchaseIntent === 'high' || input.purchaseIntent === 'medium' ? input.purchaseIntent : 'low',
      budget: String(input.budget || '').trim().slice(0, 60),
      highIntent: Boolean(input.highIntent || input.purchaseIntent === 'high'),
      status: CRM_LEAD_STATUSES.includes(input.status as CrmLeadStatus) ? (input.status as CrmLeadStatus) : 'New Lead',
      conversationId: String(input.conversationId || '').trim(),
      source: String(input.source || 'admin_manual').slice(0, 40),
      notes: String(input.notes || '').trim().slice(0, 500),
      salesNotified: Boolean(input.highIntent),
      createdAt: ts,
      updatedAt: ts,
    };
    this.crmLeads.unshift(lead);
    if (this.crmLeads.length > MAX_LEADS) this.crmLeads.length = MAX_LEADS;
    return lead;
  }

  updateLead(id: string, patch: Partial<CrmLeadRecord>): CrmLeadRecord | null {
    const lead = this.crmLeads.find((l) => l.id === id);
    if (!lead) return null;
    if (patch.name !== undefined) lead.name = String(patch.name).trim().slice(0, 80);
    if (patch.phone !== undefined) lead.phone = String(patch.phone).trim().slice(0, 30);
    if (patch.email !== undefined) lead.email = String(patch.email).trim().slice(0, 120);
    if (patch.interestedProduct !== undefined) lead.interestedProduct = String(patch.interestedProduct).trim().slice(0, 100);
    if (patch.quantity !== undefined) lead.quantity = Math.max(1, Math.min(500, Number(patch.quantity) || 1));
    if (patch.deliveryLocation !== undefined) lead.deliveryLocation = String(patch.deliveryLocation).trim().slice(0, 100);
    if (patch.budget !== undefined) lead.budget = String(patch.budget).trim().slice(0, 60);
    if (patch.notes !== undefined) lead.notes = String(patch.notes).trim().slice(0, 500);
    if (patch.status && CRM_LEAD_STATUSES.includes(patch.status)) lead.status = patch.status;
    if (patch.purchaseIntent === 'low' || patch.purchaseIntent === 'medium' || patch.purchaseIntent === 'high') {
      lead.purchaseIntent = patch.purchaseIntent;
      lead.highIntent = patch.purchaseIntent === 'high';
    }
    lead.updatedAt = nowIso();
    return lead;
  }

  deleteLead(id: string): boolean {
    const idx = this.crmLeads.findIndex((l) => l.id === id);
    if (idx === -1) return false;
    this.crmLeads.splice(idx, 1);
    return true;
  }

  // ---- AI Learning & KB Gap Queue ----
  recordKbGapIfNeeded(params: {
    query: string;
    language: 'bn' | 'en';
    conversationId: string;
    confidence: 'high' | 'medium' | 'low';
    suggestedAnswer?: string;
  }): KbGapRecord | null {
    const cleanQ = String(params.query || '').trim().slice(0, 260);
    if (cleanQ.length < 8) return null;
    if (params.confidence === 'high') return null;

    const norm = cleanQ.toLowerCase().replace(/[?!.,।]/g, '').trim();
    const existing = this.kbGaps.find(
      (g) => g.status === 'open' && g.query.toLowerCase().replace(/[?!.,।]/g, '').trim() === norm,
    );
    const ts = nowIso();
    if (existing) {
      existing.occurrences += 1;
      existing.updatedAt = ts;
      if (params.suggestedAnswer && !existing.suggestedAnswer) {
        existing.suggestedAnswer = String(params.suggestedAnswer).slice(0, 1200);
      }
      return existing;
    }

    const classified = this.classifySupportTicket(cleanQ);
    const catMap: Record<string, KbDocumentCategory> = {
      'Sales & Product Inquiry': 'Pricing & Offers',
      'Order & Delivery': 'Delivery & Tracking',
      'Payment & Billing': 'Orders & Payments',
      'Technical Support': 'Troubleshooting',
      'Starlink Activation': 'Installation & Activation',
      'Warranty & Replacement': 'Warranty & Returns',
      'Refund & Cancellation': 'Orders & Payments',
      'Account Problems': 'Accounts & Subscriptions',
      'Other Issues': 'FAQs',
    };

    const gap: KbGapRecord = {
      id: `GAP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      query: cleanQ,
      language: params.language,
      category: catMap[classified.category] || 'FAQs',
      occurrences: 1,
      sampleConversationId: params.conversationId,
      status: 'open',
      suggestedAnswer: String(params.suggestedAnswer || '').slice(0, 1200),
      createdAt: ts,
      updatedAt: ts,
    };
    this.kbGaps.unshift(gap);
    if (this.kbGaps.length > MAX_GAPS) this.kbGaps.length = MAX_GAPS;
    return gap;
  }

  listGaps(status?: string): KbGapRecord[] {
    if (!status || status === 'ALL') return this.kbGaps;
    return this.kbGaps.filter((g) => g.status === status);
  }

  approveGapToKb(params: {
    gapId: string;
    title?: string;
    answer: string;
    category?: KbDocumentCategory;
    author: string;
  }): { gap: KbGapRecord; doc: KbDocumentRecord } | null {
    const gap = this.kbGaps.find((g) => g.id === params.gapId);
    if (!gap) return null;
    const cleanAnswer = String(params.answer || gap.suggestedAnswer || '').trim();
    if (!cleanAnswer) return null;
    const doc = this.createDocument({
      title: String(params.title || `FAQ: ${gap.query.slice(0, 80)}`).trim(),
      category: params.category || gap.category || 'FAQs',
      language: gap.language,
      content: `Question: ${gap.query}\n\nVerified Answer:\n${cleanAnswer}`,
      tags: this.tokenizeQuery(gap.query).slice(0, 10),
      updatedBy: params.author,
    });
    gap.status = 'approved';
    gap.approvedDocId = doc.id;
    gap.suggestedAnswer = cleanAnswer;
    gap.updatedAt = nowIso();
    return { gap, doc };
  }

  dismissGap(gapId: string): KbGapRecord | null {
    const gap = this.kbGaps.find((g) => g.id === gapId);
    if (!gap) return null;
    gap.status = 'dismissed';
    gap.updatedAt = nowIso();
    return gap;
  }

  // ---- Metrics & CSAT ----
  recordMetric(entry: Omit<ConversationMetricEntry, 'createdAt'>): void {
    this.metrics.unshift({
      ...entry,
      createdAt: nowIso(),
    });
    if (this.metrics.length > MAX_METRICS) this.metrics.length = MAX_METRICS;
  }

  recordFeedback(params: {
    conversationId: string;
    resolved: boolean;
    rating?: number;
    comment?: string;
  }): { updated: boolean; avgCsat: number } {
    const match = this.metrics.find((m) => m.conversationId === params.conversationId);
    const clampedRating =
      typeof params.rating === 'number' && params.rating >= 1 && params.rating <= 5
        ? Math.round(params.rating)
        : params.resolved
        ? 5
        : 2;
    if (match) {
      match.resolvedBy = params.resolved ? 'ai' : 'unresolved';
      match.csatRating = clampedRating;
      if (params.comment) match.csatComment = String(params.comment).slice(0, 400);
    } else {
      this.metrics.unshift({
        conversationId: params.conversationId,
        language: 'en',
        provider: 'rag_instant',
        firstTokenMs: 0,
        totalMs: 0,
        ragHits: 0,
        escalated: !params.resolved,
        resolvedBy: params.resolved ? 'ai' : 'unresolved',
        csatRating: clampedRating,
        csatComment: params.comment ? String(params.comment).slice(0, 400) : undefined,
        queryPreview: 'Customer feedback',
        createdAt: nowIso(),
      });
    }
    const rated = this.metrics.filter((m) => typeof m.csatRating === 'number');
    const avgCsat =
      rated.length > 0
        ? Math.round((rated.reduce((s, m) => s + (m.csatRating || 0), 0) / rated.length) * 100) / 100
        : 0;
    return { updated: true, avgCsat };
  }

  computeAnalytics(params: {
    tickets: DSLinkSupportTicketRecord[];
    activeThreadsCount: number;
    totalThreadsCount: number;
  }) {
    const tickets = params.tickets || [];
    const openTickets = tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed' && t.status !== 'AI Resolved').length;
    const escalatedTickets = tickets.filter(
      (t) =>
        t.humanHandoffRequested ||
        t.status === 'Waiting for Support Agent' ||
        t.status === 'Agent Assigned' ||
        t.status === 'In Progress' ||
        t.status === 'Awaiting Human Support' ||
        t.status === 'Human Support In Progress',
    ).length;
    const aiResolvedTickets = tickets.filter((t) => t.status === 'AI Resolved' || t.resolvedBy === 'ai').length;
    const humanResolvedTickets = tickets.filter((t) => (t.status === 'Resolved' || t.status === 'Closed') && t.resolvedBy !== 'ai').length;

    const convSet = new Set(this.metrics.map((m) => m.conversationId));
    const totalConversations = Math.max(params.totalThreadsCount, convSet.size, tickets.length);

    const responseTimes = this.metrics.filter((m) => m.totalMs > 0).map((m) => m.totalMs);
    const firstTokens = this.metrics.filter((m) => m.firstTokenMs > 0).map((m) => m.firstTokenMs);
    const avgResponseMs = responseTimes.length
      ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
      : 0;
    const avgFirstTokenMs = firstTokens.length
      ? Math.round(firstTokens.reduce((a, b) => a + b, 0) / firstTokens.length)
      : 0;

    const feedbackMetrics = this.metrics.filter((m) => m.resolvedBy === 'ai' || m.resolvedBy === 'unresolved');
    const aiResolvedCount = Math.max(
      aiResolvedTickets,
      feedbackMetrics.filter((m) => m.resolvedBy === 'ai').length,
    );
    const unresolvedCount = feedbackMetrics.filter((m) => m.resolvedBy === 'unresolved').length + openTickets;

    const denom = aiResolvedCount + unresolvedCount + humanResolvedTickets;
    const aiResolutionRate = denom > 0 ? Math.round((aiResolvedCount / denom) * 100) : 0;

    const rated = this.metrics.filter((m) => typeof m.csatRating === 'number');
    const csatAverage = rated.length
      ? Math.round((rated.reduce((s, m) => s + (m.csatRating || 0), 0) / rated.length) * 100) / 100
      : 0;

    const newLeadsCount = this.crmLeads.filter((l) => l.status === 'New Lead' || l.status === 'Interested').length;
    const qualifiedLeadsCount = this.crmLeads.filter((l) => l.status === 'Qualified').length;
    const convertedLeadsCount = this.crmLeads.filter((l) => l.status === 'Converted').length;
    const highIntentLeadsCount = this.crmLeads.filter((l) => l.highIntent).length;

    const agentMap = new Map<string, { name: string; assigned: number; resolved: number; active: number }>();
    for (const t of tickets) {
      const name = String(t.staffTakeoverBy || t.assignedAgentName || t.assignedAgent || 'Unassigned').trim();
      const row = agentMap.get(name) || { name, assigned: 0, resolved: 0, active: 0 };
      row.assigned += 1;
      if (t.status === 'Resolved' || t.status === 'Closed') row.resolved += 1;
      else row.active += 1;
      agentMap.set(name, row);
    }

    return {
      totalConversations,
      activeConversations: params.activeThreadsCount,
      aiResolved: aiResolvedCount,
      unresolved: unresolvedCount,
      openTickets,
      escalatedTickets,
      avgResponseMs,
      avgFirstTokenMs,
      aiResolutionRate,
      csatAverage,
      csatCount: rated.length,
      newLeadsCount,
      qualifiedLeadsCount,
      convertedLeadsCount,
      highIntentLeadsCount,
      totalLeadsCount: this.crmLeads.length,
      openKbGapsCount: this.kbGaps.filter((g) => g.status === 'open').length,
      kbDocumentsCount: this.kbDocuments.length,
      kbVersion: this.currentVersion,
      agentPerformance: Array.from(agentMap.values()).sort((a, b) => b.resolved - a.resolved),
    };
  }

  // ---- AI-Suggested Draft Reply for Human Agents ----
  async generateSuggestedReplyForAgent(params: {
    ticket: DSLinkSupportTicketRecord;
    liveKb: DSLinkKnowledgeBaseRecord;
  }): Promise<{ ok: boolean; suggestion: string; model?: string; error?: string }> {
    const history: DSLinkSupportConversationTurn[] = params.ticket.conversationHistory || [];
    const transcript = history
      .slice(-10)
      .map((t) => `${(t.sender || t.role) === 'user' ? 'Customer' : 'Support'}: ${String(t.text || '').slice(0, 220)}`)
      .join('\n');
    const lastCustomerMsg =
      [...history].reverse().find((t) => (t.sender || t.role) === 'user')?.text || params.ticket.issueSummary;

    const rag = this.retrieveRelevantKnowledge({
      query: `${params.ticket.issueCategory} ${lastCustomerMsg}`,
      liveKb: params.liveKb,
      topK: 4,
    });

    const isBengali = /[\u0980-\u09FF]/.test(lastCustomerMsg || params.ticket.issueSummary);
    const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (!geminiKey) {
      return {
        ok: true,
        model: 'rag_template',
        suggestion: isBengali
          ? `আসসালামু আলাইকুম ${params.ticket.customerName || 'স্যার/ম্যাডাম'}, আমি DSLink সাপোর্ট টিম থেকে বলছি। আপনার টিকিট ${params.ticket.ticketId} (${params.ticket.issueCategory}) আমি দেখছি। ${rag.matches[0]?.snippet.slice(0, 180) || 'অনুগ্রহ করে প্রয়োজনীয় বিস্তারিত শেয়ার করুন, আমি দ্রুত সমাধান করছি।'}`
          : `Hi ${params.ticket.customerName || 'there'}, I'm from the DSLink Support team reviewing your ticket ${params.ticket.ticketId} (${params.ticket.issueCategory}). ${rag.matches[0]?.snippet.slice(0, 200) || 'Please confirm any additional details so I can resolve this right away.'}`,
      };
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const prompt = [
        `Ticket ID: ${params.ticket.ticketId}`,
        `Category: ${params.ticket.issueCategory} | Priority: ${params.ticket.priority || 'Medium'}`,
        `Issue Summary: ${params.ticket.issueSummary}`,
        `Recent Transcript:\n${transcript || '(empty)'}`,
        `Retrieved Knowledge:\n${rag.contextText || '(none)'}`,
        `Write a concise, empathetic, accurate draft reply in ${isBengali ? 'Bengali' : 'English'} that a human DSLink support agent can send directly. Do not invent prices or claim refunds are processed.`,
      ].join('\n\n');

      const interaction: any = await Promise.race([
        ai.interactions.create({
          model: 'gemini-helium',
          input: prompt,
          system_instruction:
            'You draft short, accurate, human-ready customer support replies for DSLink (Starlink sales & support in Bangladesh). Never invent facts, prices, or refund approvals.',
          store: false,
          generation_config: { thinking_level: 'minimal' } as any,
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('SUGGEST_TIMEOUT')), 9000),
        ),
      ]);
      const text = String(interaction?.output_text || '').trim();
      if (text) {
        return { ok: true, suggestion: text, model: 'gemini-helium' };
      }
      return { ok: false, suggestion: '', error: 'Empty suggestion returned.' };
    } catch (err: any) {
      return {
        ok: false,
        suggestion: '',
        error: String(err?.message || 'Unable to generate suggestion right now.'),
      };
    }
  }
}

export const dslinkIntelligence = new DSLinkSupportIntelligenceStore();
