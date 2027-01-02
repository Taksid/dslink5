import type { Express, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { callFreeModelClaudeCompletion } from './aiOpsEngineServer';
import { NAMED_AI_TEAM_BY_ID, type NamedAIAgentId } from './aiOpsTypes';
import { whatsappWebWorkerRuntime } from './whatsappWebWorkerServer';

const AUTOMATION_STORE_PATH = path.join(os.tmpdir(), 'dslink-production-automation.json');

export interface WhatsAppMessageTemplate {
  id: string;
  name: string;
  category: 'welcome' | 'quote' | 'order_confirmation' | 'payment_instructions' | 'tracking' | 'warranty' | 'away' | 'follow_up';
  language: 'bn' | 'en';
  body: string;
  enabled: boolean;
  updatedAt: string;
}

export interface WhatsAppAutomationSettings {
  aiAutoReplyEnabled: boolean;
  aiOrderCollectionEnabled: boolean;
  businessHoursEnabled: boolean;
  timezone: string;
  openHour: string;
  closeHour: string;
  activeDays: number[]; // 0=Sun .. 6=Sat
  welcomeMessageBn: string;
  welcomeMessageEn: string;
  awayMessageBn: string;
  awayMessageEn: string;
  followUpEnabled: boolean;
  followUpAfterHours: number;
  maxFollowUpsPerOrder: number;
  defaultAgentId: NamedAIAgentId;
  transparentAiDisclosure: boolean;
  templates: WhatsAppMessageTemplate[];
}

export interface WhatsAppOptOutEntry {
  phone: string;
  reason: string;
  addedAt: string;
  addedBy: string;
}

export interface AutomationAuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail: string;
}

interface AutomationStore {
  settings: WhatsAppAutomationSettings;
  optOuts: WhatsAppOptOutEntry[];
  followUpRuns: Array<{ id: string; at: string; eligibleOrders: number; skippedOptOuts: number; actor: string; summary: string }>;
  auditLogs: AutomationAuditEntry[];
}

function defaultSettings(): WhatsAppAutomationSettings {
  const now = new Date().toISOString();
  return {
    aiAutoReplyEnabled: true,
    aiOrderCollectionEnabled: true,
    businessHoursEnabled: false,
    timezone: 'Asia/Dhaka',
    openHour: '09:00',
    closeHour: '22:00',
    activeDays: [0, 1, 2, 3, 4, 5, 6],
    welcomeMessageBn:
      'আসসালামু আলাইকুম! আমি Nadia, DSLink-এর AI সাপোর্ট অ্যাসিস্ট্যান্ট। Starlink কিট, রেন্টাল প্যাক, দাম, স্টক বা অর্ডার সম্পর্কে কীভাবে সাহায্য করতে পারি?',
    welcomeMessageEn:
      "Hello! I'm Nadia, DSLink's AI Support Assistant. How can I help you with Starlink kits, rental packs, live pricing, stock, or placing an order?",
    awayMessageBn:
      'ধন্যবাদ! আমাদের হিউম্যান স্পেশালিস্ট টিম এখন অফিস আওয়ারের বাইরে আছে। আমি আপনার প্রশ্নের উত্তর দিতে ও অর্ডার তথ্য নিতে সাহায্য করছি; প্রয়োজনে টিম সকালেই যোগাযোগ করবে।',
    awayMessageEn:
      'Thanks for reaching out! Our human specialist team is currently outside office hours. I can help answer questions and collect order details right now, and our team will follow up when back online.',
    followUpEnabled: true,
    followUpAfterHours: 12,
    maxFollowUpsPerOrder: 2,
    defaultAgentId: 'nadia',
    transparentAiDisclosure: true,
    templates: [
      {
        id: 'tpl-welcome-bn',
        name: 'Welcome (Bangla)',
        category: 'welcome',
        language: 'bn',
        body: 'আসসালামু আলাইকুম {{name}}! আমি Nadia, DSLink AI Support। কোন Starlink কিট বা প্যাকেজটি সম্পর্কে জানতে চান?',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'tpl-order-confirm-bn',
        name: 'Order Created Pending Payment',
        category: 'order_confirmation',
        language: 'bn',
        body: 'ধন্যবাদ {{name}}! আপনার অর্ডার #{{orderId}} ডাটাবেজে সংরক্ষিত হয়েছে। মোট: {{total}}। পেমেন্ট লিংক: {{payUrl}}। পেমেন্ট যাচাইয়ের পর কুরিয়ার বুকিং ও ট্র্যাকিং পাঠানো হবে।',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'tpl-tracking-en',
        name: 'Courier Tracking Update',
        category: 'tracking',
        language: 'en',
        body: 'Good news {{name}}! Order #{{orderId}} has been booked with {{courier}}. Tracking ID: {{trackingCode}}.',
        enabled: true,
        updatedAt: now,
      },
      {
        id: 'tpl-followup-bn',
        name: 'Unpaid Order Follow-up',
        category: 'follow_up',
        language: 'bn',
        body: 'হ্যালো {{name}}, আপনার অর্ডার #{{orderId}} এখনো পেমেন্টের অপেক্ষায় আছে। কোনো সহায়তা প্রয়োজন হলে এখানে মেসেজ করুন। (বন্ধ করতে STOP লিখুন)',
        enabled: true,
        updatedAt: now,
      },
    ],
  };
}

function loadStore(): AutomationStore {
  try {
    if (fs.existsSync(AUTOMATION_STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(AUTOMATION_STORE_PATH, 'utf8'));
      return {
        settings: { ...defaultSettings(), ...(raw.settings || {}), templates: Array.isArray(raw?.settings?.templates) ? raw.settings.templates : defaultSettings().templates },
        optOuts: Array.isArray(raw.optOuts) ? raw.optOuts : [],
        followUpRuns: Array.isArray(raw.followUpRuns) ? raw.followUpRuns : [],
        auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
      };
    }
  } catch {
    // start clean
  }
  return {
    settings: defaultSettings(),
    optOuts: [],
    followUpRuns: [],
    auditLogs: [],
  };
}

function saveStore(store: AutomationStore) {
  try {
    const tmp = `${AUTOMATION_STORE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, AUTOMATION_STORE_PATH);
  } catch (err: any) {
    console.error('[AutomationStore] Save failed:', err?.message || err);
  }
}

function normalizePhone(raw: string): string {
  const d = String(raw || '').replace(/\D+/g, '');
  if (d.startsWith('01') && d.length === 11) return `88${d}`;
  return d;
}

function csvCell(value: unknown): string {
  const s = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export interface IntegrationDescriptor {
  id: string;
  name: string;
  category: 'messaging' | 'ai' | 'database' | 'courier' | 'payments' | 'notifications';
  configured: boolean;
  statusLabel: string;
  missingEnvVars: string[];
  requiredFields: Array<{ envVar: string; set: boolean; purpose: string }>;
  docsUrl: string;
  whereToGet: string;
}

function checkEnv(name: string): boolean {
  return Boolean(String(process.env[name] || '').trim());
}

export function buildRealIntegrationsMatrix(): IntegrationDescriptor[] {
  const waWebStatus = whatsappWebWorkerRuntime.getPublicConnectionStatus(false);
  const waCloudFields = [
    { envVar: 'WHATSAPP_ACCESS_TOKEN', set: checkEnv('WHATSAPP_ACCESS_TOKEN'), purpose: 'Permanent System User token to send/receive Cloud API messages.' },
    { envVar: 'WHATSAPP_PHONE_NUMBER_ID', set: checkEnv('WHATSAPP_PHONE_NUMBER_ID'), purpose: 'Sender phone number ID from Meta WhatsApp Manager.' },
    { envVar: 'WHATSAPP_BUSINESS_ACCOUNT_ID', set: checkEnv('WHATSAPP_BUSINESS_ACCOUNT_ID'), purpose: 'WABA ID for templates and phone health checks.' },
    { envVar: 'WHATSAPP_WEBHOOK_VERIFY_TOKEN', set: checkEnv('WHATSAPP_WEBHOOK_VERIFY_TOKEN'), purpose: 'Secret token verifying Meta webhook GET challenges.' },
    { envVar: 'WHATSAPP_APP_SECRET', set: checkEnv('WHATSAPP_APP_SECRET') || checkEnv('FB_APP_SECRET'), purpose: 'HMAC-SHA256 signature verification for incoming webhooks.' },
  ];
  const fbFields = [
    { envVar: 'FB_APP_ID', set: checkEnv('FB_APP_ID') || checkEnv('VITE_FB_APP_ID'), purpose: 'Meta App ID for OAuth and Messenger connection.' },
    { envVar: 'FB_APP_SECRET', set: checkEnv('FB_APP_SECRET'), purpose: 'HMAC-SHA256 webhook signature verification.' },
    { envVar: 'FB_PAGE_ACCESS_TOKEN', set: checkEnv('FB_PAGE_ACCESS_TOKEN') || checkEnv('FB_ACCESS_TOKEN'), purpose: 'Page token to send automated Messenger replies.' },
    { envVar: 'FB_WEBHOOK_VERIFY_TOKEN', set: checkEnv('FB_WEBHOOK_VERIFY_TOKEN'), purpose: 'Token for verifying Meta Messenger webhook subscription.' },
  ];
  const freemodelFields = [
    { envVar: 'FREEMODEL_API_KEY', set: checkEnv('FREEMODEL_API_KEY'), purpose: 'Optional existing free gateway token used before Gemini fallback.' },
  ];
  const geminiFields = [
    { envVar: 'GEMINI_API_KEY', set: checkEnv('GEMINI_API_KEY'), purpose: 'Existing live DSLink AI Agent engine shared across Website, WhatsApp, Messenger & Supervisor.' },
  ];
  const supabaseFields = [
    { envVar: 'SUPABASE_URL', set: checkEnv('SUPABASE_URL'), purpose: 'Supabase PostgreSQL project URL.' },
    { envVar: 'SUPABASE_SERVICE_ROLE_KEY', set: checkEnv('SUPABASE_SERVICE_ROLE_KEY'), purpose: 'Server-side service role key for persistence and auth.' },
    { envVar: 'VITE_SUPABASE_URL', set: checkEnv('VITE_SUPABASE_URL'), purpose: 'Client-safe Supabase URL.' },
    { envVar: 'VITE_SUPABASE_ANON_KEY', set: checkEnv('VITE_SUPABASE_ANON_KEY') || checkEnv('VITE_SUPABASE_PUBLISHABLE_KEY'), purpose: 'Client-safe anon key for staff/admin login.' },
  ];
  const redisFields = [
    { envVar: 'UPSTASH_REDIS_REST_URL', set: checkEnv('UPSTASH_REDIS_REST_URL'), purpose: 'Optional Upstash Redis REST endpoint for distributed queues.' },
    { envVar: 'UPSTASH_REDIS_REST_TOKEN', set: checkEnv('UPSTASH_REDIS_REST_TOKEN'), purpose: 'REST authentication token for Upstash Redis.' },
  ];
  const steadfastFields = [
    { envVar: 'STEADFAST_API_KEY', set: checkEnv('STEADFAST_API_KEY'), purpose: 'Steadfast Courier API key for automated parcel booking.' },
    { envVar: 'STEADFAST_API_SECRET', set: checkEnv('STEADFAST_API_SECRET'), purpose: 'Steadfast API secret (also supports STEADFAST_SECRET_KEY).' },
    { envVar: 'STEADFAST_WEBHOOK_TOKEN', set: checkEnv('STEADFAST_WEBHOOK_TOKEN'), purpose: 'Verifies inbound delivery status updates from Steadfast.' },
  ];
  const stripeFields = [
    { envVar: 'STRIPE_SECRET_KEY', set: checkEnv('STRIPE_SECRET_KEY'), purpose: 'Optional server-side Stripe key for international card checkouts.' },
    { envVar: 'STRIPE_WEBHOOK_SECRET', set: checkEnv('STRIPE_WEBHOOK_SECRET'), purpose: 'Signature secret verifying Stripe payment confirmations.' },
  ];
  const emailFields = [
    { envVar: 'RESEND_API_KEY', set: checkEnv('RESEND_API_KEY'), purpose: 'Sends magic admin logins, invoices, and order confirmations.' },
    { envVar: 'SENDER_EMAIL', set: checkEnv('SENDER_EMAIL'), purpose: 'Verified sending address (e.g. sales@devsparksoft.com.bd).' },
  ];
  const smsFields = [
    { envVar: 'SMS_GATEWAY_API_KEY', set: checkEnv('SMS_GATEWAY_API_KEY') || checkEnv('SMS_API_KEY'), purpose: 'Optional SMS OTP and delivery alert gateway key.' },
  ];
  const pbxFields = [
    { envVar: 'PBX_PROVIDER', set: checkEnv('PBX_PROVIDER'), purpose: 'Your SIP/VoIP/Cloud PBX provider name (e.g., Twilio, Telnyx, BD Cloud PBX).' },
    { envVar: 'PBX_API_URL', set: checkEnv('PBX_API_URL'), purpose: 'HTTPS click-to-call API endpoint from your PBX provider.' },
    { envVar: 'PBX_API_KEY', set: checkEnv('PBX_API_KEY'), purpose: 'Server-side API key/token for placing company calls.' },
    { envVar: 'PBX_CALLER_ID', set: checkEnv('PBX_CALLER_ID'), purpose: 'Official DSLink company caller ID shown to customers.' },
    { envVar: 'SIP_DOMAIN', set: checkEnv('SIP_DOMAIN'), purpose: 'Optional SIP trunk domain for browser/desk-phone routing.' },
  ];

  const makeEntry = (
    id: string,
    name: string,
    category: IntegrationDescriptor['category'],
    fields: IntegrationDescriptor['requiredFields'],
    docsUrl: string,
    whereToGet: string,
    overrideConfigured?: boolean,
    overrideLabel?: string
  ): IntegrationDescriptor => {
    const missing = fields.filter((f) => !f.set).map((f) => f.envVar);
    const configured = overrideConfigured !== undefined ? overrideConfigured : missing.length === 0;
    return {
      id,
      name,
      category,
      configured,
      statusLabel: overrideLabel || (configured ? 'Configured' : `Missing ${missing.length} credential(s)`),
      missingEnvVars: missing,
      requiredFields: fields,
      docsUrl,
      whereToGet,
    };
  };

  return [
    makeEntry(
      'whatsapp-cloud',
      'WhatsApp Business Cloud API',
      'messaging',
      waCloudFields,
      'https://developers.facebook.com/docs/whatsapp/cloud-api/get-started',
      'Meta Developers -> Your App -> WhatsApp -> API Setup -> Generate System User Token'
    ),
    {
      id: 'whatsapp-qr',
      name: 'WhatsApp Direct Multi-Device QR',
      category: 'messaging',
      configured: (waWebStatus.connectedAccountsCount || 0) > 0,
      statusLabel:
        (waWebStatus.connectedAccountsCount || 0) > 0
          ? `Connected (${waWebStatus.connectedAccountsCount} device(s))`
          : 'Not paired yet — scan QR in AI Operations -> WhatsApp',
      missingEnvVars: [],
      requiredFields: [],
      docsUrl: 'https://faq.whatsapp.com/1317564962315842/',
      whereToGet: 'No API key required. Open Admin -> AI Operations -> Connect WhatsApp and scan with Linked Devices.',
    },
    makeEntry(
      'facebook-messenger',
      'Facebook Page & Messenger API',
      'messaging',
      fbFields,
      'https://developers.facebook.com/docs/messenger-platform/getting-started',
      'Meta Developers -> Your App -> Messenger -> Access Tokens & Webhooks'
    ),
    makeEntry(
      'gemini',
      'Existing DSLink Free AI Agent (Gemini)',
      'ai',
      geminiFields,
      'https://ai.google.dev/gemini-api/docs',
      'Already active — shared across Website Chat, WhatsApp, Messenger, Unified Inbox & AI Supervisor.'
    ),
    makeEntry(
      'freemodel',
      'Existing FreeModel Gateway (Optional)',
      'ai',
      freemodelFields,
      'https://freemodel.in',
      'Optional — existing DSLink Free AI works without it via Gemini.'
    ),
    makeEntry(
      'pbx-calling',
      'Company Calling (SIP / VoIP / Cloud PBX)',
      'notifications',
      pbxFields,
      'https://www.twilio.com/docs/voice',
      'Configure your VoIP/Cloud PBX provider API URL, key, and official DSLink caller ID so employees never expose personal numbers.'
    ),
    {
      id: 'manual-personal-payments',
      name: 'Manual Personal MFS & Bangla QR',
      category: 'payments',
      configured: true,
      statusLabel: 'Active — Zero Merchant API required',
      missingEnvVars: [],
      requiredFields: [],
      docsUrl: 'https://www.bb.org.bd/',
      whereToGet: 'Configure bKash Personal, Nagad Personal, Rocket Personal, Upay Personal & Bangla QR image in Admin → Calling & Payments.',
    },
    makeEntry(
      'supabase',
      'Supabase PostgreSQL & Auth',
      'database',
      supabaseFields,
      'https://supabase.com/docs/guides/api',
      'Supabase Dashboard -> Project Settings -> API'
    ),
    makeEntry(
      'upstash-redis',
      'Upstash Redis Queue (Optional)',
      'database',
      redisFields,
      'https://upstash.com/docs/redis/overall/getstarted',
      'Upstash Console -> Create Redis DB -> REST API Credentials'
    ),
    makeEntry(
      'steadfast',
      'Steadfast Courier API',
      'courier',
      steadfastFields,
      'https://steadfast.com.bd/',
      'Steadfast Merchant Portal -> API Settings'
    ),
    makeEntry(
      'resend',
      'Resend Transactional Email',
      'notifications',
      emailFields,
      'https://resend.com/docs/introduction',
      'Resend Dashboard -> API Keys & Verified Domains'
    ),
    makeEntry(
      'stripe',
      'Stripe Card Payments (Optional)',
      'payments',
      stripeFields,
      'https://docs.stripe.com/api',
      'Stripe Dashboard -> Developers -> API Keys & Webhooks'
    ),
    makeEntry(
      'sms',
      'SMS Gateway (Optional)',
      'notifications',
      smsFields,
      'https://sslwireless.com/',
      'Your SMS Provider Portal -> API Token'
    ),
  ];
}

function classifyIntentAgent(text: string): NamedAIAgentId {
  const s = text.toLowerCase();
  if (/(troubleshoot|offline|no signal|red light|cable|dish|router|wifi|warranty|ওয়ারেন্টি|সিগন্যাল|রাউটার|সমস্যা|কাজ করছে না|অফলাইন)/i.test(s)) {
    return 'rafi';
  }
  if (/(price|cost|buy|order|stock|rental|pack|new year|offer|mini|standard|দাম|কিনবো|অর্ডার|স্টক|রেন্টাল|প্যাকেজ|অফার)/i.test(s)) {
    return 'sami';
  }
  if (/(refund|cancel|complaint|angry|supervisor|manager|human|agent|রিফান্ড|বাতিল|ক্যানসেল|অভিযোগ|মানুষ|ম্যানেজার)/i.test(s)) {
    return 'tania';
  }
  if (/(report|revenue|sales summary|analytics|daily summary|রিপোর্ট|বিক্রি|রেভিনিউ)/i.test(s)) {
    return 'farah';
  }
  if (/(api|webhook|error|bug|server|deploy|কোড|এরর|ওয়েবহুক)/i.test(s)) {
    return 'arif';
  }
  return 'nadia';
}

export interface RegisterProductionAutomationDeps {
  app: Express;
  isAuthorizedAdminRequest: (req: Request) => boolean;
  getOrders: () => any[];
  getPaymentRequests: () => any[];
  getCatalogProducts: () => any[];
}

export function registerProductionAutomationRoutes(deps: RegisterProductionAutomationDeps): void {
  const store = loadStore();

  const requireAdmin = (req: Request, res: Response): string | null => {
    if (!deps.isAuthorizedAdminRequest(req)) {
      res.status(401).json({ success: false, error: 'Authorized DSLink administrator required.' });
      return null;
    }
    return String(req.headers['x-admin-email'] || 'admin').trim().toLowerCase();
  };

  const logAudit = (actor: string, action: string, detail: string) => {
    store.auditLogs.unshift({
      id: `AUT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      at: new Date().toISOString(),
      actor,
      action,
      detail: detail.slice(0, 400),
    });
    if (store.auditLogs.length > 300) store.auditLogs.length = 300;
    saveStore(store);
  };

  // 1. REAL INTEGRATION HEALTH & CREDENTIALS MATRIX (NEVER EXPOSES SECRET VALUES)
  deps.app.get('/api/admin/automation/integrations', (req, res) => {
    if (!requireAdmin(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    const integrations = buildRealIntegrationsMatrix();
    const webhookOrigin = String(process.env.PUBLIC_APP_URL || process.env.APP_URL || 'https://devsparksoft.com.bd').replace(/\/+$/, '');
    return res.json({
      success: true,
      integrations,
      configuredCount: integrations.filter((i) => i.configured).length,
      totalCount: integrations.length,
      webhooks: {
        whatsappCallbackUrl: `${webhookOrigin}/api/webhooks/whatsapp`,
        facebookCallbackUrl: `${webhookOrigin}/api/webhooks/facebook`,
        steadfastCallbackUrl: `${webhookOrigin}/api/webhooks/steadfast`,
        stripeCallbackUrl: `${webhookOrigin}/api/stripe/webhook`,
      },
    });
  });

  // 2. WHATSAPP AUTOMATION SETTINGS & TEMPLATES
  deps.app.get('/api/admin/automation/whatsapp/settings', (req, res) => {
    if (!requireAdmin(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      success: true,
      settings: store.settings,
      optOutsCount: store.optOuts.length,
      followUpRuns: store.followUpRuns.slice(0, 20),
      auditLogs: store.auditLogs.slice(0, 50),
    });
  });

  deps.app.put('/api/admin/automation/whatsapp/settings', (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const b = req.body || {};
    store.settings = {
      ...store.settings,
      aiAutoReplyEnabled: typeof b.aiAutoReplyEnabled === 'boolean' ? b.aiAutoReplyEnabled : store.settings.aiAutoReplyEnabled,
      aiOrderCollectionEnabled: typeof b.aiOrderCollectionEnabled === 'boolean' ? b.aiOrderCollectionEnabled : store.settings.aiOrderCollectionEnabled,
      businessHoursEnabled: typeof b.businessHoursEnabled === 'boolean' ? b.businessHoursEnabled : store.settings.businessHoursEnabled,
      timezone: String(b.timezone || store.settings.timezone || 'Asia/Dhaka').slice(0, 60),
      openHour: String(b.openHour || store.settings.openHour || '09:00').slice(0, 10),
      closeHour: String(b.closeHour || store.settings.closeHour || '22:00').slice(0, 10),
      welcomeMessageBn: String(b.welcomeMessageBn ?? store.settings.welcomeMessageBn).slice(0, 1200),
      welcomeMessageEn: String(b.welcomeMessageEn ?? store.settings.welcomeMessageEn).slice(0, 1200),
      awayMessageBn: String(b.awayMessageBn ?? store.settings.awayMessageBn).slice(0, 1200),
      awayMessageEn: String(b.awayMessageEn ?? store.settings.awayMessageEn).slice(0, 1200),
      followUpEnabled: typeof b.followUpEnabled === 'boolean' ? b.followUpEnabled : store.settings.followUpEnabled,
      followUpAfterHours: Math.max(1, Math.min(168, Number(b.followUpAfterHours ?? store.settings.followUpAfterHours) || 12)),
      maxFollowUpsPerOrder: Math.max(1, Math.min(5, Number(b.maxFollowUpsPerOrder ?? store.settings.maxFollowUpsPerOrder) || 2)),
      transparentAiDisclosure: typeof b.transparentAiDisclosure === 'boolean' ? b.transparentAiDisclosure : store.settings.transparentAiDisclosure,
      templates: Array.isArray(b.templates)
        ? b.templates.slice(0, 30).map((t: any) => ({
            id: String(t.id || `tpl-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`).slice(0, 60),
            name: String(t.name || 'Template').slice(0, 100),
            category: ['welcome', 'quote', 'order_confirmation', 'payment_instructions', 'tracking', 'warranty', 'away', 'follow_up'].includes(t.category)
              ? t.category
              : 'welcome',
            language: t.language === 'en' ? 'en' : 'bn',
            body: String(t.body || '').slice(0, 1500),
            enabled: Boolean(t.enabled !== false),
            updatedAt: new Date().toISOString(),
          }))
        : store.settings.templates,
    };
    logAudit(actor, 'whatsapp_settings_updated', `Updated automation rules (autoReply=${store.settings.aiAutoReplyEnabled}, templates=${store.settings.templates.length}).`);
    return res.json({ success: true, settings: store.settings });
  });

  // 3. OPT-OUT MANAGEMENT
  deps.app.get('/api/admin/automation/whatsapp/opt-outs', (req, res) => {
    if (!requireAdmin(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ success: true, optOuts: store.optOuts });
  });

  deps.app.post('/api/admin/automation/whatsapp/opt-outs', (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const phone = normalizePhone(String(req.body?.phone || ''));
    if (phone.length < 10) {
      return res.status(400).json({ success: false, error: 'Valid phone number is required.' });
    }
    if (!store.optOuts.some((o) => o.phone === phone)) {
      store.optOuts.unshift({
        phone,
        reason: String(req.body?.reason || 'Customer requested opt-out').slice(0, 200),
        addedAt: new Date().toISOString(),
        addedBy: actor,
      });
      logAudit(actor, 'whatsapp_opt_out_added', `Added ${phone} to opt-out list.`);
    }
    return res.json({ success: true, optOuts: store.optOuts });
  });

  deps.app.delete('/api/admin/automation/whatsapp/opt-outs/:phone', (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const phone = normalizePhone(String(req.params.phone || ''));
    store.optOuts = store.optOuts.filter((o) => o.phone !== phone);
    logAudit(actor, 'whatsapp_opt_out_removed', `Removed ${phone} from opt-out list.`);
    return res.json({ success: true, optOuts: store.optOuts });
  });

  // 4. LIVE META WHATSAPP CLOUD API VERIFICATION (NO FAKE SUCCESS)
  deps.app.post('/api/admin/automation/whatsapp/cloud/verify', async (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const token = String(process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
    const phoneNumberId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    if (!token || !phoneNumberId) {
      return res.status(400).json({
        success: false,
        connected: false,
        error: 'WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID must be configured in server environment variables first.',
      });
    }
    try {
      const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name,quality_rating`;
      const metaRes = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json: any = await metaRes.json().catch(() => ({}));
      if (!metaRes.ok || json?.error) {
        return res.status(502).json({
          success: false,
          connected: false,
          error: json?.error?.message || `Meta Graph API returned HTTP ${metaRes.status}.`,
        });
      }
      logAudit(actor, 'whatsapp_cloud_verified', `Verified live Meta phone: ${json.display_phone_number || phoneNumberId}`);
      return res.json({
        success: true,
        connected: true,
        displayPhoneNumber: json.display_phone_number || '',
        verifiedName: json.verified_name || '',
        qualityRating: json.quality_rating || '',
      });
    } catch (err: any) {
      return res.status(502).json({
        success: false,
        connected: false,
        error: err?.message || 'Failed to reach Meta Graph API.',
      });
    }
  });

  // 5. LIVE AI AGENT CONVERSATION TESTER (REAL CATALOG + REAL GEMINI/CLAUDE)
  deps.app.post('/api/admin/automation/ai-agent/test-chat', async (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const message = String(req.body?.message || '').trim().slice(0, 2000);
    if (!message) {
      return res.status(400).json({ success: false, error: 'Message is required.' });
    }
    const history = Array.isArray(req.body?.history)
      ? req.body.history.slice(-10).map((m: any) => ({
          role: (m?.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
          content: String(m?.content || '').slice(0, 800),
        }))
      : [];

    const agentId: NamedAIAgentId =
      req.body?.agentId && req.body.agentId in NAMED_AI_TEAM_BY_ID
        ? req.body.agentId
        : classifyIntentAgent(message);
    const agent = NAMED_AI_TEAM_BY_ID[agentId];

    const rawCatalog = deps.getCatalogProducts();
    const catalogList = Array.isArray(rawCatalog) ? rawCatalog : Object.values(rawCatalog || {});
    const catalog = catalogList.filter((p: any) => p && p.active !== false);
    const catalogSummary = catalog
      .slice(0, 12)
      .map((p: any) => `- ${p.name || p.id}: ৳${Number(p.priceBdt ?? p.price ?? 0).toLocaleString('en-US')} (ID: ${p.id})`)
      .join('\n');

    const systemPrompt = [
      `You are ${agent.name} (${agent.roleTitleEn}) for DSLink (DEV SPARK SOFT LIMITED, https://devsparksoft.com.bd).`,
      `Language: Respond naturally in the same language the customer uses (Bangla or English).`,
      `Transparency Rule: Never pretend to be a human. If asked whether you are AI, clearly state you are ${agent.name}, an AI assistant for DSLink.`,
      `Order & Payment Safety Rules:`,
      `- NEVER confirm an order unless it has been saved in the DSLink production database with a real Order ID.`,
      `- NEVER claim a payment is received from a message or screenshot alone—only verified payment records or authorized admin checks confirm payment.`,
      `- Maintain full conversation context and collect step-by-step for orders: Name, WhatsApp Number, Delivery Address, Product, Quantity, Payment Preference.`,
      `Live DSLink Catalog Prices (authoritative):`,
      catalogSummary || '- Starlink Mini Kit (BD): see website pricing\n- Starlink Standard 4X Kit (BD): see website pricing',
      `Live Special Offers (authoritative):`,
      `- Starlink Rental Kit (Bangladesh): ৳3,000 one-time advance kit fee + ৳4,200/mo (Residential Lite) or ৳6,000/mo (Residential).`,
      `- New Year Offer (Bangladesh Only · Home Use Only): Free Starlink Kit with 6-Month Prepaid Pack (৳25,200 Residential Lite / ৳36,000 Residential).`,
    ].join('\n');

    const result = await callFreeModelClaudeCompletion({
      systemPrompt,
      userMessage: message,
      conversationTurns: history,
      timeoutMs: 12000,
    });

    logAudit(actor, 'ai_agent_live_test', `${agent.name} responded via ${result.provider} (${result.model}).`);

    if (!result.ok || !result.reply) {
      return res.status(503).json({
        success: false,
        error: result.error || 'No AI provider is currently reachable.',
        agent: { id: agent.id, name: agent.name, role: agent.roleTitleEn },
      });
    }

    return res.json({
      success: true,
      agent: { id: agent.id, name: agent.name, role: agent.roleTitleEn },
      provider: result.provider,
      model: result.model,
      reply: result.reply,
    });
  });

  // 6. SAFE FOLLOW-UP AUTOMATION SWEEP (SKIPS OPT-OUTS, NEVER FAKES SENDS)
  deps.app.post('/api/admin/automation/jobs/run-followups', (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const cutoffMs = Date.now() - store.settings.followUpAfterHours * 3600 * 1000;
    const optOutSet = new Set(store.optOuts.map((o) => o.phone));
    const orders = deps.getOrders();
    let eligible = 0;
    let skippedOptOuts = 0;

    for (const o of orders) {
      const pStatus = String(o.paymentStatus || '').toLowerCase();
      if (pStatus === 'paid' || pStatus === 'verified' || String(o.status || '').toLowerCase() === 'cancelled') continue;
      const created = new Date(o.createdAt || '').getTime();
      if (!Number.isFinite(created) || created > cutoffMs) continue;
      const phone = normalizePhone(String(o.customerPhone || o.phone || ''));
      if (phone && optOutSet.has(phone)) {
        skippedOptOuts += 1;
        continue;
      }
      eligible += 1;
    }

    const summary = `Scanned ${orders.length} order(s): ${eligible} eligible for follow-up, ${skippedOptOuts} skipped due to opt-out.`;
    store.followUpRuns.unshift({
      id: `FU-${Date.now().toString(36).toUpperCase()}`,
      at: new Date().toISOString(),
      eligibleOrders: eligible,
      skippedOptOuts,
      actor,
      summary,
    });
    if (store.followUpRuns.length > 50) store.followUpRuns.length = 50;
    logAudit(actor, 'followup_sweep_executed', summary);

    return res.json({ success: true, eligibleOrders: eligible, skippedOptOuts, summary });
  });

  // 7. REAL REPORTS & BUSINESS ANALYTICS SUMMARY + CSV EXPORT
  deps.app.get('/api/admin/automation/reports/summary', (req, res) => {
    if (!requireAdmin(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    const orders = deps.getOrders();
    const prs = deps.getPaymentRequests();
    const paidPrs = prs.filter((p) => p.status === 'paid' || p.status === 'verified');
    const pendingPrs = prs.filter((p) => p.status === 'under_review' || p.status === 'pending');
    const failedPrs = prs.filter((p) => p.status === 'rejected' || p.status === 'cancelled' || p.status === 'expired');

    const totalRevenueBdt = paidPrs.reduce(
      (sum, p) => sum + (Number(p.verifiedAmount ?? p.verifiedAmountBdt ?? p.requestedAmount ?? p.requestedAmountBdt ?? 0) || 0),
      0
    );
    const pendingValueBdt = pendingPrs.reduce(
      (sum, p) => sum + (Number(p.requestedAmount ?? p.requestedAmountBdt ?? 0) || 0),
      0
    );

    const byProvider: Record<string, { count: number; volumeBdt: number }> = {};
    for (const p of prs) {
      const key = String(p.selectedInstitutionName || p.submittedMethod || (p.stripePaymentIntentId ? 'Card (Stripe)' : 'DSLink Pay'));
      if (!byProvider[key]) byProvider[key] = { count: 0, volumeBdt: 0 };
      byProvider[key].count += 1;
      if (p.status === 'paid' || p.status === 'verified') {
        byProvider[key].volumeBdt += Number(p.verifiedAmount ?? p.requestedAmount ?? 0) || 0;
      }
    }

    const integrations = buildRealIntegrationsMatrix();
    return res.json({
      success: true,
      metrics: {
        totalOrders: orders.length,
        totalPaymentRecords: prs.length,
        paidCount: paidPrs.length,
        pendingCount: pendingPrs.length,
        failedCount: failedPrs.length,
        totalRevenueBdt,
        pendingValueBdt,
        optOutsCount: store.optOuts.length,
        templatesCount: store.settings.templates.length,
        integrationsConfigured: integrations.filter((i) => i.configured).length,
        integrationsTotal: integrations.length,
      },
      byProvider: Object.entries(byProvider).map(([provider, stats]) => ({ provider, ...stats })),
      recentFollowUpRuns: store.followUpRuns.slice(0, 10),
      auditLogs: store.auditLogs.slice(0, 40),
    });
  });

  deps.app.get('/api/admin/automation/reports/export', (req, res) => {
    const actor = requireAdmin(req, res);
    if (!actor) return;
    const prs = deps.getPaymentRequests();
    const header = ['ID', 'Invoice', 'Status', 'Provider', 'Reference', 'Expected', 'Verified', 'Currency', 'CreatedAt'];
    const lines = [header.map(csvCell).join(',')];
    for (const p of prs) {
      lines.push(
        [
          p.id,
          p.invoiceNumber || p.requestRef || '',
          p.status || '',
          p.selectedInstitutionName || p.submittedMethod || 'DSLink Pay',
          p.submittedTrxId || p.stripePaymentIntentId || '',
          p.requestedAmount ?? p.requestedAmountBdt ?? 0,
          p.verifiedAmount ?? p.verifiedAmountBdt ?? 0,
          p.currency || 'BDT',
          p.createdAt || '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    logAudit(actor, 'analytics_csv_exported', `Exported ${prs.length} records to CSV.`);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="dslink-analytics-${new Date().toISOString().slice(0, 10)}.csv"`);
    return res.send(lines.join('\n'));
  });
}
