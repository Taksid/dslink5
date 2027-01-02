import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { DSLinkPayCurrency, DSLinkPayEmailJob } from '../../lib/dslinkPayConfig';

export type PayAdminModuleId =
  | 'dashboard'
  | 'payments'
  | 'pending'
  | 'merchants'
  | 'agents'
  | 'customers'
  | 'transactions'
  | 'deposits'
  | 'withdrawals'
  | 'gateway-settings'
  | 'api-management'
  | 'commissions'
  | 'reports'
  | 'notifications'
  | 'admins'
  | 'activity-logs'
  | 'system-settings';

export interface PayAdminModuleMeta {
  id: PayAdminModuleId;
  label: string;
  shortLabel: string;
  group: 'Overview' | 'Payments' | 'Entities' | 'Ledger' | 'Platform';
  description: string;
}

export const PAY_ADMIN_MODULES: PayAdminModuleMeta[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', group: 'Overview', description: 'Live transaction volume, revenue, pending queue, and today statistics.' },
  { id: 'payments', label: 'Payment Management', shortLabel: 'Payments', group: 'Payments', description: 'Search, filter, create payment links, issue invoices, and manage order payments.' },
  { id: 'pending', label: 'Pending Payments', shortLabel: 'Pending Queue', group: 'Payments', description: 'Manual verification queue requiring funds-received confirmation before approval.' },
  { id: 'transactions', label: 'Transaction Management', shortLabel: 'Transactions', group: 'Payments', description: 'Complete transaction ledger across all providers, references, and statuses.' },
  { id: 'merchants', label: 'Merchant Management', shortLabel: 'Merchants', group: 'Entities', description: 'Onboard, approve, suspend, verify KYC, and configure settlement fees.' },
  { id: 'agents', label: 'Agent Management', shortLabel: 'Agents', group: 'Entities', description: 'Manage bKash, Nagad, Rocket, Upay, and bank collection agent accounts.' },
  { id: 'customers', label: 'Customer Management', shortLabel: 'Customers', group: 'Entities', description: 'Aggregated customer profiles, payment totals, and full transaction histories.' },
  { id: 'deposits', label: 'Deposit Management', shortLabel: 'Deposits', group: 'Ledger', description: 'Record, verify, approve, or reject inbound merchant and settlement deposits.' },
  { id: 'withdrawals', label: 'Withdrawal Management', shortLabel: 'Withdrawals', group: 'Ledger', description: 'Process outbound payout requests and record confirmed disbursement references.' },
  { id: 'commissions', label: 'Commission Management', shortLabel: 'Commissions', group: 'Ledger', description: 'Live platform revenue, merchant fee schedules, and agent commission estimates.' },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', group: 'Ledger', description: 'Daily, weekly, monthly, and custom-date summaries with safe CSV export.' },
  { id: 'gateway-settings', label: 'Payment Gateway Settings', shortLabel: 'Gateways', group: 'Platform', description: 'Enable providers, display numbers, customer instructions, and fee percentages.' },
  { id: 'api-management', label: 'API Management', shortLabel: 'API & Webhooks', group: 'Platform', description: 'Merchant API key status, webhook URLs, and integration audit logs.' },
  { id: 'notifications', label: 'Notification Management', shortLabel: 'Notifications', group: 'Platform', description: 'Outbound email jobs, in-dashboard alerts, and manual dispatch tools.' },
  { id: 'admins', label: 'Admin Management', shortLabel: 'Admins & Roles', group: 'Platform', description: 'Authorized administrator accounts, roles, and operational permissions.' },
  { id: 'activity-logs', label: 'Activity Logs', shortLabel: 'Activity Logs', group: 'Platform', description: 'Chronological audit trail of administrative reviews, edits, and exports.' },
  { id: 'system-settings', label: 'System Settings', shortLabel: 'System Settings', group: 'Platform', description: 'Branding, timezone, currency defaults, security rules, and test-data cleanup.' },
];

export interface PayOpsReviewEntry {
  at: string;
  action: string;
  actor: string;
  reference?: string;
  expectedAmount?: number;
  verifiedAmount?: number;
  note?: string;
}

export interface PayOpsTransaction {
  id: string;
  orderId: string;
  requestRef: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address: string;
  purpose: string;
  category: string;
  provider: string;
  methodCode: string;
  reference: string;
  currency: string;
  expectedAmount: number;
  receivedAmount: number;
  status: string;
  note?: string;
  rejectionReason?: string;
  proofId?: string;
  subscriptionBillingPeriod?: string;
  isManualPaymentLink: boolean;
  hasLinkedOrder: boolean;
  reviewHistory: PayOpsReviewEntry[];
  createdAt: string;
  submittedAt?: string;
  verifiedAt?: string;
}

export interface PayOpsCustomer {
  key: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  totalOrders: number;
  totalTransactions: number;
  totalPaidBdt: number;
  pendingAmountBdt: number;
  lastActivityAt: string;
  status: 'active' | 'pending';
  transactions: Array<{
    id: string;
    invoiceNumber: string;
    amount: number;
    currency: string;
    status: string;
    provider: string;
    reference: string;
    createdAt: string;
  }>;
}

export interface PayOpsMerchant {
  id: string;
  businessName: string;
  ownerName: string;
  email: string;
  phone: string;
  status: 'pending' | 'approved' | 'suspended';
  kycVerified: boolean;
  feePercent: number;
  settlementMethod: string;
  settlementAccount: string;
  webhookUrl: string;
  webhookEnabled: boolean;
  apiKeyPrefix?: string;
  apiKeyCreatedAt?: string;
  apiKeyActive?: boolean;
  hasApiKey: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PayOpsAgent {
  id: string;
  agentName: string;
  provider: 'bKash' | 'Nagad' | 'Rocket' | 'Upay' | 'Bank';
  walletNumber: string;
  accountType: 'Agent' | 'Merchant' | 'Personal';
  dailyLimitBdt: number;
  commissionPercent: number;
  status: 'active' | 'paused' | 'suspended';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayOpsDeposit {
  id: string;
  merchantOrCustomer: string;
  contact: string;
  provider: string;
  reference: string;
  amountBdt: number;
  status: 'pending' | 'approved' | 'rejected';
  fundsConfirmed?: boolean;
  note: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayOpsWithdrawal {
  id: string;
  beneficiaryName: string;
  beneficiaryType: 'merchant' | 'agent' | 'partner';
  provider: string;
  accountNumber: string;
  amountBdt: number;
  feeBdt: number;
  netAmountBdt: number;
  status: 'pending' | 'processing' | 'paid' | 'rejected';
  payoutReference?: string;
  note: string;
  processedBy?: string;
  processedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayOpsProviderSetting {
  id: string;
  name: string;
  enabled: boolean;
  displayLabel: string;
  accountNumberDisplay: string;
  feePercent: number;
  instructions: string;
  supportsAutoVerify: boolean;
  envSecretName?: string;
  envConfigured: boolean;
}

export interface PayOpsApiLog {
  id: string;
  at: string;
  merchantId?: string;
  event: string;
  method: string;
  endpoint: string;
  statusCode: number;
  actor: string;
  detail: string;
}

export interface PayOpsNotification {
  id: string;
  title: string;
  message: string;
  channel: 'dashboard' | 'email' | 'sms';
  severity: 'info' | 'success' | 'warning' | 'error';
  recipient?: string;
  read: boolean;
  createdAt: string;
}

export interface PayOpsAdminAccount {
  email: string;
  displayName: string;
  role: 'superadmin' | 'finance' | 'operations' | 'support';
  permissions: string[];
  active: boolean;
  isPrimaryOwner: boolean;
  addedAt: string;
}

export interface PayOpsActivityLog {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  ip?: string;
}

export interface PayOpsSystemSettings {
  brandName: string;
  supportEmail: string;
  supportPhone: string;
  defaultCurrency: string;
  timezone: string;
  platformFeePercent: number;
  agentCommissionPercent: number;
  requireFundsConfirmation: boolean;
  allowResubmitAfterReject: boolean;
  autoExpireHours: number;
}

export interface PayOpsStats {
  totalTransactions: number;
  totalOrders: number;
  totalRevenueBdt: number;
  pendingCount: number;
  pendingAmountBdt: number;
  successfulCount: number;
  failedCount: number;
  todayTransactions: number;
  todayRevenueBdt: number;
  activeMerchants: number;
  activeAgents: number;
  pendingDeposits: number;
  pendingWithdrawals: number;
  platformRevenueBdt: number;
  agentCommissionBdt: number;
  unreadNotifications: number;
}

export interface PayOpsOverviewResponse {
  success: boolean;
  stats: PayOpsStats;
  transactions: PayOpsTransaction[];
  customers: PayOpsCustomer[];
  merchants: PayOpsMerchant[];
  agents: PayOpsAgent[];
  deposits: PayOpsDeposit[];
  withdrawals: PayOpsWithdrawal[];
  providers: PayOpsProviderSetting[];
  apiLogs: PayOpsApiLog[];
  notifications: PayOpsNotification[];
  emailJobs: DSLinkPayEmailJob[];
  adminAccounts: PayOpsAdminAccount[];
  activityLogs: PayOpsActivityLog[];
  systemSettings: PayOpsSystemSettings;
}

export interface ToastItem {
  id: string;
  kind: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export function formatMoney(amount: number, currency: string = 'BDT'): string {
  const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const code = String(currency || 'BDT').toUpperCase();
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: code === 'BDT' ? 0 : 2,
    maximumFractionDigits: 2,
  });
  if (code === 'BDT') return `৳${formatted}`;
  if (code === 'USD') return `$${formatted}`;
  if (code === 'GBP') return `£${formatted}`;
  if (code === 'EUR') return `€${formatted}`;
  return `${code} ${formatted}`;
}

export function formatDateTimeDhaka(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function getStatusLabelAndClass(status: string): { label: string; textClass: string; dotClass: string } {
  const s = String(status || '').toLowerCase();
  if (s === 'paid' || s === 'verified' || s === 'approved' || s === 'active' || s === 'delivered' || s === 'completed' || s === 'sent') {
    return {
      label: s === 'paid' ? 'Paid' : s === 'verified' ? 'Verified' : s === 'approved' ? 'Approved' : s === 'active' ? 'Active' : s === 'delivered' ? 'Delivered' : s === 'sent' ? 'Sent' : 'Completed',
      textClass: 'text-emerald-700 dark:text-emerald-400',
      dotClass: 'bg-emerald-500',
    };
  }
  if (s === 'under_review' || s === 'pending' || s === 'processing' || s === 'paused' || s === 'retrying') {
    return {
      label: s === 'under_review' ? 'Under Review' : s === 'processing' ? 'Processing' : s === 'paused' ? 'Paused' : s === 'retrying' ? 'Retrying' : 'Pending',
      textClass: 'text-amber-700 dark:text-amber-400',
      dotClass: 'bg-amber-500',
    };
  }
  if (s === 'rejected' || s === 'cancelled' || s === 'expired' || s === 'failed' || s === 'suspended') {
    return {
      label: s === 'rejected' ? 'Rejected' : s === 'cancelled' ? 'Cancelled' : s === 'expired' ? 'Expired' : s === 'suspended' ? 'Suspended' : 'Failed',
      textClass: 'text-rose-700 dark:text-rose-400',
      dotClass: 'bg-rose-500',
    };
  }
  return {
    label: status || 'Unknown',
    textClass: 'text-slate-600 dark:text-slate-400',
    dotClass: 'bg-slate-400',
  };
}

export function normalizeProviderLogoKey(provider: string): string | null {
  const p = String(provider || '').toLowerCase();
  if (p.includes('bkash')) return 'bkash';
  if (p.includes('nagad')) return 'nagad';
  if (p.includes('rocket')) return 'rocket';
  if (p.includes('upay')) return 'upay';
  if (p.includes('bangla qr') || p.includes('bangla_qr') || p.includes('qr')) return 'bangla_qr';
  if (p.includes('npsb') || p.includes('bank')) return 'npsb';
  if (p.includes('stripe') || p.includes('card')) return 'card';
  return null;
}

export const StatusInline: React.FC<{ status: string }> = ({ status }) => {
  const meta = getStatusLabelAndClass(status);
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.textClass}`}>
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
};

export const ConfirmActionModal: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: 'danger' | 'primary' | 'success';
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'danger',
  busy = false,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;
  const btnCls =
    tone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white'
      : tone === 'success'
      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
      : 'bg-sky-600 hover:bg-sky-700 text-white';

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1320] p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              tone === 'danger'
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                : tone === 'success'
                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                : 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap disabled:opacity-50 ${btnCls}`}
          >
            {busy ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ToastStack: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[140] flex max-w-sm flex-col gap-2">
      {toasts.map((t) => {
        const Icon =
          t.kind === 'success'
            ? CheckCircle2
            : t.kind === 'error'
            ? XCircle
            : t.kind === 'warning'
            ? AlertTriangle
            : Info;
        const borderCls =
          t.kind === 'success'
            ? 'border-emerald-200 dark:border-emerald-800/80'
            : t.kind === 'error'
            ? 'border-rose-200 dark:border-rose-800/80'
            : t.kind === 'warning'
            ? 'border-amber-200 dark:border-amber-800/80'
            : 'border-slate-200 dark:border-slate-700';
        const iconCls =
          t.kind === 'success'
            ? 'text-emerald-600 dark:text-emerald-400'
            : t.kind === 'error'
            ? 'text-rose-600 dark:text-rose-400'
            : t.kind === 'warning'
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-sky-600 dark:text-sky-400';
        return (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 rounded-lg border ${borderCls} bg-white dark:bg-[#0f1623] px-3.5 py-2.5 shadow-lg`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconCls}`} />
            <p className="min-w-0 flex-1 text-xs leading-snug text-slate-800 dark:text-slate-100">{t.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const EmptyStateBlock: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a] px-6 py-12 text-center">
    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400">
      {icon}
    </div>
    <h4 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">{title}</h4>
    <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
    {action ? <div className="mt-4">{action}</div> : null}
  </div>
);

export type { DSLinkPayCurrency };
