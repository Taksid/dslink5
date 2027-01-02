import type { Express, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { callFreeModelClaudeCompletion } from './aiOpsEngineServer';
import { formatPublicKnowledgeBaseTxt, type DSLinkKnowledgeBaseRecord } from './knowledgeBaseConfig';
import { whatsappWebWorkerRuntime } from './whatsappWebWorkerServer';
import { liveSupportCoordinator } from './aiLiveSupportCoordinatorServer';
import {
  EXACT_BANGLA_QR_IMAGE_URL,
  FALLBACK_BANGLA_QR_IMAGE_URL,
  VERIFIED_BANGLA_QR_MERCHANT_NAME,
  VERIFIED_BANGLA_QR_PHONE,
} from './banglaQrConfig';

let unifiedInboxMirrorHook: ((params: {
  channel: 'whatsapp' | 'facebook' | 'website';
  externalId: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerText: string;
  aiReply?: string;
}) => void) | null = null;

export function mirrorConversationToUnifiedInbox(params: {
  channel: 'whatsapp' | 'facebook' | 'website';
  externalId: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerText: string;
  aiReply?: string;
}): void {
  try {
    unifiedInboxMirrorHook?.(params);
  } catch {
    // non-fatal cross-channel mirror guard
  }
}

const MAX_HUMAN_EMPLOYEES = 3;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const DATA_DIR = process.env.DSLINK_DATA_DIR || os.tmpdir();
const STORE_PATH = path.join(DATA_DIR, 'dslink-business-automation.json');
const PRIVATE_PROOFS_DIR = path.resolve(DATA_DIR, 'dslink-private-proofs');
const PUBLIC_QR_DIR = path.resolve(DATA_DIR, 'dslink-public-qr');

export type EmployeePermission =
  | 'inbox'
  | 'orders'
  | 'payments_view'
  | 'tasks'
  | 'calling'
  | 'satisfaction';

export type AttendanceStatus =
  | 'Present'
  | 'Absent'
  | 'Late'
  | 'On Break'
  | 'Working'
  | 'Shift Completed'
  | 'Leave Requested'
  | 'Leave Approved';

export type TaskType =
  | 'lead_followup'
  | 'order_confirm'
  | 'customer_call'
  | 'unpaid_order'
  | 'complaint'
  | 'delivery_verify'
  | 'record_update'
  | 'general';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type TaskStatus =
  | 'pending'
  | 'in_progress'
  | 'evidence_submitted'
  | 'needs_more_info'
  | 'completed'
  | 'approved'
  | 'overdue';

export type InboxChannel = 'whatsapp' | 'facebook' | 'website';

export interface ShiftTemplate {
  id: string;
  name: string;
  kind: 'morning' | 'afternoon' | 'night' | 'custom';
  startTime: string; // HH:mm in Asia/Dhaka
  endTime: string; // HH:mm in Asia/Dhaka
  graceMinutes: number;
  weeklyHolidays: number[]; // 0=Sun..6=Sat
  active: boolean;
}

export interface HumanEmployeeRecord {
  id: string;
  seatNumber: number; // 1..3
  name: string;
  email: string;
  personalPhoneInternal: string; // NEVER sent to customers
  roleTitle: string;
  shiftId: string;
  permissions: EmployeePermission[];
  passwordHash: string; // scrypt salt:hex
  active: boolean;
  canCallCustomers: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string; // YYYY-MM-DD (Asia/Dhaka)
  shiftId: string;
  shiftName: string;
  checkInAt?: string;
  checkOutAt?: string;
  breakStartAt?: string;
  totalBreakMinutes: number;
  status: AttendanceStatus;
  leaveReason?: string;
  leaveDecidedBy?: string;
  leaveDecidedAt?: string;
  notes?: string;
  updatedAt: string;
}

export interface TaskEvidence {
  orderId?: string;
  conversationRef?: string;
  callRecordId?: string;
  customerConfirmation?: string;
  writtenReport?: string;
  deliveryConfirmation?: string;
  submittedAt: string;
  submittedBy: string;
}

export interface DailyTaskRecord {
  id: string;
  title: string;
  description: string;
  type: TaskType;
  assignedEmployeeId: string;
  assignedEmployeeName: string;
  createdBy: string; // 'owner' or 'ai_supervisor'
  priority: TaskPriority;
  deadlineAt: string;
  status: TaskStatus;
  relatedRef?: string;
  evidence?: TaskEvidence;
  aiReview?: {
    checkedAt: string;
    verdict: 'complete' | 'missing_info';
    feedback: string;
    missingFields: string[];
  };
  ownerReview?: {
    decision: 'approved' | 'changes_requested';
    note: string;
    decidedBy: string;
    decidedAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface UnifiedMessage {
  id: string;
  sender: 'customer' | 'ai' | 'employee' | 'system';
  senderName: string;
  senderId?: string;
  text: string;
  createdAt: string;
  deliveryStatus: 'received' | 'sent' | 'queued_missing_channel_api' | 'failed';
  channelNote?: string;
}

export interface UnifiedConversation {
  id: string;
  channel: InboxChannel;
  externalId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  status: 'open' | 'pending' | 'resolved';
  aiPaused: boolean;
  assignedEmployeeId?: string;
  assignedEmployeeName?: string;
  unreadCount: number;
  lastCustomerMessageAt?: string;
  lastStaffReplyAt?: string;
  firstResponseSeconds?: number;
  followUpAt?: string;
  tags: string[];
  messages: UnifiedMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ManualPaymentMethodConfig {
  id: 'bkash_personal' | 'nagad_personal' | 'rocket_personal' | 'upay_personal' | 'bangla_qr';
  label: string;
  provider: 'bKash' | 'Nagad' | 'Rocket' | 'Upay' | 'Bangla QR';
  accountType: 'Personal' | 'Bangla QR';
  receivingNumber: string;
  accountName: string;
  enabled: boolean;
  instructionsBn: string;
  instructionsEn: string;
  qrImageUrl?: string;
  updatedAt: string;
}

export interface CallLogRecord {
  id: string;
  direction: 'outbound' | 'inbound';
  employeeId: string;
  employeeName: string;
  customerPhone: string;
  customerName: string;
  callerIdShown: string;
  provider: string;
  externalCallId?: string;
  durationSeconds: number;
  outcome: 'initiated' | 'answered' | 'no_answer' | 'busy' | 'voicemail' | 'callback_requested' | 'order_confirmed' | 'complaint';
  notes: string;
  callbackAt?: string;
  orderId?: string;
  createdAt: string;
}

export interface SatisfactionFeedbackRecord {
  id: string;
  orderId?: string;
  conversationId?: string;
  customerName: string;
  customerPhone: string;
  rating: number; // 1..5
  isComplaint: boolean;
  comment: string;
  status: 'open' | 'follow_up_created' | 'escalated' | 'resolved';
  linkedTaskId?: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupervisorReportRecord {
  id: string;
  period: 'daily' | 'weekly' | 'monthly' | 'audit';
  generatedAt: string;
  generatedBy: string;
  summary: string;
  absentEmployees: string[];
  neglectedConversations: number;
  overdueTasks: number;
  pendingOrders: number;
  pendingPayments: number;
  openComplaints: number;
  assignedConversations: number;
  createdReminders: number;
}

export interface BusinessNotification {
  id: string;
  target: 'owner' | string; // 'owner' or employeeId
  severity: 'info' | 'warning' | 'urgent';
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface BusinessAuditEntry {
  id: string;
  at: string;
  actor: string;
  actorRole: 'owner' | 'employee' | 'ai_supervisor' | 'customer' | 'system';
  action: string;
  target: string;
  detail: string;
}

export interface QrIssueReportRecord {
  id: string;
  ticketId: string;
  orderId?: string;
  customerName: string;
  customerPhone: string;
  amountBdt: number;
  description: string;
  screenshotFile?: string;
  status: 'open' | 'investigating' | 'resolved';
  internalNote?: string;
  createdAt: string;
  updatedAt: string;
}

interface BusinessStore {
  shifts: ShiftTemplate[];
  employees: HumanEmployeeRecord[];
  attendance: AttendanceRecord[];
  tasks: DailyTaskRecord[];
  conversations: UnifiedConversation[];
  manualPayments: ManualPaymentMethodConfig[];
  qrIssueReports: QrIssueReportRecord[];
  callLogs: CallLogRecord[];
  satisfaction: SatisfactionFeedbackRecord[];
  supervisorReports: SupervisorReportRecord[];
  notifications: BusinessNotification[];
  auditLogs: BusinessAuditEntry[];
}

function dhakaDateStr(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function dhakaDayAndMinutes(date = new Date()): { day: number; minutes: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const wd = parts.find((p) => p.type === 'weekday')?.value || 'Sun';
    const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const hh = Number(parts.find((p) => p.type === 'hour')?.value || 0) % 24;
    const mm = Number(parts.find((p) => p.type === 'minute')?.value || 0);
    return { day: dayMap[wd] ?? 0, minutes: hh * 60 + mm };
  } catch {
    return { day: date.getUTCDay(), minutes: date.getUTCHours() * 60 + date.getUTCMinutes() };
  }
}

function parseHm(hm: string): number {
  const [h, m] = String(hm || '09:00').split(':').map((x) => Number(x) || 0);
  return Math.max(0, Math.min(23, h)) * 60 + Math.max(0, Math.min(59, m));
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function normalizePhone(raw: string): string {
  const d = String(raw || '').replace(/\D+/g, '');
  if (d.startsWith('01') && d.length === 11) return `88${d}`;
  return d;
}

function safeImageUrl(raw: string | undefined): string {
  const v = String(raw || '').trim();
  if (!v) return '';
  if (v.startsWith('/')) return v;
  try {
    const u = new URL(v);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    // invalid url
  }
  return '';
}

function isSafeExternalHttpsUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function defaultShifts(): ShiftTemplate[] {
  return [
    { id: 'shift-morning', name: 'Morning Shift', kind: 'morning', startTime: '08:00', endTime: '16:00', graceMinutes: 15, weeklyHolidays: [5], active: true },
    { id: 'shift-afternoon', name: 'Afternoon Shift', kind: 'afternoon', startTime: '16:00', endTime: '00:00', graceMinutes: 15, weeklyHolidays: [5], active: true },
    { id: 'shift-night', name: 'Night Shift', kind: 'night', startTime: '00:00', endTime: '08:00', graceMinutes: 15, weeklyHolidays: [5], active: true },
  ];
}

function detectAllowedFileType(buffer: Buffer): { mime: string; ext: 'jpg' | 'png' | 'webp' | 'pdf' } | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 && buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { mime: 'image/webp', ext: 'webp' };
  }
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mime: 'application/pdf', ext: 'pdf' };
  }
  return null;
}

function saveValidatedUpload(params: {
  dataUrl: string;
  baseDir: string;
  prefix: 'proof' | 'qr' | 'qri';
  maxBytes: number;
  allowPdf: boolean;
}): { ok: true; filename: string; mime: string; size: number } | { ok: false; error: string } {
  const raw = String(params.dataUrl || '').trim();
  const match = /^data:([a-z0-9/+.-]+);base64,([a-z0-9+/=\s]+)$/i.exec(raw);
  if (!match) {
    return { ok: false, error: 'Invalid file format. Please upload JPG, PNG, or WebP.' };
  }
  const declaredMime = match[1].toLowerCase();
  const allowedMimes = new Set(params.allowPdf ? ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'] : ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  if (!allowedMimes.has(declaredMime)) {
    return { ok: false, error: params.allowPdf ? 'Only JPG, PNG, WebP, or PDF files are allowed.' : 'Only JPG, PNG, or WebP images are allowed.' };
  }
  const b64 = match[2].replace(/\s+/g, '');
  if (!b64 || b64.length > Math.ceil(params.maxBytes * 1.4)) {
    return { ok: false, error: `File exceeds the maximum allowed size (${(params.maxBytes / (1024 * 1024)).toFixed(1)} MB).` };
  }
  const buffer = Buffer.from(b64, 'base64');
  if (buffer.length === 0 || buffer.length > params.maxBytes) {
    return { ok: false, error: `File exceeds the maximum allowed size (${(params.maxBytes / (1024 * 1024)).toFixed(1)} MB).` };
  }
  const detected = detectAllowedFileType(buffer);
  if (!detected || (!params.allowPdf && detected.ext === 'pdf')) {
    return { ok: false, error: params.allowPdf ? 'File content must be a valid JPG, PNG, WebP image or PDF.' : 'File content must be a valid JPG, PNG, or WebP image.' };
  }
  const resolvedBase = path.resolve(params.baseDir);
  if (!fs.existsSync(resolvedBase)) fs.mkdirSync(resolvedBase, { recursive: true });
  const filename = `${params.prefix}-${crypto.randomBytes(8).toString('hex')}.${detected.ext}`;
  const fullPath = path.resolve(resolvedBase, filename);
  if (!fullPath.startsWith(resolvedBase + path.sep)) {
    return { ok: false, error: 'Invalid upload destination.' };
  }
  fs.writeFileSync(fullPath, buffer);
  return { ok: true, filename, mime: detected.mime, size: buffer.length };
}

function sendConfinedFile(res: Response, baseDir: string, rawFilename: string, allowedRegex: RegExp, forceDownload = false): void {
  const filename = String(rawFilename || '').trim();
  if (!allowedRegex.test(filename)) {
    res.status(400).json({ success: false, error: 'Invalid file reference.' });
    return;
  }
  const resolvedBase = path.resolve(baseDir);
  const fullPath = path.resolve(resolvedBase, filename);
  if (!fullPath.startsWith(resolvedBase + path.sep) || !fs.existsSync(fullPath)) {
    res.status(404).json({ success: false, error: 'File not found.' });
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.pdf' ? 'application/pdf' : 'application/octet-stream';
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=300');
  if (forceDownload) {
    res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  }
  res.sendFile(fullPath);
}

function defaultManualPayments(): ManualPaymentMethodConfig[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'bangla_qr',
      label: 'Bangla QR',
      provider: 'Bangla QR',
      accountType: 'Bangla QR',
      receivingNumber: VERIFIED_BANGLA_QR_PHONE,
      accountName: VERIFIED_BANGLA_QR_MERCHANT_NAME,
      enabled: true,
      instructionsBn: 'যেকোনো MFS বা ব্যাংকিং অ্যাপ দিয়ে Bangla QR স্ক্যান করুন (SCAN & PAY), সঠিক পরিমাণ পরিশোধ করে Transaction ID এবং পেমেন্ট স্ক্রিনশট সাবমিট করুন।',
      instructionsEn: 'Scan the official DSLink Bangla QR using any MFS or Banking app (SCAN & PAY), pay the exact payable amount, then enter your Transaction ID and upload the payment screenshot.',
      qrImageUrl: EXACT_BANGLA_QR_IMAGE_URL || FALLBACK_BANGLA_QR_IMAGE_URL,
      updatedAt: now,
    },
    {
      id: 'bkash_personal',
      label: 'bKash Personal',
      provider: 'bKash',
      accountType: 'Personal',
      receivingNumber: '',
      accountName: 'DSLink Personal',
      enabled: true,
      instructionsBn: 'SEND MONEY ONLY: bKash অ্যাপ খুলুন → Send Money নির্বাচন করুন → DSLink পার্সোনাল নম্বর ও সঠিক পরিমাণ দিন → লেনদেন নিশ্চিত করুন → Transaction ID ও স্ক্রিনশট সাবমিট করুন। (PIN/OTP কখনো দিবেন না।)',
      instructionsEn: 'SEND MONEY ONLY: Open bKash app → Select "Send Money" → Enter the displayed DSLink Personal number & exact payable amount → Confirm → Enter the Transaction ID and upload the screenshot below. Never share your PIN or OTP.',
      updatedAt: now,
    },
    {
      id: 'nagad_personal',
      label: 'Nagad Personal',
      provider: 'Nagad',
      accountType: 'Personal',
      receivingNumber: '01862109990',
      accountName: 'DSLink Personal',
      enabled: true,
      instructionsBn: 'SEND MONEY ONLY: Nagad অ্যাপ খুলুন → Send Money নির্বাচন করুন → 01862109990 নম্বরে সঠিক পরিমাণ পাঠান → Transaction ID ও স্ক্রিনশট সাবমিট করুন। (PIN/OTP কখনো দিবেন না।)',
      instructionsEn: 'SEND MONEY ONLY: Open Nagad app → Select "Send Money" → Enter 01862109990 & exact payable amount → Confirm → Enter the Transaction ID and upload the screenshot below. Never share your PIN or OTP.',
      updatedAt: now,
    },
    {
      id: 'rocket_personal',
      label: 'Rocket Personal',
      provider: 'Rocket',
      accountType: 'Personal',
      receivingNumber: '01326370218',
      accountName: 'DSLink Personal',
      enabled: true,
      instructionsBn: 'SEND MONEY ONLY: Rocket অ্যাপ খুলুন → Send Money নির্বাচন করুন → 01326370218 নম্বরে সঠিক পরিমাণ পাঠান → Transaction ID ও স্ক্রিনশট সাবমিট করুন। (PIN/OTP কখনো দিবেন না।)',
      instructionsEn: 'SEND MONEY ONLY: Open Rocket app → Select "Send Money" → Enter 01326370218 & exact payable amount → Confirm → Enter the Transaction ID and upload the screenshot below. Never share your PIN or OTP.',
      updatedAt: now,
    },
    {
      id: 'upay_personal',
      label: 'Upay Personal',
      provider: 'Upay',
      accountType: 'Personal',
      receivingNumber: '',
      accountName: 'DSLink Personal',
      enabled: false,
      instructionsBn: 'SEND MONEY ONLY: Upay অ্যাপ খুলুন → Send Money → প্রদত্ত পার্সোনাল নম্বরে সঠিক পরিমাণ পাঠিয়ে Transaction ID ও স্ক্রিনশট সাবমিট করুন।',
      instructionsEn: 'SEND MONEY ONLY: Open Upay app → Select "Send Money" → Enter the displayed Personal number & exact payable amount → Submit Transaction ID and screenshot below.',
      updatedAt: now,
    },
  ];
}

function emptyStore(): BusinessStore {
  return {
    shifts: defaultShifts(),
    employees: [],
    attendance: [],
    tasks: [],
    conversations: [],
    manualPayments: defaultManualPayments(),
    qrIssueReports: [],
    callLogs: [],
    satisfaction: [],
    supervisorReports: [],
    notifications: [],
    auditLogs: [],
  };
}

function hydrateManualPayments(saved: any): ManualPaymentMethodConfig[] {
  const defaults = defaultManualPayments();
  if (!Array.isArray(saved) || saved.length === 0) return defaults;
  return defaults.map((def) => {
    const existing = saved.find((s: any) => s && s.id === def.id);
    if (!existing) return def;
    const isNagadOrRocketSeed = (def.id === 'nagad_personal' || def.id === 'rocket_personal') && !String(existing.receivingNumber || '').trim();
    return {
      ...def,
      ...existing,
      label: def.id === 'bangla_qr' ? 'Bangla QR' : `${def.provider} Personal`,
      accountType: def.id === 'bangla_qr' ? 'Bangla QR' : 'Personal',
      receivingNumber: isNagadOrRocketSeed ? def.receivingNumber : String(existing.receivingNumber || ''),
      enabled: isNagadOrRocketSeed ? true : Boolean(existing.enabled),
    };
  });
}

function loadStore(): BusinessStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      const base = emptyStore();
      return {
        shifts: Array.isArray(raw.shifts) && raw.shifts.length > 0 ? raw.shifts : base.shifts,
        employees: Array.isArray(raw.employees) ? raw.employees : [],
        attendance: Array.isArray(raw.attendance) ? raw.attendance : [],
        tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
        conversations: Array.isArray(raw.conversations) ? raw.conversations : [],
        manualPayments: hydrateManualPayments(raw.manualPayments),
        qrIssueReports: Array.isArray(raw.qrIssueReports) ? raw.qrIssueReports : [],
        callLogs: Array.isArray(raw.callLogs) ? raw.callLogs : [],
        satisfaction: Array.isArray(raw.satisfaction) ? raw.satisfaction : [],
        supervisorReports: Array.isArray(raw.supervisorReports) ? raw.supervisorReports : [],
        notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
        auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
      };
    }
  } catch (err: any) {
    console.error('[BusinessAutomationStore] Load error:', err?.message || err);
  }
  return emptyStore();
}

function saveStore(store: BusinessStore): void {
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${STORE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmp, STORE_PATH);
  } catch (err: any) {
    console.error('[BusinessAutomationStore] Save error:', err?.message || err);
  }
}

function sanitizeEmployee(e: HumanEmployeeRecord) {
  const { passwordHash: _omit, ...safe } = e;
  return safe;
}

function isComplexSalesOrEscalation(text: string): boolean {
  return /(refund|cancel|complaint|angry|manager|human|agent|call me|discount|bulk|corporate|reseller|install|warranty claim|রিফান্ড|বাতিল|ক্যানসেল|অভিযোগ|মানুষ|কল করুন|ডিসকাউন্ট|বাল্ক|অর্ডার করতে চাই|কিনবো|নিতে চাই)/i.test(text);
}

export interface RegisterBusinessAutomationDeps {
  app: Express;
  isAuthorizedAdminRequest: (req: Request) => boolean;
  getKnowledgeBasePublished: () => DSLinkKnowledgeBaseRecord;
  getOrders: () => any[];
  addOrder: (order: any) => void;
  getPaymentRequests: () => any[];
  addPaymentRequest: (pr: any) => void;
  getCatalogProducts: () => any[];
  getSupportTickets: () => any[];
  addSupportTicket?: (ticket: any) => void;
  persistMainStore: () => void;
  recordAuditLog: (action: string, actor: string, target: string, details?: Record<string, any>) => void;
  extractClientIp?: (req: Request) => string;
}

export function registerBusinessAutomationRoutes(deps: RegisterBusinessAutomationDeps): void {
  const store = loadStore();

  // Wire live cross-channel mirror (Website Live Chat, WhatsApp QR/Cloud, Facebook Messenger -> Unified Inbox)
  unifiedInboxMirrorHook = (params) => {
    const extId = String(params.externalId || params.customerPhone || '').trim().slice(0, 120);
    const custText = String(params.customerText || '').trim().slice(0, 3000);
    if (!extId || !custText) return;
    const now = new Date().toISOString();
    const phone = normalizePhone(String(params.customerPhone || ''));
    let conv = store.conversations.find((c) => c.channel === params.channel && c.externalId === extId);
    if (!conv) {
      conv = {
        id: `CONV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        channel: params.channel,
        externalId: extId,
        customerName: String(params.customerName || phone || 'Customer').trim().slice(0, 100),
        customerPhone: phone,
        customerEmail: params.customerEmail ? String(params.customerEmail).slice(0, 120) : undefined,
        status: 'open',
        aiPaused: false,
        unreadCount: 0,
        tags: [],
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
      store.conversations.unshift(conv);
    } else if (params.customerName && conv.customerName === 'Customer') {
      conv.customerName = String(params.customerName).trim().slice(0, 100);
    }
    if (phone && !conv.customerPhone) conv.customerPhone = phone;

    const lastMsg = conv.messages[conv.messages.length - 1];
    if (!(lastMsg && lastMsg.sender === 'customer' && lastMsg.text === custText && Date.now() - new Date(lastMsg.createdAt).getTime() < 5000)) {
      conv.messages.push({
        id: `MSG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex')}`,
        sender: 'customer',
        senderName: conv.customerName,
        text: custText,
        createdAt: now,
        deliveryStatus: 'received',
      });
      conv.unreadCount += 1;
      conv.status = 'open';
      conv.lastCustomerMessageAt = now;
      conv.updatedAt = now;
    }

    if (isComplexSalesOrEscalation(custText) && !conv.assignedEmployeeId) {
      const onDuty = getOnDutyEmployees();
      if (onDuty.length > 0) {
        const pick = onDuty.sort((a, b) => {
          const ac = store.conversations.filter((x) => x.assignedEmployeeId === a.id && x.status !== 'resolved').length;
          const bc = store.conversations.filter((x) => x.assignedEmployeeId === b.id && x.status !== 'resolved').length;
          return ac - bc;
        })[0];
        conv.assignedEmployeeId = pick.id;
        conv.assignedEmployeeName = pick.name;
        addNotification(pick.id, 'warning', `New ${params.channel.toUpperCase()} Customer Assigned`, `${conv.customerName}: "${custText.slice(0, 100)}"`);
      }
    }

    const aiText = String(params.aiReply || '').trim().slice(0, 3000);
    if (aiText) {
      conv.messages.push({
        id: `MSG-${Date.now().toString(36).toUpperCase()}-AI`,
        sender: 'ai',
        senderName: 'DSLink AI Assistant',
        text: aiText,
        createdAt: new Date().toISOString(),
        deliveryStatus: 'sent',
      });
      conv.updatedAt = new Date().toISOString();
    }
    if (store.conversations.length > 500) store.conversations.length = 500;
    saveStore(store);
  };

  // Server-memory Bearer sessions for human employees (never written to disk or URLs)
  const employeeSessions = new Map<string, { employeeId: string; email: string; expiresAt: number }>();
  const loginAttempts = new Map<string, { count: number; resetAt: number }>();

  const checkRateLimit = (key: string, max: number, windowMs: number): boolean => {
    const now = Date.now();
    const rec = loginAttempts.get(key);
    if (!rec || rec.resetAt <= now) {
      loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (rec.count >= max) return false;
    rec.count += 1;
    return true;
  };

  const getEmployeeFromBearer = (req: Request): HumanEmployeeRecord | null => {
    const authHeader = String(req.headers.authorization || '').trim();
    if (!authHeader.toLowerCase().startsWith('bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token || !token.startsWith('emp_')) return null;
    const sess = employeeSessions.get(token);
    if (!sess) return null;
    if (sess.expiresAt <= Date.now()) {
      employeeSessions.delete(token);
      return null;
    }
    const emp = store.employees.find((e) => e.id === sess.employeeId && e.active);
    return emp || null;
  };

  const resolveActor = (
    req: Request
  ): { role: 'owner'; id: string; name: string; email: string; employee: null } | { role: 'employee'; id: string; name: string; email: string; employee: HumanEmployeeRecord } | null => {
    if (deps.isAuthorizedAdminRequest(req)) {
      const email = String(req.headers['x-admin-email'] || 'owner').trim().toLowerCase();
      return { role: 'owner', id: 'owner', name: 'Owner', email, employee: null };
    }
    const emp = getEmployeeFromBearer(req);
    if (emp) {
      return { role: 'employee', id: emp.id, name: emp.name, email: emp.email, employee: emp };
    }
    return null;
  };

  const requireOwner = (req: Request, res: Response) => {
    if (!deps.isAuthorizedAdminRequest(req)) {
      res.status(401).json({ success: false, error: 'Owner / Administrator authorization required.' });
      return null;
    }
    return String(req.headers['x-admin-email'] || 'owner').trim().toLowerCase();
  };

  const requireActor = (req: Request, res: Response, perm?: EmployeePermission) => {
    const actor = resolveActor(req);
    if (!actor) {
      res.status(401).json({ success: false, error: 'Authentication required (Owner or Employee).' });
      return null;
    }
    if (actor.role === 'employee' && perm && !actor.employee.permissions.includes(perm)) {
      res.status(403).json({ success: false, error: `Permission denied: requires '${perm}'.` });
      return null;
    }
    return actor;
  };

  const addNotification = (target: string, severity: BusinessNotification['severity'], title: string, body: string) => {
    store.notifications.unshift({
      id: `NTF-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      target,
      severity,
      title: title.slice(0, 140),
      body: body.slice(0, 500),
      read: false,
      createdAt: new Date().toISOString(),
    });
    if (store.notifications.length > 200) store.notifications.length = 200;
  };

  const logAudit = (actor: string, actorRole: BusinessAuditEntry['actorRole'], action: string, target: string, detail: string) => {
    store.auditLogs.unshift({
      id: `BA-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      at: new Date().toISOString(),
      actor,
      actorRole,
      action,
      target: target.slice(0, 80),
      detail: detail.slice(0, 400),
    });
    if (store.auditLogs.length > 500) store.auditLogs.length = 500;
    deps.recordAuditLog(action, actor, target, { detail, actorRole });
    saveStore(store);
  };

  const getOnDutyEmployees = (): HumanEmployeeRecord[] => {
    const today = dhakaDateStr();
    const activeIds = new Set(
      store.attendance
        .filter((a) => a.date === today && (a.status === 'Present' || a.status === 'Late' || a.status === 'Working'))
        .map((a) => a.employeeId)
    );
    return store.employees.filter((e) => e.active && activeIds.has(e.id));
  };

  const getPbxStatus = () => {
    const fields = [
      { envVar: 'PBX_PROVIDER', set: Boolean(String(process.env.PBX_PROVIDER || '').trim()), purpose: 'Cloud PBX / VoIP provider name' },
      { envVar: 'PBX_API_URL', set: Boolean(String(process.env.PBX_API_URL || '').trim()), purpose: 'HTTPS click-to-call API endpoint' },
      { envVar: 'PBX_API_KEY', set: Boolean(String(process.env.PBX_API_KEY || '').trim()), purpose: 'Server-side PBX authentication key' },
      { envVar: 'PBX_CALLER_ID', set: Boolean(String(process.env.PBX_CALLER_ID || '').trim()), purpose: 'Official DSLink company caller ID' },
    ];
    const missing = fields.filter((f) => !f.set).map((f) => f.envVar);
    return {
      configured: missing.length === 0,
      provider: String(process.env.PBX_PROVIDER || '').trim() || 'Not configured',
      callerId: String(process.env.PBX_CALLER_ID || '').trim() || '',
      sipDomain: String(process.env.SIP_DOMAIN || '').trim() || '',
      missingEnvVars: missing,
      fields,
    };
  };

  // Shared helper using the EXACT existing free DSLink AI Agent + published Knowledge Base
  const runExistingFreeAiReply = async (params: {
    customerMessage: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    channel: InboxChannel;
  }) => {
    const kb = deps.getKnowledgeBasePublished();
    let kbText = '';
    try {
      kbText = formatPublicKnowledgeBaseTxt(kb).slice(0, 6000);
    } catch {
      kbText = '';
    }
    const rawCatalog = deps.getCatalogProducts();
    const catalogArr = Array.isArray(rawCatalog) ? rawCatalog : Object.values(rawCatalog || {});
    const products = catalogArr
      .filter((p: any) => p && p.active !== false)
      .slice(0, 12)
      .map((p: any) => `- ${p.name || p.id}: ৳${Number(p.priceBdt ?? p.price ?? 0).toLocaleString('en-US')} (ID: ${p.id})`)
      .join('\n');

    const manualMethods = store.manualPayments
      .filter((m) => m.enabled && m.receivingNumber)
      .map((m) => `- ${m.label}: ${m.receivingNumber} (${m.accountType})`)
      .join('\n');

    const systemPrompt = [
      `You are the official DSLink Free AI Assistant (DEV SPARK SOFT LIMITED, https://devsparksoft.com.bd) operating across Website Live Chat, WhatsApp, Facebook Messenger, and Admin Support Inbox.`,
      `Channel: ${params.channel}.`,
      `Respond naturally in the same language as the customer (Bangla or English).`,
      `TRANSPARENCY: Never pretend to be a human employee. If asked, clearly state you are DSLink's AI Assistant.`,
      `STRICT SAFETY:`,
      `- Never confirm an order unless saved in the database with a real Order ID.`,
      `- Never confirm payment received without authorized admin verification.`,
      `- Manual payments only (bKash Personal, Nagad Personal, Rocket Personal, Upay Personal, Bangla QR). Do NOT mention bKash Merchant API.`,
      `LIVE CATALOG PRICES:\n${products || '- See website catalog'}`,
      `CONFIGURED MANUAL PAYMENT CHANNELS:\n${manualMethods || '- Bangla QR / Manual personal wallet instructions provided on checkout'}`,
      kbText ? `EXISTING PUBLISHED DSLINK KNOWLEDGE BASE:\n${kbText}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    return callFreeModelClaudeCompletion({
      systemPrompt,
      userMessage: params.customerMessage,
      conversationTurns: params.history,
      timeoutMs: 12000,
    });
  };

  // ========================================================================
  // 1. EMPLOYEE AUTHENTICATION (scrypt + timing-safe + Bearer in memory)
  // ========================================================================
  deps.app.post('/api/employee/auth/login', (req, res) => {
    const ip = deps.extractClientIp ? deps.extractClientIp(req) : req.ip || 'unknown';
    if (!checkRateLimit(`emp-login:${ip}`, 10, 10 * 60 * 1000)) {
      return res.status(429).json({ success: false, error: 'Too many login attempts. Please wait 10 minutes.' });
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required.' });
    }
    const emp = store.employees.find((e) => e.email.toLowerCase() === email && e.active);
    if (!emp || !verifyPassword(password, emp.passwordHash)) {
      return res.status(401).json({ success: false, error: 'Invalid employee email or password.' });
    }
    const token = `emp_${crypto.randomBytes(24).toString('hex')}`;
    const expiresAt = Date.now() + SESSION_TTL_MS;
    employeeSessions.set(token, { employeeId: emp.id, email: emp.email, expiresAt });
    logAudit(emp.email, 'employee', 'employee_login', emp.id, `${emp.name} signed in.`);
    return res.json({
      success: true,
      accessToken: token,
      expiresAt,
      employee: sanitizeEmployee(emp),
    });
  });

  deps.app.get('/api/employee/me', (req, res) => {
    const emp = getEmployeeFromBearer(req);
    if (!emp) return res.status(401).json({ success: false, authenticated: false });
    const today = dhakaDateStr();
    const todayAttendance = store.attendance.find((a) => a.employeeId === emp.id && a.date === today) || null;
    const shift = store.shifts.find((s) => s.id === emp.shiftId) || null;
    return res.json({
      success: true,
      authenticated: true,
      employee: sanitizeEmployee(emp),
      shift,
      todayAttendance,
      pbx: getPbxStatus(),
    });
  });

  deps.app.post('/api/employee/auth/logout', (req, res) => {
    const authHeader = String(req.headers.authorization || '').trim();
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      employeeSessions.delete(authHeader.slice(7).trim());
    }
    return res.json({ success: true });
  });

  // ========================================================================
  // 2. THREE REAL HUMAN EMPLOYEES (OWNER-MANAGED)
  // ========================================================================
  deps.app.get('/api/business/employees', (req, res) => {
    const actor = requireActor(req, res);
    if (!actor) return;
    const today = dhakaDateStr();
    const employees = store.employees.map((e) => {
      const todayAtt = store.attendance.find((a) => a.employeeId === e.id && a.date === today);
      const openTasks = store.tasks.filter((t) => t.assignedEmployeeId === e.id && !['approved', 'completed'].includes(t.status)).length;
      const completedTasks = store.tasks.filter((t) => t.assignedEmployeeId === e.id && ['approved', 'completed'].includes(t.status)).length;
      const activeChats = store.conversations.filter((c) => c.assignedEmployeeId === e.id && c.status !== 'resolved').length;
      const sanitized = sanitizeEmployee(e);
      if (actor.role === 'employee' && e.id !== actor.id) {
        (sanitized as any).personalPhoneInternal = undefined;
      }
      return {
        ...sanitized,
        todayStatus: todayAtt?.status || 'Absent',
        checkInAt: todayAtt?.checkInAt,
        openTasks,
        completedTasks,
        activeChats,
      };
    });
    return res.json({ success: true, maxSeats: MAX_HUMAN_EMPLOYEES, employees, shifts: store.shifts });
  });

  deps.app.post('/api/business/employees', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const activeCount = store.employees.filter((e) => e.active).length;
    if (activeCount >= MAX_HUMAN_EMPLOYEES) {
      return res.status(400).json({
        success: false,
        error: `Maximum of ${MAX_HUMAN_EMPLOYEES} active human sales & support employees reached. Deactivate a seat first to replace.`,
      });
    }
    const name = String(req.body?.name || '').trim().slice(0, 100);
    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 140);
    const password = String(req.body?.password || '');
    const personalPhoneInternal = String(req.body?.personalPhoneInternal || '').trim().slice(0, 30);
    if (!name || !email || !email.includes('@')) {
      return res.status(400).json({ success: false, error: 'Valid name and email are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, error: 'Employee password must be at least 8 characters.' });
    }
    if (store.employees.some((e) => e.email.toLowerCase() === email)) {
      return res.status(409).json({ success: false, error: 'An employee account with this email already exists.' });
    }
    const usedSeats = new Set(store.employees.filter((e) => e.active).map((e) => e.seatNumber));
    const seatNumber = [1, 2, 3].find((n) => !usedSeats.has(n)) || activeCount + 1;
    const validPerms: EmployeePermission[] = ['inbox', 'orders', 'payments_view', 'tasks', 'calling', 'satisfaction'];
    const permissions: EmployeePermission[] = Array.isArray(req.body?.permissions)
      ? req.body.permissions.filter((p: any) => validPerms.includes(p))
      : validPerms;
    const shiftId = store.shifts.some((s) => s.id === req.body?.shiftId) ? req.body.shiftId : store.shifts[0].id;
    const now = new Date().toISOString();
    const record: HumanEmployeeRecord = {
      id: `EMP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      seatNumber,
      name,
      email,
      personalPhoneInternal,
      roleTitle: String(req.body?.roleTitle || 'Sales & Support Specialist').trim().slice(0, 80),
      shiftId,
      permissions: permissions.length > 0 ? permissions : ['inbox', 'tasks'],
      passwordHash: hashPassword(password),
      active: true,
      canCallCustomers: Boolean(req.body?.canCallCustomers ?? true),
      createdAt: now,
      updatedAt: now,
    };
    store.employees.push(record);
    logAudit(owner, 'owner', 'employee_created', record.id, `Created real employee seat #${seatNumber}: ${record.name} (${record.email}).`);
    return res.status(201).json({ success: true, employee: sanitizeEmployee(record) });
  });

  deps.app.put('/api/business/employees/:id', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const emp = store.employees.find((e) => e.id === req.params.id);
    if (!emp) return res.status(404).json({ success: false, error: 'Employee not found.' });
    const b = req.body || {};
    if (typeof b.name === 'string' && b.name.trim()) emp.name = b.name.trim().slice(0, 100);
    if (typeof b.roleTitle === 'string') emp.roleTitle = b.roleTitle.trim().slice(0, 80);
    if (typeof b.personalPhoneInternal === 'string') emp.personalPhoneInternal = b.personalPhoneInternal.trim().slice(0, 30);
    if (typeof b.shiftId === 'string' && store.shifts.some((s) => s.id === b.shiftId)) emp.shiftId = b.shiftId;
    if (typeof b.canCallCustomers === 'boolean') emp.canCallCustomers = b.canCallCustomers;
    if (typeof b.active === 'boolean') {
      if (b.active && !emp.active && store.employees.filter((x) => x.active).length >= MAX_HUMAN_EMPLOYEES) {
        return res.status(400).json({ success: false, error: `Maximum ${MAX_HUMAN_EMPLOYEES} active seats allowed.` });
      }
      emp.active = b.active;
      if (!emp.active) {
        for (const [tok, s] of employeeSessions.entries()) {
          if (s.employeeId === emp.id) employeeSessions.delete(tok);
        }
      }
    }
    if (Array.isArray(b.permissions)) {
      const validPerms: EmployeePermission[] = ['inbox', 'orders', 'payments_view', 'tasks', 'calling', 'satisfaction'];
      emp.permissions = b.permissions.filter((p: any) => validPerms.includes(p));
    }
    if (typeof b.newPassword === 'string' && b.newPassword.length > 0) {
      if (b.newPassword.length < 8) {
        return res.status(400).json({ success: false, error: 'New password must be at least 8 characters.' });
      }
      emp.passwordHash = hashPassword(b.newPassword);
    }
    emp.updatedAt = new Date().toISOString();
    logAudit(owner, 'owner', 'employee_updated', emp.id, `Updated ${emp.name} (active=${emp.active}, shift=${emp.shiftId}).`);
    return res.json({ success: true, employee: sanitizeEmployee(emp) });
  });

  // ========================================================================
  // 3. SHIFTS & WEEKLY HOLIDAYS
  // ========================================================================
  deps.app.get('/api/business/shifts', (req, res) => {
    if (!requireActor(req, res)) return;
    return res.json({ success: true, shifts: store.shifts });
  });

  deps.app.post('/api/business/shifts', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const name = String(req.body?.name || '').trim().slice(0, 60);
    if (!name) return res.status(400).json({ success: false, error: 'Shift name required.' });
    const shift: ShiftTemplate = {
      id: `shift-${Date.now().toString(36)}`,
      name,
      kind: ['morning', 'afternoon', 'night', 'custom'].includes(req.body?.kind) ? req.body.kind : 'custom',
      startTime: String(req.body?.startTime || '09:00').slice(0, 5),
      endTime: String(req.body?.endTime || '17:00').slice(0, 5),
      graceMinutes: Math.max(0, Math.min(120, Number(req.body?.graceMinutes ?? 15) || 15)),
      weeklyHolidays: Array.isArray(req.body?.weeklyHolidays)
        ? req.body.weeklyHolidays.map((d: any) => Number(d)).filter((d: number) => d >= 0 && d <= 6)
        : [5],
      active: true,
    };
    store.shifts.push(shift);
    logAudit(owner, 'owner', 'shift_created', shift.id, `Created shift ${shift.name} (${shift.startTime}-${shift.endTime}).`);
    return res.status(201).json({ success: true, shift, shifts: store.shifts });
  });

  deps.app.put('/api/business/shifts/:id', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const shift = store.shifts.find((s) => s.id === req.params.id);
    if (!shift) return res.status(404).json({ success: false, error: 'Shift not found.' });
    const b = req.body || {};
    if (typeof b.name === 'string' && b.name.trim()) shift.name = b.name.trim().slice(0, 60);
    if (typeof b.startTime === 'string') shift.startTime = b.startTime.slice(0, 5);
    if (typeof b.endTime === 'string') shift.endTime = b.endTime.slice(0, 5);
    if (b.graceMinutes !== undefined) shift.graceMinutes = Math.max(0, Math.min(120, Number(b.graceMinutes) || 0));
    if (Array.isArray(b.weeklyHolidays)) {
      shift.weeklyHolidays = b.weeklyHolidays.map((d: any) => Number(d)).filter((d: number) => d >= 0 && d <= 6);
    }
    if (typeof b.active === 'boolean') shift.active = b.active;
    logAudit(owner, 'owner', 'shift_updated', shift.id, `Updated shift ${shift.name}.`);
    return res.json({ success: true, shift, shifts: store.shifts });
  });

  // ========================================================================
  // 4. ATTENDANCE & LEAVE (ZERO FABRICATED RECORDS)
  // ========================================================================
  deps.app.get('/api/business/attendance', (req, res) => {
    const actor = requireActor(req, res);
    if (!actor) return;
    const dateFilter = String(req.query.date || '').trim();
    let list = store.attendance;
    if (actor.role === 'employee') list = list.filter((a) => a.employeeId === actor.id);
    if (dateFilter) list = list.filter((a) => a.date === dateFilter);
    return res.json({ success: true, today: dhakaDateStr(), records: list.slice(0, 200) });
  });

  deps.app.post('/api/business/attendance/action', (req, res) => {
    const actor = requireActor(req, res);
    if (!actor) return;
    const action = String(req.body?.action || '').trim();
    const targetEmployeeId = actor.role === 'owner' && req.body?.employeeId ? String(req.body.employeeId) : actor.id;
    const emp = store.employees.find((e) => e.id === targetEmployeeId && e.active);
    if (!emp) return res.status(404).json({ success: false, error: 'Active employee account not found.' });

    const today = dhakaDateStr();
    const nowIso = new Date().toISOString();
    const shift = store.shifts.find((s) => s.id === emp.shiftId) || store.shifts[0];
    let rec = store.attendance.find((a) => a.employeeId === emp.id && a.date === today);

    if (action === 'check_in') {
      if (rec && rec.checkInAt) {
        return res.status(409).json({ success: false, error: 'Already checked in today.' });
      }
      const { minutes } = dhakaDayAndMinutes();
      const shiftStart = parseHm(shift.startTime);
      const isLate = minutes > shiftStart + shift.graceMinutes && shift.kind !== 'night';
      const status: AttendanceStatus = isLate ? 'Late' : 'Present';
      rec = {
        id: `ATT-${today}-${emp.id}`,
        employeeId: emp.id,
        employeeName: emp.name,
        date: today,
        shiftId: shift.id,
        shiftName: shift.name,
        checkInAt: nowIso,
        totalBreakMinutes: 0,
        status,
        updatedAt: nowIso,
      };
      store.attendance = [rec, ...store.attendance.filter((a) => a.id !== rec!.id)];
      logAudit(actor.email, actor.role, 'attendance_check_in', rec.id, `${emp.name} checked in (${status}).`);
      return res.json({ success: true, record: rec });
    }

    if (action === 'start_working' || action === 'break_end') {
      if (!rec || !rec.checkInAt) return res.status(400).json({ success: false, error: 'Please check in first.' });
      if (rec.breakStartAt) {
        const diffMin = Math.max(0, Math.round((Date.now() - new Date(rec.breakStartAt).getTime()) / 60000));
        rec.totalBreakMinutes += diffMin;
        rec.breakStartAt = undefined;
      }
      rec.status = 'Working';
      rec.updatedAt = nowIso;
      logAudit(actor.email, actor.role, 'attendance_working', rec.id, `${emp.name} resumed Working.`);
      return res.json({ success: true, record: rec });
    }

    if (action === 'break_start') {
      if (!rec || !rec.checkInAt) return res.status(400).json({ success: false, error: 'Please check in first.' });
      rec.breakStartAt = nowIso;
      rec.status = 'On Break';
      rec.updatedAt = nowIso;
      logAudit(actor.email, actor.role, 'attendance_break_start', rec.id, `${emp.name} went On Break.`);
      return res.json({ success: true, record: rec });
    }

    if (action === 'check_out') {
      if (!rec || !rec.checkInAt) return res.status(400).json({ success: false, error: 'No check-in record found for today.' });
      if (rec.breakStartAt) {
        rec.totalBreakMinutes += Math.max(0, Math.round((Date.now() - new Date(rec.breakStartAt).getTime()) / 60000));
        rec.breakStartAt = undefined;
      }
      rec.checkOutAt = nowIso;
      rec.status = 'Shift Completed';
      rec.updatedAt = nowIso;
      logAudit(actor.email, actor.role, 'attendance_check_out', rec.id, `${emp.name} completed shift.`);
      return res.json({ success: true, record: rec });
    }

    if (action === 'request_leave') {
      const leaveDate = String(req.body?.date || today).slice(0, 10);
      const reason = String(req.body?.reason || '').trim().slice(0, 300);
      if (!reason) return res.status(400).json({ success: false, error: 'Leave reason is required.' });
      const leaveRec: AttendanceRecord = {
        id: `ATT-${leaveDate}-${emp.id}`,
        employeeId: emp.id,
        employeeName: emp.name,
        date: leaveDate,
        shiftId: shift.id,
        shiftName: shift.name,
        totalBreakMinutes: 0,
        status: 'Leave Requested',
        leaveReason: reason,
        updatedAt: nowIso,
      };
      store.attendance = [leaveRec, ...store.attendance.filter((a) => a.id !== leaveRec.id)];
      addNotification('owner', 'warning', `Leave Request: ${emp.name}`, `${emp.name} requested leave for ${leaveDate}. Reason: ${reason}`);
      logAudit(actor.email, actor.role, 'leave_requested', leaveRec.id, `${emp.name} requested leave for ${leaveDate}.`);
      return res.json({ success: true, record: leaveRec });
    }

    return res.status(400).json({ success: false, error: 'Invalid attendance action.' });
  });

  deps.app.post('/api/business/attendance/:id/leave-decision', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const rec = store.attendance.find((a) => a.id === req.params.id);
    if (!rec) return res.status(404).json({ success: false, error: 'Attendance record not found.' });
    const approve = Boolean(req.body?.approve);
    rec.status = approve ? 'Leave Approved' : 'Absent';
    rec.leaveDecidedBy = owner;
    rec.leaveDecidedAt = new Date().toISOString();
    rec.notes = String(req.body?.note || '').slice(0, 240);
    rec.updatedAt = rec.leaveDecidedAt;
    addNotification(rec.employeeId, approve ? 'info' : 'warning', `Leave ${approve ? 'Approved' : 'Declined'}`, `Your leave request for ${rec.date} was ${approve ? 'approved' : 'declined'} by Owner.`);
    logAudit(owner, 'owner', 'leave_decided', rec.id, `${approve ? 'Approved' : 'Declined'} leave for ${rec.employeeName} (${rec.date}).`);
    return res.json({ success: true, record: rec });
  });

  // ========================================================================
  // 5. DAILY TASKS & WORK EVIDENCE + AI SUPERVISOR CHECK
  // ========================================================================
  deps.app.get('/api/business/tasks', (req, res) => {
    const actor = requireActor(req, res, 'tasks');
    if (!actor) return;
    const now = Date.now();
    // Dynamically surface overdue status without mutating real approvals
    const list = (actor.role === 'employee' ? store.tasks.filter((t) => t.assignedEmployeeId === actor.id) : store.tasks).map((t) => {
      if (['pending', 'in_progress', 'needs_more_info'].includes(t.status) && new Date(t.deadlineAt).getTime() < now) {
        return { ...t, status: 'overdue' as TaskStatus };
      }
      return t;
    });
    return res.json({ success: true, tasks: list });
  });

  deps.app.post('/api/business/tasks', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const emp = store.employees.find((e) => e.id === req.body?.assignedEmployeeId && e.active);
    if (!emp) return res.status(400).json({ success: false, error: 'Select an active employee.' });
    const title = String(req.body?.title || '').trim().slice(0, 140);
    if (!title) return res.status(400).json({ success: false, error: 'Task title is required.' });
    const now = new Date().toISOString();
    const task: DailyTaskRecord = {
      id: `TSK-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      title,
      description: String(req.body?.description || '').trim().slice(0, 800),
      type: ['lead_followup', 'order_confirm', 'customer_call', 'unpaid_order', 'complaint', 'delivery_verify', 'record_update', 'general'].includes(req.body?.type)
        ? req.body.type
        : 'general',
      assignedEmployeeId: emp.id,
      assignedEmployeeName: emp.name,
      createdBy: req.body?.createdBy === 'ai_supervisor' ? 'ai_supervisor' : 'owner',
      priority: ['low', 'medium', 'high', 'urgent'].includes(req.body?.priority) ? req.body.priority : 'medium',
      deadlineAt: req.body?.deadlineAt ? new Date(req.body.deadlineAt).toISOString() : new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
      status: 'pending',
      relatedRef: String(req.body?.relatedRef || '').slice(0, 80),
      createdAt: now,
      updatedAt: now,
    };
    store.tasks.unshift(task);
    addNotification(emp.id, task.priority === 'urgent' ? 'urgent' : 'info', `New Task: ${task.title}`, `Priority: ${task.priority.toUpperCase()} · Deadline: ${new Date(task.deadlineAt).toLocaleString()}`);
    logAudit(owner, 'owner', 'task_assigned', task.id, `Assigned '${task.title}' to ${emp.name}.`);
    return res.status(201).json({ success: true, task });
  });

  deps.app.post('/api/business/tasks/:id/submit-evidence', async (req, res) => {
    const actor = requireActor(req, res, 'tasks');
    if (!actor) return;
    const task = store.tasks.find((t) => t.id === req.params.id);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found.' });
    if (actor.role === 'employee' && task.assignedEmployeeId !== actor.id) {
      return res.status(403).json({ success: false, error: 'You can only submit evidence for your own assigned tasks.' });
    }
    const b = req.body || {};
    const evidence: TaskEvidence = {
      orderId: String(b.orderId || '').trim().slice(0, 60) || undefined,
      conversationRef: String(b.conversationRef || '').trim().slice(0, 80) || undefined,
      callRecordId: String(b.callRecordId || '').trim().slice(0, 60) || undefined,
      customerConfirmation: String(b.customerConfirmation || '').trim().slice(0, 300) || undefined,
      writtenReport: String(b.writtenReport || '').trim().slice(0, 1200) || undefined,
      deliveryConfirmation: String(b.deliveryConfirmation || '').trim().slice(0, 300) || undefined,
      submittedAt: new Date().toISOString(),
      submittedBy: actor.name,
    };

    // Deterministic minimum evidence check by task type
    const missingFields: string[] = [];
    if (!evidence.writtenReport || evidence.writtenReport.length < 10) missingFields.push('Written completion report (min 10 chars)');
    if ((task.type === 'order_confirm' || task.type === 'unpaid_order') && !evidence.orderId) missingFields.push('Order ID');
    if (task.type === 'customer_call' && !evidence.callRecordId) missingFields.push('Call Record ID');
    if (task.type === 'delivery_verify' && !evidence.deliveryConfirmation) missingFields.push('Delivery confirmation');
    if ((task.type === 'lead_followup' || task.type === 'complaint') && !evidence.conversationRef && !evidence.callRecordId) {
      missingFields.push('Conversation reference or Call Record ID');
    }

    let aiFeedback = missingFields.length > 0
      ? `Missing required evidence: ${missingFields.join(', ')}. Please attach actual proof before owner approval.`
      : 'All required evidence fields provided. Queued for Owner final approval.';

    // Ask existing free AI Agent for a short quality check when fields are present
    if (missingFields.length === 0) {
      const check = await callFreeModelClaudeCompletion({
        systemPrompt: 'You are the DSLink AI Supervisor reviewing real employee task completion evidence. Be concise (1-2 sentences). Verify the written report matches the task. Never fabricate results. Reply clearly whether evidence looks sufficient for Owner final approval.',
        userMessage: `Task: ${task.title} (${task.type})\nReport: ${evidence.writtenReport}\nOrderID: ${evidence.orderId || 'N/A'}\nCallID: ${evidence.callRecordId || 'N/A'}\nConvRef: ${evidence.conversationRef || 'N/A'}\nCustomerConfirm: ${evidence.customerConfirmation || 'N/A'}\nDeliveryConfirm: ${evidence.deliveryConfirmation || 'N/A'}`,
        timeoutMs: 8000,
      });
      if (check.ok && check.reply) aiFeedback = check.reply.slice(0, 400);
    }

    task.evidence = evidence;
    task.aiReview = {
      checkedAt: new Date().toISOString(),
      verdict: missingFields.length === 0 ? 'complete' : 'missing_info',
      feedback: aiFeedback,
      missingFields,
    };
    task.status = missingFields.length === 0 ? 'evidence_submitted' : 'needs_more_info';
    task.updatedAt = new Date().toISOString();

    if (missingFields.length === 0) {
      addNotification('owner', 'info', `Task Evidence Ready: ${task.title}`, `${task.assignedEmployeeName} submitted evidence for ${task.id}. Ready for final Owner approval.`);
    }
    logAudit(actor.email, actor.role, 'task_evidence_submitted', task.id, `Status -> ${task.status}. Missing: ${missingFields.join(', ') || 'none'}`);
    return res.json({ success: true, task });
  });

  deps.app.post('/api/business/tasks/:id/owner-review', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const task = store.tasks.find((t) => t.id === req.params.id);
    if (!task) return res.status(404).json({ success: false, error: 'Task not found.' });
    const decision = req.body?.decision === 'approved' ? 'approved' : 'changes_requested';
    const note = String(req.body?.note || '').trim().slice(0, 400);
    task.ownerReview = { decision, note, decidedBy: owner, decidedAt: new Date().toISOString() };
    task.status = decision === 'approved' ? 'approved' : 'needs_more_info';
    task.updatedAt = task.ownerReview.decidedAt;
    addNotification(task.assignedEmployeeId, decision === 'approved' ? 'info' : 'warning', `Task ${decision === 'approved' ? 'Approved' : 'Needs Changes'}: ${task.title}`, note || `Decision by Owner.`);
    logAudit(owner, 'owner', 'task_owner_review', task.id, `Owner decision: ${decision}.`);
    return res.json({ success: true, task });
  });

  // ========================================================================
  // 6. UNIFIED CUSTOMER INBOX (WhatsApp + Facebook + Website Live Chat)
  // ========================================================================
  deps.app.get('/api/business/inbox', (req, res) => {
    const actor = requireActor(req, res, 'inbox');
    if (!actor) return;
    const channel = String(req.query.channel || '').trim();
    const status = String(req.query.status || '').trim();
    let list = store.conversations;
    if (channel && ['whatsapp', 'facebook', 'website'].includes(channel)) {
      list = list.filter((c) => c.channel === channel);
    }
    if (status && ['open', 'pending', 'resolved'].includes(status)) {
      list = list.filter((c) => c.status === status);
    }
    if (actor.role === 'employee') {
      list = list.filter((c) => !c.assignedEmployeeId || c.assignedEmployeeId === actor.id);
    }
    return res.json({
      success: true,
      conversations: [...list].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
      unreadTotal: list.reduce((s, c) => s + (c.unreadCount || 0), 0),
    });
  });

  // Inbound message endpoint (Authorized Owner/Employee manual entry; live external channels flow through /api/ai/chat and channel webhooks)
  deps.app.post('/api/business/inbox/inbound', async (req, res) => {
    const actor = requireActor(req, res, 'inbox');
    if (!actor) return;
    const channel: InboxChannel = ['whatsapp', 'facebook', 'website'].includes(req.body?.channel) ? req.body.channel : 'website';
    const customerPhone = normalizePhone(String(req.body?.customerPhone || ''));
    const externalId = String(req.body?.externalId || customerPhone || req.body?.customerEmail || '').trim().slice(0, 120);
    const customerName = String(req.body?.customerName || customerPhone || 'Customer').trim().slice(0, 100);
    const text = String(req.body?.text || '').trim().slice(0, 3000);
    if (!externalId || !text) {
      return res.status(400).json({ success: false, error: 'externalId/phone and message text are required.' });
    }
    const now = new Date().toISOString();
    let conv = store.conversations.find((c) => c.channel === channel && c.externalId === externalId);
    if (!conv) {
      conv = {
        id: `CONV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
        channel,
        externalId,
        customerName,
        customerPhone,
        customerEmail: String(req.body?.customerEmail || '').slice(0, 120) || undefined,
        status: 'open',
        aiPaused: false,
        unreadCount: 0,
        tags: [],
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
      store.conversations.unshift(conv);
    }
    conv.messages.push({
      id: `MSG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex')}`,
      sender: 'customer',
      senderName: customerName,
      text,
      createdAt: now,
      deliveryStatus: 'received',
    });
    conv.unreadCount += 1;
    conv.status = 'open';
    conv.lastCustomerMessageAt = now;
    conv.updatedAt = now;

    // Auto-assign complex sales/complaint inquiries to available on-duty human employee
    if (isComplexSalesOrEscalation(text) && !conv.assignedEmployeeId) {
      const onDuty = getOnDutyEmployees();
      if (onDuty.length > 0) {
        const pick = onDuty.sort((a, b) => {
          const ac = store.conversations.filter((x) => x.assignedEmployeeId === a.id && x.status !== 'resolved').length;
          const bc = store.conversations.filter((x) => x.assignedEmployeeId === b.id && x.status !== 'resolved').length;
          return ac - bc;
        })[0];
        conv.assignedEmployeeId = pick.id;
        conv.assignedEmployeeName = pick.name;
        addNotification(pick.id, 'warning', `New ${channel.toUpperCase()} Customer Assigned`, `${customerName}: "${text.slice(0, 100)}"`);
      } else {
        addNotification('owner', 'warning', `Unassigned ${channel.toUpperCase()} Inquiry`, `No employee currently checked in. ${customerName}: "${text.slice(0, 100)}"`);
      }
    }

    let aiReplyText: string | undefined;
    if (!conv.aiPaused) {
      const history = conv.messages.slice(-11, -1).map((m) => ({
        role: (m.sender === 'customer' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.text,
      }));
      const aiRes = await runExistingFreeAiReply({ customerMessage: text, history, channel });
      if (aiRes.ok && aiRes.reply) {
        aiReplyText = aiRes.reply;
        conv.messages.push({
          id: `MSG-${Date.now().toString(36).toUpperCase()}-AI`,
          sender: 'ai',
          senderName: 'DSLink AI Assistant',
          text: aiRes.reply,
          createdAt: new Date().toISOString(),
          deliveryStatus: channel === 'website' ? 'sent' : 'queued_missing_channel_api',
          channelNote: channel === 'website' ? undefined : 'Connect channel API token/QR for external outbound delivery.',
        });
      }
    }
    saveStore(store);
    return res.json({ success: true, conversation: conv, aiReply: aiReplyText });
  });

  deps.app.post('/api/business/inbox/:id/reply', async (req, res) => {
    const actor = requireActor(req, res, 'inbox');
    if (!actor) return;
    const conv = store.conversations.find((c) => c.id === req.params.id);
    if (!conv) return res.status(404).json({ success: false, error: 'Conversation not found.' });
    const text = String(req.body?.text || '').trim().slice(0, 3000);
    if (!text) return res.status(400).json({ success: false, error: 'Message text is required.' });

    const now = new Date().toISOString();
    const hasWaCloud = Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
    const hasWaQr = (whatsappWebWorkerRuntime.getPublicConnectionStatus(false).connectedAccountsCount || 0) > 0;
    const hasFb = Boolean(process.env.FB_PAGE_ACCESS_TOKEN);
    const externalReady =
      conv.channel === 'website' ||
      (conv.channel === 'whatsapp' && (hasWaCloud || hasWaQr)) ||
      (conv.channel === 'facebook' && hasFb);

    let deliveryStatus: UnifiedMessage['deliveryStatus'] = externalReady ? 'sent' : 'queued_missing_channel_api';
    let channelNote: string | undefined;

    if (conv.channel === 'website') {
      const webThread = liveSupportCoordinator.getWebsiteChatThreadById(conv.externalId);
      if (webThread) {
        liveSupportCoordinator.recordAgentOrStaffMessageOnWebsiteChat({
          thread: webThread,
          text,
          agentId: 'nadia',
          agentName: actor.name,
          agentRoleTitle: actor.role === 'owner' ? 'DSLink Owner' : 'Sales & Support Specialist',
          isAi: false,
        });
        liveSupportCoordinator.persistToDisk();
      }
    } else if (conv.channel === 'whatsapp' && (hasWaQr || hasWaCloud) && (conv.customerPhone || conv.externalId)) {
      const targetPhone = conv.customerPhone || conv.externalId;
      if (hasWaQr) {
        const directRes = await whatsappWebWorkerRuntime.sendLiveDirectMessage({
          recipientPhone: targetPhone,
          text,
        });
        if (!directRes.ok) {
          deliveryStatus = 'failed';
          channelNote = directRes.error || 'WhatsApp Direct QR send failed';
        }
      } else {
        try {
          const metaRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(String(process.env.WHATSAPP_PHONE_NUMBER_ID))}/messages`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ messaging_product: 'whatsapp', to: targetPhone, type: 'text', text: { body: text } }),
          });
          if (!metaRes.ok) {
            deliveryStatus = 'failed';
            channelNote = `WhatsApp Cloud API HTTP ${metaRes.status}`;
          }
        } catch (e: any) {
          deliveryStatus = 'failed';
          channelNote = e?.message || 'WhatsApp Cloud API error';
        }
      }
    } else if (conv.channel === 'facebook' && hasFb && conv.externalId) {
      try {
        const fbRes = await fetch(`https://graph.facebook.com/v21.0/me/messages?access_token=${encodeURIComponent(String(process.env.FB_PAGE_ACCESS_TOKEN))}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recipient: { id: conv.externalId }, message: { text } }),
        });
        if (!fbRes.ok) {
          deliveryStatus = 'failed';
          channelNote = `Facebook Graph API HTTP ${fbRes.status}`;
        }
      } catch (e: any) {
        deliveryStatus = 'failed';
        channelNote = e?.message || 'Facebook API error';
      }
    } else if (!externalReady) {
      channelNote = `Saved internally; connect ${conv.channel === 'whatsapp' ? 'WhatsApp Cloud API or QR' : 'Facebook Page API'} to deliver externally.`;
    }

    conv.messages.push({
      id: `MSG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex')}`,
      sender: 'employee',
      senderName: actor.name,
      senderId: actor.id,
      text,
      createdAt: now,
      deliveryStatus,
      channelNote,
    });
    if (!conv.firstResponseSeconds && conv.lastCustomerMessageAt) {
      conv.firstResponseSeconds = Math.max(0, Math.round((Date.now() - new Date(conv.lastCustomerMessageAt).getTime()) / 1000));
    }
    conv.lastStaffReplyAt = now;
    conv.unreadCount = 0;
    conv.updatedAt = now;
    logAudit(actor.email, actor.role, 'inbox_reply_sent', conv.id, `Reply via ${conv.channel} (${deliveryStatus}).`);
    return res.json({ success: true, conversation: conv, deliveryStatus, channelNote });
  });

  deps.app.post('/api/business/inbox/:id/ai-draft', async (req, res) => {
    const actor = requireActor(req, res, 'inbox');
    if (!actor) return;
    const conv = store.conversations.find((c) => c.id === req.params.id);
    if (!conv) return res.status(404).json({ success: false, error: 'Conversation not found.' });
    const lastCustomer = [...conv.messages].reverse().find((m) => m.sender === 'customer');
    if (!lastCustomer) return res.status(400).json({ success: false, error: 'No customer message to draft a reply for.' });
    const history = conv.messages.slice(-10).map((m) => ({
      role: (m.sender === 'customer' ? 'user' : 'assistant') as 'user' | 'assistant',
      content: m.text,
    }));
    const result = await runExistingFreeAiReply({ customerMessage: lastCustomer.text, history, channel: conv.channel });
    if (!result.ok || !result.reply) return res.status(503).json({ success: false, error: result.error || 'Existing free AI agent unavailable.' });
    return res.json({ success: true, draft: result.reply, provider: result.provider, model: result.model });
  });

  deps.app.put('/api/business/inbox/:id', (req, res) => {
    const actor = requireActor(req, res, 'inbox');
    if (!actor) return;
    const conv = store.conversations.find((c) => c.id === req.params.id);
    if (!conv) return res.status(404).json({ success: false, error: 'Conversation not found.' });
    const b = req.body || {};
    if (typeof b.aiPaused === 'boolean') {
      conv.aiPaused = b.aiPaused;
      if (conv.channel === 'website') {
        const webThread = liveSupportCoordinator.getWebsiteChatThreadById(conv.externalId);
        if (webThread) {
          webThread.staffTakeoverActive = b.aiPaused;
          liveSupportCoordinator.persistToDisk();
        }
      }
    }
    if (typeof b.status === 'string' && ['open', 'pending', 'resolved'].includes(b.status)) conv.status = b.status as any;
    if (b.unreadCount === 0) conv.unreadCount = 0;
    if (typeof b.followUpAt === 'string') conv.followUpAt = b.followUpAt || undefined;
    if (b.assignedEmployeeId !== undefined) {
      if (!b.assignedEmployeeId) {
        conv.assignedEmployeeId = undefined;
        conv.assignedEmployeeName = undefined;
      } else {
        const emp = store.employees.find((e) => e.id === b.assignedEmployeeId && e.active);
        if (!emp) return res.status(404).json({ success: false, error: 'Target employee not found.' });
        conv.assignedEmployeeId = emp.id;
        conv.assignedEmployeeName = emp.name;
        addNotification(emp.id, 'info', `Conversation Transferred: ${conv.customerName}`, `Assigned to you by ${actor.name} (${conv.channel.toUpperCase()}).`);
      }
    }
    conv.updatedAt = new Date().toISOString();
    logAudit(actor.email, actor.role, 'inbox_updated', conv.id, `Updated conversation (aiPaused=${conv.aiPaused}, status=${conv.status}, assigned=${conv.assignedEmployeeName || 'none'}).`);
    return res.json({ success: true, conversation: conv });
  });

  // ========================================================================
  // 7. REAL SALES ORDER CREATION (DUPLICATE GUARD + DB RECORD)
  // ========================================================================
  deps.app.post('/api/business/orders', (req, res) => {
    const actor = requireActor(req, res, 'orders');
    if (!actor) return;
    const b = req.body || {};
    const customerName = String(b.customerName || '').trim().slice(0, 120);
    const customerPhone = normalizePhone(String(b.customerPhone || ''));
    const deliveryAddress = String(b.deliveryAddress || '').trim().slice(0, 400);
    const productId = String(b.productId || '').trim();
    const quantity = Math.max(1, Math.min(20, Math.floor(Number(b.quantity) || 1)));
    const paymentMethod = String(b.paymentMethod || 'bKash Personal').trim().slice(0, 60);

    if (!customerName || customerPhone.length < 10 || !deliveryAddress || !productId) {
      return res.status(400).json({ success: false, error: 'Customer name, valid phone, delivery address, and product selection are required.' });
    }
    const rawCatalog = deps.getCatalogProducts();
    const catalogArr = Array.isArray(rawCatalog) ? rawCatalog : Object.values(rawCatalog || {});
    const product = catalogArr.find((p: any) => p && p.id === productId);
    if (!product) return res.status(404).json({ success: false, error: 'Selected product not found in live catalog.' });

    // Duplicate-order prevention (identical phone + product + qty within 15 minutes)
    const fifteenMinAgo = Date.now() - 15 * 60 * 1000;
    const duplicate = deps.getOrders().find((o: any) => {
      const created = new Date(o.createdAt || '').getTime();
      return (
        normalizePhone(String(o.customerPhone || o.phone || '')) === customerPhone &&
        String(o.productId || '') === productId &&
        Number(o.quantity || 1) === quantity &&
        created > fifteenMinAgo &&
        String(o.status || '').toLowerCase() !== 'cancelled'
      );
    });
    if (duplicate && !b.allowDuplicate) {
      return res.status(409).json({
        success: false,
        error: `Duplicate order prevented. Order ${duplicate.orderId || duplicate.id} already exists for this phone & product within the last 15 minutes.`,
        existingOrderId: duplicate.orderId || duplicate.id,
      });
    }

    const unitPriceBdt = Number(product.priceBdt ?? product.price ?? 0);
    const deliveryFeeBdt = Number(b.deliveryFeeBdt ?? 0) >= 0 ? Math.min(10000, Number(b.deliveryFeeBdt || 0)) : 0;
    const totalBdt = unitPriceBdt * quantity + deliveryFeeBdt;
    const orderId = `DSL-${Date.now().toString().slice(-6)}${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();

    const orderRecord = {
      id: orderId,
      orderId,
      source: 'sales_team',
      createdByEmployeeId: actor.role === 'employee' ? actor.id : undefined,
      createdByName: actor.name,
      customerName,
      customerPhone,
      customerEmail: String(b.customerEmail || '').trim().slice(0, 140),
      deliveryAddress,
      countryCode: 'BD',
      productId: product.id,
      productName: product.name || product.id,
      quantity,
      unitPriceBdt,
      deliveryFeeBdt,
      orderTotalBdt: totalBdt,
      totalAmount: totalBdt,
      paymentMethod,
      paymentStatus: 'pending', // NEVER auto-marked paid
      status: 'pending_payment',
      fulfillmentStatus: 'pending',
      conversationId: String(b.conversationId || '').slice(0, 80) || undefined,
      createdAt: now,
      updatedAt: now,
    };
    deps.addOrder(orderRecord);
    deps.persistMainStore();
    addNotification('owner', 'info', `New Sales Order ${orderId}`, `${actor.name} created order for ${customerName} — ${product.name} × ${quantity} (৳${totalBdt.toLocaleString()}). Payment pending verification.`);
    logAudit(actor.email, actor.role, 'sales_order_created', orderId, `${product.name} x${quantity} for ${customerName}, total ৳${totalBdt}.`);
    return res.status(201).json({ success: true, order: orderRecord });
  });

  // ========================================================================
  // 8. MANUAL PERSONAL PAYMENT SYSTEM + BANGLA QR ERROR REPORTING
  //    (PERSONAL SEND MONEY ONLY — NEVER AUTO-VERIFIED OR AUTO-PAID)
  // ========================================================================
  deps.app.get('/api/payments/manual-config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const orderedIds = ['bangla_qr', 'bkash_personal', 'nagad_personal', 'rocket_personal', 'upay_personal'];
    const ordered = orderedIds
      .map((id) => store.manualPayments.find((m) => m.id === id))
      .filter((m): m is ManualPaymentMethodConfig => Boolean(m && m.enabled && (m.id === 'bangla_qr' || m.id === 'bkash_personal' || m.receivingNumber)));
    return res.json({
      success: true,
      methods: ordered,
    });
  });

  // Safe public serving of Admin-uploaded Bangla QR images only
  deps.app.get('/api/payments/qr-image/:filename', (req, res) => {
    sendConfinedFile(res, PUBLIC_QR_DIR, req.params.filename, /^qr-[a-f0-9]{16}\.(jpg|png|webp)$/i, false);
  });

  deps.app.get('/api/business/manual-payments/config', (req, res) => {
    if (!requireOwner(req, res)) return;
    return res.json({ success: true, methods: store.manualPayments });
  });

  deps.app.put('/api/business/manual-payments/config', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const incoming = Array.isArray(req.body?.methods) ? req.body.methods : [];
    const allowedIds = new Set(['bkash_personal', 'nagad_personal', 'rocket_personal', 'upay_personal', 'bangla_qr']);
    const now = new Date().toISOString();
    for (const item of incoming) {
      if (!item || !allowedIds.has(item.id)) continue;
      const target = store.manualPayments.find((m) => m.id === item.id);
      if (!target) continue;
      const cleanedNum = String(item.receivingNumber || '').replace(/[^\d+\s-]/g, '').trim().slice(0, 30);
      target.receivingNumber = cleanedNum;
      target.accountName = String(item.accountName || target.accountName).trim().slice(0, 100);
      target.enabled = Boolean(item.enabled);
      target.instructionsBn = String(item.instructionsBn || target.instructionsBn).trim().slice(0, 600);
      target.instructionsEn = String(item.instructionsEn || target.instructionsEn).trim().slice(0, 600);
      if (item.id === 'bangla_qr' && typeof item.qrImageUrl === 'string') {
        target.qrImageUrl = safeImageUrl(item.qrImageUrl) || target.qrImageUrl;
      }
      target.updatedAt = now;
    }
    logAudit(owner, 'owner', 'manual_payment_config_updated', 'manual_payments', `Updated ${incoming.length} manual personal payment channel(s).`);
    return res.json({ success: true, methods: store.manualPayments });
  });

  // Authorized Admin upload/replace of official Bangla QR image (JPG/PNG/WebP, max 2.5 MB)
  deps.app.post('/api/business/manual-payments/upload-qr', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const uploaded = saveValidatedUpload({
      dataUrl: String(req.body?.dataUrl || ''),
      baseDir: PUBLIC_QR_DIR,
      prefix: 'qr',
      maxBytes: 2.5 * 1024 * 1024,
      allowPdf: false,
    });
    if (!uploaded.ok) {
      return res.status(400).json({ success: false, error: uploaded.error });
    }
    const target = store.manualPayments.find((m) => m.id === 'bangla_qr');
    const url = `/api/payments/qr-image/${uploaded.filename}`;
    if (target) {
      target.qrImageUrl = url;
      target.updatedAt = new Date().toISOString();
    }
    logAudit(owner, 'owner', 'bangla_qr_image_uploaded', 'bangla_qr', `Uploaded replacement Bangla QR (${uploaded.filename}, ${uploaded.size}B).`);
    return res.status(201).json({ success: true, qrImageUrl: url, methods: store.manualPayments });
  });

  // Private Admin-only viewer for customer payment screenshots & QR issue screenshots
  deps.app.get('/api/business/manual-payments/proof/:filename', (req, res) => {
    if (!requireOwner(req, res)) return;
    sendConfinedFile(res, PRIVATE_PROOFS_DIR, req.params.filename, /^(proof|qri)-[a-f0-9]{16}\.(jpg|png|webp|pdf)$/i, true);
  });

  // Customer manual TrxID + screenshot submission — ALWAYS stays under_review (never auto-paid)
  deps.app.post('/api/payments/manual-submit', (req, res) => {
    const ip = deps.extractClientIp ? deps.extractClientIp(req) : req.ip || 'unknown';
    if (!checkRateLimit(`manual-pay:${ip}`, 15, 10 * 60 * 1000)) {
      return res.status(429).json({ success: false, error: 'Too many submissions. Please wait a few minutes.' });
    }
    const b = req.body || {};
    const methodId = String(b.methodId || '').trim();
    const method = store.manualPayments.find((m) => m.id === methodId && m.enabled);
    if (!method) {
      return res.status(400).json({ success: false, error: 'Selected manual payment method is currently unavailable.' });
    }
    if (method.id !== 'bangla_qr' && !String(method.receivingNumber || '').trim()) {
      return res.status(400).json({ success: false, error: `${method.label} number is not configured yet. Please choose another method.` });
    }
    const trxId = String(b.trxId || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 60);
    const amount = Number(b.amount || 0);
    const customerPhone = normalizePhone(String(b.customerPhone || ''));
    const customerName = String(b.customerName || '').trim().slice(0, 120) || 'Customer';
    const orderId = String(b.orderId || '').trim().slice(0, 60);
    if (!trxId || trxId.length < 5) {
      return res.status(400).json({ success: false, error: 'Please enter a valid Transaction / Reference ID (at least 5 characters).' });
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
      return res.status(400).json({ success: false, error: 'Please provide a valid positive payment amount in BDT.' });
    }
    if (customerPhone.length < 10) {
      return res.status(400).json({ success: false, error: 'Please provide a valid customer phone number.' });
    }

    const existingList = deps.getPaymentRequests();
    const duplicateTrx = existingList.find((p: any) => String(p.submittedTrxId || '').trim().toUpperCase() === trxId);
    if (duplicateTrx) {
      return res.status(409).json({ success: false, error: 'This Transaction ID has already been submitted. Duplicate submissions are blocked.' });
    }

    const tenMinAgo = Date.now() - 10 * 60 * 1000;
    const duplicateRecent = orderId
      ? existingList.find(
          (p: any) =>
            String(p.orderId || '') === orderId &&
            normalizePhone(String(p.customerPhone || '')) === customerPhone &&
            String(p.manualMethodId || '') === method.id &&
            ['under_review', 'pending'].includes(String(p.status || '').toLowerCase()) &&
            new Date(p.createdAt || '').getTime() > tenMinAgo
        )
      : null;
    if (duplicateRecent) {
      return res.status(409).json({
        success: false,
        error: 'A payment submission for this order and method is already under admin review. Please wait for verification.',
      });
    }

    // Optional screenshot upload (validated MIME + magic bytes, max 3 MB, stored privately)
    let proofFile: string | undefined;
    if (b.screenshotDataUrl) {
      const uploaded = saveValidatedUpload({
        dataUrl: String(b.screenshotDataUrl),
        baseDir: PRIVATE_PROOFS_DIR,
        prefix: 'proof',
        maxBytes: 3 * 1024 * 1024,
        allowPdf: true,
      });
      if (!uploaded.ok) {
        return res.status(400).json({ success: false, error: uploaded.error });
      }
      proofFile = uploaded.filename;
    }

    const now = new Date().toISOString();
    const id = `mpay_${crypto.randomBytes(8).toString('hex')}`;
    const record = {
      id,
      requestRef: id,
      manualMethodId: method.id,
      invoiceNumber: orderId || `INV-${Date.now().toString().slice(-6)}`,
      orderId: orderId || undefined,
      customerName,
      customerPhone,
      selectedInstitutionName: method.label,
      submittedMethod: method.id === 'bangla_qr' ? 'Bangla QR (Scan & Pay)' : `${method.provider} Personal (Send Money Only)`,
      receivingNumber: method.receivingNumber || '',
      submittedTrxId: trxId,
      senderNumber: normalizePhone(String(b.senderNumber || '')),
      proofFile,
      proofUrl: proofFile ? `/api/business/manual-payments/proof/${proofFile}` : safeImageUrl(b.proofUrl),
      requestedAmount: amount,
      requestedAmountBdt: amount,
      currency: 'BDT',
      status: 'under_review', // NEVER auto-verified
      manualReviewHistory: [
        {
          at: now,
          actor: 'customer',
          action: 'submitted',
          note: `${method.label} · TrxID: ${trxId}${proofFile ? ' · Screenshot attached' : ''}`,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    deps.addPaymentRequest(record);

    // Update linked order to under_review ONLY (never paid!)
    if (orderId) {
      const linked = deps.getOrders().find((o: any) => String(o.orderId || o.id || '') === orderId);
      if (linked && String(linked.paymentStatus || '').toLowerCase() !== 'paid') {
        linked.paymentStatus = 'under_review';
        linked.paymentRequestId = id;
        linked.updatedAt = now;
      }
    }
    deps.persistMainStore();
    addNotification(
      'owner',
      'urgent',
      `Pending Manual Payment: ${method.label}`,
      `${customerName} (${customerPhone}) submitted TrxID ${trxId} for ৳${amount.toLocaleString()}${orderId ? ` · Order ${orderId}` : ''}. Awaiting admin verification.`
    );
    logAudit('customer', 'customer', 'manual_payment_submitted', id, `${method.label} TrxID=${trxId} Amount=৳${amount}${proofFile ? ' (screenshot attached)' : ''}`);
    return res.status(201).json({
      success: true,
      status: 'under_review',
      paymentId: id,
      trxId,
      methodLabel: method.label,
      message: 'Payment submitted successfully and is awaiting authorized admin verification. Do not send money again.',
    });
  });

  // Authorized Admin list of manual payment submissions
  deps.app.get('/api/business/manual-payments/submissions', (req, res) => {
    if (!requireOwner(req, res)) return;
    const list = deps
      .getPaymentRequests()
      .filter((p: any) => p && (p.submittedTrxId || p.manualMethodId || String(p.id || '').startsWith('mpay_')))
      .slice(0, 200)
      .map((p: any) => ({
        id: p.id,
        orderId: p.orderId || '',
        invoiceNumber: p.invoiceNumber || '',
        customerName: p.customerName || 'Customer',
        customerPhone: p.customerPhone || '',
        methodLabel: p.selectedInstitutionName || p.submittedMethod || 'Manual Payment',
        submittedMethod: p.submittedMethod || '',
        receivingNumber: p.receivingNumber || '',
        senderNumber: p.senderNumber || '',
        submittedTrxId: p.submittedTrxId || '',
        amountBdt: Number(p.requestedAmountBdt ?? p.requestedAmount ?? 0),
        status: p.status || 'under_review',
        proofUrl: p.proofFile ? `/api/business/manual-payments/proof/${p.proofFile}` : (p.proofUrl || ''),
        internalNote: p.internalVerificationNote || '',
        manualReviewHistory: Array.isArray(p.manualReviewHistory) ? p.manualReviewHistory : [],
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));
    return res.json({ success: true, submissions: list });
  });

  // Authorized Admin approval / rejection (strictly requires explicit confirmation before marking paid)
  deps.app.post('/api/business/manual-payments/submissions/:id/review', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const targetId = String(req.params.id || '').trim();
    const record = deps.getPaymentRequests().find((p: any) => String(p.id || '') === targetId);
    if (!record) return res.status(404).json({ success: false, error: 'Payment submission not found.' });
    const decision = String(req.body?.decision || '').trim().toLowerCase();
    const internalNote = String(req.body?.internalNote || '').trim().slice(0, 500);
    const confirmFundsReceived = Boolean(req.body?.confirmFundsReceived);

    if (decision !== 'approve' && decision !== 'reject') {
      return res.status(400).json({ success: false, error: 'Decision must be approve or reject.' });
    }
    if (decision === 'approve' && !confirmFundsReceived) {
      return res.status(400).json({ success: false, error: 'Please confirm that the funds were actually received before approving.' });
    }
    if (decision === 'reject' && !internalNote) {
      return res.status(400).json({ success: false, error: 'Please provide a rejection reason or internal verification note.' });
    }

    const now = new Date().toISOString();
    record.status = decision === 'approve' ? 'paid' : 'rejected';
    record.internalVerificationNote = internalNote;
    record.verifiedBy = owner;
    record.verifiedAt = now;
    record.updatedAt = now;
    if (!Array.isArray(record.manualReviewHistory)) record.manualReviewHistory = [];
    record.manualReviewHistory.unshift({
      at: now,
      actor: owner,
      action: decision === 'approve' ? 'approved_and_confirmed' : 'rejected',
      note: internalNote || (decision === 'approve' ? 'Funds verified and confirmed by admin.' : 'Rejected by admin.'),
    });

    if (record.orderId) {
      const order = deps.getOrders().find((o: any) => String(o.orderId || o.id || '') === String(record.orderId));
      if (order) {
        if (decision === 'approve') {
          order.paymentStatus = 'paid';
          order.status = 'confirmed';
          order.paidAt = now;
        } else {
          order.paymentStatus = 'rejected';
          order.status = 'pending_payment';
        }
        order.updatedAt = now;
      }
    }
    deps.persistMainStore();
    logAudit(
      owner,
      'owner',
      decision === 'approve' ? 'manual_payment_approved' : 'manual_payment_rejected',
      targetId,
      `TrxID=${record.submittedTrxId || ''} · Amount=৳${record.requestedAmountBdt || record.requestedAmount || 0} · Note=${internalNote}`
    );
    return res.json({ success: true, status: record.status, submission: record });
  });

  // Public Bangla QR Server Error Report — creates unique PQR ticket in existing DB, notifies admin, NEVER marks order paid
  deps.app.post('/api/payments/qr-issue-report', (req, res) => {
    const ip = deps.extractClientIp ? deps.extractClientIp(req) : req.ip || 'unknown';
    if (!checkRateLimit(`qr-issue:${ip}`, 10, 10 * 60 * 1000)) {
      return res.status(429).json({ success: false, error: 'Too many issue reports submitted. Please wait a few minutes.' });
    }
    const b = req.body || {};
    const orderId = String(b.orderId || '').trim().slice(0, 60);
    const customerName = String(b.customerName || '').trim().slice(0, 120);
    const customerPhone = normalizePhone(String(b.customerPhone || ''));
    const rawAmount = Number(b.amountBdt ?? b.amount ?? 0);
    const amountBdt = Number.isFinite(rawAmount) && rawAmount >= 0 && rawAmount <= 10_000_000 ? rawAmount : 0;
    const description = String(b.description || '').trim().slice(0, 1500);

    if (!customerName || customerPhone.length < 10 || description.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Customer name, valid phone number, and a brief error description (at least 8 characters) are required.',
      });
    }

    let screenshotFile: string | undefined;
    if (b.screenshotDataUrl) {
      const uploaded = saveValidatedUpload({
        dataUrl: String(b.screenshotDataUrl),
        baseDir: PRIVATE_PROOFS_DIR,
        prefix: 'qri',
        maxBytes: 3 * 1024 * 1024,
        allowPdf: false,
      });
      if (!uploaded.ok) {
        return res.status(400).json({ success: false, error: uploaded.error });
      }
      screenshotFile = uploaded.filename;
    }

    const now = new Date().toISOString();
    const ticketId = `PQR-${Date.now().toString(36).toUpperCase().slice(-5)}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const report: QrIssueReportRecord = {
      id: ticketId,
      ticketId,
      orderId: orderId || undefined,
      customerName,
      customerPhone,
      amountBdt,
      description,
      screenshotFile,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };
    store.qrIssueReports.unshift(report);
    if (store.qrIssueReports.length > 300) store.qrIssueReports.length = 300;

    // Also record in the existing DSLink support tickets store so there is no duplicate database
    if (deps.addSupportTicket) {
      deps.addSupportTicket({
        ticketId,
        orderId: orderId || undefined,
        customerName,
        customerPhone,
        subject: `Bangla QR Server Error${orderId ? ` · Order ${orderId}` : ''}`,
        category: 'payment_issue',
        priority: 'high',
        status: 'Open',
        messages: [
          {
            id: `QRM-${Date.now().toString(36).toUpperCase()}`,
            sender: 'customer',
            senderName: customerName,
            text: `Bangla QR Error Report (Amount: ৳${amountBdt}): ${description}`,
            timestamp: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      });
      deps.persistMainStore();
    }

    addNotification(
      'owner',
      'urgent',
      `Bangla QR Error Report: ${ticketId}`,
      `${customerName} (${customerPhone}) reported a Bangla QR issue${orderId ? ` for Order ${orderId}` : ''} (৳${amountBdt.toLocaleString()}): ${description.slice(0, 140)}`
    );
    logAudit('customer', 'customer', 'bangla_qr_issue_reported', ticketId, `Order=${orderId || 'N/A'} Amount=৳${amountBdt} · ${description.slice(0, 120)}`);
    return res.status(201).json({
      success: true,
      ticketId,
      status: 'open',
      message: `Issue ticket ${ticketId} created. Our team has been notified. Your order is NOT marked paid yet — you may pay using bKash, Nagad, or Rocket Personal instead.`,
    });
  });

  deps.app.get('/api/business/qr-issues', (req, res) => {
    if (!requireOwner(req, res)) return;
    const reports = store.qrIssueReports.map((r) => ({
      ...r,
      screenshotUrl: r.screenshotFile ? `/api/business/manual-payments/proof/${r.screenshotFile}` : '',
    }));
    return res.json({ success: true, reports });
  });

  deps.app.put('/api/business/qr-issues/:id', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const report = store.qrIssueReports.find((r) => r.id === req.params.id || r.ticketId === req.params.id);
    if (!report) return res.status(404).json({ success: false, error: 'Payment issue ticket not found.' });
    const status = String(req.body?.status || '').trim();
    if (['open', 'investigating', 'resolved'].includes(status)) {
      report.status = status as QrIssueReportRecord['status'];
    }
    if (typeof req.body?.internalNote === 'string') {
      report.internalNote = req.body.internalNote.trim().slice(0, 500);
    }
    report.updatedAt = new Date().toISOString();
    logAudit(owner, 'owner', 'bangla_qr_issue_updated', report.ticketId, `Status=${report.status}${report.internalNote ? ` · ${report.internalNote}` : ''}`);
    return res.json({ success: true, report });
  });

  // ========================================================================
  // 9. COMPANY CALLING SYSTEM (SIP / VoIP / Cloud PBX — NEVER SIMULATED)
  // ========================================================================
  deps.app.get('/api/business/calls', (req, res) => {
    const actor = requireActor(req, res, 'calling');
    if (!actor) return;
    const logs = actor.role === 'employee' ? store.callLogs.filter((c) => c.employeeId === actor.id) : store.callLogs;
    return res.json({ success: true, pbx: getPbxStatus(), calls: logs.slice(0, 200) });
  });

  deps.app.post('/api/business/calls/initiate', async (req, res) => {
    const actor = requireActor(req, res, 'calling');
    if (!actor) return;
    if (actor.role === 'employee' && !actor.employee.canCallCustomers) {
      return res.status(403).json({ success: false, error: 'Calling permission is disabled for your employee account.' });
    }
    const customerPhone = normalizePhone(String(req.body?.customerPhone || ''));
    const customerName = String(req.body?.customerName || customerPhone).trim().slice(0, 100);
    if (customerPhone.length < 10) {
      return res.status(400).json({ success: false, error: 'Valid customer phone number is required.' });
    }
    const pbx = getPbxStatus();
    if (!pbx.configured) {
      return res.status(503).json({
        success: false,
        error: `Company Cloud PBX credentials are not configured yet (${pbx.missingEnvVars.join(', ')}). No call was placed or simulated.`,
        missingEnvVars: pbx.missingEnvVars,
      });
    }
    const apiUrl = String(process.env.PBX_API_URL || '').trim();
    if (!isSafeExternalHttpsUrl(apiUrl)) {
      return res.status(400).json({ success: false, error: 'PBX_API_URL must be a valid public HTTPS endpoint.' });
    }
    try {
      const pbxRes = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.PBX_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: pbx.callerId,
          to: `+${customerPhone}`,
          agentId: actor.id,
          agentName: actor.name,
        }),
      });
      const json: any = await pbxRes.json().catch(() => ({}));
      if (!pbxRes.ok) {
        return res.status(502).json({ success: false, error: json?.error || `PBX provider returned HTTP ${pbxRes.status}.` });
      }
      const log: CallLogRecord = {
        id: `CALL-${Date.now().toString(36).toUpperCase()}`,
        direction: 'outbound',
        employeeId: actor.id,
        employeeName: actor.name,
        customerPhone,
        customerName,
        callerIdShown: pbx.callerId,
        provider: pbx.provider,
        externalCallId: String(json?.callId || json?.sid || ''),
        durationSeconds: 0,
        outcome: 'initiated',
        notes: String(req.body?.notes || '').slice(0, 500),
        createdAt: new Date().toISOString(),
      };
      store.callLogs.unshift(log);
      logAudit(actor.email, actor.role, 'company_call_initiated', log.id, `Outbound PBX call to ${customerPhone} via ${pbx.callerId}.`);
      return res.json({ success: true, call: log });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Failed to reach Cloud PBX API.' });
    }
  });

  deps.app.post('/api/business/calls/log', (req, res) => {
    const actor = requireActor(req, res, 'calling');
    if (!actor) return;
    const b = req.body || {};
    const customerPhone = normalizePhone(String(b.customerPhone || ''));
    if (customerPhone.length < 10) return res.status(400).json({ success: false, error: 'Valid phone number required.' });
    const outcome: CallLogRecord['outcome'] = ['answered', 'no_answer', 'busy', 'voicemail', 'callback_requested', 'order_confirmed', 'complaint'].includes(b.outcome)
      ? b.outcome
      : 'answered';
    const log: CallLogRecord = {
      id: `CALL-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`,
      direction: b.direction === 'inbound' ? 'inbound' : 'outbound',
      employeeId: actor.id,
      employeeName: actor.name,
      customerPhone,
      customerName: String(b.customerName || customerPhone).trim().slice(0, 100),
      callerIdShown: String(process.env.PBX_CALLER_ID || 'Company Line (Manual Log)'),
      provider: getPbxStatus().configured ? getPbxStatus().provider : 'Manual Call Record',
      durationSeconds: Math.max(0, Math.min(36000, Number(b.durationSeconds) || 0)),
      outcome,
      notes: String(b.notes || '').trim().slice(0, 800),
      callbackAt: b.callbackAt ? new Date(b.callbackAt).toISOString() : undefined,
      orderId: String(b.orderId || '').slice(0, 60) || undefined,
      createdAt: new Date().toISOString(),
    };
    store.callLogs.unshift(log);
    if (outcome === 'callback_requested' && actor.role === 'employee') {
      store.tasks.unshift({
        id: `TSK-${Date.now().toString(36).toUpperCase()}-CB`,
        title: `Callback ${log.customerName} (${log.customerPhone})`,
        description: log.notes || 'Requested callback during previous call.',
        type: 'customer_call',
        assignedEmployeeId: actor.id,
        assignedEmployeeName: actor.name,
        createdBy: 'ai_supervisor',
        priority: 'high',
        deadlineAt: log.callbackAt || new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
        status: 'pending',
        relatedRef: log.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    logAudit(actor.email, actor.role, 'call_logged', log.id, `${log.direction} call to ${customerPhone} (${outcome}, ${log.durationSeconds}s).`);
    return res.status(201).json({ success: true, call: log });
  });

  deps.app.post('/api/webhooks/pbx', (req, res) => {
    const secret = String(process.env.PBX_WEBHOOK_SECRET || '').trim();
    if (!secret) {
      return res.status(503).json({ success: false, error: 'PBX_WEBHOOK_SECRET not configured.' });
    }
    const provided = String(req.headers['x-pbx-secret'] || req.headers['x-webhook-token'] || '').trim();
    const a = Buffer.from(secret);
    const b = Buffer.from(provided);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(401).json({ success: false, error: 'Invalid PBX webhook secret.' });
    }
    const callId = String(req.body?.callId || req.body?.sid || '').trim();
    const duration = Number(req.body?.durationSeconds || req.body?.duration || 0);
    const hit = store.callLogs.find((c) => c.externalCallId && c.externalCallId === callId);
    if (hit) {
      hit.durationSeconds = Math.max(0, Math.round(duration));
      saveStore(store);
    }
    return res.json({ success: true });
  });

  // ========================================================================
  // 10. CUSTOMER SATISFACTION & COMPLAINTS
  // ========================================================================
  deps.app.post('/api/satisfaction/submit', (req, res) => {
    const ip = deps.extractClientIp ? deps.extractClientIp(req) : req.ip || 'unknown';
    if (!checkRateLimit(`satisfaction:${ip}`, 15, 10 * 60 * 1000)) {
      return res.status(429).json({ success: false, error: 'Too many feedback submissions. Please wait.' });
    }
    const b = req.body || {};
    const rawRating = Number(b.rating);
    const rating = Number.isFinite(rawRating) ? Math.round(rawRating) : 0;
    const customerPhone = normalizePhone(String(b.customerPhone || ''));
    if (rating < 1 || rating > 5 || customerPhone.length < 10) {
      return res.status(400).json({ success: false, error: 'Rating (1-5) and valid phone number are required.' });
    }
    const isComplaint = Boolean(b.isComplaint) || rating <= 3;
    const now = new Date().toISOString();
    const fb: SatisfactionFeedbackRecord = {
      id: `SAT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`,
      orderId: String(b.orderId || '').slice(0, 60) || undefined,
      conversationId: String(b.conversationId || '').slice(0, 80) || undefined,
      customerName: String(b.customerName || 'Customer').trim().slice(0, 100),
      customerPhone,
      rating,
      isComplaint,
      comment: String(b.comment || '').trim().slice(0, 1000),
      status: isComplaint ? 'open' : 'resolved',
      createdAt: now,
      updatedAt: now,
    };

    if (isComplaint) {
      const onDuty = getOnDutyEmployees();
      if (onDuty.length > 0) {
        const assignee = onDuty[0];
        const taskId = `TSK-${Date.now().toString(36).toUpperCase()}-CMP`;
        store.tasks.unshift({
          id: taskId,
          title: `Resolve Complaint: ${fb.customerName} (${rating}/5)`,
          description: fb.comment || 'Customer submitted low satisfaction rating.',
          type: 'complaint',
          assignedEmployeeId: assignee.id,
          assignedEmployeeName: assignee.name,
          createdBy: 'ai_supervisor',
          priority: rating <= 2 ? 'urgent' : 'high',
          deadlineAt: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
          status: 'pending',
          relatedRef: fb.id,
          createdAt: now,
          updatedAt: now,
        });
        fb.linkedTaskId = taskId;
        fb.status = 'follow_up_created';
        addNotification(assignee.id, 'urgent', `Complaint Follow-Up Assigned`, `${fb.customerName} rated ${rating}/5. Please follow up immediately.`);
      }
      addNotification('owner', 'urgent', `Customer Complaint (${rating}/5)`, `${fb.customerName}: ${fb.comment || 'Low rating received.'}`);
    }
    store.satisfaction.unshift(fb);
    saveStore(store);
    return res.status(201).json({ success: true, feedback: fb });
  });

  deps.app.get('/api/business/satisfaction', (req, res) => {
    if (!requireActor(req, res, 'satisfaction')) return;
    return res.json({ success: true, records: store.satisfaction.slice(0, 200) });
  });

  deps.app.put('/api/business/satisfaction/:id', (req, res) => {
    const actor = requireActor(req, res, 'satisfaction');
    if (!actor) return;
    const fb = store.satisfaction.find((s) => s.id === req.params.id);
    if (!fb) return res.status(404).json({ success: false, error: 'Feedback record not found.' });
    if (['open', 'follow_up_created', 'escalated', 'resolved'].includes(req.body?.status)) fb.status = req.body.status;
    if (typeof req.body?.resolutionNote === 'string') fb.resolutionNote = req.body.resolutionNote.slice(0, 500);
    fb.updatedAt = new Date().toISOString();
    logAudit(actor.email, actor.role, 'satisfaction_updated', fb.id, `Status -> ${fb.status}`);
    return res.json({ success: true, feedback: fb });
  });

  // ========================================================================
  // 11. EXISTING AI AGENT AS SUPERVISOR + REAL OWNER DASHBOARD (19 KPIs)
  // ========================================================================
  deps.app.post('/api/business/supervisor/run', async (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const period: SupervisorReportRecord['period'] = ['daily', 'weekly', 'monthly', 'audit'].includes(req.body?.period) ? req.body.period : 'daily';
    const today = dhakaDateStr();
    const { day } = dhakaDayAndMinutes();
    const nowMs = Date.now();

    // 1. Check real attendance — never fabricate
    const absentEmployees: string[] = [];
    for (const emp of store.employees.filter((e) => e.active)) {
      const shift = store.shifts.find((s) => s.id === emp.shiftId);
      const isHoliday = shift ? shift.weeklyHolidays.includes(day) : false;
      if (isHoliday) continue;
      const att = store.attendance.find((a) => a.employeeId === emp.id && a.date === today);
      if (!att || att.status === 'Absent') {
        absentEmployees.push(emp.name);
      }
    }

    // 2. Check neglected conversations (>15 min unanswered) & assign unassigned to on-duty staff
    const onDuty = getOnDutyEmployees();
    let assignedConversations = 0;
    const neglected = store.conversations.filter((c) => {
      if (c.status === 'resolved') return false;
      const lastCust = c.lastCustomerMessageAt ? new Date(c.lastCustomerMessageAt).getTime() : 0;
      const lastStaff = c.lastStaffReplyAt ? new Date(c.lastStaffReplyAt).getTime() : 0;
      return lastCust > lastStaff && nowMs - lastCust > 15 * 60 * 1000;
    });
    if (onDuty.length > 0) {
      for (const c of store.conversations.filter((x) => x.status !== 'resolved' && !x.assignedEmployeeId)) {
        const target = onDuty[assignedConversations % onDuty.length];
        c.assignedEmployeeId = target.id;
        c.assignedEmployeeName = target.name;
        assignedConversations += 1;
        addNotification(target.id, 'info', `AI Supervisor Assigned Chat`, `Please follow up with ${c.customerName} (${c.channel.toUpperCase()}).`);
      }
    }

    // 3. Check overdue tasks & send real reminders
    const overdue = store.tasks.filter((t) => ['pending', 'in_progress', 'needs_more_info'].includes(t.status) && new Date(t.deadlineAt).getTime() < nowMs);
    let createdReminders = 0;
    for (const t of overdue) {
      addNotification(t.assignedEmployeeId, 'urgent', `Overdue Task Reminder: ${t.title}`, `Please submit completion evidence for ${t.id}.`);
      createdReminders += 1;
    }

    const orders = deps.getOrders();
    const prs = deps.getPaymentRequests();
    const pendingOrders = orders.filter((o: any) => ['pending', 'pending_payment'].includes(String(o.status || '').toLowerCase())).length;
    const pendingPayments = prs.filter((p: any) => ['pending', 'under_review'].includes(String(p.status || '').toLowerCase())).length;
    const openComplaints = store.satisfaction.filter((s) => s.isComplaint && s.status !== 'resolved').length;

    let summary = `${period.toUpperCase()} Audit: ${absentEmployees.length} absent employee(s), ${neglected.length} neglected chat(s), ${overdue.length} overdue task(s), ${pendingOrders} pending order(s), ${pendingPayments} pending payment(s), ${openComplaints} open complaint(s). Auto-assigned ${assignedConversations} unassigned conversation(s).`;

    const aiReport = await callFreeModelClaudeCompletion({
      systemPrompt: 'You are the DSLink AI Supervisor writing a brief factual owner briefing (3-4 sentences max) strictly from the provided real numbers. Never invent metrics or employees. Suggest immediate owner priorities.',
      userMessage: summary + (absentEmployees.length ? `\nAbsent: ${absentEmployees.join(', ')}` : ''),
      timeoutMs: 9000,
    });
    if (aiReport.ok && aiReport.reply) summary = aiReport.reply.slice(0, 1000);

    const report: SupervisorReportRecord = {
      id: `SUP-${Date.now().toString(36).toUpperCase()}`,
      period,
      generatedAt: new Date().toISOString(),
      generatedBy: 'DSLink Existing Free AI Supervisor',
      summary,
      absentEmployees,
      neglectedConversations: neglected.length,
      overdueTasks: overdue.length,
      pendingOrders,
      pendingPayments,
      openComplaints,
      assignedConversations,
      createdReminders,
    };
    store.supervisorReports.unshift(report);
    if (store.supervisorReports.length > 60) store.supervisorReports.length = 60;
    if (absentEmployees.length > 0 || neglected.length > 0 || overdue.length > 0 || openComplaints > 0) {
      addNotification('owner', 'warning', `AI Supervisor ${period.toUpperCase()} Report`, summary);
    }
    logAudit('ai_supervisor', 'ai_supervisor', 'supervisor_audit_run', report.id, `Absent=${absentEmployees.length}, Neglected=${neglected.length}, Overdue=${overdue.length}`);
    return res.json({ success: true, report });
  });

  deps.app.get('/api/business/owner-dashboard', (req, res) => {
    if (!requireOwner(req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    const orders = deps.getOrders();
    const prs = deps.getPaymentRequests();
    const today = dhakaDateStr();
    const nowMs = Date.now();

    const paidPrs = prs.filter((p: any) => p.status === 'paid' || p.status === 'verified');
    const pendingPrs = prs.filter((p: any) => p.status === 'pending' || p.status === 'under_review');
    const totalSalesBdt = paidPrs.reduce((s: number, p: any) => s + (Number(p.verifiedAmount ?? p.verifiedAmountBdt ?? p.requestedAmount ?? p.requestedAmountBdt ?? 0) || 0), 0);

    const todayOrders = orders.filter((o: any) => String(o.createdAt || '').slice(0, 10) === today).length;
    const pendingOrders = orders.filter((o: any) => ['pending', 'pending_payment'].includes(String(o.status || '').toLowerCase())).length;
    const confirmedOrders = orders.filter((o: any) => ['confirmed', 'processing', 'packed', 'shipped'].includes(String(o.status || '').toLowerCase())).length;
    const deliveredOrders = orders.filter((o: any) => ['delivered', 'completed'].includes(String(o.status || o.fulfillmentStatus || '').toLowerCase())).length;

    const rawCatalog = deps.getCatalogProducts();
    const catalog = Array.isArray(rawCatalog) ? rawCatalog : Object.values(rawCatalog || {});
    const availableStock = catalog.reduce((s: number, p: any) => s + (Number(p?.stockQuantity ?? p?.stock ?? 0) || 0), 0);

    const activeEmployees = store.employees.filter((e) => e.active);
    const onDutyIds = new Set(
      store.attendance
        .filter((a) => a.date === today && ['Present', 'Late', 'Working', 'On Break'].includes(a.status))
        .map((a) => a.employeeId)
    );
    const employeesOnDuty = activeEmployees.filter((e) => onDutyIds.has(e.id)).length;
    const absentEmployees = activeEmployees.filter((e) => !onDutyIds.has(e.id)).length;

    const pendingTasks = store.tasks.filter((t) => ['pending', 'in_progress', 'needs_more_info', 'evidence_submitted'].includes(t.status)).length;
    const completedTasks = store.tasks.filter((t) => ['completed', 'approved'].includes(t.status)).length;
    const overdueTasks = store.tasks.filter((t) => ['pending', 'in_progress', 'needs_more_info'].includes(t.status) && new Date(t.deadlineAt).getTime() < nowMs).length;

    const waConversations = store.conversations.filter((c) => c.channel === 'whatsapp').length;
    const fbConversations = store.conversations.filter((c) => c.channel === 'facebook').length;
    const webConversations = store.conversations.filter((c) => c.channel === 'website').length;
    const uniquePhones = new Set([
      ...orders.map((o: any) => normalizePhone(String(o.customerPhone || ''))),
      ...store.conversations.map((c) => c.customerPhone),
    ].filter(Boolean));

    const openComplaints = store.satisfaction.filter((s) => s.isComplaint && s.status !== 'resolved').length;
    const newLeads = store.conversations.filter((c) => c.status === 'open').length;

    const employeePerformance = activeEmployees.map((e) => {
      const empAtt = store.attendance.find((a) => a.employeeId === e.id && a.date === today);
      const empChats = store.conversations.filter((c) => c.assignedEmployeeId === e.id);
      const respSamples = empChats.map((c) => c.firstResponseSeconds).filter((n): n is number => typeof n === 'number');
      const avgResponseSec = respSamples.length > 0 ? Math.round(respSamples.reduce((a, b) => a + b, 0) / respSamples.length) : null;
      return {
        id: e.id,
        seatNumber: e.seatNumber,
        name: e.name,
        todayStatus: empAtt?.status || 'Absent',
        assignedChats: empChats.length,
        avgResponseSec,
        tasksDone: store.tasks.filter((t) => t.assignedEmployeeId === e.id && t.status === 'approved').length,
        tasksPending: store.tasks.filter((t) => t.assignedEmployeeId === e.id && !['approved', 'completed'].includes(t.status)).length,
        callsLogged: store.callLogs.filter((c) => c.employeeId === e.id).length,
        ordersCreated: orders.filter((o: any) => o.createdByEmployeeId === e.id).length,
      };
    });

    return res.json({
      success: true,
      kpis: {
        totalSalesBdt,
        newOrders: todayOrders,
        pendingOrders,
        confirmedOrders,
        deliveredOrders,
        pendingPayments: pendingPrs.length,
        verifiedPayments: paidPrs.length,
        availableStock,
        newLeads,
        activeCustomers: uniquePhones.size,
        waConversations,
        fbConversations,
        webConversations,
        employeesOnDuty,
        absentEmployees,
        totalEmployees: activeEmployees.length,
        pendingTasks,
        completedTasks,
        overdueTasks,
        customerComplaints: openComplaints,
      },
      employeePerformance,
      recentReports: store.supervisorReports.slice(0, 10),
      notifications: store.notifications.filter((n) => n.target === 'owner').slice(0, 20),
      auditLogs: store.auditLogs.slice(0, 40),
    });
  });

  // ========================================================================
  // 12. NOTIFICATIONS, BACKUP & AUDIT LOGS
  // ========================================================================
  deps.app.get('/api/business/notifications', (req, res) => {
    const actor = requireActor(req, res);
    if (!actor) return;
    const list = store.notifications.filter((n) => n.target === (actor.role === 'owner' ? 'owner' : actor.id));
    return res.json({ success: true, notifications: list.slice(0, 50) });
  });

  deps.app.post('/api/business/notifications/read-all', (req, res) => {
    const actor = requireActor(req, res);
    if (!actor) return;
    const target = actor.role === 'owner' ? 'owner' : actor.id;
    for (const n of store.notifications) {
      if (n.target === target) n.read = true;
    }
    saveStore(store);
    return res.json({ success: true });
  });

  deps.app.get('/api/business/audit-logs', (req, res) => {
    if (!requireOwner(req, res)) return;
    return res.json({ success: true, auditLogs: store.auditLogs.slice(0, 200) });
  });

  deps.app.get('/api/business/backup', (req, res) => {
    const owner = requireOwner(req, res);
    if (!owner) return;
    const safeEmployees = store.employees.map((e) => sanitizeEmployee(e));
    const payload = {
      exportedAt: new Date().toISOString(),
      exportedBy: owner,
      businessAutomation: { ...store, employees: safeEmployees },
      ordersCount: deps.getOrders().length,
      paymentRequestsCount: deps.getPaymentRequests().length,
    };
    logAudit(owner, 'owner', 'business_backup_exported', 'backup', 'Exported business automation backup (password hashes excluded).');
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="dslink-business-backup-${dhakaDateStr()}.json"`);
    return res.send(JSON.stringify(payload, null, 2));
  });
}
