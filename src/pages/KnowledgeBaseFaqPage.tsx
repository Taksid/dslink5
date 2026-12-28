import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  MessageSquare,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  Truck,
  Video,
  Wifi,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import {
  calculateRentalQuotes,
  createDefaultKnowledgeBaseRecord,
  formatBdt,
  sanitizePublicKnowledgeBase,
  type DSLinkKBFaqItem,
  type PublicKnowledgeBaseResponse,
} from '../lib/knowledgeBaseConfig';
import { PRICING_UPDATED_EVENT } from '../lib/pricingConfig';

import { OPEN_DSLINK_AI_CHAT_EVENT } from '../lib/chatEvents';

export { OPEN_DSLINK_AI_CHAT_EVENT };

interface KnowledgeBaseFaqPageProps {
  onNavigate?: (path: string) => void;
}

type KnowledgeViewTab = 'faq' | 'pricing' | 'guide' | 'rental' | 'policies';

export const KnowledgeBaseFaqPage: React.FC<KnowledgeBaseFaqPageProps> = ({
  onNavigate,
}) => {
  const [lang, setLang] = useState<'bn' | 'en'>('bn');
  const [activeTab, setActiveTab] = useState<KnowledgeViewTab>('faq');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedFaqIds, setExpandedFaqIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  const defaultRecord = useMemo(() => createDefaultKnowledgeBaseRecord(), []);
  const [data, setData] = useState<PublicKnowledgeBaseResponse>(() => ({
    kb: sanitizePublicKnowledgeBase(defaultRecord),
    rentalQuotes: calculateRentalQuotes(defaultRecord.rental, defaultRecord.plans),
    metaIntegration: {
      publicFaqUrl: 'https://devsparksoft.com.bd/faq',
      publicHelpUrl: 'https://devsparksoft.com.bd/help',
      txtExportUrl: '/api/knowledge-base/export.txt',
      autoSyncConnected: false,
      syncModeLabelBn:
        'ম্যানুয়াল URL ও TXT এক্সপোর্ট মোড (Meta Business Suite-এ /faq URL বা .txt ফাইল যোগ করুন)',
      syncModeLabelEn:
        'Manual URL & TXT Export Mode (Add /faq URL or upload .txt in Meta Business Suite)',
    },
  }));

  const fetchPublishedKnowledgeBase = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/knowledge-base', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json?.kb) {
          setData({
            kb: json.kb,
            rentalQuotes:
              json.rentalQuotes ||
              calculateRentalQuotes(json.kb.rental, json.kb.plans),
            metaIntegration: json.metaIntegration || data.metaIntegration,
          });
        }
      }
    } catch {
      // Keep fallback published snapshot
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPublishedKnowledgeBase();
    const handlePricingOrKbUpdate = () => {
      fetchPublishedKnowledgeBase();
    };
    window.addEventListener(PRICING_UPDATED_EVENT, handlePricingOrKbUpdate);
    window.addEventListener('dslink:knowledge-base-updated', handlePricingOrKbUpdate);
    return () => {
      window.removeEventListener(PRICING_UPDATED_EVENT, handlePricingOrKbUpdate);
      window.removeEventListener(
        'dslink:knowledge-base-updated',
        handlePricingOrKbUpdate,
      );
    };
  }, []);

  const { kb, rentalQuotes } = data;

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return kb.faqs.filter((item: DSLinkKBFaqItem) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.qBn.toLowerCase().includes(q) ||
        item.aBn.toLowerCase().includes(q) ||
        item.qEn.toLowerCase().includes(q) ||
        item.aEn.toLowerCase().includes(q)
      );
    });
  }, [kb.faqs, searchQuery, selectedCategory]);

  const toggleFaq = (id: string) => {
    setExpandedFaqIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const triggerAIChat = (prompt?: string) => {
    window.dispatchEvent(
      new CustomEvent(OPEN_DSLINK_AI_CHAT_EVENT, {
        detail: { prompt: prompt || '' },
      }),
    );
  };

  const categories = [
    { id: 'all', labelBn: 'সব প্রশ্ন', labelEn: 'All Topics' },
    { id: 'pricing', labelBn: 'হার্ডওয়্যার দাম ও মাসিক বিল', labelEn: 'Hardware & Monthly Bill' },
    { id: 'roaming', labelBn: 'Normal vs Special Long-Term Roam', labelEn: 'Normal vs Special Long-Term Roam' },
    { id: 'recommendation', labelBn: 'ব্যবহার অনুযায়ী কিট নির্বাচন', labelEn: 'Kit Recommendation Guide' },
    { id: 'rental', labelBn: 'Rental Kit ও সীমাবদ্ধতা', labelEn: 'Rental Kit & Restrictions' },
    { id: 'delivery', labelBn: 'ডেলিভারি ও ইনস্টলেশন', labelEn: 'Delivery & Setup' },
    { id: 'payment', labelBn: 'পেমেন্ট ও বিলিং', labelEn: 'Payment & Billing' },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 flex flex-col overflow-x-clip">
      <SiteHeader onNavigate={onNavigate} />

      <main
        id="main-content"
        className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 min-w-0"
      >
        {/* Compact Masthead + Controls */}
        <section className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-2 text-cyan-300 text-xs font-mono">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? `DEVSPARK LINK KB • v${kb.version}`
                    : `DEVSPARK LINK KB • v${kb.version}`}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {lang === 'bn' ? 'সাহায্য ও প্রশ্নোত্তর (FAQ)' : 'Help & FAQ'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Language Segmented Control */}
              <div className="inline-flex rounded-lg bg-[#04070c] border border-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => setLang('bn')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${
                    lang === 'bn'
                      ? 'bg-cyan-400 text-[#04131a]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${
                    lang === 'en'
                      ? 'bg-cyan-400 text-[#04131a]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  English
                </button>
              </div>

              <button
                type="button"
                onClick={() => triggerAIChat()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-xs transition"
              >
                <Bot className="w-4 h-4" />
                <span>{lang === 'bn' ? 'AI সহকারী' : 'Ask DSLink AI'}</span>
              </button>

              <a
                href={kb.brand.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-[#04070c] hover:border-cyan-400 text-slate-200 font-semibold text-xs transition"
              >
                <MessageSquare className="w-4 h-4 text-emerald-400" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          {kb.announcement && (
            <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-amber-200">
                {lang === 'bn' ? kb.announcement.titleBn : kb.announcement.titleEn}
              </span>
              <a
                href={kb.announcement.officialVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-amber-300 hover:underline shrink-0"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'ভিডিও' : 'Video'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* Segmented Section Tabs */}
          <div className="flex flex-wrap gap-1.5 border-t border-slate-800 pt-3">
            {[
              { id: 'faq' as const, labelBn: 'প্রশ্নোত্তর (FAQ)', labelEn: 'FAQ' },
              { id: 'pricing' as const, labelBn: 'হার্ডওয়্যার ও প্ল্যান', labelEn: 'Hardware & Plans' },
              { id: 'guide' as const, labelBn: 'কিট গাইড', labelEn: 'Kit Guide' },
              { id: 'rental' as const, labelBn: 'রেন্টাল হিসাব', labelEn: 'Rental Math' },
              { id: 'policies' as const, labelBn: 'ডেলিভারি ও নীতি', labelEn: 'Delivery & Policies' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  activeTab === tab.id
                    ? 'bg-cyan-400 text-[#04131a]'
                    : 'bg-[#04070c] border border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {lang === 'bn' ? tab.labelBn : tab.labelEn}
              </button>
            ))}
          </div>
        </section>

        {/* TAB: Hardware & Monthly Plans */}
        {activeTab === 'pricing' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5 text-cyan-400" />
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  {lang === 'bn'
                    ? '১. বর্তমান এককালীন হার্ডওয়্যার মূল্য (Purchase Kits)'
                    : '1. Current Hardware Purchase Prices'}
                </h2>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-md bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 font-medium">
                {lang === 'bn' ? 'মাসিক প্ল্যান আলাদা' : 'Monthly plan separate'}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-400">
              {lang === 'bn'
                ? 'কেনা কিটে কোনো মাসিক হার্ডওয়্যার ভাড়া নেই (৳0/মাস)। পুরনো বিজ্ঞাপনের মূল্য অকার্যকর; ২ ডিসেম্বর ২০২৬ থেকে নিচের মূল্যগুলোই কার্যকর:'
                : 'Purchased hardware kits have no monthly hardware rental fee (৳0/month). Effective 2 December 2026:'}
            </p>

            <div className="space-y-3">
              {kb.kits.map((kit) => (
                <div
                  key={kit.id}
                  className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-4 space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="font-bold text-white text-sm sm:text-base">
                      {lang === 'bn' ? kit.nameBn : kit.nameEn}
                    </div>
                    <div className="sm:text-right shrink-0">
                      <span className="text-lg font-extrabold text-cyan-400">
                        {formatBdt(kit.oneTimePriceBdt)}
                      </span>
                      <span className="ml-1.5 text-[11px] text-slate-400">
                        {lang === 'bn' ? '(এককালীন)' : '(one-time)'}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-slate-300">
                    {lang === 'bn' ? kit.bestForBn : kit.bestForEn}
                  </div>
                  {kit.supportedPlansBn && (
                    <div className="text-[11px] text-emerald-300/90">
                      <strong>
                        {lang === 'bn' ? 'সমর্থিত প্ল্যান: ' : 'Supported Plans: '}
                      </strong>
                      {lang === 'bn' ? kit.supportedPlansBn : kit.supportedPlansEn}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400">
                    {lang === 'bn' ? kit.notesBn : kit.notesEn}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Monthly Subscription & Roaming Plans */}
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Wifi className="w-5 h-5 text-emerald-400" />
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  {lang === 'bn'
                    ? '২. মাসিক সাবস্ক্রিপশন ও রোমিং প্ল্যান'
                    : '2. Monthly Subscription & Roaming Plans'}
                </h2>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-medium">
                {lang === 'bn' ? 'হার্ডওয়্যার দাম আলাদা' : 'Hardware price separate'}
              </span>
            </div>

            <div className="space-y-3">
              {kb.plans.map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-4 space-y-2 ${
                    plan.id === 'dslink-special-roam'
                      ? 'border-amber-500/40 bg-amber-500/5'
                      : 'border-slate-800/90 bg-slate-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-white text-sm sm:text-base">
                        {lang === 'bn' ? plan.nameBn : plan.nameEn}
                      </span>
                      {plan.id === 'dslink-special-roam' && (
                        <span className="ml-2 text-[11px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold">
                          Launch: 2 Dec 2026
                        </span>
                      )}
                    </div>
                    <div className="text-base sm:text-lg font-extrabold text-emerald-400 shrink-0">
                      {formatBdt(plan.monthlyPriceBdt)}
                      <span className="text-xs font-normal text-slate-400">
                        {lang === 'bn' ? '/মাস' : '/mo'}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    {lang === 'bn' ? plan.usageScopeBn : plan.usageScopeEn}
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {lang === 'bn'
                      ? plan.eligibilityRulesBn
                      : plan.eligibilityRulesEn}
                  </p>
                  {plan.newKitPathBn && (
                    <div className="pt-1 text-[11px] text-cyan-300/90 border-t border-slate-800">
                      {lang === 'bn' ? plan.newKitPathBn : plan.newKitPathEn}
                    </div>
                  )}
                  {plan.olderKitVerificationBn && (
                    <div className="pt-1 text-[11px] text-amber-300/90 border-t border-amber-500/20">
                      {lang === 'bn'
                        ? plan.olderKitVerificationBn
                        : plan.olderKitVerificationEn}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
        )}

        {/* TAB: Customer Recommendation Logic Matrix */}
        {activeTab === 'guide' && kb.recommendationRules && kb.recommendationRules.length > 0 && (
          <section className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <Compass className="w-5 h-5 text-emerald-400" />
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  {lang === 'bn'
                    ? '৩. ব্যবহারের স্থান ও ধরন অনুযায়ী সঠিক কিট ও প্ল্যান সুপারিশ গাইড'
                    : '3. Customer Recommendation Guide (Where & How You Use Starlink)'}
                </h2>
                <p className="text-xs text-slate-400">
                  {lang === 'bn'
                    ? 'রোমিং প্রয়োজন এমন কোনো গ্রাহককে কখনোই রেন্টাল হার্ডওয়্যার সুপারিশ করা হয় না।'
                    : 'Rental hardware is never recommended for customers who require roaming.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {kb.recommendationRules.map((rule) => (
                <div
                  key={rule.useCaseId}
                  className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2 text-xs"
                >
                  <div className="font-bold text-emerald-300 text-sm">
                    {lang === 'bn' ? rule.useCaseBn : rule.useCaseEn}
                  </div>
                  <div className="text-slate-200">
                    <span className="text-slate-400">
                      {lang === 'bn' ? 'সুপারিশকৃত হার্ডওয়্যার: ' : 'Recommended Hardware: '}
                    </span>
                    <strong>
                      {lang === 'bn'
                        ? rule.recommendedHardwareBn
                        : rule.recommendedHardwareEn}
                    </strong>
                  </div>
                  <div className="text-slate-200">
                    <span className="text-slate-400">
                      {lang === 'bn' ? 'সুপারিশকৃত প্ল্যান: ' : 'Recommended Plan: '}
                    </span>
                    <strong>
                      {lang === 'bn'
                        ? rule.recommendedPlanBn
                        : rule.recommendedPlanEn}
                    </strong>
                  </div>
                  <div className="text-[11px] text-amber-300/90">
                    *{' '}
                    {lang === 'bn'
                      ? rule.importantRestrictionBn
                      : rule.importantRestrictionEn}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB: Rental Kit Calculator Table */}
        {activeTab === 'rental' && (
        <section className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                {lang === 'bn'
                  ? '৪. Rental Kit — প্রথম মাস ও পরবর্তী মাসের হিসাব এবং সীমাবদ্ধতা'
                  : '4. Rental Kit — First-Month & Recurring Breakdown and Restrictions'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {lang === 'bn'
                  ? kb.rental.restrictionsNoteBn
                  : kb.rental.restrictionsNoteEn}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                triggerAIChat(
                  lang === 'bn'
                    ? 'Rental Kit নিলে প্রথম মাসে এবং পরের মাসে মোট কত টাকা লাগবে?'
                    : 'How much does the Rental Kit cost in the first month and subsequent months?',
                )
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-semibold transition shrink-0"
            >
              <Bot className="w-4 h-4" />
              <span>
                {lang === 'bn'
                  ? 'চ্যাটে রেন্টাল সম্পর্কে জানুন'
                  : 'Ask AI About Rental'}
              </span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-3 px-3 font-semibold">
                    {lang === 'bn' ? 'রেন্টাল প্ল্যান' : 'Rental Plan'}
                  </th>
                  <th className="py-3 px-3 font-semibold">
                    {lang === 'bn'
                      ? 'প্রাথমিক অ্যাক্টিভেশন ফি'
                      : 'Initial Activation Fee'}
                  </th>
                  <th className="py-3 px-3 font-semibold">
                    {lang === 'bn'
                      ? 'মাসিক হার্ডওয়্যার ভাড়া'
                      : 'Monthly Hardware Rent'}
                  </th>
                  <th className="py-3 px-3 font-semibold">
                    {lang === 'bn' ? 'মাসিক সাবস্ক্রিপশন' : 'Monthly Plan Fee'}
                  </th>
                  <th className="py-3 px-3 font-semibold text-cyan-300">
                    {lang === 'bn' ? 'প্রথম মাসে মোট' : 'First-Month Total'}
                  </th>
                  <th className="py-3 px-3 font-semibold text-emerald-300">
                    {lang === 'bn'
                      ? 'পরবর্তী মাসগুলোতে/মাস'
                      : 'Subsequent Months'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {rentalQuotes.map((row) => (
                  <tr key={row.planId} className="hover:bg-slate-900/40">
                    <td className="py-3.5 px-3 font-bold text-white">
                      Rental Kit +{' '}
                      {lang === 'bn' ? row.planNameBn : row.planNameEn}
                    </td>
                    <td className="py-3.5 px-3 text-slate-200">
                      {formatBdt(row.activationFeeBdt)}
                    </td>
                    <td className="py-3.5 px-3 text-slate-200">
                      {formatBdt(row.monthlyKitRentBdt)}
                      {lang === 'bn' ? '/মাস' : '/mo'}
                    </td>
                    <td className="py-3.5 px-3 text-slate-200">
                      {formatBdt(row.monthlyPlanBdt)}
                      {lang === 'bn' ? '/মাস' : '/mo'}
                    </td>
                    <td className="py-3.5 px-3 font-extrabold text-cyan-400 text-base">
                      {formatBdt(row.firstMonthTotalBdt)}
                    </td>
                    <td className="py-3.5 px-3 font-extrabold text-emerald-400 text-base">
                      {formatBdt(row.monthlyRecurringTotalBdt)}
                      {lang === 'bn' ? '/মাস' : '/mo'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        )}

        {/* TAB: Delivery, Payment & Coverage */}
        {activeTab === 'policies' && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
              <Truck className="w-4 h-4" />
              <span>
                {lang === 'bn'
                  ? 'ডেলিভারি ও ইঞ্জিনিয়ার ইনস্টলেশন'
                  : 'Delivery & Engineer Installation'}
              </span>
            </div>
            <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed">
              <li>
                •{' '}
                {lang === 'bn'
                  ? `বাংলাদেশে ডেলিভারি: আনুমানিক ${kb.deliveryAndInstallation.bdDeliveryEtaBn}`
                  : `Bangladesh Delivery: Estimated ${kb.deliveryAndInstallation.bdDeliveryEtaEn}`}
              </li>
              <li>
                •{' '}
                {lang === 'bn'
                  ? `আন্তর্জাতিক ডেলিভারি: আনুমানিক ${kb.deliveryAndInstallation.intlDeliveryEtaBn}`
                  : `International Delivery: Estimated ${kb.deliveryAndInstallation.intlDeliveryEtaEn}`}
              </li>
              <li>
                •{' '}
                {lang === 'bn'
                  ? `ঢাকায় ইঞ্জিনিয়ার ইনস্টলেশন: ${formatBdt(kb.deliveryAndInstallation.dhakaInstallationFeeBdt)}`
                  : `Engineer Installation (Dhaka): ${formatBdt(kb.deliveryAndInstallation.dhakaInstallationFeeBdt)}`}
              </li>
              <li>
                •{' '}
                {lang === 'bn'
                  ? `ঢাকার বাইরে ইনস্টলেশন: ${formatBdt(kb.deliveryAndInstallation.outsideDhakaInstallationFeeBdt)} + ${kb.deliveryAndInstallation.outsideDhakaTravelNoteBn}`
                  : `Outside Dhaka Installation: ${formatBdt(kb.deliveryAndInstallation.outsideDhakaInstallationFeeBdt)} + ${kb.deliveryAndInstallation.outsideDhakaTravelNoteEn}`}
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {lang === 'bn'
                  ? 'পেমেন্ট, বিলিং ও লাইফটাইম সাপোর্ট'
                  : 'Payment, Billing & Lifetime Support'}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {lang === 'bn' ? kb.policies.paymentBn : kb.policies.paymentEn}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              {lang === 'bn' ? kb.policies.warrantyBn : kb.policies.warrantyEn}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
              <Globe className="w-4 h-4" />
              <span>
                {lang === 'bn'
                  ? 'আন্তর্জাতিক কভারেজ ও রোমিং নীতিমালা'
                  : 'International Coverage & Roaming Policy'}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {lang === 'bn'
                ? kb.policies.foreignAndOceanDisclaimerBn
                : kb.policies.foreignAndOceanDisclaimerEn}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href={kb.brand.coverageMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:underline"
              >
                <span>Starlink Coverage Map</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={kb.brand.officialAnnouncementVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:underline"
              >
                <span>Official Roaming Video</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </section>
        )}

        {/* TAB: Interactive Public FAQs */}
        {activeTab === 'faq' && (
        <section className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <HelpCircle className="w-6 h-6 text-cyan-400" />
              <div>
                <h2 className="text-xl font-bold text-white">
                  {lang === 'bn'
                    ? 'সচরাচর জিজ্ঞাসিত প্রশ্নোত্তর (Public FAQ)'
                    : 'Frequently Asked Questions (Public FAQ)'}
                </h2>
                <p className="text-xs text-slate-400">
                  {lang === 'bn'
                    ? '২ ডিসেম্বর ২০২৬-এর মাস্টার নলেজ বেস ও কেন্দ্রীয় ক্যাটালগ থেকে স্বয়ংক্রিয়ভাবে আপডেটেড'
                    : 'Automatically synchronized from the 2 December 2026 Master Knowledge Base'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative flex-1 sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'প্রশ্ন খুঁজুন (যেমন: দাম, Special Roam, রেন্টাল)...'
                      : 'Search FAQ (e.g., prices, Special Roam, rental)...'
                  }
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <a
                href="/api/knowledge-base/export.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition shrink-0"
                title="Customer-safe FAQ .txt export for Meta Business AI"
              >
                <FileText className="w-3.5 h-3.5 text-cyan-400" />
                <span>FAQ .txt</span>
              </a>
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  selectedCategory === cat.id
                    ? 'bg-cyan-400 text-[#04131a]'
                    : 'bg-[#04070c] text-slate-300 border border-slate-800 hover:border-slate-700'
                }`}
              >
                {lang === 'bn' ? cat.labelBn : cat.labelEn}
              </button>
            ))}
          </div>

          {/* FAQ Accordion List */}
          <div className="space-y-3">
            {filteredFaqs.map((faq) => {
              const isOpen = Boolean(expandedFaqIds[faq.id]);
              return (
                <div
                  key={faq.id}
                  className="rounded-xl border border-slate-800/90 bg-[#04070c] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(faq.id)}
                    className="w-full px-4 sm:px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-900/80 transition"
                  >
                    <span className="font-semibold text-sm sm:text-base text-white">
                      {lang === 'bn' ? faq.qBn : faq.qEn}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-cyan-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-4 sm:px-5 pb-4 pt-1 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800/60 space-y-2">
                      <p>{lang === 'bn' ? faq.aBn : faq.aEn}</p>
                      <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span>{lang === 'bn' ? faq.qEn : faq.qBn}</span>
                        <button
                          type="button"
                          onClick={() =>
                            triggerAIChat(lang === 'bn' ? faq.qBn : faq.qEn)
                          }
                          className="text-cyan-400 hover:underline font-medium"
                        >
                          {lang === 'bn'
                            ? 'AI সহকারীর সাথে কথা বলুন →'
                            : 'Ask AI Assistant →'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>
                {lang === 'bn'
                  ? `সর্বশেষ সিঙ্ক: ${new Date(kb.publishedAt).toLocaleString('bn-BD')}`
                  : `Last synced: ${new Date(kb.publishedAt).toLocaleString('en-US')}`}
              </span>
            </div>
            <button
              type="button"
              onClick={fetchPublishedKnowledgeBase}
              disabled={loading}
              className="inline-flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              <span>
                {lang === 'bn'
                  ? 'রিফ্রেশ করুন'
                  : 'Refresh Live Prices'}
              </span>
            </button>
          </div>
        </section>
        )}
      </main>

      <Footer />
    </div>
  );
};
