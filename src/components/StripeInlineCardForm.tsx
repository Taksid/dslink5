import React, { useEffect, useMemo, useRef, useState } from 'react';
import { loadStripe, Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { AlertCircle, CreditCard, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  DSLINK_PAY_MESSAGES_BN,
  DSLinkPayCurrency,
  DSLinkPayRequestPublic,
  formatPayAmount,
} from '../lib/dslinkPayConfig';
import { BrandLogo, BrandLogoStrip } from './BrandLogo';

interface StripeInlineCardFormProps {
  token: string;
  requestedAmount: number;
  requestedAmountMinor: number;
  currency: DSLinkPayCurrency;
  publishableKey?: string;
  onPaymentConfirmed: (updatedRequest?: DSLinkPayRequestPublic) => void;
  onFallbackHostedCheckout?: () => Promise<void>;
}

const stripePromiseCache = new Map<string, Promise<Stripe | null>>();

function getCachedStripePromise(publishableKey: string): Promise<Stripe | null> {
  const existing = stripePromiseCache.get(publishableKey);
  if (existing) return existing;
  const created = loadStripe(publishableKey);
  stripePromiseCache.set(publishableKey, created);
  return created;
}

interface InnerPaymentFormProps {
  token: string;
  requestedAmount: number;
  currency: DSLinkPayCurrency;
  onPaymentConfirmed: (updatedRequest?: DSLinkPayRequestPublic) => void;
}

const InnerStripeElementsForm: React.FC<InnerPaymentFormProps> = ({
  token,
  requestedAmount,
  currency,
  onPaymentConfirmed,
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [elementReady, setElementReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [phaseMessage, setPhaseMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const pollServerForPaidStatus = async (): Promise<DSLinkPayRequestPublic | null> => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      if (!mountedRef.current) return null;
      try {
        const res = await fetch(`/api/pay/${encodeURIComponent(token)}`, { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        const pr: DSLinkPayRequestPublic | undefined = data?.paymentRequest;
        if (pr && pr.status === 'paid') {
          return pr;
        }
      } catch {
        // retry polling
      }
      await new Promise((resolve) => window.setTimeout(resolve, 1200));
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements || submitting) return;

    setErrorMsg(null);
    setSubmitting(true);
    setPhaseMessage(DSLINK_PAY_MESSAGES_BN.card3dsRequired);

    try {
      const returnUrl = `${window.location.origin}/pay/${encodeURIComponent(token)}?stripe=success`;
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: returnUrl,
        },
        redirect: 'if_required',
      });

      if (result.error) {
        if (!mountedRef.current) return;
        setPhaseMessage(null);
        setErrorMsg(
          result.error.message
            ? `${DSLINK_PAY_MESSAGES_BN.cardPaymentFailed} (${result.error.message})`
            : DSLINK_PAY_MESSAGES_BN.cardPaymentFailed
        );
        setSubmitting(false);
        return;
      }

      const status = result.paymentIntent?.status;
      if (status === 'succeeded' || status === 'processing') {
        if (!mountedRef.current) return;
        setPhaseMessage(DSLINK_PAY_MESSAGES_BN.verifyingCardPayment);
        const verifiedPr = await pollServerForPaidStatus();
        if (!mountedRef.current) return;
        if (verifiedPr) {
          setPhaseMessage(DSLINK_PAY_MESSAGES_BN.cardPaymentSuccess);
          onPaymentConfirmed(verifiedPr);
        } else {
          // Webhook may still be completing — notify parent to refresh status without double-charging
          onPaymentConfirmed(undefined);
        }
        return;
      }

      if (status === 'requires_action') {
        if (!mountedRef.current) return;
        setPhaseMessage(DSLINK_PAY_MESSAGES_BN.card3dsRequired);
        setSubmitting(false);
        return;
      }

      if (!mountedRef.current) return;
      setPhaseMessage(null);
      setErrorMsg(DSLINK_PAY_MESSAGES_BN.cardPaymentFailed);
      setSubmitting(false);
    } catch {
      if (!mountedRef.current) return;
      setPhaseMessage(null);
      setErrorMsg(DSLINK_PAY_MESSAGES_BN.cardPaymentFailed);
      setSubmitting(false);
    }
  };

  const payButtonLabel = `${formatPayAmount(requestedAmount, currency)} কার্ডে পরিশোধ করুন`;

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5 min-w-0 overflow-x-hidden">
      <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
        <PaymentElement
          onReady={() => setElementReady(true)}
          options={{
            layout: 'tabs',
          }}
        />
        {!elementReady && (
          <div className="py-4 flex items-center justify-center gap-2 text-xs text-slate-600">
            <RefreshCw className="w-4 h-4 animate-spin text-sky-700 shrink-0" aria-hidden="true" />
            <span className="break-words">{DSLINK_PAY_MESSAGES_BN.loadingCardForm}</span>
          </div>
        )}
      </div>

      {phaseMessage && (
        <div
          role="status"
          className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs font-medium text-sky-900 flex items-start gap-2"
        >
          <RefreshCw className="w-4 h-4 animate-spin text-sky-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="min-w-0 break-words">{phaseMessage}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="min-w-0 break-words">{errorMsg}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={!stripe || !elements || !elementReady || submitting}
        data-testid="stripe-inline-pay-button"
        className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm leading-snug whitespace-normal text-center cursor-pointer transition-colors"
      >
        <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{submitting ? DSLINK_PAY_MESSAGES_BN.verifyingCardPayment : payButtonLabel}</span>
      </button>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[11px] text-slate-600 pt-1">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-sky-700 shrink-0" aria-hidden="true" />
          <BrandLogo brand="stripe" size="xs" surface="light" />
          <span>3D Secure Encrypted</span>
        </span>
        <div className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
          <BrandLogoStrip
            brands={['visa', 'mastercard', 'amex']}
            size="xs"
            surface="light"
            ariaLabel="Supported Card Networks"
          />
        </div>
      </div>
    </form>
  );
};

export const StripeInlineCardForm: React.FC<StripeInlineCardFormProps> = ({
  token,
  requestedAmount,
  requestedAmountMinor,
  currency,
  publishableKey: initialPublishableKey,
  onPaymentConfirmed,
  onFallbackHostedCheckout,
}) => {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [publishableKey, setPublishableKey] = useState<string>(initialPublishableKey || '');
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [hostedBusy, setHostedBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setInitError(null);
    setClientSecret(null);

    fetch(`/api/pay/${encodeURIComponent(token)}/create-payment-intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok || !data?.success || !data?.clientSecret) {
          setInitError(data?.error || DSLINK_PAY_MESSAGES_BN.cardPaymentFailed);
          return;
        }
        setClientSecret(String(data.clientSecret));
        if (data.publishableKey) {
          setPublishableKey(String(data.publishableKey));
        }
      })
      .catch(() => {
        if (!active) return;
        setInitError(DSLINK_PAY_MESSAGES_BN.cardPaymentFailed);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, requestedAmountMinor, currency]);

  const stripePromise = useMemo(() => {
    if (!clientSecret || !publishableKey || !publishableKey.startsWith('pk_')) return null;
    return getCachedStripePromise(publishableKey);
  }, [clientSecret, publishableKey]);

  const payButtonLabel = `${formatPayAmount(requestedAmount, currency)} কার্ডে পরিশোধ করুন`;

  if (loading) {
    return (
      <div
        data-testid="stripe-card-loading"
        className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center space-y-2"
      >
        <RefreshCw className="w-5 h-5 text-sky-700 animate-spin mx-auto" aria-hidden="true" />
        <p className="text-xs sm:text-sm font-semibold text-slate-700">
          {DSLINK_PAY_MESSAGES_BN.loadingCardForm}
        </p>
      </div>
    );
  }

  if (clientSecret && stripePromise) {
    return (
      <Elements
        key={clientSecret}
        stripe={stripePromise}
        options={{
          clientSecret,
          appearance: {
            theme: 'stripe',
            variables: {
              colorPrimary: '#0284c7',
              colorBackground: '#ffffff',
              colorText: '#0f172a',
              colorDanger: '#dc2626',
              borderRadius: '8px',
            },
          },
        }}
      >
        <InnerStripeElementsForm
          token={token}
          requestedAmount={requestedAmount}
          currency={currency}
          onPaymentConfirmed={onPaymentConfirmed}
        />
      </Elements>
    );
  }

  // Graceful fallback when STRIPE_PUBLISHABLE_KEY is not yet configured in runtime secrets
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-5 space-y-3 min-w-0">
      {initError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span className="min-w-0 break-words">{initError}</span>
        </div>
      )}

      <div className="text-xs text-slate-700 leading-relaxed break-words">
        নিরাপদ Stripe কার্ড গেটওয়ে (Visa, Mastercard, Amex — 3D Secure সমর্থিত)।
      </div>

      {onFallbackHostedCheckout && (
        <button
          type="button"
          disabled={hostedBusy}
          data-testid="stripe-fallback-pay-button"
          onClick={async () => {
            if (hostedBusy) return;
            setHostedBusy(true);
            try {
              await onFallbackHostedCheckout();
            } finally {
              setHostedBusy(false);
            }
          }}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0284c7] hover:bg-[#0369a1] disabled:opacity-50 text-white font-bold text-sm leading-snug whitespace-normal text-center cursor-pointer transition-colors"
        >
          <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{hostedBusy ? DSLINK_PAY_MESSAGES_BN.loadingCardForm : payButtonLabel}</span>
        </button>
      )}
    </div>
  );
};
