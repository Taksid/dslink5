import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import type PDFDocument from 'pdfkit';
import {
  DSLinkInvoiceCustomerSnapshot,
  DSLinkInvoiceLineItem,
  DSLinkInvoiceRecord,
  DSLinkInvoiceRevision,
  DSLinkInvoiceStatusBadge,
  DSLinkInvoiceTriggerEvent,
  DSLinkPayCurrency,
  VERIFIED_BANGLA_QR_MERCHANT_ID,
  VERIFIED_BANGLA_QR_MERCHANT_NAME,
  VERIFIED_BANGLA_QR_PHONE,
} from './dslinkPayConfig';

function loadPdfKitConstructor(): any {
  if (typeof require === 'function') {
    const mod: any = require('pdfkit');
    return mod.default || mod;
  }
  const baseUrl =
    typeof import.meta !== 'undefined' && import.meta.url
      ? import.meta.url
      : pathToFileURL(path.join(process.cwd(), 'package.json')).href;
  const req = createRequire(baseUrl);
  const mod: any = req('pdfkit');
  return mod.default || mod;
}

export const TRANSACTIONAL_FROM_EMAIL = 'DevSpark Link <sales@devsparksoft.com.bd>';
export const TRANSACTIONAL_ADMIN_EMAIL = 'taksidwalid150@gmail.com';

const PRIVATE_INVOICE_DIR = path.join(os.tmpdir(), 'dslink-invoices');

function resolveInvoiceFontPath(filename: string): string {
  const bundled = path.join(process.cwd(), 'server', 'fonts', filename);
  if (fs.existsSync(bundled)) return bundled;
  const altBundled = path.join(process.cwd(), '..', 'server', 'fonts', filename);
  if (fs.existsSync(altBundled)) return altBundled;
  return `/usr/share/fonts/truetype/noto/${filename}`;
}

const FONT_PATHS = {
  latinRegular: resolveInvoiceFontPath('NotoSans-Regular.ttf'),
  latinBold: resolveInvoiceFontPath('NotoSans-Bold.ttf'),
  bengaliRegular: resolveInvoiceFontPath('NotoSansBengali-Regular.ttf'),
  bengaliBold: resolveInvoiceFontPath('NotoSansBengali-Bold.ttf'),
};

function ensureInvoiceStorageDir(): string {
  try {
    fs.mkdirSync(PRIVATE_INVOICE_DIR, { recursive: true });
  } catch {
    // Non-fatal
  }
  return PRIVATE_INVOICE_DIR;
}

export const SEQUENTIAL_NUMBER_BASELINE = 21678;

export function parseSequentialNumber(value: string | undefined, prefix: 'DSL' | 'INV'): number | null {
  if (!value) return null;
  const match = String(value).trim().match(new RegExp(`^${prefix}-(\\d+)$`, 'i'));
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function generateUniqueInvoiceNumber(
  existingInvoices: DSLinkInvoiceRecord[],
  minSequence: number = SEQUENTIAL_NUMBER_BASELINE
): string {
  const used = new Set(existingInvoices.map((i) => String(i.invoiceNumber || '').toUpperCase()));
  let highest = Math.max(SEQUENTIAL_NUMBER_BASELINE, Math.floor(Number(minSequence) || SEQUENTIAL_NUMBER_BASELINE));
  for (const inv of existingInvoices) {
    const parsed = parseSequentialNumber(inv.invoiceNumber, 'INV');
    if (parsed !== null && parsed > highest) {
      highest = parsed;
    }
  }
  let next = highest + 1;
  while (used.has(`INV-${next}`)) {
    next += 1;
  }
  return `INV-${next}`;
}

export function formatInvoiceMoney(amount: number, currency: DSLinkPayCurrency): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  if (currency === 'USD') {
    return `$${safe.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} USD`;
  }
  return `BDT ${Math.round(safe).toLocaleString('en-US')}`;
}

function hasBengaliChars(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

interface TextSegment {
  text: string;
  isBengali: boolean;
}

/**
 * Splits mixed English/Bangla strings into runs so each run is rendered with its
 * matching embedded TrueType font (NotoSans vs NotoSansBengali), ensuring crisp,
 * selectable Bangla and English text without missing glyphs.
 */
function splitBilingualSegments(input: string): TextSegment[] {
  const str = String(input || '');
  if (!str) return [];
  const segments: TextSegment[] = [];
  const regex = /([\u0980-\u09FF]+(?:\s+[\u0980-\u09FF]+)*|[^\u0980-\u09FF]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(str)) !== null) {
    const chunk = match[0];
    if (!chunk) continue;
    segments.push({
      text: chunk,
      isBengali: hasBengaliChars(chunk),
    });
  }
  return segments;
}

function drawBilingualLine(
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  opts: {
    width?: number;
    align?: 'left' | 'right' | 'center';
    fontSize?: number;
    bold?: boolean;
    color?: string;
    hasEmbeddedFonts: boolean;
  }
) {
  const fontSize = opts.fontSize || 10;
  const color = opts.color || '#0f172a';
  const bold = Boolean(opts.bold);
  doc.fontSize(fontSize).fillColor(color);

  if (!opts.hasEmbeddedFonts || !hasBengaliChars(text)) {
    const fontName = opts.hasEmbeddedFonts
      ? bold
        ? 'NotoSans-Bold'
        : 'NotoSans-Regular'
      : bold
      ? 'Helvetica-Bold'
      : 'Helvetica';
    doc.font(fontName).text(text, x, y, {
      width: opts.width,
      align: opts.align || 'left',
    });
    return;
  }

  const segments = splitBilingualSegments(text);
  if (segments.length === 1) {
    const fontName = segments[0].isBengali
      ? bold
        ? 'NotoSansBengali-Bold'
        : 'NotoSansBengali-Regular'
      : bold
      ? 'NotoSans-Bold'
      : 'NotoSans-Regular';
    doc.font(fontName).text(text, x, y, {
      width: opts.width,
      align: opts.align || 'left',
    });
    return;
  }

  // Render multi-segment mixed line with explicit X positions (avoids PDFKit continued:true overlap)
  const safeWidth = opts.width || 500;
  let totalWidth = 0;
  const measured = segments.map((seg) => {
    const fontName = seg.isBengali
      ? bold
        ? 'NotoSansBengali-Bold'
        : 'NotoSansBengali-Regular'
      : bold
      ? 'NotoSans-Bold'
      : 'NotoSans-Regular';
    doc.font(fontName).fontSize(fontSize);
    const w = doc.widthOfString(seg.text);
    totalWidth += w;
    return { text: seg.text, fontName, width: w };
  });

  if (totalWidth <= safeWidth || measured.length <= 1) {
    let cursorX = x;
    if (opts.align === 'right') cursorX = x + Math.max(0, safeWidth - totalWidth);
    else if (opts.align === 'center') cursorX = x + Math.max(0, (safeWidth - totalWidth) / 2);
    for (const part of measured) {
      doc.font(part.fontName).fontSize(fontSize).fillColor(color);
      doc.text(part.text, cursorX, y, { lineBreak: false });
      cursorX += part.width;
    }
    doc.y = y + fontSize * 1.4;
    return;
  }

  // Multi-line fallback: wrap cleanly without continued:true overlap
  let cursorX = x;
  let cursorY = y;
  const lineH = fontSize * 1.4;
  for (const part of measured) {
    const tokens = part.text.split(/(\s+)/).filter(Boolean);
    doc.font(part.fontName).fontSize(fontSize).fillColor(color);
    for (const tok of tokens) {
      const tw = doc.widthOfString(tok);
      if (cursorX > x && cursorX + tw > x + safeWidth) {
        cursorX = x;
        cursorY += lineH;
        if (!tok.trim()) continue;
      }
      doc.text(tok, cursorX, cursorY, { lineBreak: false });
      cursorX += tw;
    }
  }
  doc.y = cursorY + lineH;
}

function getStatusBadgeTheme(badge: string): {
  bg: string;
  border: string;
  text: string;
} {
  const upper = String(badge || '').toUpperCase();
  if (upper.includes('PARTIALLY PAID') || badge.includes('অগ্রিম পরিশোধিত')) {
    return { bg: '#eff6ff', border: '#0284c7', text: '#0369a1' };
  }
  if (upper === 'PAID' || upper.startsWith('PAID ') || badge.includes('সম্পূর্ণ পরিশোধিত')) {
    return { bg: '#ecfdf5', border: '#10b981', text: '#047857' };
  }
  if (upper.includes('DUE ON DELIVERY') || badge.includes('ডেলিভারির সময় পরিশোধযোগ্য')) {
    return { bg: '#fff7ed', border: '#f97316', text: '#c2410c' };
  }
  // Default: PAYMENT UNDER REVIEW / পেমেন্ট যাচাই চলছে
  return { bg: '#fffbeb', border: '#f59e0b', text: '#b45309' };
}

function drawOfficialDSLinkLogo(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  hasEmbeddedFonts: boolean
) {
  const boldFont = hasEmbeddedFonts ? 'NotoSans-Bold' : 'Helvetica-Bold';
  const regFont = hasEmbeddedFonts ? 'NotoSans-Regular' : 'Helvetica';
  const logoPngPath = path.join(process.cwd(), 'public', 'assets', 'brand', 'devspark-logo.png');

  if (fs.existsSync(logoPngPath)) {
    try {
      doc.save();
      doc.roundedRect(x, y, 134, 34, 4).fill('#000000');
      doc.image(logoPngPath, x + 4, y + 4, { fit: [126, 26], align: 'center', valign: 'center' });
      doc.restore();
      doc
        .font(regFont)
        .fontSize(8)
        .fillColor('#475569')
        .text(`${VERIFIED_BANGLA_QR_MERCHANT_NAME} · devsparksoft.com.bd`, x, y + 38);
      return;
    } catch {
      // fall through to clean text header if image decode fails
    }
  }

  doc
    .font(boldFont)
    .fontSize(15)
    .fillColor('#0f172a')
    .text('DEVSPARK ', x, y + 2, { continued: true })
    .fillColor('#0284c7')
    .text('LINK', { continued: false });

  doc
    .font(regFont)
    .fontSize(8.5)
    .fillColor('#475569')
    .text(`${VERIFIED_BANGLA_QR_MERCHANT_NAME} · devsparksoft.com.bd`, x, y + 21);
}

/**
 * Extracts available, non-empty customer snapshot fields from a checkout draft or final order.
 * Only fields that are present and relevant are included.
 */
export function buildCustomerSnapshotFromEntity(entity: any): DSLinkInvoiceCustomerSnapshot {
  const addrObj =
    entity?.shippingAddress && typeof entity.shippingAddress === 'object'
      ? entity.shippingAddress
      : {};
  const name = String(
    entity?.fullName || entity?.customerName || addrObj?.fullName || 'Customer'
  ).trim();
  const email = String(entity?.email || entity?.customerEmail || '').trim();
  const phone = String(entity?.phone || entity?.customerPhone || addrObj?.phone || '').trim();
  const district = String(entity?.district || addrObj?.cityDistrict || '').trim();
  const countryCode = String(entity?.countryCode || addrObj?.countryCode || 'BD')
    .trim()
    .toUpperCase();
  const countryName = String(
    entity?.countryName || (countryCode === 'BD' ? 'Bangladesh' : countryCode)
  ).trim();

  const addressParts = [
    addrObj?.houseFlat || entity?.address,
    addrObj?.roadStreet,
    addrObj?.area,
    addrObj?.cityDistrict || district,
    addrObj?.stateDivision && addrObj.stateDivision !== (addrObj?.cityDistrict || district)
      ? addrObj.stateDivision
      : '',
    addrObj?.postalCode,
  ]
    .map((p) => String(p || '').trim())
    .filter(Boolean);

  // Deduplicate identical consecutive parts
  const uniqueAddressParts: string[] = [];
  for (const part of addressParts) {
    if (!uniqueAddressParts.includes(part)) {
      uniqueAddressParts.push(part);
    }
  }
  const formattedAddress = uniqueAddressParts.join(', ');

  return {
    name: name || 'Valued Customer',
    ...(email && email.includes('@') ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(formattedAddress ? { address: formattedAddress } : {}),
    ...(district ? { district } : {}),
    ...(countryCode ? { countryCode } : {}),
    ...(countryName ? { countryName } : {}),
  };
}

/**
 * Builds the saved item table snapshot from the checkout draft or final order.
 * Enforces strict separation between rental shipping (500 BDT), one-time rental fee (3,000 BDT),
 * and later monthly subscription charges.
 */
export function buildInvoiceItemsSnapshot(params: {
  entity: any;
  paymentRequest?: any;
  currency: DSLinkPayCurrency;
}): {
  items: DSLinkInvoiceLineItem[];
  subtotalAmount: number;
  shippingFeeAmount: number;
  discountAmount: number;
  taxAmount: number;
  grandTotalAmount: number;
  isRentalOrder: boolean;
  isSubscriptionInvoice: boolean;
  subscriptionNote?: string;
} {
  const { entity, paymentRequest, currency } = params;
  const isSubscriptionInvoice = paymentRequest?.paymentType === 'subscription';
  const isRentalOrder =
    Boolean(entity?.isRentalOrder) ||
    entity?.source === 'rental_checkout' ||
    isSubscriptionInvoice ||
    (Array.isArray(entity?.items) &&
      entity.items.some(
        (it: any) =>
          it?.productClass === 'rental' ||
          String(it?.productId || '').toLowerCase().includes('rental')
      ));

  // Case 1: Dedicated Rental Monthly Subscription Invoice (bills ONLY the subscription charge)
  if (isSubscriptionInvoice) {
    const subAmt = Number(paymentRequest?.requestedAmount || 0);
    const planName = String(
      paymentRequest?.subscriptionPlanName ||
        entity?.activeSubscriptionPlan ||
        'Starlink Rental Monthly Subscription'
    );
    const period = String(
      paymentRequest?.subscriptionBillingPeriod ||
        entity?.subscriptionBillingPeriod ||
        new Date().toISOString().slice(0, 7)
    );
    const item: DSLinkInvoiceLineItem = {
      productId: String(paymentRequest?.subscriptionPlanId || 'rental-subscription'),
      name: `Starlink Rental Monthly Subscription — ${planName}`,
      variantLabel: `RENTAL SUBSCRIPTION · Billing Period: ${period}`,
      productClass: 'rental',
      billingCategory: 'rental_subscription',
      quantity: 1,
      unitPrice: subAmt,
      lineTotal: subAmt,
      currency,
    };
    return {
      items: [item],
      subtotalAmount: subAmt,
      shippingFeeAmount: 0,
      discountAmount: 0,
      taxAmount: 0,
      grandTotalAmount: subAmt,
      isRentalOrder: true,
      isSubscriptionInvoice: true,
      subscriptionNote:
        'This invoice bills the recurring Starlink Rental monthly subscription charge. Upfront rental hardware activation (BDT 3,000) and rental delivery shipping (BDT 500) are billed separately on the initial hardware/shipping invoice.',
    };
  }

  // Case 2: Standard Purchase or Initial Rental Hardware + Shipping Invoice
  const rawItems = Array.isArray(entity?.items) ? entity.items : [];
  const items: DSLinkInvoiceLineItem[] = [];

  if (rawItems.length > 0) {
    for (const raw of rawItems) {
      const qty = Math.max(1, Math.round(Number(raw?.quantity) || 1));
      const unitPrice = Number(raw?.unitPrice ?? entity?.unitPrice ?? 0) || 0;
      const lineTotal = Number(raw?.lineTotal ?? unitPrice * qty) || 0;
      const isItemRental =
        raw?.productClass === 'rental' ||
        String(raw?.productId || '').toLowerCase().includes('rental');
      const variantLabel = String(
        raw?.variantLabel ||
          (isItemRental
            ? 'RENTAL KIT · One-Time Rental / Activation Fee (Excludes Monthly Subscription)'
            : raw?.productClass === 'bd_residential'
            ? 'BANGLADESH RESIDENTIAL'
            : 'ROAM UNLIMITED')
      );
      items.push({
        productId: String(raw?.productId || entity?.productId || 'starlink-kit'),
        name: String(raw?.name || entity?.productName || 'Starlink Kit'),
        variantLabel,
        productClass: raw?.productClass,
        billingCategory: isItemRental ? 'rental_one_time_fee' : 'hardware',
        quantity: qty,
        unitPrice,
        lineTotal,
        currency,
      });
    }
  } else {
    const qty = Math.max(1, Math.round(Number(entity?.quantity) || 1));
    const unitPrice =
      Number(entity?.unitPrice ?? entity?.subtotalAmount ?? entity?.subtotal ?? 0) || 0;
    const lineTotal = Number(entity?.subtotalAmount ?? entity?.subtotal ?? unitPrice * qty) || 0;
    items.push({
      productId: String(entity?.productId || 'starlink-kit'),
      name: String(entity?.productName || entity?.kitName || 'Starlink Kit'),
      variantLabel: isRentalOrder
        ? 'RENTAL KIT · One-Time Rental / Activation Fee'
        : 'STARLINK KIT',
      billingCategory: isRentalOrder ? 'rental_one_time_fee' : 'hardware',
      quantity: qty,
      unitPrice,
      lineTotal,
      currency,
    });
  }

  const computedSubtotal = items.reduce((acc, it) => acc + it.lineTotal, 0);
  const subtotalAmount =
    Number(entity?.subtotalAmount ?? entity?.subtotal ?? computedSubtotal) || computedSubtotal;
  const shippingFeeAmount =
    Number(entity?.shippingFeeAmount ?? entity?.shippingFee ?? 0) || 0;
  const discountAmount = Math.max(0, Number(entity?.discountAmount ?? entity?.discount ?? 0) || 0);
  const taxAmount = Math.max(0, Number(entity?.taxAmount ?? entity?.tax ?? 0) || 0);
  const grandTotalAmount =
    Number(entity?.orderTotalAmount ?? entity?.totalAmount ?? entity?.price) ||
    Math.max(0, subtotalAmount + shippingFeeAmount + taxAmount - discountAmount);

  return {
    items,
    subtotalAmount,
    shippingFeeAmount,
    discountAmount,
    taxAmount,
    grandTotalAmount,
    isRentalOrder,
    isSubscriptionInvoice: false,
    ...(isRentalOrder
      ? {
          subscriptionNote:
            'Rental Billing Separation: Upfront Delivery Shipping (BDT 500) and One-Time Rental / Activation Fee (BDT 3,000) are itemized separately above. Monthly subscription charges are excluded from this upfront invoice and billed only upon kit delivery/activation.',
        }
      : {}),
  };
}

/**
 * Generates an A4 PDF Buffer for a DSLinkInvoiceRevision with embedded Bangla & English fonts,
 * official DEVSPARK LINK logo, repeated multi-page table headers, and clear payment status badge.
 */
export async function renderInvoiceRevisionPdfBuffer(
  rev: DSLinkInvoiceRevision
): Promise<Buffer> {
  const PDFDocumentCtor = loadPdfKitConstructor();
  return new Promise<Buffer>((resolve, reject) => {
    try {
      const doc = new PDFDocumentCtor({
        size: 'A4',
        margin: 40,
        bufferPages: true,
        info: {
          Title: `DSLink Invoice ${rev.invoiceNumber} (Rev ${rev.revision})`,
          Author: 'DevSpark Link (devsparksoft.com.bd)',
          Subject: `Invoice ${rev.invoiceNumber} for Reference #${rev.referenceNumber}`,
          Creator: 'DevSpark Link Billing Engine',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err: Error) => reject(err));

      const hasEmbeddedFonts =
        fs.existsSync(FONT_PATHS.latinRegular) &&
        fs.existsSync(FONT_PATHS.latinBold) &&
        fs.existsSync(FONT_PATHS.bengaliRegular) &&
        fs.existsSync(FONT_PATHS.bengaliBold);

      if (hasEmbeddedFonts) {
        doc.registerFont('NotoSans-Regular', FONT_PATHS.latinRegular);
        doc.registerFont('NotoSans-Bold', FONT_PATHS.latinBold);
        doc.registerFont('NotoSansBengali-Regular', FONT_PATHS.bengaliRegular);
        doc.registerFont('NotoSansBengali-Bold', FONT_PATHS.bengaliBold);
      }

      const regFont = hasEmbeddedFonts ? 'NotoSans-Regular' : 'Helvetica';
      const boldFont = hasEmbeddedFonts ? 'NotoSans-Bold' : 'Helvetica-Bold';

      const pageWidth = doc.page.width; // 595.28
      const pageHeight = doc.page.height; // 841.89
      const margin = 40;
      const contentWidth = pageWidth - margin * 2; // 515.28

      const drawWhitePageSurface = () => {
        doc.save();
        doc.rect(0, 0, pageWidth, pageHeight).fill('#ffffff');
        doc.restore();
      };

      drawWhitePageSurface();

      // Top Brand Accent Line
      doc.save();
      doc.rect(margin, 28, contentWidth, 3).fill('#0284c7');
      doc.restore();

      // Header Left: Official DEVSPARK LINK Logo & Company Details
      drawOfficialDSLinkLogo(doc, margin, 40, hasEmbeddedFonts);

      doc
        .font(regFont)
        .fontSize(8.5)
        .fillColor('#334155')
        .text('Web: https://devsparksoft.com.bd', margin, 82)
        .text('Email: sales@devsparksoft.com.bd', margin, 94)
        .text(`Support / WhatsApp: ${VERIFIED_BANGLA_QR_PHONE}`, margin, 106)
        .text(`Bangla QR Merchant ID: ${VERIFIED_BANGLA_QR_MERCHANT_ID}`, margin, 118);

      // Header Right: INVOICE Title & Metadata
      const rightColX = pageWidth - margin - 235;
      const rightColW = 235;

      doc
        .font(boldFont)
        .fontSize(20)
        .fillColor('#0f172a')
        .text('INVOICE', rightColX, 38, { width: rightColW, align: 'right' });

      const issueDateFormatted = new Date(rev.issuedAt).toLocaleString('en-US', {
        timeZone: 'Asia/Dhaka',
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });

      const metaRows: Array<{ label: string; value: string }> = [
        { label: 'Invoice No:', value: `${rev.invoiceNumber} (Rev #${rev.revision})` },
        { label: 'Issue Date (BST):', value: issueDateFormatted },
        {
          label: rev.orderId ? 'Order Number:' : 'Payment Ref:',
          value: `#${rev.referenceNumber}`,
        },
        { label: 'Currency:', value: rev.currency },
      ];

      let metaY = 64;
      for (const row of metaRows) {
        doc
          .font(regFont)
          .fontSize(8.5)
          .fillColor('#64748b')
          .text(row.label, rightColX, metaY, { width: 95, align: 'left' });
        doc
          .font(boldFont)
          .fontSize(8.5)
          .fillColor('#0f172a')
          .text(row.value, rightColX + 95, metaY, { width: rightColW - 95, align: 'right' });
        metaY += 13;
      }

      // Status Badge Banner
      const badgeTheme = getStatusBadgeTheme(rev.paymentStatusBadge);
      const badgeY = 122;
      doc.save();
      doc
        .roundedRect(rightColX, badgeY, rightColW, 24, 5)
        .fillAndStroke(badgeTheme.bg, badgeTheme.border);
      doc.restore();

      drawBilingualLine(doc, rev.paymentStatusBadge, rightColX + 8, badgeY + 6, {
        width: rightColW - 16,
        align: 'center',
        fontSize: 8.5,
        bold: true,
        color: badgeTheme.text,
        hasEmbeddedFonts,
      });

      // Divider line
      let cursorY = 158;
      doc
        .save()
        .moveTo(margin, cursorY)
        .lineTo(pageWidth - margin, cursorY)
        .lineWidth(0.75)
        .strokeColor('#e2e8f0')
        .stroke()
        .restore();

      cursorY += 12;

      // Customer Bill-To / Delivery Address Box & Transaction Context Box
      const customerLines: Array<{ label: string; value: string }> = [
        { label: 'Customer', value: rev.customer.name },
      ];
      if (rev.customer.phone) {
        customerLines.push({ label: 'Phone', value: rev.customer.phone });
      }
      if (rev.customer.email) {
        customerLines.push({ label: 'Email', value: rev.customer.email });
      }
      if (rev.customer.address) {
        customerLines.push({ label: 'Address', value: rev.customer.address });
      }
      if (rev.customer.countryName) {
        customerLines.push({
          label: 'Destination',
          value: `${rev.customer.countryName}${rev.customer.countryCode ? ` (${rev.customer.countryCode})` : ''}`,
        });
      }

      const leftBoxW = 285;
      const rightBoxX = margin + leftBoxW + 15;
      const rightBoxW = contentWidth - leftBoxW - 15;

      doc
        .font(boldFont)
        .fontSize(8.5)
        .fillColor('#0284c7')
        .text('BILLED / DELIVERED TO', margin, cursorY);

      doc
        .font(boldFont)
        .fontSize(8.5)
        .fillColor('#0284c7')
        .text('TRANSACTION & PAYMENT DETAILS', rightBoxX, cursorY);

      cursorY += 14;
      const sectionStartY = cursorY;

      // Draw left customer lines
      let leftY = sectionStartY;
      for (const cLine of customerLines) {
        doc
          .font(boldFont)
          .fontSize(8.5)
          .fillColor('#475569')
          .text(`${cLine.label}:`, margin, leftY, { width: 62 });
        drawBilingualLine(doc, cLine.value, margin + 64, leftY, {
          width: leftBoxW - 64,
          fontSize: 8.5,
          bold: cLine.label === 'Customer',
          color: '#0f172a',
          hasEmbeddedFonts,
        });
        const lineHeight = Math.max(
          13,
          doc.heightOfString(cLine.value, { width: leftBoxW - 64 }) + 3
        );
        leftY += lineHeight;
      }

      // Draw right transaction details
      let rightY = sectionStartY;
      const txDetails: Array<{ label: string; value: string }> = [
        {
          label: 'Reference',
          value: rev.orderId ? `Order #${rev.orderId}` : `Draft #${rev.referenceNumber}`,
        },
        {
          label: 'Status',
          value: rev.paymentStatusBadge,
        },
      ];
      if (rev.paymentMethodLabel) {
        txDetails.push({ label: 'Method', value: rev.paymentMethodLabel });
      }
      if (rev.submittedProviderName) {
        txDetails.push({ label: 'Provider', value: rev.submittedProviderName });
      }
      const payRef = rev.paymentReference || rev.submittedTrxId;
      if (payRef) {
        txDetails.push({ label: 'Payment Ref', value: payRef });
      }
      if (rev.paidAt) {
        const paidDateStr = new Date(rev.paidAt).toLocaleString('en-GB', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Asia/Dhaka',
        });
        txDetails.push({ label: 'Paid Date', value: `${paidDateStr} (BST)` });
      }

      for (const tLine of txDetails) {
        doc
          .font(boldFont)
          .fontSize(8.5)
          .fillColor('#475569')
          .text(`${tLine.label}:`, rightBoxX, rightY, { width: 65 });
        drawBilingualLine(doc, tLine.value, rightBoxX + 67, rightY, {
          width: rightBoxW - 67,
          fontSize: 8.5,
          bold:
            tLine.label === 'Reference' ||
            tLine.label === 'Payment Ref' ||
            tLine.label === 'Paid Date',
          color: '#0f172a',
          hasEmbeddedFonts,
        });
        const lineHeight = Math.max(
          13,
          doc.heightOfString(tLine.value, { width: rightBoxW - 67 }) + 3
        );
        rightY += lineHeight;
      }

      cursorY = Math.max(leftY, rightY) + 14;

      // Itemized Table Columns
      const colNoX = margin;
      const colNoW = 26;
      const colDescX = colNoX + colNoW;
      const colDescW = 259;
      const colQtyX = colDescX + colDescW;
      const colQtyW = 45;
      const colUnitX = colQtyX + colQtyW;
      const colUnitW = 90;
      const colTotalX = colUnitX + colUnitW;
      const colTotalW = contentWidth - (colNoW + colDescW + colQtyW + colUnitW); // 95.28

      const drawTableHeader = (yPos: number): number => {
        doc.save();
        doc.roundedRect(margin, yPos, contentWidth, 24, 4).fill('#0f172a');
        doc.restore();

        doc.font(boldFont).fontSize(8.5).fillColor('#ffffff');
        doc.text('#', colNoX + 6, yPos + 7, { width: colNoW - 8, align: 'left' });
        doc.text('Product & Kit Variant', colDescX + 4, yPos + 7, {
          width: colDescW - 8,
          align: 'left',
        });
        doc.text('Qty', colQtyX, yPos + 7, { width: colQtyW, align: 'center' });
        doc.text(`Unit Price (${rev.currency})`, colUnitX, yPos + 7, {
          width: colUnitW - 4,
          align: 'right',
        });
        doc.text(`Line Total (${rev.currency})`, colTotalX, yPos + 7, {
          width: colTotalW - 8,
          align: 'right',
        });

        return yPos + 28;
      };

      cursorY = drawTableHeader(cursorY);

      // Build display rows (include dedicated rental shipping line when rental order has shipping > 0)
      const displayRows: Array<{
        index: number;
        title: string;
        subtitle?: string;
        qty: number;
        unitPrice: number;
        lineTotal: number;
      }> = rev.items.map((item, i) => ({
        index: i + 1,
        title: item.name,
        subtitle: item.variantLabel ? `Variant / Plan: ${item.variantLabel}` : undefined,
        qty: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
      }));

      if (rev.isRentalOrder && !rev.isSubscriptionInvoice && rev.shippingFeeAmount > 0) {
        displayRows.push({
          index: displayRows.length + 1,
          title: 'Starlink Rental Kit — Upfront Delivery / Shipping Fee',
          subtitle: 'RENTAL SHIPPING · Separate from BDT 3,000 one-time rental fee & monthly subscription',
          qty: 1,
          unitPrice: rev.shippingFeeAmount,
          lineTotal: rev.shippingFeeAmount,
        });
      }

      for (let i = 0; i < displayRows.length; i++) {
        const row = displayRows[i];
        doc.font(boldFont).fontSize(9);
        const titleHeight = doc.heightOfString(row.title, { width: colDescW - 12 });
        doc.font(regFont).fontSize(8);
        const subHeight = row.subtitle
          ? doc.heightOfString(row.subtitle, { width: colDescW - 12 }) + 3
          : 0;
        const rowHeight = Math.max(26, titleHeight + subHeight + 12);

        // Multi-page break check: leave space at bottom for page footer, repeat table header on new page
        if (cursorY + rowHeight > pageHeight - 95) {
          doc.addPage();
          drawWhitePageSurface();
          doc
            .font(boldFont)
            .fontSize(9)
            .fillColor('#64748b')
            .text(
              `DEVSPARK LINK · Invoice ${rev.invoiceNumber} (Rev #${rev.revision}) — Continued`,
              margin,
              28
            );
          cursorY = drawTableHeader(46);
        }

        if (i % 2 === 1) {
          doc.save();
          doc.rect(margin, cursorY - 2, contentWidth, rowHeight).fill('#f8fafc');
          doc.restore();
        }

        doc
          .font(regFont)
          .fontSize(8.5)
          .fillColor('#475569')
          .text(String(row.index), colNoX + 6, cursorY + 4, {
            width: colNoW - 8,
            align: 'left',
          });

        drawBilingualLine(doc, row.title, colDescX + 4, cursorY + 3, {
          width: colDescW - 12,
          fontSize: 9,
          bold: true,
          color: '#0f172a',
          hasEmbeddedFonts,
        });

        if (row.subtitle) {
          drawBilingualLine(doc, row.subtitle, colDescX + 4, cursorY + 4 + titleHeight, {
            width: colDescW - 12,
            fontSize: 7.8,
            bold: false,
            color: '#475569',
            hasEmbeddedFonts,
          });
        }

        doc
          .font(boldFont)
          .fontSize(8.5)
          .fillColor('#0f172a')
          .text(String(row.qty), colQtyX, cursorY + 4, { width: colQtyW, align: 'center' });

        doc
          .font(regFont)
          .fontSize(8.5)
          .fillColor('#0f172a')
          .text(formatInvoiceMoney(row.unitPrice, rev.currency), colUnitX, cursorY + 4, {
            width: colUnitW - 4,
            align: 'right',
          });

        doc
          .font(boldFont)
          .fontSize(8.5)
          .fillColor('#0f172a')
          .text(formatInvoiceMoney(row.lineTotal, rev.currency), colTotalX, cursorY + 4, {
            width: colTotalW - 8,
            align: 'right',
          });

        cursorY += rowHeight;

        doc
          .save()
          .moveTo(margin, cursorY - 2)
          .lineTo(pageWidth - margin, cursorY - 2)
          .lineWidth(0.5)
          .strokeColor('#e2e8f0')
          .stroke()
          .restore();
      }

      // Check space for totals block (requires ~190pt)
      if (cursorY + 195 > pageHeight - 65) {
        doc.addPage();
        drawWhitePageSurface();
        cursorY = 46;
      } else {
        cursorY += 12;
      }

      // Left Note Box (Rental separation note / Roam coverage note) & Right Totals Table
      const totalsBoxW = 245;
      const totalsBoxX = pageWidth - margin - totalsBoxW;
      const notesBoxW = contentWidth - totalsBoxW - 18;
      const totalsStartY = cursorY;

      if (rev.subscriptionNote) {
        doc.save();
        doc
          .roundedRect(margin, totalsStartY, notesBoxW, 74, 5)
          .fillAndStroke('#f0f9ff', '#bae6fd');
        doc.restore();
        doc
          .font(boldFont)
          .fontSize(8)
          .fillColor('#0369a1')
          .text('RENTAL & SUBSCRIPTION BILLING NOTE', margin + 10, totalsStartY + 8, {
            width: notesBoxW - 20,
          });
        doc
          .font(regFont)
          .fontSize(7.8)
          .fillColor('#0f172a')
          .text(rev.subscriptionNote, margin + 10, totalsStartY + 21, {
            width: notesBoxW - 20,
          });
      } else {
        doc.save();
        doc
          .roundedRect(margin, totalsStartY, notesBoxW, 66, 5)
          .fillAndStroke('#f8fafc', '#e2e8f0');
        doc.restore();
        doc
          .font(boldFont)
          .fontSize(8)
          .fillColor('#334155')
          .text('PAYMENT & VERIFICATION POLICY', margin + 10, totalsStartY + 8, {
            width: notesBoxW - 20,
          });
        doc
          .font(regFont)
          .fontSize(7.8)
          .fillColor('#475569')
          .text(
            'Only verified payments are credited toward Verified Amount Received. Submitted Bangla QR / Bank TrxID references remain under review until verified by DSLink Finance.',
            margin + 10,
            totalsStartY + 21,
            { width: notesBoxW - 20 }
          );
      }

      // Totals Rows
      const summaryLines: Array<{
        label: string;
        value: string;
        bold?: boolean;
        highlightBg?: string;
        textColor?: string;
      }> = [
        {
          label: rev.isRentalOrder && !rev.isSubscriptionInvoice
            ? 'One-Time Rental / Hardware Subtotal'
            : 'Items Subtotal',
          value: formatInvoiceMoney(rev.subtotalAmount, rev.currency),
        },
        {
          label: rev.isRentalOrder && !rev.isSubscriptionInvoice
            ? 'Rental Delivery Shipping Fee'
            : 'Delivery / Shipping Fee',
          value:
            rev.shippingFeeAmount === 0
              ? `FREE (${formatInvoiceMoney(0, rev.currency)})`
              : formatInvoiceMoney(rev.shippingFeeAmount, rev.currency),
        },
      ];

      if (rev.discountAmount > 0) {
        summaryLines.push({
          label: 'Discount',
          value: `- ${formatInvoiceMoney(rev.discountAmount, rev.currency)}`,
          textColor: '#047857',
        });
      }
      if (rev.taxAmount > 0) {
        summaryLines.push({
          label: 'Applicable Tax / VAT',
          value: formatInvoiceMoney(rev.taxAmount, rev.currency),
        });
      }

      summaryLines.push(
        {
          label: 'Grand Total',
          value: formatInvoiceMoney(rev.grandTotalAmount, rev.currency),
          bold: true,
          highlightBg: '#f1f5f9',
        },
        {
          label: 'Verified Amount Received',
          value: formatInvoiceMoney(rev.verifiedAmountReceived, rev.currency),
          bold: true,
          textColor: rev.verifiedAmountReceived > 0 ? '#047857' : '#475569',
        },
        {
          label: 'Current Amount Due',
          value: formatInvoiceMoney(rev.currentAmountDue, rev.currency),
          bold: true,
          textColor: rev.currentAmountDue > 0 ? '#b45309' : '#047857',
        },
        {
          label: 'Remaining Balance',
          value: formatInvoiceMoney(rev.remainingBalanceAmount, rev.currency),
          bold: true,
          highlightBg: rev.remainingBalanceAmount === 0 ? '#ecfdf5' : '#fffbeb',
          textColor: rev.remainingBalanceAmount === 0 ? '#047857' : '#b45309',
        }
      );

      let totY = totalsStartY;
      for (const sLine of summaryLines) {
        const rowH = 19;
        if (sLine.highlightBg) {
          doc.save();
          doc.roundedRect(totalsBoxX, totY, totalsBoxW, rowH, 3).fill(sLine.highlightBg);
          doc.restore();
        }
        doc
          .font(sLine.bold ? boldFont : regFont)
          .fontSize(8.5)
          .fillColor(sLine.textColor || '#334155')
          .text(sLine.label, totalsBoxX + 6, totY + 4, { width: 135, align: 'left' });

        doc
          .font(sLine.bold ? boldFont : regFont)
          .fontSize(8.5)
          .fillColor(sLine.textColor || '#0f172a')
          .text(sLine.value, totalsBoxX + 141, totY + 4, {
            width: totalsBoxW - 147,
            align: 'right',
          });
        totY += rowH + 2;
      }

      // Stamp page numbers & official footer on all buffered pages
      const pageRange = doc.bufferedPageRange();
      for (let p = 0; p < pageRange.count; p++) {
        doc.switchToPage(pageRange.start + p);
        const footerY = pageHeight - 48;
        doc
          .save()
          .moveTo(margin, footerY)
          .lineTo(pageWidth - margin, footerY)
          .lineWidth(0.5)
          .strokeColor('#cbd5e1')
          .stroke()
          .restore();

        doc
          .font(regFont)
          .fontSize(7.5)
          .fillColor('#64748b')
          .text(
            `DEVSPARK LINK (${VERIFIED_BANGLA_QR_MERCHANT_NAME}) · Official A4 Invoice ${rev.invoiceNumber} · devsparksoft.com.bd`,
            margin,
            footerY + 6,
            { width: contentWidth - 80, align: 'left' }
          );

        doc
          .font(boldFont)
          .fontSize(7.5)
          .fillColor('#475569')
          .text(`Page ${p + 1} of ${pageRange.count}`, pageWidth - margin - 80, footerY + 6, {
            width: 80,
            align: 'right',
          });
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

export function saveInvoicePdfToPrivateStorage(
  pdfStorageFileName: string,
  buffer: Buffer
): string {
  const dir = ensureInvoiceStorageDir();
  const safeName = path.basename(pdfStorageFileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const fullPath = path.join(dir, safeName);
  fs.writeFileSync(fullPath, buffer);
  return fullPath;
}

export function loadInvoicePdfFromPrivateStorage(pdfStorageFileName: string): Buffer | null {
  const dir = ensureInvoiceStorageDir();
  const safeName = path.basename(pdfStorageFileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  const fullPath = path.join(dir, safeName);
  if (!fs.existsSync(fullPath)) return null;
  return fs.readFileSync(fullPath);
}

/**
 * Creates or appends a new A4 PDF invoice revision for a checkout draft or final order,
 * carrying the exact same invoiceNumber forward from draft -> final order.
 */
export async function issueOrUpdateInvoiceRevision(params: {
  invoicesStore: DSLinkInvoiceRecord[];
  entity: any;
  order?: any;
  draft?: any;
  paymentRequest?: any;
  triggerEvent: DSLinkInvoiceTriggerEvent;
  paymentStatusBadge: DSLinkInvoiceStatusBadge;
  verifiedAmountReceived: number;
  currentAmountDue: number;
  remainingBalanceAmount: number;
  submittedTrxId?: string;
  submittedProviderName?: string;
  paymentMethodLabel?: string;
  paidAt?: string;
  paymentReference?: string;
}): Promise<{
  invoiceRecord: DSLinkInvoiceRecord;
  revisionRecord: DSLinkInvoiceRevision;
  pdfBuffer: Buffer;
}> {
  const {
    invoicesStore,
    entity,
    order,
    draft,
    paymentRequest,
    triggerEvent,
    paymentStatusBadge,
  } = params;

  const targetOrderId = String(order?.orderId || entity?.orderId || '').trim() || undefined;
  const targetDraftId =
    String(draft?.draftId || order?.draftId || entity?.draftId || '').trim() || undefined;

  // Locate existing invoice record by invoiceNumber, orderId, or draftId so draft->order carries the SAME invoiceNumber!
  const existingInvoiceNumber = String(
    order?.invoiceNumber || draft?.invoiceNumber || entity?.invoiceNumber || ''
  ).trim();

  let invoiceRecord = invoicesStore.find(
    (inv) =>
      (existingInvoiceNumber && inv.invoiceNumber === existingInvoiceNumber) ||
      (targetOrderId && inv.orderId === targetOrderId) ||
      (targetDraftId && inv.draftId === targetDraftId)
  );

  const nowIso = new Date().toISOString();

  if (!invoiceRecord) {
    const newInvNumber =
      existingInvoiceNumber || generateUniqueInvoiceNumber(invoicesStore);
    invoiceRecord = {
      invoiceNumber: newInvNumber,
      ...(targetDraftId ? { draftId: targetDraftId } : {}),
      ...(targetOrderId ? { orderId: targetOrderId } : {}),
      latestRevision: 0,
      revisions: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    invoicesStore.unshift(invoiceRecord);
  } else {
    if (targetOrderId) invoiceRecord.orderId = targetOrderId;
    if (targetDraftId) invoiceRecord.draftId = targetDraftId;
    invoiceRecord.updatedAt = nowIso;
  }

  // Carry the exact invoiceNumber onto both draft and final order
  if (draft) draft.invoiceNumber = invoiceRecord.invoiceNumber;
  if (order) order.invoiceNumber = invoiceRecord.invoiceNumber;
  if (entity) entity.invoiceNumber = invoiceRecord.invoiceNumber;
  if (paymentRequest) paymentRequest.invoiceNumber = invoiceRecord.invoiceNumber;

  const currency: DSLinkPayCurrency =
    paymentRequest?.currency === 'USD' || entity?.currency === 'USD' ? 'USD' : 'BDT';

  const customer = buildCustomerSnapshotFromEntity(order || draft || entity);
  const snapshot = buildInvoiceItemsSnapshot({
    entity: order || draft || entity,
    paymentRequest,
    currency,
  });

  const nextRevisionNum = invoiceRecord.latestRevision + 1;
  const referenceNumber =
    targetOrderId ||
    String(paymentRequest?.requestRef || targetDraftId || paymentRequest?.id || invoiceRecord.invoiceNumber);

  const fileName = `DSLink-Invoice-${invoiceRecord.invoiceNumber}.pdf`;
  const pdfStorageFileName = `DSLink-Invoice-${invoiceRecord.invoiceNumber}-rev${nextRevisionNum}.pdf`;

  const revisionRecord: DSLinkInvoiceRevision = {
    revision: nextRevisionNum,
    invoiceNumber: invoiceRecord.invoiceNumber,
    triggerEvent,
    issuedAt: nowIso,
    ...(targetOrderId ? { orderId: targetOrderId } : {}),
    ...(targetDraftId ? { draftId: targetDraftId } : {}),
    ...(paymentRequest?.id ? { paymentRequestId: paymentRequest.id } : {}),
    referenceNumber,
    paymentStatusBadge,
    currency,
    customer,
    items: snapshot.items,
    subtotalAmount: snapshot.subtotalAmount,
    shippingFeeAmount: snapshot.shippingFeeAmount,
    discountAmount: snapshot.discountAmount,
    taxAmount: snapshot.taxAmount,
    grandTotalAmount: snapshot.grandTotalAmount,
    verifiedAmountReceived: Math.max(0, Number(params.verifiedAmountReceived) || 0),
    currentAmountDue: Math.max(0, Number(params.currentAmountDue) || 0),
    remainingBalanceAmount: Math.max(0, Number(params.remainingBalanceAmount) || 0),
    isRentalOrder: snapshot.isRentalOrder,
    isSubscriptionInvoice: snapshot.isSubscriptionInvoice,
    ...(snapshot.subscriptionNote ? { subscriptionNote: snapshot.subscriptionNote } : {}),
    ...(params.submittedTrxId ? { submittedTrxId: params.submittedTrxId } : {}),
    ...(params.paymentReference || params.submittedTrxId
      ? { paymentReference: params.paymentReference || params.submittedTrxId }
      : {}),
    ...(params.paidAt ? { paidAt: params.paidAt } : {}),
    ...(params.submittedProviderName
      ? { submittedProviderName: params.submittedProviderName }
      : {}),
    ...(params.paymentMethodLabel ? { paymentMethodLabel: params.paymentMethodLabel } : {}),
    fileName,
    pdfStorageFileName,
    pdfSizeBytes: 0,
  };

  const pdfBuffer = await renderInvoiceRevisionPdfBuffer(revisionRecord);
  revisionRecord.pdfSizeBytes = pdfBuffer.length;
  saveInvoicePdfToPrivateStorage(pdfStorageFileName, pdfBuffer);

  invoiceRecord.latestRevision = nextRevisionNum;
  invoiceRecord.revisions.push(revisionRecord);
  invoiceRecord.updatedAt = nowIso;

  return {
    invoiceRecord,
    revisionRecord,
    pdfBuffer,
  };
}
