import React from 'react';
import { XCircle, MessageCircle, ArrowLeft, RefreshCw, ShieldAlert } from 'lucide-react';
import { DSLinkLogo } from '../components/DSLinkLogo';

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
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between selection:bg-cyan-500 selection:text-black">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigateTo('/')}
            className="flex items-center gap-2 cursor-pointer focus:outline-none"
          >
            <DSLinkLogo variant="compact" label="DSLink" theme="dark" size="sm" />
          </button>
          <span className="text-xs font-mono uppercase tracking-wider text-rose-400 bg-rose-500/10 px-3 py-1 rounded-full border border-rose-500/20">
            Order Canceled / Expired
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-xl mx-auto px-4 py-12 text-center space-y-6">
        <div className="w-20 h-20 mx-auto rounded-3xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 shadow-xl shadow-rose-500/10 animate-bounce-slow">
          <XCircle className="w-10 h-10" aria-hidden="true" />
        </div>

        <div className="space-y-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            অর্ডারটি বাতিল করা হয়েছে (Order Canceled)
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            নির্ধারিত ২৪ ঘণ্টার মধ্যে ট্রানজেকশন আইডি (TrxID) বা পেমেন্ট নিশ্চিতকরণ জমা না দেওয়ায় এই অর্ডারটি স্বয়ংক্রিয়ভাবে বাতিল বা মেয়াদোত্তীর্ণ হয়ে গেছে।
          </p>
        </div>

        {/* Info Box */}
        <div className="p-4 rounded-2xl border border-rose-500/20 bg-rose-950/20 text-left space-y-2">
          <div className="flex items-center gap-2 text-rose-300 font-semibold text-sm">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>কারণ ও নিয়মাবলী (Reason & Policy)</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            ডিএসলিংক (DSLink) পেমেন্ট নীতি অনুযায়ী, অর্ডার প্লেস করার পর ২৪ ঘণ্টার মধ্যে পেমেন্ট রেফারেন্স বা TrxID ইনপুট না করলে স্টক রিজার্ভেশন বাতিল হয়ে যায়। পুনরায় অর্ডার করতে নতুন কার্ট তৈরি করুন।
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <a
            href="https://wa.me/8801326370218?text=Hello%20DSLink%20Support,%20my%20order%20was%20canceled%20and%20I%20need%20assistance."
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition"
          >
            <MessageCircle className="w-5 h-5" />
            <span>WhatsApp-এ যোগাযোগ করুন</span>
          </a>
          <button
            type="button"
            onClick={() => navigateTo('/kits')}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>নতুন অর্ডার করুন (Shop Kits)</span>
          </button>
        </div>

        <div>
          <button
            type="button"
            onClick={() => navigateTo('/')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>হোমপেজে ফিরে যান</span>
          </button>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-900/60 py-6 text-center text-xs text-slate-500">
        <p>DEV SPARK SOFT LIMITED · DEVSPARK LINK · Dhaka, Bangladesh</p>
      </footer>
    </div>
  );
};

export default OrderCanceledPage;
