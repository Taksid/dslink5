import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  Link2,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { DSLinkLogo } from './DSLinkLogo';

export type ManualPaymentCategory = 'Top-up' | 'Sales' | 'Paid Support';

export interface ManualPaymentLinkRecord {
  id: string;
  token: string;
  invoiceNumber: string;
  requestRef: string;
  paymentCategory: ManualPaymentCategory;
  customerName: string;
  customerEmail: string;
  kitNumber: string;
  address: string;
  whatsappNumber: string;
  paymentPurpose: string;
  amountBdt: number;
  currency: string;
  status: string;
  paymentUrl: string;
  payPath: string;
  whatsappMessage: string;
  submittedMethod: string;
  submittedTrxId: string;
  selectedInstitutionName: string;
  verifiedAt: string;
  verifiedBy: string;
  cancellationReason: string;
  createdAt: string;
  updatedAt: string;
}

interface ManualPayAdminPortalProps {
  onNavigate?: (path: string) => void;
}

const CATEGORIES: ManualPaymentCategory[] = ['Top-up', 'Sales', 'Paid Support'];

const formatBdt = (amount: number) => `৳${Math.round(Number(amount) || 0).toLocaleString('en-US')}`;

const statusBadgeMeta = (status: string) => {
  switch (status) {
    case 'paid':
      return {
        label: 'Paid / পরিশোধিত',
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'under_review':
      return {
        label: 'Under Review / যাচাই চলছে',
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'cancelled':
    case 'revoked':
      return {
        label: 'Cancelled / বাতিল',
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'expired':
      return {
        label: 'Expired / মেয়াদ শেষ',
        cls: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    default:
      return {
        label: 'Unpaid / অপেক্ষমাণ',
        cls: 'bg-sky-50 text-sky-700 border-sky-200',
      };
  }
};

export function ManualPayAdminPortal({ onNavigate }: ManualPayAdminPortalProps) {
  // Keep any Bearer token strictly in React memory; server also maintains an HttpOnly session cookie
  const [authToken, setAuthToken] = useState<string>('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [configuredViaEnv, setConfiguredViaEnv] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Links list, search/filters & form toggle
  const [links, setLinks] = useState<ManualPaymentLinkRecord[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'under_review' | 'paid' | 'cancelled' | 'expired'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ManualPaymentCategory>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'amount_desc' | 'amount_asc'>('newest');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [lastCreatedLink, setLastCreatedLink] = useState<ManualPaymentLinkRecord | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [portalNotice, setPortalNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  // Create form fields
  const [paymentCategory, setPaymentCategory] = useState<ManualPaymentCategory | ''>('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [kitNumber, setKitNumber] = useState('');
  const [address, setAddress] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [paymentPurpose, setPaymentPurpose] = useState('');
  const [amountBdt, setAmountBdt] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const creatingRef = useRef(false);
  const formIdempotencyRef = useRef<string>('');

  const buildAuthHeaders = (tokenOverride?: string, includeJson = false): Record<string, string> => {
    const activeToken = tokenOverride !== undefined ? tokenOverride : authToken;
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (includeJson) headers['Content-Type'] = 'application/json';
    if (activeToken) headers.Authorization = `Bearer ${activeToken}`;
    return headers;
  };

  const resetIdempotencyKey = () => {
    formIdempotencyRef.current = `mp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  };

  useEffect(() => {
    resetIdempotencyKey();
  }, []);

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const res = await fetch('/api/pay-admin/auth/status', {
          cache: 'no-store',
          credentials: 'same-origin',
        });
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        setSetupRequired(Boolean(data?.setupRequired));
        setConfiguredViaEnv(Boolean(data?.configuredViaEnv));
        if (data?.authenticated) {
          setIsAuthenticated(true);
        }
      } catch {
        // ignore transient errors
      } finally {
        if (active) setAuthChecking(false);
      }
    };
    checkStatus();
    return () => {
      active = false;
    };
  }, []);

  const fetchLinks = async (tokenOverride?: string) => {
    setLoadingLinks(true);
    try {
      const res = await fetch('/api/pay-admin/links', {
        headers: buildAuthHeaders(tokenOverride),
        credentials: 'same-origin',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setAuthToken('');
        setIsAuthenticated(false);
        setAuthError('আপনার সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।');
        return;
      }
      if (res.ok && Array.isArray(data?.links)) {
        setLinks(data.links);
      }
    } catch {
      setPortalNotice({ tone: 'err', text: 'লিংক তালিকা লোড করা যায়নি। আবার চেষ্টা করুন।' });
    } finally {
      setLoadingLinks(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated || authToken) {
      fetchLinks(authToken);
    }
  }, [isAuthenticated, authToken]);

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      setPortalNotice({ tone: 'err', text: 'ক্লিপবোর্ডে কপি করা যায়নি।' });
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitting) return;
    setAuthError(null);

    if (!password.trim()) {
      setAuthError('অ্যাডমিন পাসওয়ার্ড লিখুন।');
      return;
    }

    if (setupRequired) {
      if (password.trim().length < 8) {
        setAuthError('কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন।');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('দুটি পাসওয়ার্ড মেলেনি।');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = setupRequired ? '/api/pay-admin/auth/setup' : '/api/pay-admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || (!data?.token && !data?.authenticated)) {
        if (data?.setupRequired) {
          setSetupRequired(true);
        }
        setAuthError(data?.error || 'লগইন সফল হয়নি। সঠিক পাসওয়ার্ড দিন।');
        return;
      }
      if (data?.token) setAuthToken(String(data.token));
      setIsAuthenticated(true);
      setSetupRequired(false);
      setPassword('');
      setConfirmPassword('');
    } catch {
      setAuthError('সার্ভারের সাথে সংযোগ করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const validateCreateForm = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (!paymentCategory || !CATEGORIES.includes(paymentCategory)) {
      errors.paymentCategory = 'পেমেন্টের ধরন নির্বাচন করুন (Top-up / Sales / Paid Support)।';
    }
    if (!customerName.trim()) {
      errors.customerName = 'কাস্টমারের নাম লিখুন।';
    }
    const cleanEmail = customerEmail.trim();
    if (!cleanEmail) {
      errors.customerEmail = 'ইমেইল লিখুন।';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.customerEmail = 'সঠিক ইমেইল ঠিকানা লিখুন।';
    }
    if (!paymentPurpose.trim()) {
      errors.paymentPurpose = 'কিসের জন্য পেমেন্ট নেওয়া হচ্ছে তা লিখুন।';
    }
    const amt = Number(amountBdt);
    if (!amountBdt.trim() || !Number.isFinite(amt) || amt <= 0) {
      errors.amountBdt = 'শূন্যের বেশি সঠিক টাকার অঙ্ক (BDT) লিখুন।';
    }
    return errors;
  };

  const handleCreatePaymentLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingRef.current || creating || (!isAuthenticated && !authToken)) return;
    setCreateError(null);
    setPortalNotice(null);

    const clientErrors = validateCreateForm();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setFieldErrors({});
    creatingRef.current = true;
    setCreating(true);

    try {
      const res = await fetch('/api/pay-admin/links', {
        method: 'POST',
        headers: buildAuthHeaders(authToken, true),
        credentials: 'same-origin',
        body: JSON.stringify({
          paymentCategory,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          kitNumber: kitNumber.trim(),
          address: address.trim(),
          whatsappNumber: whatsappNumber.trim(),
          paymentPurpose: paymentPurpose.trim(),
          amountBdt: Math.round(Number(amountBdt)),
          idempotencyKey: formIdempotencyRef.current,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setAuthToken('');
        setIsAuthenticated(false);
        setAuthError('অ্যাডমিন সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।');
        return;
      }
      if (!res.ok || !data?.link) {
        if (data?.fieldErrors && typeof data.fieldErrors === 'object') {
          setFieldErrors(data.fieldErrors);
        }
        setCreateError(data?.error || 'পেমেন্ট লিংক তৈরি করা যায়নি।');
        return;
      }

      const created: ManualPaymentLinkRecord = data.link;
      setLastCreatedLink(created);
      setLinks((prev) => {
        const without = prev.filter((item) => item.id !== created.id);
        return [created, ...without];
      });
      setPortalNotice({
        tone: 'ok',
        text: `পেমেন্ট লিংক তৈরি হয়েছে (${created.invoiceNumber}) — এখন কপি বা PDF ডাউনলোড করে শেয়ার করুন।`,
      });

      // Reset form & rotate idempotency key for next distinct invoice
      setPaymentCategory('');
      setCustomerName('');
      setCustomerEmail('');
      setKitNumber('');
      setAddress('');
      setWhatsappNumber('');
      setPaymentPurpose('');
      setAmountBdt('');
      setShowCreateForm(false);
      resetIdempotencyKey();
    } catch {
      setCreateError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  };

  const handleDownloadInvoicePdf = async (link: ManualPaymentLinkRecord) => {
    if (!isAuthenticated && !authToken) return;
    setActionBusyId(`pdf:${link.id}`);
    setPortalNotice(null);
    try {
      const res = await fetch(`/api/pay-admin/links/${encodeURIComponent(link.id)}/invoice.pdf`, {
        headers: buildAuthHeaders(authToken),
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        setAuthToken('');
        setIsAuthenticated(false);
        setAuthError('অ্যাডমিন সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।');
        return;
      }
      if (!res.ok) {
        setPortalNotice({ tone: 'err', text: 'ইনভয়েস PDF ডাউনলোড করা যায়নি।' });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DSLink-Invoice-${link.invoiceNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      setPortalNotice({ tone: 'err', text: 'PDF ডাউনলোডের সময় সমস্যা হয়েছে।' });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCancelLink = async (link: ManualPaymentLinkRecord) => {
    if (!isAuthenticated && !authToken) return;
    setActionBusyId(`cancel:${link.id}`);
    setPortalNotice(null);
    try {
      const res = await fetch(`/api/pay-admin/links/${encodeURIComponent(link.id)}/cancel`, {
        method: 'POST',
        headers: buildAuthHeaders(authToken, true),
        credentials: 'same-origin',
        body: JSON.stringify({ reason: 'Cancelled by admin from /pay portal' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setAuthToken('');
        setIsAuthenticated(false);
        setAuthError('অ্যাডমিন সেশনের মেয়াদ শেষ হয়েছে। আবার লগইন করুন।');
        return;
      }
      if (!res.ok || !data?.link) {
        setPortalNotice({ tone: 'err', text: data?.error || 'লিংক বাতিল করা যায়নি।' });
        return;
      }
      setLinks((prev) => prev.map((item) => (item.id === link.id ? data.link : item)));
      if (lastCreatedLink?.id === link.id) setLastCreatedLink(data.link);
      setPortalNotice({ tone: 'ok', text: `${link.invoiceNumber} বাতিল করা হয়েছে।` });
    } catch {
      setPortalNotice({ tone: 'err', text: 'লিংক বাতিল করতে সমস্যা হয়েছে।' });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleMarkPaid = async (link: ManualPaymentLinkRecord) => {
    if (!isAuthenticated && !authToken) return;
    setActionBusyId(`paid:${link.id}`);
    setPortalNotice(null);
    try {
      const res = await fetch(`/api/pay-admin/links/${encodeURIComponent(link.id)}/mark-paid`, {
        method: 'POST',
        headers: buildAuthHeaders(authToken, true),
        credentials: 'same-origin',
        body: JSON.stringify({ note: 'Verified & marked Paid by DSLink Pay Admin' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setAuthToken('');
        setIsAuthenticated(false);
        setAuthError('অ্যাডমিন সেশনের মেয়াদ শেষ হয়েছে। আবার লগইন করুন।');
        return;
      }
      if (!res.ok || !data?.link) {
        setPortalNotice({ tone: 'err', text: data?.error || 'পেমেন্ট নিশ্চিত করা যায়নি।' });
        return;
      }
      setLinks((prev) => prev.map((item) => (item.id === link.id ? data.link : item)));
      if (lastCreatedLink?.id === link.id) setLastCreatedLink(data.link);
      setPortalNotice({
        tone: 'ok',
        text: `${link.invoiceNumber} Paid হিসেবে নিশ্চিত করা হয়েছে। এই লিংকে আর নতুন পেমেন্ট করা যাবে না।`,
      });
    } catch {
      setPortalNotice({ tone: 'err', text: 'স্ট্যাটাস আপডেট করা যায়নি।' });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleOpenCustomerLink = (payPath: string) => {
    if (onNavigate) {
      onNavigate(payPath);
    } else {
      window.location.assign(payPath);
    }
  };

  const normalizeStatusGroup = (rawStatus: string): 'pending' | 'under_review' | 'paid' | 'cancelled' | 'expired' => {
    if (rawStatus === 'paid') return 'paid';
    if (rawStatus === 'under_review') return 'under_review';
    if (rawStatus === 'cancelled' || rawStatus === 'revoked') return 'cancelled';
    if (rawStatus === 'expired') return 'expired';
    return 'pending';
  };

  const stats = useMemo(() => {
    const out = {
      totalCount: links.length,
      totalAmount: 0,
      paidCount: 0,
      paidAmount: 0,
      reviewCount: 0,
      reviewAmount: 0,
      unpaidCount: 0,
      unpaidAmount: 0,
      cancelledCount: 0,
      expiredCount: 0,
    };
    for (const item of links) {
      const amt = Number(item.amountBdt) || 0;
      const group = normalizeStatusGroup(item.status);
      out.totalAmount += amt;
      if (group === 'paid') {
        out.paidCount += 1;
        out.paidAmount += amt;
      } else if (group === 'under_review') {
        out.reviewCount += 1;
        out.reviewAmount += amt;
      } else if (group === 'pending') {
        out.unpaidCount += 1;
        out.unpaidAmount += amt;
      } else if (group === 'cancelled') {
        out.cancelledCount += 1;
      } else if (group === 'expired') {
        out.expiredCount += 1;
      }
    }
    return out;
  }, [links]);

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = links.filter((item) => {
      if (statusFilter !== 'all' && normalizeStatusGroup(item.status) !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && item.paymentCategory !== categoryFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          item.invoiceNumber,
          item.requestRef,
          item.customerName,
          item.customerEmail,
          item.whatsappNumber,
          item.kitNumber,
          item.paymentCategory,
          item.paymentPurpose,
          item.address,
          item.submittedTrxId,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'amount_desc') {
        return (Number(b.amountBdt) || 0) - (Number(a.amountBdt) || 0);
      }
      if (sortBy === 'amount_asc') {
        return (Number(a.amountBdt) || 0) - (Number(b.amountBdt) || 0);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [links, searchQuery, statusFilter, categoryFilter, sortBy]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    sortBy !== 'newest';

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setSortBy('newest');
  };

  const escapeCsvCell = (raw: unknown): string => {
    let val = String(raw ?? '');
    if (/^[=+\-@\t\r]/.test(val)) {
      val = `'${val}`;
    }
    return `"${val.replace(/"/g, '""')}"`;
  };

  const handleExportCsv = () => {
    if (filteredLinks.length === 0) return;
    const headers = [
      'Invoice Number',
      'Request Ref',
      'Status',
      'Category',
      'Customer Name',
      'Email',
      'WhatsApp',
      'KIT Number',
      'Address',
      'Currency',
      'Amount (BDT)',
      'Purpose',
      'Submitted Method',
      'Institution / Bank',
      'Submitted TrxID',
      'Verified At',
      'Verified By',
      'Cancellation Reason',
      'Created At',
      'Updated At',
      'Payment URL',
    ];
    let exportedTotalBdt = 0;
    const rows = filteredLinks.map((item) => {
      const amountRounded = Math.round(Number(item.amountBdt) || 0);
      exportedTotalBdt += amountRounded;
      return [
        item.invoiceNumber,
        item.requestRef,
        item.status,
        item.paymentCategory,
        item.customerName,
        item.customerEmail,
        item.whatsappNumber,
        item.kitNumber,
        item.address,
        item.currency || 'BDT',
        amountRounded,
        item.paymentPurpose,
        item.submittedMethod,
        item.selectedInstitutionName,
        item.submittedTrxId,
        item.verifiedAt,
        item.verifiedBy,
        item.cancellationReason,
        item.createdAt,
        item.updatedAt,
        item.paymentUrl,
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    const csv = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const statusSlug = statusFilter === 'all' ? 'all' : statusFilter;
    const categorySlug =
      categoryFilter === 'all'
        ? ''
        : `-${categoryFilter.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const fileName = `dslink-pay-invoices-${statusSlug}${categorySlug}-${new Date().toISOString().slice(0, 10)}.csv`;
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    setPortalNotice({
      tone: 'ok',
      text: `${filteredLinks.length}টি ইনভয়েস CSV ফাইলে এক্সপোর্ট হয়েছে (মোট ${formatBdt(exportedTotalBdt)})।`,
    });
  };

  // Loading initial auth config
  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex items-center gap-2.5 text-slate-600 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
          <span>DSLink Pay অ্যাডমিন লোড হচ্ছে...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated view: Admin Login (or first-run password setup if env unset)
  if (!isAuthenticated && !authToken) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 py-3">
          <div className="max-w-3xl mx-auto flex items-center justify-between">
            <a
              href="/"
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  onNavigate('/');
                }
              }}
              className="flex items-center gap-2 text-slate-900 font-bold text-base"
            >
              <DSLinkLogo
                variant="compact"
                label="DSLink Pay Admin"
                theme="light"
                size="sm"
              />
            </a>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
              <Lock className="w-3.5 h-3.5 text-sky-600" />
              Admin Only
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-sm p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5 text-center">
              <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-200 text-sky-700 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-slate-900">
                {setupRequired
                  ? 'DSLink Pay অ্যাডমিন পাসওয়ার্ড সেট করুন'
                  : 'DSLink Pay অ্যাডমিন লগইন'}
              </h1>
              <p className="text-xs text-slate-600 leading-relaxed">
                {setupRequired
                  ? 'প্রিভিউ মোডে শুরু করতে একটি শক্তিশালী অ্যাডমিন পাসওয়ার্ড সেট করুন। Vercel প্রোডাকশনে DSLINK_PAY_ADMIN_PASSWORD ভেরিয়েবল ব্যবহৃত হবে।'
                  : 'ম্যানুয়াল পেমেন্ট লিংক তৈরি ও ইনভয়েস পরিচালনার জন্য অ্যাডমিন পাসওয়ার্ড দিন।'}
              </p>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="pay-admin-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {setupRequired ? 'নতুন অ্যাডমিন পাসওয়ার্ড' : 'অ্যাডমিন পাসওয়ার্ড'}
                </label>
                <input
                  id="pay-admin-password"
                  type="password"
                  autoComplete={setupRequired ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder="পাসওয়ার্ড লিখুন"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
              </div>

              {setupRequired && (
                <div>
                  <label
                    htmlFor="pay-admin-password-confirm"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    পাসওয়ার্ড নিশ্চিত করুন
                  </label>
                  <input
                    id="pay-admin-password-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder="পুনরায় পাসওয়ার্ড লিখুন"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[44px] rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {authSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>যাচাই হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>{setupRequired ? 'পাসওয়ার্ড সেট করে প্রবেশ করুন' : 'লগইন করুন'}</span>
                  </>
                )}
              </button>
            </form>

            {configuredViaEnv && (
              <p className="text-[11px] text-center text-slate-500">
                সার্ভার এনভায়রনমেন্ট ভেরিয়েবল (DSLINK_PAY_ADMIN_PASSWORD) দ্বারা সুরক্ষিত।
              </p>
            )}
          </div>
        </main>
      </div>
    );
  }

  // Authenticated Admin Dashboard on /pay
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <a
              href="/"
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  onNavigate('/');
                }
              }}
              className="flex items-center"
            >
              <DSLinkLogo
                variant="compact"
                label="DSLink Pay"
                theme="light"
                size="sm"
              />
            </a>
            <div className="border-l border-slate-200 pl-3">
              <div className="text-sm font-bold text-slate-900">DSLink Manual Payment Links</div>
              <div className="text-[11px] text-slate-500">devsparksoft.com.bd/pay</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCreateForm((prev) => !prev);
                setCreateError(null);
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Payment Link</span>
            </button>
            <button
              type="button"
              onClick={() => fetchLinks(authToken)}
              disabled={loadingLinks}
              title="রিফ্রেশ"
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingLinks ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">রিফ্রেশ</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await fetch('/api/pay-admin/auth/logout', {
                    method: 'POST',
                    headers: buildAuthHeaders(authToken),
                    credentials: 'same-origin',
                  });
                } catch {
                  // ignore network error on logout
                }
                setAuthToken('');
                setIsAuthenticated(false);
                setLinks([]);
                setLastCreatedLink(null);
                setShowCreateForm(false);
              }}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">লগআউট</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {portalNotice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2.5 ${
              portalNotice.tone === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {portalNotice.tone === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            )}
            <span>{portalNotice.text}</span>
          </div>
        )}

        {/* Newly Created Link Quick-Share Card */}
        {lastCreatedLink && (
          <section className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 uppercase tracking-wider">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>নতুন পেমেন্ট লিংক প্রস্তুত</span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 mt-1">
                  {lastCreatedLink.invoiceNumber} · {lastCreatedLink.customerName}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {lastCreatedLink.paymentCategory} — {lastCreatedLink.paymentPurpose}
                </p>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">নির্ধারিত অঙ্ক</div>
                <div className="text-2xl font-mono font-extrabold text-slate-900">
                  {formatBdt(lastCreatedLink.amountBdt)}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-emerald-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1 font-mono text-xs sm:text-sm text-sky-800 break-all">
                {lastCreatedLink.paymentUrl}
              </div>
              <button
                type="button"
                onClick={() => handleOpenCustomerLink(lastCreatedLink.payPath)}
                className="text-xs font-semibold text-sky-700 hover:text-sky-900 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <span>প্রিভিউ</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => handleCopyText(`latest-link`, lastCreatedLink.paymentUrl)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'latest-link' ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>লিংক কপি হয়েছে</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Payment Link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleDownloadInvoicePdf(lastCreatedLink)}
                disabled={actionBusyId === `pdf:${lastCreatedLink.id}`}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {actionBusyId === `pdf:${lastCreatedLink.id}` ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileDown className="w-4 h-4" />
                )}
                <span>Download Invoice PDF</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyText(`latest-wa`, lastCreatedLink.whatsappMessage)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'latest-wa' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>WhatsApp মেসেজ কপি হয়েছে</span>
                  </>
                ) : (
                  <>
                    <MessageSquare className="w-4 h-4" />
                    <span>Copy WhatsApp Message</span>
                  </>
                )}
              </button>
            </div>
          </section>
        )}

        {/* Create Payment Link Form */}
        {showCreateForm && (
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">নতুন পেমেন্ট লিংক তৈরি করুন</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  কাস্টমারের তথ্য, পেমেন্টের বিবরণ ও BDT অঙ্ক দিন — ইউনিক ইনভয়েস ও শেয়ারযোগ্য লিংক তৈরি হবে।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>

            <form onSubmit={handleCreatePaymentLink} className="mt-5 space-y-4" noValidate>
              {/* 1. Payment Category */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  পেমেন্টের ধরন <span className="text-rose-600">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {CATEGORIES.map((cat) => {
                    const active = paymentCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setPaymentCategory(cat);
                          setFieldErrors((prev) => ({ ...prev, paymentCategory: '' }));
                        }}
                        className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                          active
                            ? 'border-sky-600 bg-sky-50 text-sky-800 ring-2 ring-sky-500/20'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
                {fieldErrors.paymentCategory && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                    {fieldErrors.paymentCategory}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 2. Customer Name */}
                <div>
                  <label
                    htmlFor="mpl-customer-name"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    কাস্টমারের নাম <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="mpl-customer-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (fieldErrors.customerName) {
                        setFieldErrors((prev) => ({ ...prev, customerName: '' }));
                      }
                    }}
                    placeholder="যেমন: মোঃ তানভীর আহমেদ"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                      fieldErrors.customerName
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-300 focus:border-sky-500 focus:ring-sky-500/20'
                    }`}
                  />
                  {fieldErrors.customerName && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                      {fieldErrors.customerName}
                    </p>
                  )}
                </div>

                {/* 3. Email */}
                <div>
                  <label
                    htmlFor="mpl-customer-email"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    ইমেইল <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="mpl-customer-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => {
                      setCustomerEmail(e.target.value);
                      if (fieldErrors.customerEmail) {
                        setFieldErrors((prev) => ({ ...prev, customerEmail: '' }));
                      }
                    }}
                    placeholder="customer@example.com"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                      fieldErrors.customerEmail
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-300 focus:border-sky-500 focus:ring-sky-500/20'
                    }`}
                  />
                  {fieldErrors.customerEmail && (
                    <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                      {fieldErrors.customerEmail}
                    </p>
                  )}
                </div>

                {/* 4. KIT Number (Optional) */}
                <div>
                  <label
                    htmlFor="mpl-kit-number"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    KIT Number <span className="text-slate-400 font-normal">(ঐচ্ছিক)</span>
                  </label>
                  <input
                    id="mpl-kit-number"
                    type="text"
                    value={kitNumber}
                    onChange={(e) => setKitNumber(e.target.value)}
                    placeholder="যেমন: KIT30482910"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>

                {/* 5. WhatsApp Number (Optional) */}
                <div>
                  <label
                    htmlFor="mpl-whatsapp"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    WhatsApp নম্বর <span className="text-slate-400 font-normal">(ঐচ্ছিক)</span>
                  </label>
                  <input
                    id="mpl-whatsapp"
                    type="tel"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="যেমন: +8801XXXXXXXXX"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              </div>

              {/* 6. Address (Optional) */}
              <div>
                <label
                  htmlFor="mpl-address"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  ঠিকানা <span className="text-slate-400 font-normal">(ঐচ্ছিক)</span>
                </label>
                <input
                  id="mpl-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="বাসা/অফিসের ঠিকানা (ঐচ্ছিক)"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
              </div>

              {/* 7. Payment Purpose (Required) */}
              <div>
                <label
                  htmlFor="mpl-purpose"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  কিসের জন্য পেমেন্ট <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="mpl-purpose"
                  rows={3}
                  value={paymentPurpose}
                  onChange={(e) => {
                    setPaymentPurpose(e.target.value);
                    if (fieldErrors.paymentPurpose) {
                      setFieldErrors((prev) => ({ ...prev, paymentPurpose: '' }));
                    }
                  }}
                  placeholder="কী বাবদ টাকা নেওয়া হচ্ছে তা লিখুন (যেমন: Starlink Monthly Top-up — Residential Lite প্যাকেজ)। এই বিবরণ ইনভয়েস ও কাস্টমার পেমেন্ট পেজে দেখানো হবে।"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                    fieldErrors.paymentPurpose
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-sky-500 focus:ring-sky-500/20'
                  }`}
                />
                {fieldErrors.paymentPurpose && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                    {fieldErrors.paymentPurpose}
                  </p>
                )}
              </div>

              {/* 8. Amount (BDT) */}
              <div className="max-w-xs">
                <label
                  htmlFor="mpl-amount-bdt"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Amount (BDT) <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
                    ৳
                  </span>
                  <input
                    id="mpl-amount-bdt"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={amountBdt}
                    onChange={(e) => {
                      setAmountBdt(e.target.value);
                      if (fieldErrors.amountBdt) {
                        setFieldErrors((prev) => ({ ...prev, amountBdt: '' }));
                      }
                    }}
                    placeholder="যেমন: 4200"
                    className={`w-full rounded-xl border pl-8 pr-3.5 py-2.5 text-sm font-mono font-semibold focus:outline-none focus:ring-2 ${
                      fieldErrors.amountBdt
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-300 focus:border-sky-500 focus:ring-sky-500/20'
                    }`}
                  />
                </div>
                {fieldErrors.amountBdt && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
                    {fieldErrors.amountBdt}
                  </p>
                )}
              </div>

              {createError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={creating}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {creating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>লিংক তৈরি হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-4 h-4" />
                      <span>Create Payment Link</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
                >
                  বাতিল
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Summary KPI Stats Strip */}
        <section aria-label="Payment links summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`text-left rounded-2xl border p-4 bg-white transition cursor-pointer ${
              statusFilter === 'all'
                ? 'border-sky-500 ring-2 ring-sky-500/15'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
              <span>মোট লিংক</span>
              <Wallet className="w-4 h-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-mono font-extrabold text-slate-900 tabular-nums">
              {stats.totalCount}
            </div>
            <div className="mt-0.5 text-xs font-mono font-semibold text-slate-600 tabular-nums">
              {formatBdt(stats.totalAmount)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('paid')}
            className={`text-left rounded-2xl border p-4 bg-white transition cursor-pointer ${
              statusFilter === 'paid'
                ? 'border-emerald-500 ring-2 ring-emerald-500/15'
                : 'border-slate-200 hover:border-emerald-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-700">
              <span>Paid / সংগৃহীত</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-mono font-extrabold text-emerald-800 tabular-nums">
              {stats.paidCount}
            </div>
            <div className="mt-0.5 text-xs font-mono font-semibold text-emerald-700 tabular-nums">
              {formatBdt(stats.paidAmount)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('under_review')}
            className={`text-left rounded-2xl border p-4 bg-white transition cursor-pointer ${
              statusFilter === 'under_review'
                ? 'border-amber-500 ring-2 ring-amber-500/15'
                : 'border-slate-200 hover:border-amber-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-amber-800">
              <span>Under Review</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-mono font-extrabold text-amber-900 tabular-nums">
              {stats.reviewCount}
            </div>
            <div className="mt-0.5 text-xs font-mono font-semibold text-amber-700 tabular-nums">
              {formatBdt(stats.reviewAmount)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className={`text-left rounded-2xl border p-4 bg-white transition cursor-pointer ${
              statusFilter === 'pending'
                ? 'border-sky-500 ring-2 ring-sky-500/15'
                : 'border-slate-200 hover:border-sky-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-sky-800">
              <span>Unpaid / অপেক্ষমাণ</span>
              <Link2 className="w-4 h-4 text-sky-600" />
            </div>
            <div className="mt-2 text-2xl font-mono font-extrabold text-sky-900 tabular-nums">
              {stats.unpaidCount}
            </div>
            <div className="mt-0.5 text-xs font-mono font-semibold text-sky-700 tabular-nums">
              {formatBdt(stats.unpaidAmount)}
            </div>
          </button>
        </section>

        {/* Saved Manual Payment Links List */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                তৈরিকৃত পেমেন্ট লিংক ({filteredLinks.length}
                {filteredLinks.length !== links.length ? ` / ${links.length}` : ''})
              </h2>
              <p className="text-xs text-slate-500">
                লিংক, PDF ইনভয়েস এবং WhatsApp মেসেজ এখান থেকে কপি বা ডাউনলোড করে ম্যানুয়ালি শেয়ার করুন।
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredLinks.length === 0}
                title={
                  filteredLinks.length === 0
                    ? 'এক্সপোর্ট করার মতো কোনো ইনভয়েস নেই'
                    : `${filteredLinks.length}টি ফিল্টারকৃত ইনভয়েস CSV হিসেবে ডাউনলোড করুন`
                }
                className="min-h-[38px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  Export CSV{filteredLinks.length > 0 ? ` (${filteredLinks.length})` : ''}
                </span>
              </button>
              {!showCreateForm && (
                <button
                  type="button"
                  onClick={() => setShowCreateForm(true)}
                  className="min-h-[38px] px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>নতুন লিংক যোগ করুন</span>
                </button>
              )}
            </div>
          </div>

          {/* Search, Status Filter Chips & Category/Sort Bar */}
          {links.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 space-y-3 shadow-xs">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ইনভয়েস, নাম, ইমেইল, WhatsApp, KIT বা TrxID দিয়ে খুঁজুন..."
                    aria-label="Search payment links"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/60 focus:bg-white pl-9 pr-8 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap sm:flex-nowrap gap-2 shrink-0">
                  <select
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(e.target.value as 'all' | ManualPaymentCategory)
                    }
                    aria-label="Filter by category"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  >
                    <option value="all">সব ধরন</option>
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as 'newest' | 'oldest' | 'amount_desc' | 'amount_asc'
                      )
                    }
                    aria-label="Sort payment links"
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  >
                    <option value="newest">সর্বশেষ আগে</option>
                    <option value="oldest">পুরোনো আগে</option>
                    <option value="amount_desc">বেশি টাকা আগে</option>
                    <option value="amount_asc">কম টাকা আগে</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'সব', count: stats.totalCount },
                      { id: 'pending', label: 'Unpaid', count: stats.unpaidCount },
                      { id: 'under_review', label: 'Under Review', count: stats.reviewCount },
                      { id: 'paid', label: 'Paid', count: stats.paidCount },
                      { id: 'cancelled', label: 'Cancelled', count: stats.cancelledCount },
                      { id: 'expired', label: 'Expired', count: stats.expiredCount },
                    ] as const
                  ).map((chip) => {
                    const active = statusFilter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setStatusFilter(chip.id)}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>{chip.label}</span>
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            active ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {chip.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-xs font-semibold text-sky-700 hover:text-sky-900 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ফিল্টার রিসেট</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {loadingLinks && links.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-sky-600 mx-auto mb-2" />
              লিংক তালিকা লোড হচ্ছে...
            </div>
          ) : links.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
              <Link2 className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-slate-700">
                এখনো কোনো ম্যানুয়াল পেমেন্ট লিংক তৈরি করা হয়নি
              </div>
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create Payment Link</span>
              </button>
            </div>
          ) : filteredLinks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-3">
              <Search className="w-7 h-7 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-slate-700">
                আপনার সার্চ বা ফিল্টারের সাথে কোনো লিংক মেলেনি
              </div>
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>সব লিংক দেখান</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLinks.map((item) => {
                const badge = statusBadgeMeta(item.status);
                const canMarkPaid = item.status === 'pending' || item.status === 'under_review';
                const canCancel = item.status === 'pending' || item.status === 'under_review';
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md">
                            {item.invoiceNumber}
                          </span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200">
                            {item.paymentCategory}
                          </span>
                          <span
                            className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <div className="text-sm sm:text-base font-bold text-slate-900">
                          {item.customerName}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            ({item.customerEmail})
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-700 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                          <span className="font-semibold text-slate-600">বিবরণ: </span>
                          {item.paymentPurpose}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                          {item.kitNumber && <span>KIT: {item.kitNumber}</span>}
                          {item.whatsappNumber && <span>WhatsApp: {item.whatsappNumber}</span>}
                          {item.address && <span>ঠিকানা: {item.address}</span>}
                          {item.submittedTrxId && (
                            <span className="font-mono font-semibold text-amber-800">
                              TrxID: {item.submittedTrxId}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xl font-mono font-extrabold text-slate-900">
                          {formatBdt(item.amountBdt)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(item.createdAt).toLocaleString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-sky-800 break-all">{item.paymentUrl}</span>
                      <button
                        type="button"
                        onClick={() => handleOpenCustomerLink(item.payPath)}
                        className="text-sky-700 hover:text-sky-900 font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <span>পেজ খুলুন</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopyText(`link:${item.id}`, item.paymentUrl)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedKey === `link:${item.id}` ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>কপি হয়েছে</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Payment Link</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadInvoicePdf(item)}
                        disabled={actionBusyId === `pdf:${item.id}`}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {actionBusyId === `pdf:${item.id}` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <FileDown className="w-3.5 h-3.5" />
                        )}
                        <span>Download Invoice PDF</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyText(`wa:${item.id}`, item.whatsappMessage)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedKey === `wa:${item.id}` ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>মেসেজ কপি হয়েছে</span>
                          </>
                        ) : (
                          <>
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Copy WhatsApp Message</span>
                          </>
                        )}
                      </button>

                      {canMarkPaid && (
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(item)}
                          disabled={actionBusyId === `paid:${item.id}`}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {actionBusyId === `paid:${item.id}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>Mark Paid</span>
                        </button>
                      )}

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => handleCancelLink(item)}
                          disabled={actionBusyId === `cancel:${item.id}`}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {actionBusyId === `cancel:${item.id}` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          <span>Cancel</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
