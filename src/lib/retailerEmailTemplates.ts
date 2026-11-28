export interface BrandedEmailMessage {
  subject: string;
  html: string;
  text: string;
}

const BRAND_ORIGIN = 'https://devsparksoft.com.bd';
export const EMAIL_APPROVED_LOGO_URL = `${BRAND_ORIGIN}/assets/brand/devspark-logo.jpg`;
export const EMAIL_WHATSAPP_URL = 'https://wa.me/8801326370218';
export const EMAIL_WHATSAPP_DISPLAY = '+880 1326-370218';
export const EMAIL_ADMIN_INBOX = 'taksidwalid150@gmail.com';

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function wrapBrandedDSLinkEmail(params: {
  title: string;
  preheader?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  dir?: 'ltr' | 'rtl';
}): string {
  const dir = params.dir || 'ltr';
  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<div style="margin:24px 0;">
           <a href="${esc(params.ctaUrl)}" style="display:inline-block;padding:12px 22px;background:#0891b2;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;border-radius:8px;">
             ${esc(params.ctaLabel)}
           </a>
         </div>`
      : '';

  return `<!doctype html>
<html dir="${dir}">
<head><meta charset="UTF-8" /><title>${esc(params.title)}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;">${esc(params.preheader || params.title)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background:#04070c;padding:18px 24px;border-bottom:2px solid #22d3ee;">
              <a href="${BRAND_ORIGIN}" style="text-decoration:none;">
                <img src="${EMAIL_APPROVED_LOGO_URL}" alt="DEVSPARK LINK — DEV SPARK SOFT LIMITED" width="176" height="42" style="display:block;height:42px;width:auto;border:0;" />
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 24px;font-size:14px;line-height:1.65;color:#1e293b;">
              <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#0f172a;">${esc(params.title)}</h1>
              ${params.bodyHtml}
              ${ctaBlock}
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;padding:18px 24px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#475569;">
              <div style="font-weight:700;color:#0f172a;">DEV SPARK SOFT LIMITED (DevSpark Link / DSLink)</div>
              <div>Website: <a href="${BRAND_ORIGIN}" style="color:#0891b2;text-decoration:none;">devsparksoft.com.bd</a> · Support: <a href="mailto:support@devsparksoft.com.bd" style="color:#0891b2;text-decoration:none;">support@devsparksoft.com.bd</a></div>
              <div>WhatsApp Support: <a href="${EMAIL_WHATSAPP_URL}" style="color:#0891b2;text-decoration:none;">${EMAIL_WHATSAPP_DISPLAY}</a></div>
              <div style="margin-top:6px;color:#64748b;">Trade License: DNCC/037306 · USA Alaska Entity #10237739</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildApplicationReceiptEmail(params: {
  reference: string;
  contactName: string;
  businessName: string;
  countryName: string;
  lang: string;
}): BrandedEmailMessage {
  const isBn = params.lang === 'bn';
  const subject = isBn
    ? `DSLink রিটেইলার আবেদন গৃহীত (${params.reference}) — Pending Activation`
    : `DSLink Retailer Application Received (${params.reference}) — Pending Activation`;
  const title = isBn
    ? 'আপনার DSLink রিটেইলার আবেদন গৃহীত হয়েছে'
    : 'Your DSLink Retailer Application Has Been Received';
  const bodyHtml = isBn
    ? `<p>প্রিয় ${esc(params.contactName)},</p>
       <p><strong>${esc(params.businessName)}</strong> (${esc(params.countryName)})-এর পক্ষ থেকে DevSpark Link (DSLink) রিটেইলার প্রোগ্রামে আবেদন করার জন্য ধন্যবাদ।</p>
       <p><strong>আবেদন রেফারেন্স:</strong> ${esc(params.reference)}<br/><strong>বর্তমান অবস্থা:</strong> Pending Activation (যাচাইকরণ বিনামূল্যে — ৳০)</p>
       <p>অ্যাডমিন অনুমোদন এবং পাসওয়ার্ড সেটআপ সম্পন্ন না হওয়া পর্যন্ত আপনার রিটেইলার ড্যাশবোর্ড, অর্ডারিং ও পেআউট সুবিধা লক থাকবে। অনুমোদনের পর আপনার ইমেইলে পাসওয়ার্ড সেট করার লিংক পাঠানো হবে।</p>`
    : `<p>Dear ${esc(params.contactName)},</p>
       <p>Thank you for applying to the DevSpark Link (DSLink) Retailer Program for <strong>${esc(params.businessName)}</strong> (${esc(params.countryName)}).</p>
       <p><strong>Application Reference:</strong> ${esc(params.reference)}<br/><strong>Status:</strong> Pending Activation (Free verification — zero cost)</p>
       <p>Dashboard, ordering, and payout access remain locked until admin review is approved and you complete your secure password setup.</p>`;

  return {
    subject,
    html: wrapBrandedDSLinkEmail({
      title,
      bodyHtml,
      dir: ['ar', 'ur', 'fa', 'he'].includes(params.lang) ? 'rtl' : 'ltr',
    }),
    text: `${title}\nReference: ${params.reference}\nBusiness: ${params.businessName} (${params.countryName})\nStatus: Pending Activation`,
  };
}

export function buildAdminNewApplicationAlertEmail(params: {
  reference: string;
  businessName: string;
  contactName: string;
  countryName: string;
  email: string;
  whatsapp: string;
  adminReviewUrl: string;
}): BrandedEmailMessage {
  const subject = `[Admin Alert] New Retailer Application: ${params.businessName} (${params.countryName}) · ${params.reference}`;
  const bodyHtml = `<p>A new DSLink retailer application has been submitted and requires review.</p>
    <table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:13px;">
      <tr><td style="padding:6px 0;color:#64748b;">Reference</td><td style="padding:6px 0;font-weight:700;">${esc(params.reference)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Business</td><td style="padding:6px 0;font-weight:700;">${esc(params.businessName)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Contact</td><td style="padding:6px 0;">${esc(params.contactName)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Country</td><td style="padding:6px 0;">${esc(params.countryName)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Email / WhatsApp</td><td style="padding:6px 0;">${esc(params.email)} / ${esc(params.whatsapp)}</td></tr>
    </table>`;
  return {
    subject,
    html: wrapBrandedDSLinkEmail({
      title: 'New Retailer Application Pending Review',
      bodyHtml,
      ctaLabel: 'Open Admin Review Queue',
      ctaUrl: params.adminReviewUrl,
    }),
    text: `New Retailer Application ${params.reference} from ${params.businessName} (${params.countryName}). Review: ${params.adminReviewUrl}`,
  };
}

export function buildVerificationRequestEmail(params: {
  contactName: string;
  businessName: string;
  reference: string;
  note: string;
}): BrandedEmailMessage {
  const subject = `Additional Details Requested for Your DSLink Retailer Application (${params.reference})`;
  const bodyHtml = `<p>Dear ${esc(params.contactName)},</p>
    <p>Our onboarding team is reviewing <strong>${esc(params.businessName)}</strong> (${esc(params.reference)}) and needs a quick clarification before approving your free retailer account:</p>
    <div style="padding:12px 14px;background:#f8fafc;border-left:4px solid #0891b2;margin:14px 0;">${esc(params.note)}</div>
    <p>Please reply to this email or contact us on WhatsApp (${EMAIL_WHATSAPP_DISPLAY}) with your reference number.</p>`;
  return {
    subject,
    html: wrapBrandedDSLinkEmail({ title: 'Verification Details Requested', bodyHtml }),
    text: `Verification details requested for ${params.reference}: ${params.note}`,
  };
}

export function buildSetPasswordInvitationEmail(params: {
  contactName: string;
  businessName: string;
  setPasswordUrl: string;
  expiresHours: number;
}): BrandedEmailMessage {
  const subject = 'Set your DevSpark Link password';
  const bodyHtml = `<p>Dear ${esc(params.contactName)},</p>
    <p>Your DSLink retailer application for <strong>${esc(params.businessName)}</strong> has been approved! Verification and account activation are completely free.</p>
    <p>Use the single-use secure link below to set your DevSpark Link Retailer Portal password and activate your account. This link expires in <strong>${params.expiresHours} hours</strong>.</p>
    <p style="font-size:12px;color:#64748b;">If you did not apply for a DevSpark Link retailer account, you can safely ignore this email.</p>`;
  return {
    subject,
    html: wrapBrandedDSLinkEmail({
      title: 'Set your DevSpark Link password',
      bodyHtml,
      ctaLabel: 'Set Password & Activate Account',
      ctaUrl: params.setPasswordUrl,
    }),
    text: `Set your DevSpark Link password: ${params.setPasswordUrl} (expires in ${params.expiresHours} hours)`,
  };
}

export function buildAccountActivatedEmail(params: {
  contactName: string;
  businessName: string;
  portalUrl: string;
}): BrandedEmailMessage {
  const subject = `Your DSLink Retailer Account Is Now Active — ${params.businessName}`;
  const bodyHtml = `<p>Dear ${esc(params.contactName)},</p>
    <p>Your password has been saved and your DevSpark Link Retailer Portal account for <strong>${esc(params.businessName)}</strong> is now <strong>Active</strong>.</p>
    <p>You can now browse the live Starlink hardware catalog, create dropship orders under your approved business name, track Activation Queue status, and withdraw verified commissions.</p>`;
  return {
    subject,
    html: wrapBrandedDSLinkEmail({
      title: 'DSLink Retailer Account Activated',
      bodyHtml,
      ctaLabel: 'Open Retailer Portal',
      ctaUrl: params.portalUrl,
    }),
    text: `Your DSLink Retailer account for ${params.businessName} is now active. Portal: ${params.portalUrl}`,
  };
}

export function buildAdminNewRetailerOrderAlertEmail(params: {
  orderRef: string;
  retailerBusinessName: string;
  countryName: string;
  orderModeLabel: string;
  productName: string;
  customerTotalFormatted: string;
  commissionFormatted: string;
  adminOrderUrl: string;
}): BrandedEmailMessage {
  const subject = `[Admin Alert] New Retailer Order ${params.orderRef} — ${params.retailerBusinessName} (${params.countryName})`;
  const bodyHtml = `<p>A new dropship retailer order has been placed and recorded.</p>
    <table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:13px;">
      <tr><td style="padding:6px 0;color:#64748b;">Order Reference</td><td style="padding:6px 0;font-weight:700;">${esc(params.orderRef)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Retailer</td><td style="padding:6px 0;font-weight:700;">${esc(params.retailerBusinessName)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Market</td><td style="padding:6px 0;">${esc(params.countryName)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Order Mode</td><td style="padding:6px 0;font-weight:700;">${esc(params.orderModeLabel)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Item</td><td style="padding:6px 0;">${esc(params.productName)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Customer Total</td><td style="padding:6px 0;">${esc(params.customerTotalFormatted)}</td></tr>
      <tr><td style="padding:6px 0;color:#64748b;">Expected Commission</td><td style="padding:6px 0;color:#059669;font-weight:700;">${esc(params.commissionFormatted)}</td></tr>
    </table>`;
  return {
    subject,
    html: wrapBrandedDSLinkEmail({
      title: `New Retailer Order: ${params.orderRef}`,
      bodyHtml,
      ctaLabel: 'Manage Order in Admin',
      ctaUrl: params.adminOrderUrl,
    }),
    text: `New Retailer Order ${params.orderRef} by ${params.retailerBusinessName} (${params.countryName}) [${params.orderModeLabel}]. Admin: ${params.adminOrderUrl}`,
  };
}

export function buildOrderModeCustomerEmail(params: {
  orderRef: string;
  customerName: string;
  productName: string;
  productImageUrl?: string;
  orderMode: 'kit_with_activation' | 'kit_only' | 'bd_rental';
  planName?: string;
  totalFormatted: string;
  senderBrandName?: string;
}): BrandedEmailMessage {
  const isKitOnly = params.orderMode === 'kit_only';
  const subject = isKitOnly
    ? `DSLink Order Confirmed (Kit Only) — ${params.orderRef}`
    : `DSLink Order Confirmed — Package Setup Pending (${params.orderRef})`;
  const title = isKitOnly
    ? `Order Confirmed: Kit Only (${params.orderRef})`
    : `Order Confirmed: Package Activation Queued (${params.orderRef})`;
  const thumbHtml = params.productImageUrl
    ? `<div style="margin:12px 0;"><img src="${esc(params.productImageUrl)}" alt="${esc(params.productName)}" width="140" height="140" style="width:120px;height:120px;object-fit:contain;border:1px solid #e2e8f0;border-radius:8px;background:#ffffff;" /></div>`
    : '';
  const modeNotice = isKitOnly
    ? `<p><strong>Order Mode:</strong> Kit Only — Without Package. Your order includes hardware delivery only; you will arrange Starlink activation and your monthly Starlink subscription independently.</p>`
    : `<p><strong>Order Mode:</strong> ${params.orderMode === 'bd_rental' ? 'Bangladesh Rental + Residential Activation' : 'Kit + Package & Activation'}${params.planName ? ` (${esc(params.planName)})` : ''}. Your order has been queued with our Activation Team. Once setup is complete, Starlink will send an official setup email directly to your email address so you can set your own Starlink password.</p>`;

  const bodyHtml = `<p>Dear ${esc(params.customerName)},</p>
    <p>Thank you for your order${params.senderBrandName ? ` placed via <strong>${esc(params.senderBrandName)}</strong>` : ''}.</p>
    ${thumbHtml}
    <p><strong>Order Reference:</strong> ${esc(params.orderRef)}<br/><strong>Product:</strong> ${esc(params.productName)}<br/><strong>Total:</strong> ${esc(params.totalFormatted)}</p>
    ${modeNotice}`;
  return {
    subject,
    html: wrapBrandedDSLinkEmail({ title, bodyHtml }),
    text: `${title}\nProduct: ${params.productName}\nTotal: ${params.totalFormatted}`,
  };
}

export function buildStarlinkSetupCompleteEmail(params: {
  orderRef: string;
  customerName: string;
  starlinkSetupEmail: string;
  planName: string;
}): BrandedEmailMessage {
  const subject = `Starlink Setup Complete — Open Your Official Starlink Email (${params.orderRef})`;
  const bodyHtml = `<p>Dear ${esc(params.customerName)},</p>
    <p>Your Starlink activation workflow for order <strong>${esc(params.orderRef)}</strong> (${esc(params.planName)}) has been completed and verified by DevSpark Link.</p>
    <div style="padding:14px 16px;background:#ecfeff;border:1px solid #a5f3fc;border-radius:8px;margin:16px 0;">
      <strong>Next Steps — Customer Self-Management:</strong>
      <ol style="margin:8px 0 0;padding-left:18px;">
        <li>Open the inbox for <strong>${esc(params.starlinkSetupEmail)}</strong> and locate your official Starlink setup email.</li>
        <li>Follow Starlink’s official link to <strong>set your own Starlink password</strong>.</li>
        <li>Manage your Starlink account, Wi-Fi settings, and service directly from the official Starlink app or portal.</li>
      </ol>
    </div>
    <p style="font-size:12px;color:#64748b;">For your security, DevSpark Link never creates, requests, emails, or stores Starlink passwords or login credentials.</p>`;
  return {
    subject,
    html: wrapBrandedDSLinkEmail({ title: 'Your Starlink Setup Is Complete', bodyHtml }),
    text: `Starlink setup complete for ${params.orderRef}. Open your official Starlink email at ${params.starlinkSetupEmail} to set your own Starlink password and manage your account.`,
  };
}

export function buildTrackingUpdateEmail(params: {
  orderRef: string;
  customerName: string;
  courierName: string;
  trackingNumber: string;
  senderBrandName?: string;
}): BrandedEmailMessage {
  const subject = `Parcel Dispatched — Tracking ${params.trackingNumber} (${params.orderRef})`;
  const bodyHtml = `<p>Dear ${esc(params.customerName)},</p>
    <p>Your order <strong>${esc(params.orderRef)}</strong>${params.senderBrandName ? ` from <strong>${esc(params.senderBrandName)}</strong>` : ''} has been handed over to the courier.</p>
    <p><strong>Courier:</strong> ${esc(params.courierName)}<br/><strong>Tracking Number:</strong> ${esc(params.trackingNumber)}</p>`;
  return {
    subject,
    html: wrapBrandedDSLinkEmail({ title: 'Your Order Has Shipped', bodyHtml }),
    text: `Order ${params.orderRef} shipped via ${params.courierName}. Tracking: ${params.trackingNumber}`,
  };
}

export function buildPayoutStatusEmail(params: {
  contactName: string;
  businessName: string;
  payoutRef: string;
  method: string;
  amountFormatted: string;
  status: 'processing' | 'paid' | 'failed';
  note?: string;
}): BrandedEmailMessage {
  const statusLabel =
    params.status === 'paid'
      ? 'Completed & Settled'
      : params.status === 'failed'
      ? 'Failed — Balance Released Back'
      : 'Processing';
  const subject = `DSLink Retailer Payout ${statusLabel} — ${params.payoutRef} (${params.amountFormatted})`;
  const bodyHtml = `<p>Dear ${esc(params.contactName)},</p>
    <p>Your commission withdrawal for <strong>${esc(params.businessName)}</strong> has been updated.</p>
    <p><strong>Payout Reference:</strong> ${esc(params.payoutRef)}<br/><strong>Method:</strong> ${esc(params.method)}<br/><strong>Amount:</strong> ${esc(params.amountFormatted)}<br/><strong>Status:</strong> ${esc(statusLabel)}</p>
    ${params.note ? `<p><strong>Note:</strong> ${esc(params.note)}</p>` : ''}
    ${params.status === 'failed' ? '<p>The reserved payout amount has been returned automatically to your available commission balance.</p>' : ''}`;
  return {
    subject,
    html: wrapBrandedDSLinkEmail({ title: `Payout ${statusLabel}`, bodyHtml }),
    text: `Payout ${params.payoutRef} (${params.amountFormatted} via ${params.method}): ${statusLabel}`,
  };
}
