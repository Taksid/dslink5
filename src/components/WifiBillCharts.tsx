import React from 'react';
import { formatBdTaka, type MerchantDashboardAnalytics } from '../lib/wifiBillingTypes';

interface ChartsProps {
  charts: MerchantDashboardAnalytics['charts'];
}

export const WifiBillAnalyticsCharts: React.FC<ChartsProps> = ({ charts }) => {
  const maxDailyRev = Math.max(100, ...charts.dailyRevenue.map((d) => d.revenueBdt));
  const maxMonthlyRev = Math.max(100, ...charts.monthlyRevenue.map((m) => m.revenueBdt));
  const maxCustomers = Math.max(1, ...charts.customerGrowth.map((c) => c.totalCustomers));
  const totalMethodAmt = charts.paymentMethodBreakdown.reduce((s, m) => s + m.amountBdt, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 1. Daily Revenue Chart */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Daily Revenue (Last 7 Days)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Verified hotspot transactions in BDT</p>
          </div>
          <span className="text-xs font-mono tabular-nums text-sky-600 dark:text-sky-400">
            {formatBdTaka(charts.dailyRevenue.reduce((s, d) => s + d.revenueBdt, 0))}
          </span>
        </div>
        <div className="h-44 flex items-end gap-2 pt-4">
          {charts.dailyRevenue.map((d) => {
            const pct = Math.max(4, Math.round((d.revenueBdt / maxDailyRev) * 100));
            return (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 truncate max-w-full">
                  {d.revenueBdt > 0 ? formatBdTaka(d.revenueBdt) : '৳0'}
                </span>
                <div className="w-full h-28 flex items-end bg-slate-100 dark:bg-slate-800/60 rounded-md overflow-hidden p-0.5">
                  <div
                    className="w-full rounded bg-gradient-to-t from-blue-600 to-sky-400 transition-all duration-300"
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full">{d.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Monthly Revenue & DSLink Pay Fees */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Monthly Revenue (6 Months)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Gross collections & DSLink Pay fees</p>
          </div>
          <span className="text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatBdTaka(charts.monthlyRevenue.reduce((s, m) => s + m.revenueBdt, 0))}
          </span>
        </div>
        <div className="h-44 flex items-end gap-2.5 pt-4">
          {charts.monthlyRevenue.map((m) => {
            const pct = Math.max(4, Math.round((m.revenueBdt / maxMonthlyRev) * 100));
            return (
              <div key={m.month} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 truncate max-w-full">
                  {m.revenueBdt > 0 ? formatBdTaka(m.revenueBdt) : '৳0'}
                </span>
                <div className="w-full h-28 flex items-end bg-slate-100 dark:bg-slate-800/60 rounded-md overflow-hidden p-0.5">
                  <div
                    className="w-full rounded bg-gradient-to-t from-indigo-600 to-cyan-400 transition-all duration-300"
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full">{m.month}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Customer Growth */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Customer Growth</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Auto-registered & returning subscribers</p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
            {charts.customerGrowth[charts.customerGrowth.length - 1]?.totalCustomers ?? 0} total
          </span>
        </div>
        <div className="h-40 flex items-end gap-2 pt-2">
          {charts.customerGrowth.map((c) => {
            const pct = Math.max(6, Math.round((c.totalCustomers / maxCustomers) * 100));
            return (
              <div key={c.date} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {c.totalCustomers}
                </span>
                <div className="w-full h-24 flex items-end bg-slate-100 dark:bg-slate-800/60 rounded-md p-0.5">
                  <div
                    className="w-full rounded bg-emerald-500/85 dark:bg-emerald-400/85 transition-all"
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full">{c.date}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Package Performance & Payment Method Breakdown */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1220] p-5 space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Package Performance & Payment Breakdown</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Sales by package and Bangladesh payment rails</p>
        </div>

        <div className="space-y-2.5">
          {charts.packagePerformance.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create your first internet package to track conversion performance here.
            </p>
          ) : (
            charts.packagePerformance.slice(0, 4).map((pkg) => (
              <div key={pkg.packageId} className="flex items-center justify-between text-xs gap-3 py-1 border-b border-slate-100 dark:border-slate-800/80 last:border-0">
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{pkg.name}</span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                  {pkg.salesCount} sold · {formatBdTaka(pkg.revenueBdt)}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {charts.paymentMethodBreakdown.map((pm) => {
            const share = totalMethodAmt > 0 ? Math.round((pm.amountBdt / totalMethodAmt) * 100) : 0;
            return (
              <div key={pm.method} className="rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-2.5">
                <div className="text-[11px] font-medium text-slate-600 dark:text-slate-400">{pm.label}</div>
                <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {formatBdTaka(pm.amountBdt)}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-sky-600 dark:text-sky-400">
                  {pm.count} tx · {share}%
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
