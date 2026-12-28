import React from 'react';
import { XCircle, MessageCircle, ArrowLeft, RefreshCw, ShieldAlert } from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';

interface OrderCanceledPageProps {
  onNavigate?: (path: string) => void;
}

export const OrderCanceledPage: React.FC<OrderCanceledPageProps> = ({ onNavigate }) => {
  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      window.location.assign(path);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-200 font-sans flex flex-col overflow-x-clip">
      <SiteHeader sectionLabel="Order Canceled" onNavigate={onNavigate} />

      <main className="flex-1 w-full max-w-xl mx-auto px-4 py-12 text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
          <XCircle className="w-8 h-8" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <span className="inline-block text-[11px] font-mono uppercase tracking-wider text-rose-300 bg-rose-500/10 px-3 py-1 rounded-full border border-rose-500/20">
            Order Canceled / Expired
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            অর্ডারটি বাতিল করা হয়েছে (Order Canceled)
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            ২৪ ঘণ্টার মধ্যে পেমেন্ট/TrxID জমা না দেওয়ায় অর্ডারটি মেয়াদোত্তীর্ণ হয়েছে।
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigateTo('/kits')}
            className="w-full sm:w-auto min-h-[46px] px-6 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#04131a] font-bold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Shop Kits</span>
          </button>
          <a
            href="https://wa.me/8801326370218?text=Hello%20DSLink%20Support,%20my%20order%20was%20canceled%20and%20I%20need%20assistance."
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto min-h-[46px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp Support</span>
          </a>
        </div>

        <details className="rounded-xl border border-slate-800 bg-[#0b0f17] p-4 text-left text-xs text-slate-300">
          <summary className="cursor-pointer font-semibold text-white select-none flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>কারণ ও নীতিমালা (Policy Details)</span>
            </span>
            <span className="text-[11px] font-mono text-slate-400">Details</span>
          </summary>
          <p className="mt-2.5 pt-2.5 border-t border-slate-800 leading-relaxed">
            ডিএসলিংক (DSLink) পেমেন্ট নীতি অনুযায়ী, অর্ডার প্লেস করার পর ২৪ ঘণ্টার মধ্যে পেমেন্ট রেফারেন্স বা TrxID ইনপুট না করলে স্টক রিজার্ভেশন বাতিল হয়ে যায়। পুনরায় অর্ডার করতে নতুন কার্ট তৈরি করুন।
          </p>
        </details>

        <div>
          <button
            type="button"
            onClick={() => navigateTo('/')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-cyan-300 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default OrderCanceledPage;
