import React, { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, CreditCard, FileText } from 'lucide-react';
import {
  PUBLIC_BILLING_POLICY_PARAGRAPHS_BN,
  PUBLIC_BILLING_POLICY_PARAGRAPHS_EN,
  DSLinkPayTenPercentConfig,
  DEFAULT_DSLINK_PAY_TEN_PERCENT_CONFIG,
} from '../lib/subscriberBillingTypes';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';

export default function BillingPolicyPage() {
  const [tenPercentConfig, setTenPercentConfig] =
    useState<DSLinkPayTenPercentConfig>(DEFAULT_DSLINK_PAY_TEN_PERCENT_CONFIG);
  const [lang, setLang] = useState<'en' | 'bn'>('en');

  useEffect(() => {
    document.title = 'Public Billing Policy — DevSpark Link (DEV SPARK SOFT LIMITED)';
    fetch('/api/billing/public-policy')
      .then((r) => r.json())
      .then((data) => {
        if (data?.tenPercentConfig) {
          setTenPercentConfig(data.tenPercentConfig);
        }
      })
      .catch(() => {});
  }, []);

  const paragraphs =
    lang === 'bn' ? PUBLIC_BILLING_POLICY_PARAGRAPHS_BN : PUBLIC_BILLING_POLICY_PARAGRAPHS_EN;

  const tenPercentLabel =
    tenPercentConfig.mode === 'inactive'
      ? 'Standard 100% Balance'
      : tenPercentConfig.mode === 'surcharge'
      ? '10% DSLink Pay Surcharge Active'
      : tenPercentConfig.mode === 'discount'
      ? '10% DSLink Pay Discount Active'
      : '10% Initial Installment Active';

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col overflow-x-clip">
      <SiteHeader sectionLabel={lang === 'bn' ? 'বিলিং নীতিমালা' : 'Billing Policy'} />

      <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 min-w-0">
        {/* Top Header + Segmented Language Toggle */}
        <section className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-cyan-300">
                ASIA/DHAKA BILLING TERMS
              </p>
              <h1 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                {lang === 'bn' ? 'সাবস্ক্রাইবার বিলিং নীতিমালা' : 'Public Billing Policy'}
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-800 bg-[#04070c] p-1">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    lang === 'en' ? 'bg-cyan-400 text-[#04131a]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setLang('bn')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    lang === 'bn' ? 'bg-cyan-400 text-[#04131a]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  বাংলা
                </button>
              </div>
              <a
                href="/Legal"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 hover:border-cyan-400/60 px-3 py-2 text-xs font-semibold text-slate-200"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'আইনগত' : 'Legal'}</span>
              </a>
            </div>
          </div>

          {/* 3 Compact Key Facts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-800 bg-[#04070c] p-3">
              <div className="text-[11px] font-mono text-slate-400 uppercase">Due Date</div>
              <div className="text-white font-bold mt-0.5">29th of Every Month</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#04070c] p-3">
              <div className="text-[11px] font-mono text-slate-400 uppercase">Notice Window</div>
              <div className="text-white font-bold mt-0.5">4-Day Reminder Cycle</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#04070c] p-3">
              <div className="text-[11px] font-mono text-slate-400 uppercase">DSLink Pay Status</div>
              <div className="text-cyan-300 font-bold mt-0.5">{tenPercentLabel}</div>
            </div>
          </div>
        </section>

        {/* Verbatim Policy Clauses (Accordion) */}
        <details open className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-5 text-xs sm:text-sm">
          <summary className="cursor-pointer font-bold text-white select-none flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                {lang === 'bn'
                  ? `বিলিং নীতিমালা (${paragraphs.length} ধারা)`
                  : `Billing Policy Clauses (${paragraphs.length})`}
              </span>
            </span>
            <span className="text-[11px] font-mono text-cyan-300">Toggle</span>
          </summary>
          <div className="mt-4 pt-4 border-t border-slate-800 space-y-2.5">
            {paragraphs.map((paragraph, index) => (
              <div
                key={index}
                className="rounded-xl border border-slate-800 bg-[#04070c] p-3.5 text-xs sm:text-sm leading-relaxed text-slate-300"
              >
                <span className="mr-2 inline-block font-mono text-xs font-bold text-cyan-300">
                  0{index + 1}.
                </span>
                {paragraph}
              </div>
            ))}
          </div>
        </details>

        {/* Schedule & Accepted Payment Channels (Accordions) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <details className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 text-xs">
            <summary className="cursor-pointer font-bold text-white select-none flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <Calendar className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>4-Day Notice Schedule (Asia/Dhaka)</span>
              </span>
              <span className="text-[11px] font-mono text-slate-400">View</span>
            </summary>
            <ul className="mt-3 pt-3 border-t border-slate-800 space-y-2 text-slate-300">
              <li>
                <strong className="text-white">Day 1 (29th / Feb 28-29):</strong> Monthly invoice due.
              </li>
              <li>
                <strong className="text-white">Day 2 (+1 Day):</strong> Overdue reminder sent.
              </li>
              <li>
                <strong className="text-white">Day 3 (+2 Days):</strong> Service suspension alert sent.
              </li>
              <li>
                <strong className="text-white">Day 4 (+3 Days):</strong> Final reminder &amp; suspension review.
              </li>
            </ul>
          </details>

          <details className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 text-xs">
            <summary className="cursor-pointer font-bold text-white select-none flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Payment Channels &amp; Links</span>
              </span>
              <span className="text-[11px] font-mono text-slate-400">View</span>
            </summary>
            <ul className="mt-3 pt-3 border-t border-slate-800 space-y-2 text-slate-300">
              <li>
                <strong className="text-white">DSLink Pay:</strong> Bangla QR (bKash/Nagad/Rocket/Upay), Bank Transfer, or Card via <code>/pay/&lt;token&gt;</code>.
              </li>
              <li>
                <strong className="text-white">Starlink Billing:</strong>{' '}
                <a
                  href="https://www.starlink.com/billing"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-300 underline"
                >
                  starlink.com/billing
                </a>{' '}
                + submit confirmation on invoice page.
              </li>
              <li>
                <strong className="text-white">Support:</strong>{' '}
                <a href="mailto:sales@devsparksoft.com.bd" className="text-cyan-300 underline">
                  sales@devsparksoft.com.bd
                </a>{' '}
                ·{' '}
                <a href="/support" className="text-cyan-300 underline">
                  Support Desk
                </a>
              </li>
            </ul>
          </details>
        </div>
      </main>

      <Footer />
    </div>
  );
}
