import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Phone,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Star,
  Upload,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { getAdminAuthHeaders } from '../lib/supabaseBrowser';

interface Props {
  adminEmail: string;
}

const cardCls = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b101a]';
const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none';
const primaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer';
const secondaryBtnCls =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer';

export const AdminCallingSatisfaction: React.FC<Props> = ({ adminEmail }) => {
  const [tab, setTab] = useState<'payments' | 'review' | 'qr_issues' | 'calling' | 'satisfaction'>('payments');
  const [methods, setMethods] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [qrIssues, setQrIssues] = useState<any[]>([]);
  const [pbx, setPbx] = useState<any | null>(null);
  const [calls, setCalls] = useState<any[]>([]);
  const [satisfaction, setSatisfaction] = useState<any[]>([]);
  const [callForm, setCallForm] = useState({ customerName: '', customerPhone: '', outcome: 'answered', durationSeconds: 60, notes: '' });
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [confirmFunds, setConfirmFunds] = useState<Record<string, boolean>>({});
  const [issueNotes, setIssueNotes] = useState<Record<string, string>>({});
  const [issueStatusDraft, setIssueStatusDraft] = useState<Record<string, string>>({});
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewIsPdf, setPreviewIsPdf] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!adminEmail.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const [pRes, subRes, qrRes, cRes, sRes] = await Promise.all([
        fetch('/api/business/manual-payments/config', { headers, cache: 'no-store' }),
        fetch('/api/business/manual-payments/submissions', { headers, cache: 'no-store' }),
        fetch('/api/business/qr-issues', { headers, cache: 'no-store' }),
        fetch('/api/business/calls', { headers, cache: 'no-store' }),
        fetch('/api/business/satisfaction', { headers, cache: 'no-store' }),
      ]);
      const p = await pRes.json().catch(() => ({}));
      const sub = await subRes.json().catch(() => ({}));
      const qr = await qrRes.json().catch(() => ({}));
      const c = await cRes.json().catch(() => ({}));
      const s = await sRes.json().catch(() => ({}));
      setMethods(p.methods || []);
      setSubmissions(sub.submissions || []);
      setQrIssues(qr.reports || []);
      setPbx(c.pbx || null);
      setCalls(c.calls || []);
      setSatisfaction(s.records || []);
    } catch (err: any) {
      setError(err.message || 'Load failed.');
    } finally {
      setLoading(false);
    }
  }, [adminEmail]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const openProtectedProof = async (proofPath: string) => {
    if (!proofPath) return;
    setError(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim());
      const res = await fetch(proofPath, { headers });
      if (!res.ok) throw new Error('Could not load proof screenshot (admin authorization required).');
      const blob = await res.blob();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewIsPdf(blob.type === 'application/pdf');
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (err: any) {
      setError(err.message || 'Could not open screenshot.');
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewIsPdf(false);
  };

  const savePayments = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/business/manual-payments/config', {
        method: 'PUT',
        headers,
        body: JSON.stringify({ methods }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Save failed.');
      setMethods(json.methods || methods);
      setNotice('Manual personal payment numbers, Bangla QR, and customer instructions saved.');
    } catch (err: any) {
      setError(err.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadQrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Bangla QR image must be JPG, PNG, or WebP.');
      e.target.value = '';
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setError('Bangla QR image must be 2.5 MB or smaller.');
      e.target.value = '';
      return;
    }
    setUploadingQr(true);
    setError(null);
    setNotice(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
        const res = await fetch('/api/business/manual-payments/upload-qr', {
          method: 'POST',
          headers,
          body: JSON.stringify({ dataUrl: reader.result }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success) throw new Error(json?.error || 'QR upload failed.');
        setMethods(json.methods || methods);
        setNotice('Official Bangla QR image uploaded and updated live for checkout.');
      } catch (err: any) {
        setError(err.message || 'QR upload failed.');
      } finally {
        setUploadingQr(false);
        e.target.value = '';
      }
    };
    reader.readAsDataURL(file);
  };

  const reviewSubmission = async (id: string, decision: 'approve' | 'reject') => {
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(`/api/business/manual-payments/submissions/${id}/review`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          decision,
          confirmFundsReceived: Boolean(confirmFunds[id]),
          internalNote: reviewNotes[id] || '',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Review action failed.');
      setNotice(decision === 'approve' ? `Payment ${id} approved & confirmed.` : `Payment ${id} rejected.`);
      await load();
    } catch (err: any) {
      setError(err.message || 'Review failed.');
    }
  };

  const updateQrIssue = async (id: string) => {
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch(`/api/business/qr-issues/${id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          status: issueStatusDraft[id] || 'investigating',
          internalNote: issueNotes[id] || '',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Update failed.');
      setNotice(`Issue ticket ${id} updated.`);
      await load();
    } catch (err: any) {
      setError(err.message || 'Update failed.');
    }
  };

  const logCall = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      const res = await fetch('/api/business/calls/log', {
        method: 'POST',
        headers,
        body: JSON.stringify(callForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Log failed.');
      setCallForm({ customerName: '', customerPhone: '', outcome: 'answered', durationSeconds: 60, notes: '' });
      setNotice(`Call log ${json.call.id} recorded.`);
      await load();
    } catch (err: any) {
      setError(err.message || 'Failed.');
    }
  };

  const updateSat = async (id: string, status: string) => {
    try {
      const headers = await getAdminAuthHeaders(adminEmail.trim(), { 'Content-Type': 'application/json' });
      await fetch(`/api/business/satisfaction/${id}`, { method: 'PUT', headers, body: JSON.stringify({ status }) });
      await load();
    } catch {
      // ignore
    }
  };

  const pendingSubCount = submissions.filter((s) => ['under_review', 'pending'].includes(String(s.status || '').toLowerCase())).length;
  const openQrCount = qrIssues.filter((r) => r.status !== 'resolved').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Manual Payments, Bangla QR Issues, Calling &amp; Satisfaction</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Owner-only controls for Bangla QR, bKash Personal, Nagad Personal (01862109990), and Rocket Personal (01326370218). Send Money Only — never auto-marked paid.
          </p>
        </div>
        <button type="button" disabled={loading} onClick={load} className={secondaryBtnCls}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error ? <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">{error}</div> : null}
      {notice ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 p-3 text-xs text-emerald-700 dark:text-emerald-300">{notice}</div> : null}

      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2">
        {[
          { id: 'payments', label: 'Payment Settings', icon: Wallet },
          { id: 'review', label: `Manual Review (${pendingSubCount})`, icon: CheckCircle2 },
          { id: 'qr_issues', label: `Bangla QR Errors (${openQrCount})`, icon: AlertTriangle },
          { id: 'calling', label: 'Company Calling (PBX)', icon: Phone },
          { id: 'satisfaction', label: `Satisfaction (${satisfaction.length})`, icon: Star },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} type="button" onClick={() => setTab(t.id as any)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${tab === t.id ? 'bg-sky-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}>
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PAYMENT SETTINGS */}
      {tab === 'payments' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" disabled={saving} onClick={savePayments} className={primaryBtnCls}><Save className="h-3.5 w-3.5" /> {saving ? 'Saving…' : 'Save Payment Settings'}</button>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {methods.map((m, idx) => (
              <div key={m.id} className={`${cardCls} p-4 space-y-2.5 text-xs`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{m.label}</div>
                    <div className="text-[10px] font-mono text-amber-600 dark:text-amber-400">
                      {m.id === 'bangla_qr' ? 'SCAN & PAY · MANUAL VERIFY' : 'PERSONAL · SEND MONEY ONLY'}
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={Boolean(m.enabled)}
                      onChange={(e) => setMethods((prev) => prev.map((x, i) => i === idx ? { ...x, enabled: e.target.checked } : x))}
                    />
                    Enabled
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input placeholder="Personal Account Number (e.g. 017...)" value={m.receivingNumber || ''} onChange={(e) => setMethods((prev) => prev.map((x, i) => i === idx ? { ...x, receivingNumber: e.target.value } : x))} className={`${inputCls} font-mono`} />
                  <input placeholder="Account Label / Holder Name" value={m.accountName || ''} onChange={(e) => setMethods((prev) => prev.map((x, i) => i === idx ? { ...x, accountName: e.target.value } : x))} className={inputCls} />
                </div>
                {m.id === 'bangla_qr' ? (
                  <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      {m.qrImageUrl && (
                        <img src={m.qrImageUrl} alt="Current Bangla QR" className="w-16 h-16 object-contain rounded border border-slate-200 bg-white p-0.5 shrink-0" />
                      )}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <label className={`${secondaryBtnCls} inline-flex`}>
                          <Upload className="h-3.5 w-3.5" />
                          <span>{uploadingQr ? 'Uploading…' : 'Upload / Replace Bangla QR'}</span>
                          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUploadQrImage} className="sr-only" disabled={uploadingQr} />
                        </label>
                        <input placeholder="Or paste Bangla QR Image URL (https://... or /assets/...)" value={m.qrImageUrl || ''} onChange={(e) => setMethods((prev) => prev.map((x, i) => i === idx ? { ...x, qrImageUrl: e.target.value } : x))} className={inputCls} />
                      </div>
                    </div>
                  </div>
                ) : null}
                <textarea rows={2} placeholder="Bangla Instructions" value={m.instructionsBn || ''} onChange={(e) => setMethods((prev) => prev.map((x, i) => i === idx ? { ...x, instructionsBn: e.target.value } : x))} className={inputCls} />
                <textarea rows={2} placeholder="English Instructions" value={m.instructionsEn || ''} onChange={(e) => setMethods((prev) => prev.map((x, i) => i === idx ? { ...x, instructionsEn: e.target.value } : x))} className={inputCls} />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* TAB 2: MANUAL PAYMENT SUBMISSIONS REVIEW */}
      {tab === 'review' ? (
        <div className="space-y-3">
          {submissions.length === 0 ? (
            <div className={`${cardCls} p-8 text-center text-xs text-slate-500`}>No manual payment submissions yet.</div>
          ) : (
            submissions.map((s) => {
              const isFinal = s.status === 'paid' || s.status === 'rejected';
              return (
                <div key={s.id} className={`${cardCls} p-4 space-y-3 text-xs`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold text-slate-900 dark:text-white">
                        {s.orderId ? `#${s.orderId} · ` : ''}{s.methodLabel} · TrxID: <span className="text-sky-600 dark:text-sky-400">{s.submittedTrxId}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {s.customerName} · {s.customerPhone} {s.senderNumber ? `(Sender: ${s.senderNumber})` : ''} · {new Date(s.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">৳{Number(s.amountBdt || 0).toLocaleString()}</span>
                      <span className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        s.status === 'paid' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                        s.status === 'rejected' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' :
                        'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}>
                        {s.status}
                      </span>
                    </div>
                  </div>

                  {s.proofUrl ? (
                    <button type="button" onClick={() => openProtectedProof(s.proofUrl)} className={secondaryBtnCls}>
                      <Eye className="h-3.5 w-3.5" /> View Payment Screenshot
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">No screenshot attached.</span>
                  )}

                  {s.internalNote ? (
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-900 p-2 text-[11px] text-slate-600 dark:text-slate-300">
                      <strong>Verification Note:</strong> {s.internalNote}
                    </div>
                  ) : null}

                  {!isFinal && (
                    <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <input
                        placeholder="Internal verification note (required to reject)..."
                        value={reviewNotes[s.id] || ''}
                        onChange={(e) => setReviewNotes((prev) => ({ ...prev, [s.id]: e.target.value }))}
                        className={inputCls}
                      />
                      <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(confirmFunds[s.id])}
                          onChange={(e) => setConfirmFunds((prev) => ({ ...prev, [s.id]: e.target.checked }))}
                        />
                        I confirm the funds were actually received in the DSLink account
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!confirmFunds[s.id]}
                          onClick={() => reviewSubmission(s.id, 'approve')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-45 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Confirm Payment
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewSubmission(s.id, 'reject')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject Payment
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {/* TAB 3: BANGLA QR SERVER ERROR REPORTS */}
      {tab === 'qr_issues' ? (
        <div className="space-y-3">
          {qrIssues.length === 0 ? (
            <div className={`${cardCls} p-8 text-center text-xs text-slate-500`}>No Bangla QR error reports submitted.</div>
          ) : (
            qrIssues.map((r) => (
              <div key={r.id} className={`${cardCls} p-4 space-y-2.5 text-xs`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-slate-900 dark:text-white">
                      {r.ticketId} {r.orderId ? `· Order #${r.orderId}` : ''} · ৳{Number(r.amountBdt || 0).toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {r.customerName} · {r.customerPhone} · {new Date(r.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                    r.status === 'resolved' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                    r.status === 'investigating' ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300' :
                    'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}>
                    {r.status}
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">{r.description}</p>
                {r.screenshotUrl ? (
                  <button type="button" onClick={() => openProtectedProof(r.screenshotUrl)} className={secondaryBtnCls}>
                    <Eye className="h-3.5 w-3.5" /> View Error Screenshot
                  </button>
                ) : null}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <select
                    value={issueStatusDraft[r.id] || r.status}
                    onChange={(e) => setIssueStatusDraft((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  >
                    <option value="open">Open</option>
                    <option value="investigating">Investigating</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <input
                    placeholder="Internal note..."
                    value={issueNotes[r.id] ?? r.internalNote ?? ''}
                    onChange={(e) => setIssueNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    className={`${inputCls} flex-1 min-w-[180px]`}
                  />
                  <button type="button" onClick={() => updateQrIssue(r.id)} className={primaryBtnCls}>Update Ticket</button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* TAB 4: CALLING */}
      {tab === 'calling' ? (
        <div className="space-y-4">
          <div className={`${cardCls} p-4 flex items-start justify-between gap-3 text-xs`}>
            <div>
              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                {pbx?.configured ? <ShieldCheck className="h-4 w-4 text-emerald-500" /> : <ShieldAlert className="h-4 w-4 text-amber-500" />}
                Official SIP / VoIP / Cloud PBX Status: {pbx?.configured ? `Configured (${pbx.provider})` : 'Credentials Required — Calls are never simulated'}
              </div>
              {!pbx?.configured ? (
                <p className="mt-1 text-[11px] text-slate-500">Missing env vars: <code className="font-mono">{(pbx?.missingEnvVars || []).join(', ')}</code></p>
              ) : (
                <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">Official Caller ID: {pbx.callerId}</p>
              )}
            </div>
          </div>

          <form onSubmit={logCall} className={`${cardCls} p-4 grid grid-cols-1 gap-3 sm:grid-cols-5`}>
            <input required placeholder="Customer Name" value={callForm.customerName} onChange={(e) => setCallForm({ ...callForm, customerName: e.target.value })} className={inputCls} />
            <input required placeholder="Customer Phone" value={callForm.customerPhone} onChange={(e) => setCallForm({ ...callForm, customerPhone: e.target.value })} className={inputCls} />
            <select value={callForm.outcome} onChange={(e) => setCallForm({ ...callForm, outcome: e.target.value })} className={inputCls}>
              <option value="answered">Answered</option>
              <option value="no_answer">No Answer</option>
              <option value="busy">Busy</option>
              <option value="callback_requested">Callback Requested</option>
              <option value="order_confirmed">Order Confirmed</option>
              <option value="complaint">Complaint</option>
            </select>
            <input type="number" min={0} placeholder="Duration (sec)" value={callForm.durationSeconds} onChange={(e) => setCallForm({ ...callForm, durationSeconds: Number(e.target.value) })} className={inputCls} />
            <button type="submit" className={primaryBtnCls}>Record Call Log</button>
            <input placeholder="Call notes..." value={callForm.notes} onChange={(e) => setCallForm({ ...callForm, notes: e.target.value })} className={`${inputCls} sm:col-span-5`} />
          </form>

          <div className={`${cardCls} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#080d16] text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Call ID / Time</th>
                    <th className="px-4 py-2.5">Agent</th>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5">Outcome</th>
                    <th className="px-4 py-2.5 text-right">Duration</th>
                    <th className="px-4 py-2.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {calls.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No calls recorded yet.</td></tr>
                  ) : (
                    calls.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-2.5 font-mono text-[11px]">{c.id}<div className="text-[10px] text-slate-400">{new Date(c.createdAt).toLocaleString()}</div></td>
                        <td className="px-4 py-2.5">{c.employeeName}</td>
                        <td className="px-4 py-2.5">{c.customerName} <div className="font-mono text-[10px] text-slate-400">{c.customerPhone}</div></td>
                        <td className="px-4 py-2.5 capitalize">{c.outcome.replace(/_/g, ' ')}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{c.durationSeconds}s</td>
                        <td className="px-4 py-2.5 text-[11px] text-slate-500">{c.notes || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 5: SATISFACTION */}
      {tab === 'satisfaction' ? (
        <div className="space-y-3">
          {satisfaction.length === 0 ? (
            <div className={`${cardCls} p-8 text-center text-xs text-slate-500`}>No customer satisfaction submissions yet.</div>
          ) : (
            satisfaction.map((s) => (
              <div key={s.id} className={`${cardCls} p-4 flex flex-wrap items-start justify-between gap-3 text-xs`}>
                <div className="space-y-1 max-w-2xl">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {s.customerName} ({s.customerPhone}) — <span className="font-mono text-amber-500">{s.rating}/5 ★</span> {s.isComplaint ? <span className="text-rose-600 font-bold">· COMPLAINT</span> : null}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{s.comment || 'No comment.'}</p>
                  {s.linkedTaskId ? <div className="text-[11px] font-mono text-sky-600">Auto-assigned Task: {s.linkedTaskId}</div> : null}
                </div>
                <select value={s.status} onChange={(e) => updateSat(s.id, e.target.value)} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs">
                  <option value="open">Open</option>
                  <option value="follow_up_created">Follow-up Created</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* Protected Screenshot Viewer Modal */}
      {previewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <div className="relative w-full max-w-3xl max-h-[90dvh] rounded-2xl bg-white dark:bg-[#0b101a] border border-slate-300 dark:border-slate-700 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-900 dark:text-white">Protected Payment Proof Preview</span>
              <button type="button" onClick={closePreview} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100 dark:bg-black">
              {previewIsPdf ? (
                <iframe src={previewUrl} title="Payment proof PDF" className="w-full h-[70vh] rounded border" />
              ) : (
                <img src={previewUrl} alt="Payment proof screenshot" className="max-w-full max-h-[75vh] object-contain rounded" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
