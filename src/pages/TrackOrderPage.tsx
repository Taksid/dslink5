import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MessageCircle,
  Package,
  Search,
  Truck,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import {
  BrandLogo,
  BrandLogoStrip,
  GenericMethodBadge,
  matchBrandIdFromName,
} from '../components/BrandLogo';
import { formatBdt } from '../lib/pricingConfig';
import { getSupabaseBrowserClient } from '../lib/supabaseBrowser';

interface TrackOrderPageProps {
  onNavigate?: (path: string) => void;
  onBackToMainSite?: () => void;
}

interface TrackedOrderStatus {
  orderId: string;
  status?: string;
  paymentStatus?: string;
  fulfillmentStatus?: string;
  paymentMethod?: string;
  countryCode?: string;
  carriers?: string[];
  productName?: string;
  subtotal?: number;
  shippingFee?: number;
  totalAmount?: number;
  createdAt?: string;
}

export const TrackOrderPage: React.FC<TrackOrderPageProps> = ({
  onNavigate,
  onBackToMainSite,
}) => {
  const [orderIdInput, setOrderIdInput] = useState('');
  const [contactInput, setContactInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrderStatus | null>(null);
  const [myOrders, setMyOrders] = useState<TrackedOrderStatus[]>([]);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  const getBearerHeaders = async (): Promise<Record<string, string>> => {
    try {
      const sb = getSupabaseBrowserClient();
      if (!sb) return {};
      const { data } = await sb.auth.getSession();
      const token = data?.session?.access_token;
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
      return {};
    }
  };

  const lookupOrder = async (rawId: string, rawContact?: string, accessTokenParam?: string) => {
    const cleaned = rawId.trim();
    if (!cleaned) {
      setError('অনুগ্রহ করে আপনার Order ID লিখুন (যেমন: DSL-XXXX)।');
      setOrder(null);
      return;
    }

    setLoading(true);
    setError(null);
    setOrder(null);
    try {
      const params = new URLSearchParams();
      const contact = String(rawContact ?? contactInput).trim();
      if (accessTokenParam) {
        params.set('token', accessTokenParam);
      } else if (contact) {
        if (contact.includes('@')) {
          params.set('email', contact);
        } else {
          params.set('phone', contact);
        }
      }
      const query = params.toString() ? `?${params.toString()}` : '';
      const headers = await getBearerHeaders();
      const res = await fetch(`/api/orders/${encodeURIComponent(cleaned)}/status${query}`, {
        headers,
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.order) {
        setError(
          data?.error ||
            'এই Order ID খুঁজে পাওয়া যায়নি। অর্ডার নম্বর ও মোবাইল নম্বর পুনরায় যাচাই করুন অথবা WhatsApp সাপোর্টে যোগাযোগ করুন।'
        );
        return;
      }
      setOrder(data.order);
    } catch {
      setError('সার্ভারের সাথে সংযোগ করা যায়নি। একটু পরে আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const initialId = params.get('orderId') || params.get('id') || '';
    const initialContact = params.get('phone') || params.get('email') || '';
    const initialToken = params.get('token') || '';
    if (initialContact.trim()) {
      setContactInput(initialContact.trim());
    }
    if (initialId.trim()) {
      setOrderIdInput(initialId.trim());
      lookupOrder(initialId.trim(), initialContact.trim(), initialToken.trim());
    }

    // Load authenticated customer's own orders if signed in with Supabase Auth
    (async () => {
      try {
        const sb = getSupabaseBrowserClient();
        if (!sb) return;
        const { data } = await sb.auth.getSession();
        const session = data?.session;
        if (!session?.access_token) return;
        setSignedInEmail(session.user?.email || null);
        const res = await fetch('/api/my-orders', {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: 'no-store',
        });
        const payload = await res.json().catch(() => ({}));
        if (res.ok && payload?.success && Array.isArray(payload.orders)) {
          setMyOrders(payload.orders);
        }
      } catch {
        // Silent fallback for guest visitors
      }
    })();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookupOrder(orderIdInput, contactInput);
  };

  const isBangladeshOrder = !order?.countryCode || order.countryCode.toUpperCase() === 'BD';
  const matchedCarriers = (order?.carriers || [])
    .map((c) => ({ raw: c, brand: matchBrandIdFromName(c) }))
    .filter((c) => Boolean(c.raw));

  return (
    <div className="min-h-[100dvh] bg-[#04070c] text-slate-100 font-sans flex flex-col overflow-x-clip">
      <SiteHeader onNavigate={onNavigate} onBackToMainSite={onBackToMainSite} />

      <main
        id="main-content"
        className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-5 sm:py-10 space-y-5 sm:space-y-8 min-w-0"
      >
        <section className="rounded-2xl border border-slate-800 bg-[#0b0f17] p-4 sm:p-7 space-y-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-300">
              <Truck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>DSLink Order &amp; Courier Tracking</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold text-white tracking-tight">
              Track Your Starlink Order
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              Enter your DSLink Order ID and the mobile number or email used at checkout to securely
              check live payment verification, dispatch progress, and courier status.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="relative sm:col-span-5 min-w-0">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={orderIdInput}
                onChange={(e) => setOrderIdInput(e.target.value)}
                placeholder="Order ID (e.g. DSL-10001)"
                aria-label="Order ID"
                className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-slate-700 bg-[#04070c] text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div className="sm:col-span-4 min-w-0">
              <input
                type="text"
                value={contactInput}
                onChange={(e) => setContactInput(e.target.value)}
                placeholder="Mobile Number or Email"
                aria-label="Order Mobile Number or Email"
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-700 bg-[#04070c] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="sm:col-span-3 min-h-[48px] px-5 py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-[#04131a] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
            >
              <Package className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{loading ? 'Checking...' : 'Track Order'}</span>
            </button>
          </form>

          {signedInEmail && myOrders.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-[#04070c] p-4 space-y-3">
              <div className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                Your Orders ({signedInEmail})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {myOrders.map((item) => (
                  <button
                    key={item.orderId}
                    type="button"
                    onClick={() => {
                      setOrderIdInput(item.orderId);
                      setOrder(item);
                      setError(null);
                    }}
                    className="text-left rounded-lg border border-slate-800 hover:border-cyan-500/40 bg-[#0b0f17] p-3 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">{item.orderId}</span>
                      <span className="text-[11px] font-mono text-emerald-300">
                        {item.paymentStatus || item.status || 'Pending'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-200 truncate mt-1">
                      {item.productName || 'Starlink Hardware Order'}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/35 p-4 text-xs sm:text-sm text-rose-200 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {order && (
            <div className="rounded-xl border border-cyan-500/35 bg-[#04070c] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <div className="text-[11px] font-mono uppercase text-slate-400">Order ID</div>
                  <div className="text-base sm:text-lg font-mono font-bold text-cyan-300">
                    {order.orderId}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-950/70 border border-emerald-500/35 text-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Payment: {order.paymentStatus || order.status || 'Pending'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-950/70 border border-sky-500/35 text-sky-200">
                    <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Fulfillment: {order.fulfillmentStatus || 'Processing'}</span>
                  </span>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                <div>
                  <dt className="text-slate-400">Hardware / Order Item</dt>
                  <dd className="text-white font-semibold mt-0.5">
                    {order.productName || 'Starlink Hardware Order'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Order Total</dt>
                  <dd className="text-white font-mono font-bold mt-0.5">
                    {typeof order.totalAmount === 'number' ? formatBdt(order.totalAmount) : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400 mb-1">Courier Partner</dt>
                  <dd>
                    {matchedCarriers.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {matchedCarriers.map((c) =>
                          c.brand ? (
                            <BrandLogo
                              key={c.raw}
                              brand={c.brand}
                              size="xs"
                              surface="dark"
                              showLabel
                              labelText={c.raw}
                            />
                          ) : (
                            <span
                              key={c.raw}
                              className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-xs"
                            >
                              {c.raw}
                            </span>
                          )
                        )}
                      </div>
                    ) : (
                      <BrandLogoStrip
                        brands={isBangladeshOrder ? ['steadfast', 'pathao'] : ['dhl', 'fedex']}
                        size="xs"
                        surface="dark"
                        showLabels
                      />
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400 mb-1">Payment Method</dt>
                  <dd className="flex flex-wrap items-center gap-1.5">
                    {(() => {
                      const matchedPay = matchBrandIdFromName(order.paymentMethod);
                      if (matchedPay) {
                        return (
                          <BrandLogo
                            brand={matchedPay}
                            size="xs"
                            surface="dark"
                            showLabel
                            labelText={order.paymentMethod}
                          />
                        );
                      }
                      const lower = String(order.paymentMethod || '').toLowerCase();
                      if (lower.includes('cod') || lower.includes('cash')) {
                        return <GenericMethodBadge method="cod" surface="dark" size="xs" />;
                      }
                      if (lower.includes('bank') || lower.includes('npsb')) {
                        return <GenericMethodBadge method="bank-transfer" surface="dark" size="xs" />;
                      }
                      if (lower.includes('qr')) {
                        return <GenericMethodBadge method="bangla-qr" surface="dark" size="xs" />;
                      }
                      return (
                        <span className="text-slate-200 font-medium">
                          {order.paymentMethod || 'DSLink Pay'}
                        </span>
                      );
                    })()}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </section>

        {/* Active Delivery Partners Section */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              Bangladesh Domestic Logistics
            </div>
            <h2 className="text-base font-bold text-white">All 64 Districts · Free Delivery</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Domestic hardware kits ship free across Bangladesh with live consignment updates and
              eligible Cash on Delivery.
            </p>
            <BrandLogoStrip
              brands={['steadfast', 'pathao']}
              genericMethods={[{ id: 'cod', label: 'COD Eligible' }]}
              size="sm"
              surface="dark"
              showLabels
              ariaLabel="Bangladesh Delivery Couriers"
            />
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              International Air Express
            </div>
            <h2 className="text-base font-bold text-white">Worldwide Tracked Courier</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              International orders ship prepaid with end-to-end air waybill tracking from dispatch to
              customs clearance.
            </p>
            <BrandLogoStrip
              brands={['dhl', 'fedex']}
              size="sm"
              surface="dark"
              showLabels
              ariaLabel="International Delivery Couriers"
            />
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#0b0f17] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-white">Need Live Courier Assistance?</h2>
            <p className="text-xs text-slate-400">
              Reach our Dhaka dispatch desk directly on WhatsApp with your Order ID.
            </p>
          </div>
          <a
            href="https://wa.me/8801326370218"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold transition-colors"
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>WhatsApp Support (+880 1326-370218)</span>
          </a>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default TrackOrderPage;
