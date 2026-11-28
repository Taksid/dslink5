import React, { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import {
  PUBLIC_BILLING_POLICY_PARAGRAPHS_BN,
  PUBLIC_BILLING_POLICY_PARAGRAPHS_EN,
  DSLinkPayTenPercentConfig,
  DEFAULT_DSLINK_PAY_TEN_PERCENT_CONFIG,
} from "../lib/subscriberBillingTypes";
import { Footer } from "../components/Footer";

export default function BillingPolicyPage() {
  const [tenPercentConfig, setTenPercentConfig] =
    useState<DSLinkPayTenPercentConfig>(DEFAULT_DSLINK_PAY_TEN_PERCENT_CONFIG);
  const [lang, setLang] = useState<"en" | "bn">("en");

  useEffect(() => {
    document.title =
      "Public Billing Policy — DevSpark Link (DEV SPARK SOFT LIMITED)";
    fetch("/api/billing/public-policy")
      .then((r) => r.json())
      .then((data) => {
        if (data?.tenPercentConfig) {
          setTenPercentConfig(data.tenPercentConfig);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Institutional Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <a href="/" className="flex items-center gap-3">
            <img
              src="/assets/brand/devspark-logo.jpg"
              alt="DevSpark Link"
              className="h-9 w-auto rounded-md border border-slate-200 object-contain bg-black px-1"
            />
            <div>
              <div className="text-base font-bold tracking-tight text-slate-900">
                DevSpark Link
              </div>
              <div className="text-xs font-medium text-slate-500">
                DEV SPARK SOFT LIMITED
              </div>
            </div>
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                lang === "en"
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang("bn")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                lang === "bn"
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              বাংলা
            </button>
            <a
              href="/Legal"
              className="ml-2 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === "bn" ? "আইনগত তথ্য ও নীতিমালা" : "Legal & Policies"}</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Policy Document */}
      <main className="mx-auto max-w-4xl px-6 py-8">
        <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-600">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <a href="/" className="hover:text-slate-900 hover:underline underline-offset-4">
                {lang === "bn" ? "হোম" : "Home"}
              </a>
            </li>
            <li aria-hidden="true" className="text-slate-400">/</li>
            <li>
              <a href="/Legal" className="hover:text-slate-900 hover:underline underline-offset-4">
                {lang === "bn" ? "আইনগত তথ্য ও নীতিমালা" : "Legal & Policies"}
              </a>
            </li>
            <li aria-hidden="true" className="text-slate-400">/</li>
            <li>
              <a href="/Legal#orders-payments" className="hover:text-slate-900 hover:underline underline-offset-4">
                {lang === "bn" ? "অর্ডার ও পেমেন্ট" : "Orders & Payments"}
              </a>
            </li>
            <li aria-hidden="true" className="text-slate-400">/</li>
            <li aria-current="page" className="font-semibold text-slate-900">
              {lang === "bn" ? "সাবস্ক্রাইবার বিলিং নীতিমালা" : "Subscriber Billing Policy"}
            </li>
          </ol>
          <a
            href="/Legal"
            className="inline-flex items-center gap-1.5 font-semibold text-slate-800 hover:text-slate-950 hover:underline underline-offset-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === "bn" ? "আইনগত তথ্য ও নীতিমালায় ফিরুন" : "Back to Legal & Policies"}</span>
          </a>
        </nav>

        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="border-b border-slate-200 pb-6">
            <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              SUBSCRIBER BILLING & PAYMENT TERMS · ASIA/DHAKA
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              Public Billing Policy
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Official subscriber billing, activation charge, monthly 29th
              cycle, and 4-day payment notice policy for{" "}
              <strong className="font-semibold text-slate-900">
                DevSpark Link
              </strong>{" "}
              (operated by{" "}
              <strong className="font-semibold text-slate-900">
                DEV SPARK SOFT LIMITED
              </strong>
              ).
            </p>
          </div>

          {/* Verbatim Required Policy Paragraphs (Always rendered in canonical English + optional Bangla toggle) */}
          <div className="mt-6 space-y-4">
            {PUBLIC_BILLING_POLICY_PARAGRAPHS_EN.map((paragraph, index) => (
              <div
                key={index}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-800"
              >
                <span className="mr-2 inline-block font-mono text-xs font-bold text-slate-500">
                  0{index + 1}.
                </span>
                {paragraph}
              </div>
            ))}
          </div>

          {lang === "bn" && (
            <div className="mt-8 border-t border-slate-200 pt-6">
              <h2 className="text-base font-bold text-slate-900">
                বিলিং নীতিমালা (বাংলা অনুবাদ)
              </h2>
              <div className="mt-4 space-y-3">
                {PUBLIC_BILLING_POLICY_PARAGRAPHS_BN.map((paragraph, index) => (
                  <div
                    key={index}
                    className="rounded-lg border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-800"
                  >
                    {paragraph}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Schedule & Payment Methods Reference Grid */}
          <div className="mt-8 grid gap-4 border-t border-slate-200 pt-6 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <h2 className="text-sm font-bold text-slate-900">
                Monthly Billing & 4-Day Notice Schedule (Asia/Dhaka)
              </h2>
              <ul className="mt-3 space-y-2 text-xs text-slate-700">
                <li>
                  <strong className="text-slate-900">
                    Day 1 (29th / Due Date):
                  </strong>{" "}
                  Monthly invoice issued and due on the 29th of each month (or
                  Feb 28 in a non-leap year; Feb 29 in a leap year).
                </li>
                <li>
                  <strong className="text-slate-900">
                    Day 2 (+1 Calendar Day):
                  </strong>{" "}
                  Payment overdue reminder sent if balance remains unpaid.
                </li>
                <li>
                  <strong className="text-slate-900">
                    Day 3 (+2 Calendar Days):
                  </strong>{" "}
                  Service suspension alert sent for unpaid balances.
                </li>
                <li>
                  <strong className="text-slate-900">
                    Day 4 (+3 Calendar Days):
                  </strong>{" "}
                  Final payment reminder sent and subscription flagged for
                  administrative suspension review.
                </li>
              </ul>
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <h2 className="text-sm font-bold text-slate-900">
                Accepted Payment Channels & DSLink Pay 10% Rule
              </h2>
              <ul className="mt-3 space-y-2 text-xs text-slate-700">
                <li>
                  <strong className="text-slate-900">
                    Pay with DSLink Pay:
                  </strong>{" "}
                  Pay via approved Bangla QR (bKash, Nagad, Rocket, Upay), Bank
                  Transfer, or Stripe-hosted Card checkout using your invoice’s
                  unique <code className="text-slate-900">/pay/&lt;token&gt;</code>{" "}
                  link.
                </li>
                <li>
                  <strong className="text-slate-900">Pay with Starlink:</strong>{" "}
                  For eligible monthly subscription invoices, customers may pay
                  directly at{" "}
                  <a
                    href="https://www.starlink.com/billing"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-blue-700 underline"
                  >
                    starlink.com/billing
                  </a>{" "}
                  and submit payment confirmation on their DevSpark Link invoice
                  page for verification.
                </li>
                <li>
                  <strong className="text-slate-900">
                    DSLink Pay 10% Rule Status:
                  </strong>{" "}
                  {tenPercentConfig.mode === "inactive"
                    ? "Currently inactive (standard invoice balance applies)."
                    : tenPercentConfig.mode === "surcharge"
                    ? "Active: 10% DSLink Pay processing surcharge applies and is itemized separately."
                    : tenPercentConfig.mode === "discount"
                    ? "Active: 10% DSLink Pay promotional discount credit applies and reduces the amount payable now."
                    : "Active: 10% DSLink Pay initial installment applies now; the remaining 90% balance stays open on the invoice."}
                </li>
              </ul>
            </div>
          </div>

          {/* Contact & Legal Footer */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-5 py-4 text-xs text-slate-600">
            <div>
              <strong className="text-slate-900">
                DEV SPARK SOFT LIMITED (DevSpark Link)
              </strong>{" "}
              · Billing & Support:{" "}
              <a
                href="mailto:sales@devsparksoft.com.bd"
                className="font-semibold text-slate-900 underline"
              >
                sales@devsparksoft.com.bd
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href="/Legal"
                className="font-semibold text-slate-900 underline"
              >
                {lang === "bn" ? "আইনগত তথ্য ও নীতিমালায় ফিরুন" : "Back to Legal & Policies"}
              </a>
              <a
                href="/support"
                className="font-semibold text-slate-900 underline"
              >
                Billing Support Desk
              </a>
              <a href="/" className="font-semibold text-slate-900 underline">
                Return to Storefront
              </a>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
