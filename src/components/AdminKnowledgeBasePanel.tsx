import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  RefreshCw,
  Save,
  Send,
  UploadCloud,
} from 'lucide-react';
import {
  calculateRentalQuotes,
  createDefaultKnowledgeBaseRecord,
  formatBdt,
  type DSLinkKnowledgeBaseRecord,
} from '../lib/knowledgeBaseConfig';
import { PRICING_UPDATED_EVENT } from '../lib/pricingConfig';
import { AdminKbDocumentsSection } from './AdminKbDocumentsSection';

interface AdminKnowledgeBasePanelProps {
  adminHeaders: () => Record<string, string>;
}

export const AdminKnowledgeBasePanel: React.FC<AdminKnowledgeBasePanelProps> = ({
  adminHeaders,
}) => {
  const [publishedKb, setPublishedKb] = useState<DSLinkKnowledgeBaseRecord>(() =>
    createDefaultKnowledgeBaseRecord(),
  );
  const [draftKb, setDraftKb] = useState<DSLinkKnowledgeBaseRecord>(() => ({
    ...createDefaultKnowledgeBaseRecord(),
    status: 'draft',
  }));
  const [metaIntegration, setMetaIntegration] = useState<{
    publicFaqUrl: string;
    publicHelpUrl: string;
    txtExportUrl: string;
    autoSyncConnected: boolean;
    syncModeLabelBn: string;
  }>({
    publicFaqUrl: 'https://devsparksoft.com.bd/faq',
    publicHelpUrl: 'https://devsparksoft.com.bd/help',
    txtExportUrl: '/api/knowledge-base/export.txt',
    autoSyncConnected: false,
    syncModeLabelBn:
      'ম্যানুয়াল ওয়েবসাইট URL (/faq) ও TXT আপলোড মোড (অটো-সিঙ্ক সংযুক্ত নয়)',
  });

  const [loading, setLoading] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [previewTestQuery, setPreviewTestQuery] = useState<string>(
    'Standard 4X Rental প্রথম মাসে মোট কত এবং DSLink Special Roam কত?',
  );
  const [previewReply, setPreviewReply] = useState<string>('');
  const [testingPreview, setTestingPreview] = useState<boolean>(false);

  const loadAdminKb = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/knowledge-base', {
        headers: adminHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success) {
          if (json.published) setPublishedKb(json.published);
          if (json.draft) setDraftKb(json.draft);
          if (json.metaIntegration) setMetaIntegration(json.metaIntegration);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminKb();
  }, []);

  const updateKitPrice = (kitId: string, nextPrice: number) => {
    setDraftKb((prev) => ({
      ...prev,
      kits: prev.kits.map((k) =>
        k.id === kitId
          ? { ...k, oneTimePriceBdt: Math.max(0, Math.round(nextPrice || 0)) }
          : k,
      ),
    }));
  };

  const updatePlanPrice = (planId: string, nextPrice: number) => {
    setDraftKb((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id === planId
          ? { ...p, monthlyPriceBdt: Math.max(0, Math.round(nextPrice || 0)) }
          : p,
      ),
    }));
  };

  const handleSaveDraft = async () => {
    try {
      setSavingDraft(true);
      setStatusNotice('');
      const res = await fetch('/api/admin/knowledge-base/draft', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
        },
        body: JSON.stringify({ kb: draftKb }),
      });
      const json = await res.json();
      if (json?.success && json.draft) {
        setDraftKb(json.draft);
        setStatusNotice('ড্রাফট সফলভাবে সংরক্ষিত হয়েছে (Preview Mode রেডি)।');
      } else {
        setStatusNotice(json?.error || 'ড্রাফট সংরক্ষণে সমস্যা হয়েছে।');
      }
    } catch {
      setStatusNotice('ড্রাফট সংরক্ষণে নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublish = async () => {
    try {
      setPublishing(true);
      setStatusNotice('');
      const res = await fetch('/api/admin/knowledge-base/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
        },
        body: JSON.stringify({ kb: draftKb }),
      });
      const json = await res.json();
      if (json?.success && json.published) {
        setPublishedKb(json.published);
        if (json.draft) setDraftKb(json.draft);
        window.dispatchEvent(new CustomEvent(PRICING_UPDATED_EVENT));
        window.dispatchEvent(new CustomEvent('dslink:knowledge-base-updated'));
        setStatusNotice(
          `সফলভাবে প্রকাশিত হয়েছে (সংস্করণ v${json.published.version})! ওয়েবসাইটের AI সহকারী এবং পাবলিক /faq ও /help পেজে নতুন তথ্য সাথে সাথে আপডেট হয়েছে।`,
        );
      } else {
        setStatusNotice(json?.error || 'প্রকাশ করতে সমস্যা হয়েছে।');
      }
    } catch {
      setStatusNotice('প্রকাশ করতে নেটওয়ার্ক সমস্যা হয়েছে।');
    } finally {
      setPublishing(false);
    }
  };

  const handleTestDraftPreview = async () => {
    try {
      setTestingPreview(true);
      await handleSaveDraft();
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...adminHeaders(),
        },
        body: JSON.stringify({
          message: previewTestQuery,
          useDraftPreview: true,
        }),
      });
      const json = await res.json();
      if (json?.reply) {
        setPreviewReply(json.reply);
      }
    } catch {
      setPreviewReply('প্রিভিউ লোড করা যায়নি।');
    } finally {
      setTestingPreview(false);
    }
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setStatusNotice(`${label} কপি করা হয়েছে: ${text}`);
  };

  const draftRentalQuotes = calculateRentalQuotes(draftKb.rental, draftKb.plans);

  return (
    <div className="space-y-6 text-slate-100">
      {/* Top Action Header */}
      <div className="rounded-2xl border border-cyan-500/30 bg-[#0B1426] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg sm:text-xl font-bold text-white">
              DevSpark Link (DSLink) — কেন্দ্রীয় Knowledge Base ও AI Support Studio
            </h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
              Published v{publishedKb.version}
            </span>
          </div>
          <p className="text-xs text-slate-300">
            এখান থেকে এককালীন কিটের দাম, মাসিক প্ল্যান, রেন্টাল ফি, ডেলিভারি ও FAQ সম্পাদনা, প্রিভিউ এবং প্রকাশ করুন। প্রকাশ করলে ওয়েবসাইট AI চ্যাট এবং পাবলিক /faq ও /help পেজে স্বয়ংক্রিয়ভাবে নতুন দাম দেখাবে।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadAdminKb}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>রিফ্রেশ</span>
          </button>
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={savingDraft}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-500/30 text-cyan-300 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingDraft ? 'সংরক্ষণ হচ্ছে...' : 'ড্রাফট সেভ করুন (Preview)'}</span>
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={publishing}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition shadow-lg shadow-emerald-500/20"
          >
            <UploadCloud className="w-4 h-4" />
            <span>{publishing ? 'প্রকাশ হচ্ছে...' : 'Publish to Live AI & /faq'}</span>
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Meta Business AI Shared Data Integration Card */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1220] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-bold text-white text-base">
              Meta Business AI — ওয়েবসাইট FAQ URL ও Customer-Safe TXT এক্সপোর্ট
            </h3>
            <p className="text-xs text-slate-400">
              পাবলিক পেজ এবং .txt এক্সপোর্টে কোনো ব্যক্তিগত গ্রাহক তথ্য, API key বা অভ্যন্তরীণ সাপোর্ট নির্দেশনা (internalSop) থাকে না।
            </p>
          </div>
          <span
            className={`text-xs px-3 py-1 rounded-full font-semibold ${
              metaIntegration.autoSyncConnected
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
            }`}
          >
            {metaIntegration.syncModeLabelBn}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <div className="text-slate-400 font-medium">১. Public FAQ URL (Meta Website Source)</div>
            <div className="font-mono text-cyan-300 break-all">{metaIntegration.publicFaqUrl}</div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => copyText(metaIntegration.publicFaqUrl, 'Public FAQ URL')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                <span>Copy URL</span>
              </button>
              <a
                href="/faq"
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded bg-cyan-500/15 text-cyan-300 inline-flex items-center gap-1"
              >
                <span>Open /faq</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <div className="text-slate-400 font-medium">২. Public Help Center URL</div>
            <div className="font-mono text-cyan-300 break-all">{metaIntegration.publicHelpUrl}</div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => copyText(metaIntegration.publicHelpUrl, 'Public Help URL')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                <span>Copy URL</span>
              </button>
              <a
                href="/support"
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded bg-cyan-500/15 text-cyan-300 inline-flex items-center gap-1"
              >
                <span>Open /support</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <div className="text-slate-400 font-medium">
              ৩. Customer-Safe FAQ .txt ফাইল (Meta Upload)
            </div>
            <div className="text-slate-300">
              পাবলিক মূল্যতালিকা, রেন্টাল হিসাব ও প্রশ্নোত্তরের পরিষ্কার টেক্সট ফাইল।
            </div>
            <div className="pt-1">
              <a
                href="/api/knowledge-base/export.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-semibold inline-flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Download / View Customer-Safe .txt</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Pricing & Plan Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* One-Time Kit Prices Editor */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1220] p-5 space-y-4">
          <h3 className="font-bold text-white text-base">
            ১. এককালীন কিটের দাম সম্পাদনা (One-Time Hardware Kit Prices)
          </h3>
          <div className="space-y-3">
            {draftKb.kits.map((kit) => (
              <div
                key={kit.id}
                className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="text-xs">
                  <div className="font-semibold text-white">{kit.nameBn}</div>
                  <div className="text-slate-400">ID: {kit.id}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">৳</span>
                  <input
                    type="number"
                    value={kit.oneTimePriceBdt}
                    onChange={(e) => updateKitPrice(kit.id, Number(e.target.value))}
                    className="w-28 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sm font-bold text-cyan-300 text-right"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Monthly Plans & Roaming Prices Editor */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1220] p-5 space-y-4">
          <h3 className="font-bold text-white text-base">
            ২. মাসিক প্ল্যান ও রোমিং ফি সম্পাদনা (Monthly Subscription Plans)
          </h3>
          <div className="space-y-3">
            {draftKb.plans.map((plan) => (
              <div
                key={plan.id}
                className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="text-xs">
                  <div className="font-semibold text-white">
                    {plan.nameBn} ({plan.nameEn})
                  </div>
                  <div className="text-slate-400">{plan.usageScopeBn}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs text-slate-400">৳</span>
                  <input
                    type="number"
                    value={plan.monthlyPriceBdt}
                    onChange={(e) => updatePlanPrice(plan.id, Number(e.target.value))}
                    className="w-28 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sm font-bold text-emerald-300 text-right"
                  />
                  <span className="text-xs text-slate-400">/মাস</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Rental & Delivery / Installation Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Rental Terms & Live Dynamic Quote Preview */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1220] p-5 space-y-4">
          <h3 className="font-bold text-white text-base">
            ৩. Standard 4X Rental কনফিগারেশন ও স্বয়ংক্রিয় প্রথম মাসের হিসাব
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">
                এককালীন অ্যাক্টিভেশন ফি (BDT)
              </label>
              <input
                type="number"
                value={draftKb.rental.activationFeeBdt}
                onChange={(e) =>
                  setDraftKb((prev) => ({
                    ...prev,
                    rental: {
                      ...prev.rental,
                      activationFeeBdt: Math.max(0, Math.round(Number(e.target.value) || 0)),
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">
                মাসিক কিট ভাড়া (Monthly Kit Rent BDT)
              </label>
              <input
                type="number"
                value={draftKb.rental.monthlyKitRentBdt}
                onChange={(e) =>
                  setDraftKb((prev) => ({
                    ...prev,
                    rental: {
                      ...prev.rental,
                      monthlyKitRentBdt: Math.max(0, Math.round(Number(e.target.value) || 0)),
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/90 border border-cyan-500/25 p-3.5 space-y-2 text-xs">
            <div className="font-semibold text-cyan-300">
              স্বয়ংক্রিয় রেন্টাল কোটেশন প্রিভিউ (Dynamic Calculation):
            </div>
            {draftRentalQuotes.map((q) => (
              <div
                key={q.planId}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2"
              >
                <span className="font-medium text-white">
                  Standard 4X Rental + {q.planNameBn}:
                </span>
                <span className="text-slate-300">
                  প্রথম মাসে মোট:{' '}
                  <strong className="text-cyan-300">{formatBdt(q.firstMonthTotalBdt)}</strong>{' '}
                  | পরের মাস থেকে:{' '}
                  <strong className="text-emerald-300">
                    {formatBdt(q.monthlyRecurringTotalBdt)}/মাস
                  </strong>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Delivery & Installation Editor */}
        <div className="rounded-2xl border border-slate-800 bg-[#0B1220] p-5 space-y-4">
          <h3 className="font-bold text-white text-base">
            ৪. ডেলিভারি সময় ও ইঞ্জিনিয়ার ইনস্টলেশন চার্জ
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">
                বাংলাদেশে ডেলিভারি সময় (বাংলা)
              </label>
              <input
                type="text"
                value={draftKb.deliveryAndInstallation.bdDeliveryEtaBn}
                onChange={(e) =>
                  setDraftKb((prev) => ({
                    ...prev,
                    deliveryAndInstallation: {
                      ...prev.deliveryAndInstallation,
                      bdDeliveryEtaBn: e.target.value,
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">
                আন্তর্জাতিক ডেলিভারি সময় (বাংলা)
              </label>
              <input
                type="text"
                value={draftKb.deliveryAndInstallation.intlDeliveryEtaBn}
                onChange={(e) =>
                  setDraftKb((prev) => ({
                    ...prev,
                    deliveryAndInstallation: {
                      ...prev.deliveryAndInstallation,
                      intlDeliveryEtaBn: e.target.value,
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">
                ঢাকার ভেতরে ইঞ্জিনিয়ার ইনস্টলেশন (BDT)
              </label>
              <input
                type="number"
                value={draftKb.deliveryAndInstallation.dhakaInstallationFeeBdt}
                onChange={(e) =>
                  setDraftKb((prev) => ({
                    ...prev,
                    deliveryAndInstallation: {
                      ...prev.deliveryAndInstallation,
                      dhakaInstallationFeeBdt: Math.max(
                        0,
                        Math.round(Number(e.target.value) || 0),
                      ),
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">
                ঢাকার বাইরে ইঞ্জিনিয়ার ইনস্টলেশন (BDT + যাতায়াত)
              </label>
              <input
                type="number"
                value={draftKb.deliveryAndInstallation.outsideDhakaInstallationFeeBdt}
                onChange={(e) =>
                  setDraftKb((prev) => ({
                    ...prev,
                    deliveryAndInstallation: {
                      ...prev.deliveryAndInstallation,
                      outsideDhakaInstallationFeeBdt: Math.max(
                        0,
                        Math.round(Number(e.target.value) || 0),
                      ),
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-bold"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live Draft AI Assistant Sandbox & Internal SOP Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-cyan-500/30 bg-[#0B1220] p-5 space-y-3">
          <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
            <Eye className="w-4 h-4" />
            <span>ড্রাফট প্রিভিউ টেস্ট (Draft AI Support Sandbox)</span>
          </div>
          <p className="text-xs text-slate-400">
            পাবলিশ করার আগে ড্রাফট মূল্যের ওপর ভিত্তি করে AI সহকারী কীভাবে উত্তর দেবে তা এখানে পরীক্ষা করুন।
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={previewTestQuery}
              onChange={(e) => setPreviewTestQuery(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleTestDraftPreview}
              disabled={testingPreview}
              className="px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{testingPreview ? 'টেস্ট হচ্ছে...' : 'প্রিভিউ টেস্ট'}</span>
            </button>
          </div>
          {previewReply && (
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 whitespace-pre-line leading-relaxed">
              {previewReply}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0B1220] p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <Lock className="w-4 h-4" />
            <span>অভ্যন্তরীণ সাপোর্ট ও টিকেটিং নিয়ম (Internal-Only SOP — পাবলিক /faq-তে গোপন)</span>
          </div>
          <p className="text-xs text-slate-400">
            এই অংশটি শুধুমাত্র অ্যাডমিন এবং AI সিস্টেম প্রম্পটে ব্যবহৃত হয়। পাবলিক `/faq`, `/help` বা `.txt` এক্সপোর্টে এটি কখনোই দেখানো হয় না।
          </p>
          <ul className="text-xs text-slate-300 space-y-1.5">
            <li>• পরিচয় নিয়ম: {draftKb.internalSop?.agentIdentityRule}</li>
            <li>
              • টিকেট ফলো-আপ: {draftKb.internalSop?.ticketIdleReminderMinutes ?? 15} মিনিট
              নিষ্ক্রিয় থাকলে রিমাইন্ডার এবং{' '}
              {draftKb.internalSop?.ticketUrgentEscalationMinutes ?? 30} মিনিটে হিউম্যান টিমে
              আর্জেন্ট এসকালেশন।
            </li>
            <li>
              • নিরাপত্তা নিষেধাজ্ঞা: পাসওয়ার্ড, OTP, মোবাইল ব্যাংকিং PIN বা সম্পূর্ণ কার্ড নম্বর
              কখনোই চাওয়া হবে না।
            </li>
          </ul>
        </div>
      </div>

      {/* Central RAG Knowledge Base Documents CRUD & Version History */}
      <AdminKbDocumentsSection adminHeaders={adminHeaders} />
    </div>
  );
};
