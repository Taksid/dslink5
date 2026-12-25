import fs from 'fs';
import path from 'path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import {
  VERIFIED_BANGLA_QR_MERCHANT_ID,
  VERIFIED_BANGLA_QR_MERCHANT_NAME,
  VERIFIED_BANGLA_QR_PHONE,
} from './dslinkPayConfig';
import { EXACT_BANGLA_QR_IMAGE_URL } from './banglaQrConfig';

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

export type ManualPaymentCategory = 'Top-up' | 'Sales' | 'Paid Support';

export interface ManualPaymentLinkInvoiceInput {
  invoiceNumber: string;
  requestRef: string;
  paymentCategory: ManualPaymentCategory;
  customerName: string;
  customerEmail: string;
  kitNumber?: string;
  address?: string;
  whatsappNumber?: string;
  paymentPurpose: string;
  amountBdt: number;
  status: string;
  paymentUrl: string;
  createdAt: string;
  verifiedAt?: string;
  submittedTrxId?: string;
  submittedMethod?: string;
}

const FONT_FILES = {
  latinRegular: 'NotoSans-Regular.ttf',
  latinBold: 'NotoSans-Bold.ttf',
  bengaliRegular: 'NotoSansBengali-Regular.ttf',
  bengaliBold: 'NotoSansBengali-Bold.ttf',
};

function resolveFontPath(filename: string): string | null {
  const candidates = [
    path.join(process.cwd(), 'server', 'fonts', filename),
    path.join(process.cwd(), '..', 'server', 'fonts', filename),
    path.join('/usr/share/fonts/truetype/noto', filename),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {
      // ignore inaccessible paths
    }
  }
  return null;
}

function isBengaliChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  // Bengali block + Devanagari danda used in Bangla punctuation
  return (code >= 0x0980 && code <= 0x09ff) || code === 0x0964 || code === 0x0965;
}

function hasBengaliChars(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    if (isBengaliChar(text[i])) return true;
  }
  return false;
}

interface TextRun {
  text: string;
  isBengali: boolean;
}

/**
 * Splits text into contiguous Latin/non-Bengali and Bengali script runs.
 * Spaces attach to the preceding run (or Latin if leading) to keep spacing natural.
 */
function splitScriptRuns(input: string): TextRun[] {
  const str = String(input || '');
  if (!str) return [];
  const runs: TextRun[] = [];
  let current = '';
  let currentIsBn = isBengaliChar(str[0]);

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const isSpace = ch === ' ' || ch === '\t';
    const isBn = isSpace ? currentIsBn : isBengaliChar(ch);
    if (isBn === currentIsBn) {
      current += ch;
    } else {
      if (current) runs.push({ text: current, isBengali: currentIsBn });
      current = ch;
      currentIsBn = isBn;
    }
  }
  if (current) runs.push({ text: current, isBengali: currentIsBn });
  return runs;
}

function stripBengaliIfUnavailable(text: string, hasBnFont: boolean): string {
  if (hasBnFont || !hasBengaliChars(text)) return text;
  // Last-resort safeguard if bundled font files were ever stripped in a custom deploy:
  // remove raw Bengali codepoints so WinAnsi Helvetica never produces overlapping garbage.
  return text
    .replace(/[\u0980-\u09FF\u0964\u0965]+/g, '')
    .replace(/\s*\/\s*$/g, '')
    .replace(/^\s*\/\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatStatusMeta(
  status: string,
  hasBnFont: boolean
): { label: string; bg: string; fg: string; border: string; accent: string } {
  switch (status) {
    case 'paid':
      return {
        label: hasBnFont ? 'PAID' : 'PAID',
        bg: '#ECFDF5',
        fg: '#065F46',
        border: '#6EE7B7',
        accent: '#059669',
      };
    case 'under_review':
      return {
        label: 'UNDER REVIEW',
        bg: '#FFFBEB',
        fg: '#92400E',
        border: '#FCD34D',
        accent: '#D97706',
      };
    case 'cancelled':
    case 'revoked':
      return {
        label: 'CANCELLED',
        bg: '#FEF2F2',
        fg: '#991B1B',
        border: '#FCA5A5',
        accent: '#DC2626',
      };
    case 'expired':
      return {
        label: 'EXPIRED',
        bg: '#F1F5F9',
        fg: '#475569',
        border: '#CBD5E1',
        accent: '#64748B',
      };
    default:
      return {
        label: 'UNPAID',
        bg: '#E0F2FE',
        fg: '#075985',
        border: '#7DD3FC',
        accent: '#0284C7',
      };
  }
}

function formatStatusSubtitleBn(status: string): string {
  switch (status) {
    case 'paid':
      return 'পরিশোধিত';
    case 'under_review':
      return 'যাচাই চলছে';
    case 'cancelled':
    case 'revoked':
      return 'বাতিল';
    case 'expired':
      return 'মেয়াদ শেষ';
    default:
      return 'অপেক্ষমাণ';
  }
}

function formatDisplayDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(iso || '—');
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDisplayDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return String(iso || '—');
  return dt.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

const BANGLA_QR_CACHE_TTL_MS = 10 * 60 * 1000;
const BANGLA_QR_MAX_BYTES = 5 * 1024 * 1024;
let cachedBanglaQrBuffer: { buffer: Buffer; expiresAt: number } | null = null;

function isSupportedPdfImageBuffer(buf: Buffer | null | undefined): buf is Buffer {
  if (!buf || buf.length < 16) return false;
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a;
  // JPEG signature: FF D8 FF
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  return isPng || isJpeg;
}

function readLocalFallbackBanglaQrBuffer(): Buffer | null {
  const candidates = [
    path.join(process.cwd(), 'public', 'assets', 'payments', 'bangla-qr-merchant.jpg'),
    path.join(process.cwd(), '..', 'public', 'assets', 'payments', 'bangla-qr-merchant.jpg'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const buf = fs.readFileSync(p);
        if (buf.length <= BANGLA_QR_MAX_BYTES && isSupportedPdfImageBuffer(buf)) {
          return buf;
        }
      }
    } catch {
      // ignore unreadable fallback path
    }
  }
  return null;
}

async function loadBanglaQrImageBuffer(): Promise<Buffer | null> {
  if (cachedBanglaQrBuffer && Date.now() < cachedBanglaQrBuffer.expiresAt) {
    return cachedBanglaQrBuffer.buffer;
  }

  const remoteUrl = String(EXACT_BANGLA_QR_IMAGE_URL || '').trim();
  if (remoteUrl.startsWith('https://')) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const response = await fetch(remoteUrl, {
        signal: controller.signal,
        headers: { Accept: 'image/png,image/jpeg' },
      });
      if (response.ok) {
        const contentLen = Number(response.headers.get('content-length') || 0);
        if (!contentLen || contentLen <= BANGLA_QR_MAX_BYTES) {
          const arr = await response.arrayBuffer();
          const buf = Buffer.from(arr);
          if (buf.length <= BANGLA_QR_MAX_BYTES && isSupportedPdfImageBuffer(buf)) {
            cachedBanglaQrBuffer = {
              buffer: buf,
              expiresAt: Date.now() + BANGLA_QR_CACHE_TTL_MS,
            };
            return buf;
          }
        }
      }
    } catch {
      // gracefully fall back to bundled local Bangla QR image
    } finally {
      clearTimeout(timer);
    }
  }

  const fallback = readLocalFallbackBanglaQrBuffer();
  if (fallback) {
    cachedBanglaQrBuffer = {
      buffer: fallback,
      expiresAt: Date.now() + 60 * 1000,
    };
    return fallback;
  }
  return null;
}

export async function generateManualPaymentInvoicePdfBuffer(
  input: ManualPaymentLinkInvoiceInput
): Promise<Buffer> {
  const PDFDocumentCtor = loadPdfKitConstructor();
  const shouldEmbedQr =
    input.status !== 'paid' &&
    input.status !== 'cancelled' &&
    input.status !== 'revoked';
  const qrImageBuffer = shouldEmbedQr ? await loadBanglaQrImageBuffer() : null;

  return new Promise((resolve, reject) => {
    try {
      const doc: PDFKit.PDFDocument = new PDFDocumentCtor({
        size: 'A4',
        margin: 0,
        bufferPages: true,
        info: {
          Title: `DSLink Invoice ${input.invoiceNumber}`,
          Author: 'DEV SPARK SOFT LIMITED (DevSpark Link)',
          Subject: `${input.paymentCategory} Payment Request — ${input.invoiceNumber}`,
          Creator: 'DSLink Pay Billing Engine',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err: Error) => reject(err));

      // Resolve bundled server fonts first so Vercel serverless renders crisp Bengali & Latin
      const latinRegPath = resolveFontPath(FONT_FILES.latinRegular);
      const latinBoldPath = resolveFontPath(FONT_FILES.latinBold);
      const bnRegPath = resolveFontPath(FONT_FILES.bengaliRegular);
      const bnBoldPath = resolveFontPath(FONT_FILES.bengaliBold);

      if (latinRegPath) doc.registerFont('LatinReg', latinRegPath);
      if (latinBoldPath) doc.registerFont('LatinBold', latinBoldPath);
      if (bnRegPath) doc.registerFont('BnReg', bnRegPath);
      if (bnBoldPath) doc.registerFont('BnBold', bnBoldPath);

      const hasBnFont = Boolean(bnRegPath && bnBoldPath);
      const latinReg = latinRegPath ? 'LatinReg' : 'Helvetica';
      const latinBold = latinBoldPath ? 'LatinBold' : 'Helvetica-Bold';
      const bnReg = bnRegPath ? 'BnReg' : latinReg;
      const bnBold = bnBoldPath ? 'BnBold' : latinBold;

      const pickFont = (isBn: boolean, bold: boolean) =>
        isBn ? (bold ? bnBold : bnReg) : bold ? latinBold : latinReg;

      const measureRunsWidth = (runs: TextRun[], fontSize: number, bold: boolean): number => {
        let total = 0;
        doc.fontSize(fontSize);
        for (const run of runs) {
          doc.font(pickFont(run.isBengali, bold));
          total += doc.widthOfString(run.text);
        }
        return total;
      };

      const measureTextWidth = (raw: string, fontSize: number, bold = false): number => {
        const clean = stripBengaliIfUnavailable(String(raw || ''), hasBnFont);
        if (!clean) return 0;
        return measureRunsWidth(splitScriptRuns(clean), fontSize, bold);
      };

      /**
       * Breaks text into explicit positioned lines with per-run script widths.
       * Zero use of PDFKit `continued: true`, guaranteeing zero overlap across Latin & Bengali.
       */
      const layoutLines = (
        rawText: string,
        maxWidth: number,
        fontSize: number,
        bold: boolean
      ): Array<{ runs: TextRun[]; width: number }> => {
        const safeText = stripBengaliIfUnavailable(String(rawText || ''), hasBnFont);
        if (!safeText) return [];
        const safeMaxWidth = Math.max(20, maxWidth);
        const paragraphs = safeText.split(/\r?\n/);
        const lines: Array<{ runs: TextRun[]; width: number }> = [];

        const pushLine = (lineStr: string) => {
          const trimmed = lineStr.replace(/\s+$/, '');
          const runs = splitScriptRuns(trimmed);
          lines.push({
            runs,
            width: measureRunsWidth(runs, fontSize, bold),
          });
        };

        for (const para of paragraphs) {
          const normalized = para.replace(/\t/g, '  ');
          if (!normalized.trim()) {
            lines.push({ runs: [], width: 0 });
            continue;
          }

          const tokens = normalized.split(/(\s+)/).filter((t) => t.length > 0);
          let currentLine = '';

          for (const token of tokens) {
            const candidate = currentLine + token;
            const candidateW = measureRunsWidth(splitScriptRuns(candidate), fontSize, bold);

            if (candidateW <= safeMaxWidth) {
              currentLine = candidate;
              continue;
            }

            // Flush existing line first if non-empty
            if (currentLine.trim()) {
              pushLine(currentLine);
              currentLine = '';
            }

            // Drop leading whitespace at start of new line
            if (!token.trim()) continue;

            // If single token fits on its own line, put it there
            const tokenW = measureRunsWidth(splitScriptRuns(token), fontSize, bold);
            if (tokenW <= safeMaxWidth) {
              currentLine = token;
            } else {
              // Break long unbroken tokens (URLs, references, TrxIDs) cleanly by character
              let chunk = '';
              for (let i = 0; i < token.length; i++) {
                const nextChunk = chunk + token[i];
                const nextW = measureRunsWidth(splitScriptRuns(nextChunk), fontSize, bold);
                if (nextW > safeMaxWidth && chunk) {
                  pushLine(chunk);
                  chunk = token[i];
                } else {
                  chunk = nextChunk;
                }
              }
              currentLine = chunk;
            }
          }

          if (currentLine.trim()) {
            pushLine(currentLine);
          }
        }

        return lines;
      };

      const renderText = (
        text: string,
        x: number,
        y: number,
        opts: {
          width: number;
          fontSize?: number;
          lineHeight?: number;
          bold?: boolean;
          color?: string;
          align?: 'left' | 'right' | 'center';
          link?: string;
          underline?: boolean;
          dryRun?: boolean;
        }
      ): number => {
        const fontSize = opts.fontSize ?? 9.5;
        const lineHeight = opts.lineHeight ?? fontSize * 1.42;
        const bold = Boolean(opts.bold);
        const color = opts.color ?? '#0F172A';
        const align = opts.align ?? 'left';

        const lines = layoutLines(text, opts.width, fontSize, bold);
        if (lines.length === 0) return y;

        if (!opts.dryRun) {
          doc.fontSize(fontSize);
          lines.forEach((line, lineIdx) => {
            const lineY = y + lineIdx * lineHeight;
            let cursorX = x;
            if (align === 'right') {
              cursorX = x + Math.max(0, opts.width - line.width);
            } else if (align === 'center') {
              cursorX = x + Math.max(0, (opts.width - line.width) / 2);
            }
            for (const run of line.runs) {
              const fontName = pickFont(run.isBengali, bold);
              doc.font(fontName).fontSize(fontSize).fillColor(color);
              const w = Number(doc.widthOfString(run.text)) || 0;
              doc.text(run.text, cursorX, lineY, {
                lineBreak: false,
              });
              if (opts.underline && w > 0 && Number.isFinite(cursorX) && Number.isFinite(lineY)) {
                const uY = lineY + fontSize * 1.12;
                doc.save();
                doc.moveTo(cursorX, uY).lineTo(cursorX + w, uY).strokeColor(color).lineWidth(0.6).stroke();
                doc.restore();
              }
              if (opts.link && w > 0 && Number.isFinite(cursorX) && Number.isFinite(lineY)) {
                doc.link(cursorX, lineY, w, fontSize * 1.25, opts.link);
              }
              cursorX += w;
            }
          });
        }

        return y + lines.length * lineHeight;
      };

      const measureTextHeight = (
        text: string,
        width: number,
        fontSize = 9.5,
        lineHeight = fontSize * 1.42,
        bold = false
      ): number => {
        const lines = layoutLines(text, width, fontSize, bold);
        return Math.max(0, lines.length * lineHeight);
      };

      const pageWidth = doc.page.width; // 595.28
      const pageHeight = doc.page.height; // 841.89
      const marginX = 40;
      const contentWidth = pageWidth - marginX * 2; // 515.28
      const footerReserve = 62;

      const drawWhitePage = () => {
        doc.save();
        doc.rect(0, 0, pageWidth, pageHeight).fill('#FFFFFF');
        doc.restore();
      };

      const drawVectorLogoMark = (cx: number, cy: number, r: number) => {
        doc.save();
        doc.circle(cx, cy, r).fill('#0284C7');
        doc.circle(cx, cy, r - 2.5).strokeColor('#38BDF8').lineWidth(0.9).stroke();
        // Stylized signal arc mark inside circle
        doc
          .moveTo(cx - r * 0.45, cy + r * 0.12)
          .bezierCurveTo(cx - r * 0.15, cy - r * 0.48, cx + r * 0.3, cy - r * 0.38, cx + r * 0.48, cy + r * 0.1)
          .strokeColor('#FFFFFF')
          .lineWidth(1.8)
          .stroke();
        doc
          .moveTo(cx - r * 0.28, cy + r * 0.28)
          .bezierCurveTo(cx - r * 0.05, cy - r * 0.12, cx + r * 0.2, cy - r * 0.08, cx + r * 0.3, cy + r * 0.26)
          .strokeColor('#BAE6FD')
          .lineWidth(1.5)
          .stroke();
        doc.circle(cx, cy + r * 0.34, 1.8).fill('#FFFFFF');
        doc.restore();
      };

      const ensureSpace = (currentY: number, neededHeight: number): number => {
        if (currentY + neededHeight <= pageHeight - footerReserve) {
          return currentY;
        }
        doc.addPage({ size: 'A4', margin: 0 });
        drawWhitePage();
        // Compact continuation top bar
        doc.save();
        doc.rect(0, 0, pageWidth, 4).fill('#0284C7');
        doc.rect(0, 4, pageWidth, 34).fill('#0F172A');
        doc.restore();
        renderText('DEVSPARK LINK · OFFICIAL INVOICE', marginX, 15, {
          width: contentWidth * 0.6,
          fontSize: 9,
          bold: true,
          color: '#38BDF8',
        });
        renderText(input.invoiceNumber, marginX + contentWidth * 0.6, 15, {
          width: contentWidth * 0.4,
          fontSize: 9.5,
          bold: true,
          color: '#FFFFFF',
          align: 'right',
        });
        return 56;
      };

      // ================= PAGE 1 =================
      drawWhitePage();

      // Top Brand Header Band (clean deep navy + sky-blue top accent rule)
      const headerHeight = 114;
      doc.save();
      doc.rect(0, 0, pageWidth, 4).fill('#0284C7');
      doc.rect(0, 4, pageWidth, headerHeight - 4).fill('#0F172A');
      doc.restore();

      // Left Brand Identity
      drawVectorLogoMark(marginX + 16, 40, 16);
      renderText('DEVSPARK LINK', marginX + 40, 26, {
        width: 240,
        fontSize: 17,
        lineHeight: 20,
        bold: true,
        color: '#FFFFFF',
      });
      renderText('DEV SPARK SOFT LIMITED · DSLink Pay', marginX + 40, 48, {
        width: 260,
        fontSize: 8.5,
        lineHeight: 12,
        color: '#38BDF8',
        bold: true,
      });

      renderText('House 14, Road 7, Gulshan-1, Dhaka 1212, Bangladesh', marginX, 70, {
        width: 295,
        fontSize: 8,
        lineHeight: 12,
        color: '#CBD5E1',
      });
      renderText(
        `Trade License: DNCC/037306  ·  Phone: ${VERIFIED_BANGLA_QR_PHONE}`,
        marginX,
        83,
        {
          width: 295,
          fontSize: 8,
          lineHeight: 12,
          color: '#94A3B8',
        }
      );
      renderText('sales@devsparksoft.com.bd  ·  https://devsparksoft.com.bd', marginX, 95, {
        width: 295,
        fontSize: 8,
        lineHeight: 12,
        color: '#94A3B8',
      });

      // Right Invoice Title, Number, Issued Date & Dynamic Status Pill
      const rightColW = 195;
      const rightColX = marginX + contentWidth - rightColW;
      renderText('OFFICIAL INVOICE', rightColX, 24, {
        width: rightColW,
        fontSize: 8.5,
        lineHeight: 11,
        bold: true,
        color: '#38BDF8',
        align: 'right',
      });
      renderText(input.invoiceNumber, rightColX, 38, {
        width: rightColW,
        fontSize: 16.5,
        lineHeight: 21,
        bold: true,
        color: '#FFFFFF',
        align: 'right',
      });
      const issuedDate = formatDisplayDate(input.createdAt);
      renderText(`Issued: ${issuedDate}`, rightColX, 61, {
        width: rightColW,
        fontSize: 8.5,
        lineHeight: 12,
        color: '#CBD5E1',
        align: 'right',
      });

      const statusMeta = formatStatusMeta(input.status, hasBnFont);
      const statusBn = hasBnFont ? formatStatusSubtitleBn(input.status) : '';
      const statusText = statusBn ? `${statusMeta.label} · ${statusBn}` : statusMeta.label;
      const pillTextW = measureTextWidth(statusText, 8, true);
      const pillW = Math.min(rightColW, Math.max(76, pillTextW + 22));
      const pillH = 21;
      const pillX = marginX + contentWidth - pillW;
      const pillY = 79;

      doc.save();
      doc.roundedRect(pillX, pillY, pillW, pillH, 10.5).fillAndStroke(statusMeta.bg, statusMeta.border);
      doc.restore();
      renderText(statusText, pillX + 6, pillY + 5.5, {
        width: pillW - 12,
        fontSize: 8,
        lineHeight: 10,
        bold: true,
        color: statusMeta.fg,
        align: 'center',
      });

      // ================= TWO-COLUMN METADATA CARDS =================
      let y = headerHeight + 22;
      const colGap = 16;
      const leftCardW = Math.floor((contentWidth - colGap) * 0.56);
      const rightCardW = contentWidth - colGap - leftCardW;
      const rightCardX = marginX + leftCardW + colGap;

      const billToRows: Array<{ label: string; value: string }> = [
        { label: 'Name', value: input.customerName || '—' },
        { label: 'Email', value: input.customerEmail || '—' },
      ];
      if (input.whatsappNumber) {
        billToRows.push({ label: 'WhatsApp', value: input.whatsappNumber });
      }
      if (input.kitNumber) {
        billToRows.push({ label: 'KIT No.', value: input.kitNumber });
      }
      if (input.address) {
        billToRows.push({ label: 'Address', value: input.address });
      }

      const invoiceMetaRows: Array<{ label: string; value: string }> = [
        { label: 'Invoice No.', value: input.invoiceNumber },
        { label: 'Reference', value: input.requestRef || input.invoiceNumber },
        { label: 'Category', value: input.paymentCategory },
        { label: 'Currency', value: 'BDT (Bangladeshi Taka)' },
        { label: 'Status', value: statusBn ? `${statusMeta.label} (${statusBn})` : statusMeta.label },
      ];
      if (input.verifiedAt) {
        invoiceMetaRows.push({ label: 'Verified', value: formatDisplayDateTime(input.verifiedAt) });
      }

      const cardPadX = 14;
      const cardPadTop = 12;
      const cardHeaderH = 18;
      const rowGap = 5;
      const labelWLeft = 60;
      const valueWLeft = leftCardW - cardPadX * 2 - labelWLeft - 6;
      const labelWRight = 68;
      const valueWRight = rightCardW - cardPadX * 2 - labelWRight - 6;

      const calcCardRowsHeight = (
        rows: Array<{ label: string; value: string }>,
        valW: number
      ): number => {
        let total = 0;
        for (const r of rows) {
          const valH = measureTextHeight(r.value, valW, 8.8, 12.8, false);
          total += Math.max(12.8, valH) + rowGap;
        }
        return total;
      };

      const leftCardContentH = calcCardRowsHeight(billToRows, valueWLeft);
      const rightCardContentH = calcCardRowsHeight(invoiceMetaRows, valueWRight);
      const cardsHeight = cardPadTop + cardHeaderH + Math.max(leftCardContentH, rightCardContentH) + 8;

      // Draw both equal-height cards
      doc.save();
      doc.roundedRect(marginX, y, leftCardW, cardsHeight, 6).fillAndStroke('#F8FAFC', '#E2E8F0');
      doc.roundedRect(rightCardX, y, rightCardW, cardsHeight, 6).fillAndStroke('#F8FAFC', '#E2E8F0');
      // Subtle top accent bars on cards
      doc.rect(marginX + 1, y, leftCardW - 2, 2.5).fill('#0284C7');
      doc.rect(rightCardX + 1, y, rightCardW - 2, 2.5).fill('#0F172A');
      doc.restore();

      // Left Card Header + Rows
      const billToTitle = hasBnFont ? 'BILL TO  ·  গ্রাহকের তথ্য' : 'BILL TO';
      renderText(billToTitle, marginX + cardPadX, y + cardPadTop, {
        width: leftCardW - cardPadX * 2,
        fontSize: 7.5,
        lineHeight: 10,
        bold: true,
        color: '#0369A1',
      });
      let ly = y + cardPadTop + cardHeaderH;
      for (const r of billToRows) {
        renderText(`${r.label}:`, marginX + cardPadX, ly, {
          width: labelWLeft,
          fontSize: 8.5,
          lineHeight: 12.8,
          bold: true,
          color: '#475569',
        });
        const nextY = renderText(r.value, marginX + cardPadX + labelWLeft + 6, ly, {
          width: valueWLeft,
          fontSize: 8.8,
          lineHeight: 12.8,
          color: '#0F172A',
        });
        ly = Math.max(ly + 12.8, nextY) + rowGap;
      }

      // Right Card Header + Rows
      const invDetailsTitle = hasBnFont ? 'INVOICE SUMMARY  ·  ইনভয়েস তথ্য' : 'INVOICE SUMMARY';
      renderText(invDetailsTitle, rightCardX + cardPadX, y + cardPadTop, {
        width: rightCardW - cardPadX * 2,
        fontSize: 7.5,
        lineHeight: 10,
        bold: true,
        color: '#334155',
      });
      let ry = y + cardPadTop + cardHeaderH;
      for (const r of invoiceMetaRows) {
        renderText(`${r.label}:`, rightCardX + cardPadX, ry, {
          width: labelWRight,
          fontSize: 8.5,
          lineHeight: 12.8,
          bold: true,
          color: '#475569',
        });
        const nextY = renderText(r.value, rightCardX + cardPadX + labelWRight + 6, ry, {
          width: valueWRight,
          fontSize: 8.8,
          lineHeight: 12.8,
          bold: r.label === 'Invoice No.',
          color: '#0F172A',
        });
        ry = Math.max(ry + 12.8, nextY) + rowGap;
      }

      // ================= LINE ITEM TABLE =================
      y += cardsHeight + 22;
      const formattedAmount = `BDT ${Math.round(Number(input.amountBdt) || 0).toLocaleString('en-US')}`;

      const colDescW = contentWidth - 105 - 45 - 110; // 255.28
      const colCatX = marginX + colDescW;
      const colCatW = 105;
      const colQtyX = colCatX + colCatW;
      const colQtyW = 45;
      const colAmtX = colQtyX + colQtyW;
      const colAmtW = 110;

      const purposeTitleText = `${input.paymentCategory} — Payment Request`;
      const purposeDescText = input.paymentPurpose || 'DSLink Official Payment Request';
      const titleH = measureTextHeight(purposeTitleText, colDescW - 22, 9.8, 14, true);
      const descH = measureTextHeight(purposeDescText, colDescW - 22, 8.8, 13.5, false);
      const rowContentH = titleH + 5 + descH;
      const rowH = Math.max(58, rowContentH + 26);

      y = ensureSpace(y, 30 + rowH);

      // Table Header Bar
      const tblHeaderH = 28;
      doc.save();
      doc.roundedRect(marginX, y, contentWidth, tblHeaderH, 5).fill('#0F172A');
      // Square off bottom corners visually so it attaches cleanly to the row
      doc.rect(marginX, y + tblHeaderH - 6, contentWidth, 6).fill('#0F172A');
      doc.restore();

      const thY = y + 9.5;
      renderText(hasBnFont ? 'DESCRIPTION · বিবরণ' : 'DESCRIPTION', marginX + 12, thY, {
        width: colDescW - 18,
        fontSize: 8,
        lineHeight: 10,
        bold: true,
        color: '#FFFFFF',
      });
      renderText('CATEGORY', colCatX + 4, thY, {
        width: colCatW - 8,
        fontSize: 8,
        lineHeight: 10,
        bold: true,
        color: '#FFFFFF',
        align: 'center',
      });
      renderText('QTY', colQtyX + 4, thY, {
        width: colQtyW - 8,
        fontSize: 8,
        lineHeight: 10,
        bold: true,
        color: '#FFFFFF',
        align: 'center',
      });
      renderText('AMOUNT (BDT)', colAmtX, thY, {
        width: colAmtW - 12,
        fontSize: 8,
        lineHeight: 10,
        bold: true,
        color: '#FFFFFF',
        align: 'right',
      });

      y += tblHeaderH;

      // Table Row Box
      doc.save();
      doc.rect(marginX, y, contentWidth, rowH).fill('#FFFFFF');
      doc.rect(marginX, y, contentWidth, rowH).strokeColor('#CBD5E1').lineWidth(0.7).stroke();
      doc.restore();

      const itemStartY = y + 13;
      const afterTitleY = renderText(purposeTitleText, marginX + 12, itemStartY, {
        width: colDescW - 22,
        fontSize: 9.8,
        lineHeight: 14,
        bold: true,
        color: '#0F172A',
      });
      renderText(purposeDescText, marginX + 12, afterTitleY + 5, {
        width: colDescW - 22,
        fontSize: 8.8,
        lineHeight: 13.5,
        color: '#334155',
      });

      // Category chip in row
      const catChipText = input.paymentCategory;
      const catChipW = Math.min(colCatW - 12, Math.max(58, measureTextWidth(catChipText, 7.8, true) + 16));
      const catChipX = colCatX + (colCatW - catChipW) / 2;
      const catChipY = itemStartY;
      doc.save();
      doc.roundedRect(catChipX, catChipY, catChipW, 18, 4).fillAndStroke('#F1F5F9', '#CBD5E1');
      doc.restore();
      renderText(catChipText, catChipX + 4, catChipY + 4.5, {
        width: catChipW - 8,
        fontSize: 7.8,
        lineHeight: 9.5,
        bold: true,
        color: '#334155',
        align: 'center',
      });

      renderText('1', colQtyX + 4, itemStartY + 2, {
        width: colQtyW - 8,
        fontSize: 9.5,
        lineHeight: 13,
        color: '#0F172A',
        align: 'center',
      });

      renderText(formattedAmount, colAmtX, itemStartY + 1, {
        width: colAmtW - 12,
        fontSize: 10,
        lineHeight: 13,
        bold: true,
        color: '#0F172A',
        align: 'right',
      });

      y += rowH + 18;

      // ================= TOTALS SUMMARY BLOCK =================
      const summaryW = 248;
      const summaryX = marginX + contentWidth - summaryW;
      const summaryTotalH = 92;
      y = ensureSpace(y, summaryTotalH);

      // Subtotal row
      renderText('Subtotal', summaryX + 12, y + 4, {
        width: 110,
        fontSize: 9,
        lineHeight: 12,
        color: '#475569',
      });
      renderText(formattedAmount, summaryX + 120, y + 4, {
        width: summaryW - 132,
        fontSize: 9.2,
        lineHeight: 12,
        bold: true,
        color: '#0F172A',
        align: 'right',
      });
      y += 20;

      // Platform fee row
      renderText('Processing Fee', summaryX + 12, y + 2, {
        width: 110,
        fontSize: 9,
        lineHeight: 12,
        color: '#475569',
      });
      renderText('BDT 0', summaryX + 120, y + 2, {
        width: summaryW - 132,
        fontSize: 9,
        lineHeight: 12,
        color: '#475569',
        align: 'right',
      });
      y += 20;

      // Divider
      doc.save();
      doc.moveTo(summaryX, y).lineTo(summaryX + summaryW, y).strokeColor('#CBD5E1').lineWidth(0.8).stroke();
      doc.restore();
      y += 8;

      // Grand Total Box
      const totalBoxH = 42;
      doc.save();
      doc.roundedRect(summaryX, y, summaryW, totalBoxH, 6).fillAndStroke('#F0F9FF', '#7DD3FC');
      doc.rect(summaryX, y + 4, 3.5, totalBoxH - 8).fill('#0284C7');
      doc.restore();

      const totalLabel =
        input.status === 'paid'
          ? hasBnFont
            ? 'TOTAL PAID · পরিশোধিত'
            : 'TOTAL PAID'
          : hasBnFont
          ? 'TOTAL PAYABLE · মোট টাকা'
          : 'TOTAL PAYABLE';
      renderText(totalLabel, summaryX + 14, y + 8, {
        width: summaryW - 26,
        fontSize: 7.5,
        lineHeight: 10,
        bold: true,
        color: '#0369A1',
        align: 'right',
      });
      renderText(formattedAmount, summaryX + 14, y + 20, {
        width: summaryW - 26,
        fontSize: 15,
        lineHeight: 18,
        bold: true,
        color: '#0C4A6E',
        align: 'right',
      });

      y += totalBoxH + 22;

      // ================= PAYMENT LINK & MERCHANT BOX (+ BANGLA QR ON UNPAID) =================
      const urlText = String(input.paymentUrl || '').trim();
      const showQrCard = Boolean(shouldEmbedQr && qrImageBuffer);
      const qrCardW = showQrCard ? 140 : 0;
      const qrCardGap = showQrCard ? 16 : 0;
      const leftTextW = contentWidth - 28 - qrCardW - qrCardGap;

      const urlH = measureTextHeight(urlText, leftTextW, 9, 13, true);
      const merchantInfoLine = `Merchant: ${VERIFIED_BANGLA_QR_MERCHANT_NAME}  ·  Bangla QR ID: ${VERIFIED_BANGLA_QR_MERCHANT_ID}`;
      const merchantInfoH = measureTextHeight(merchantInfoLine, leftTextW, 8.2, 12, false);
      const railsNote = 'Accepted Methods: bKash, Nagad, Rocket, Upay, All Bangla QR Banks & NPSB Transfer';
      const railsNoteH = measureTextHeight(railsNote, leftTextW, 8, 11.5, false);
      const scanHint = hasBnFont
        ? 'যেকোনো ব্যাংক বা MFS অ্যাপ দিয়ে QR স্ক্যান করে পেমেন্ট করুন।'
        : 'Scan the Bangla QR code using any bank or MFS app to pay.';
      const scanHintH = showQrCard ? measureTextHeight(scanHint, leftTextW, 8, 11.5, false) + 6 : 0;

      const leftBlockH = 14 + urlH + 7 + merchantInfoH + 4 + railsNoteH + scanHintH;
      const qrCardMinH = showQrCard ? 156 : 0;
      const linkBoxH = Math.max(leftBlockH, qrCardMinH) + 24;
      y = ensureSpace(y, linkBoxH + 14);

      doc.save();
      doc.roundedRect(marginX, y, contentWidth, linkBoxH, 6).fillAndStroke('#F8FAFC', '#CBD5E1');
      doc.restore();

      const payBoxTitle = hasBnFont
        ? 'OFFICIAL DSLINK PAY LINK  ·  অনলাইন পেমেন্ট লিংক'
        : 'OFFICIAL DSLINK PAY LINK';
      let py = renderText(payBoxTitle, marginX + 14, y + 12, {
        width: leftTextW,
        fontSize: 8.2,
        lineHeight: 11,
        bold: true,
        color: '#0F172A',
      });
      py = renderText(urlText, marginX + 14, py + 4, {
        width: leftTextW,
        fontSize: 9,
        lineHeight: 13,
        bold: true,
        color: '#0369A1',
        link: urlText,
        underline: true,
      });
      py = renderText(merchantInfoLine, marginX + 14, py + 7, {
        width: leftTextW,
        fontSize: 8.2,
        lineHeight: 12,
        color: '#334155',
      });
      py = renderText(railsNote, marginX + 14, py + 4, {
        width: leftTextW,
        fontSize: 8,
        lineHeight: 11.5,
        color: '#64748B',
      });
      if (showQrCard) {
        renderText(scanHint, marginX + 14, py + 6, {
          width: leftTextW,
          fontSize: 8,
          lineHeight: 11.5,
          bold: true,
          color: '#0369A1',
        });
      }

      if (showQrCard && qrImageBuffer) {
        const qrFrameX = marginX + contentWidth - 14 - qrCardW;
        const qrFrameY = y + Math.max(12, (linkBoxH - qrCardMinH) / 2);
        const qrFrameH = qrCardMinH;
        doc.save();
        doc.roundedRect(qrFrameX, qrFrameY, qrCardW, qrFrameH, 6).fillAndStroke('#FFFFFF', '#94A3B8');
        doc.restore();

        renderText('BANGLA QR', qrFrameX + 6, qrFrameY + 8, {
          width: qrCardW - 12,
          fontSize: 7.4,
          lineHeight: 9.5,
          bold: true,
          color: '#BE123C',
          align: 'center',
        });

        try {
          const imgPad = 8;
          const imgW = qrCardW - imgPad * 2;
          const imgH = qrFrameH - 42;
          doc.image(qrImageBuffer, qrFrameX + imgPad, qrFrameY + 21, {
            fit: [imgW, imgH],
            align: 'center',
            valign: 'center',
          });
        } catch {
          renderText('Scan online at payment link', qrFrameX + 8, qrFrameY + 62, {
            width: qrCardW - 16,
            fontSize: 7.5,
            lineHeight: 10.5,
            color: '#64748B',
            align: 'center',
          });
        }

        renderText(
          hasBnFont ? 'স্ক্যান করে পে করুন' : 'Scan to Pay',
          qrFrameX + 6,
          qrFrameY + qrFrameH - 16,
          {
            width: qrCardW - 12,
            fontSize: 7.2,
            lineHeight: 9.5,
            bold: true,
            color: '#334155',
            align: 'center',
          }
        );
      }

      y += linkBoxH + 16;

      // ================= VERIFICATION / TRANSACTION BOX (Optional) =================
      if (input.submittedTrxId || input.submittedMethod || input.verifiedAt) {
        const isPaid = input.status === 'paid';
        const txRows: Array<{ label: string; value: string }> = [];
        if (input.submittedTrxId) {
          txRows.push({ label: 'Transaction ID', value: input.submittedTrxId });
        }
        if (input.submittedMethod) {
          txRows.push({ label: 'Payment Method', value: input.submittedMethod });
        }
        if (input.verifiedAt) {
          txRows.push({ label: 'Verified At', value: formatDisplayDateTime(input.verifiedAt) });
        }
        let txBodyH = 0;
        for (const tr of txRows) {
          txBodyH += Math.max(12.5, measureTextHeight(tr.value, contentWidth - 135, 8.8, 12.5, false)) + 4;
        }
        const txBoxH = 12 + 16 + txBodyH + 8;
        y = ensureSpace(y, txBoxH + 10);

        doc.save();
        doc
          .roundedRect(marginX, y, contentWidth, txBoxH, 6)
          .fillAndStroke(isPaid ? '#ECFDF5' : '#FFFBEB', isPaid ? '#6EE7B7' : '#FCD34D');
        doc.restore();

        let ty = renderText(
          isPaid ? 'PAYMENT VERIFIED RECEIPT' : 'PAYMENT SUBMISSION DETAILS',
          marginX + 14,
          y + 11,
          {
            width: contentWidth - 28,
            fontSize: 8,
            lineHeight: 11,
            bold: true,
            color: isPaid ? '#065F46' : '#92400E',
          }
        );
        ty += 5;
        for (const tr of txRows) {
          renderText(`${tr.label}:`, marginX + 14, ty, {
            width: 96,
            fontSize: 8.5,
            lineHeight: 12.5,
            bold: true,
            color: '#334155',
          });
          const nextTy = renderText(tr.value, marginX + 114, ty, {
            width: contentWidth - 128,
            fontSize: 8.8,
            lineHeight: 12.5,
            bold: tr.label === 'Transaction ID',
            color: '#0F172A',
          });
          ty = Math.max(ty + 12.5, nextTy) + 4;
        }
      }

      // ================= FOOTER ON EVERY PAGE =================
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        const footerTopY = pageHeight - 50;
        doc.save();
        doc
          .moveTo(marginX, footerTopY)
          .lineTo(marginX + contentWidth, footerTopY)
          .strokeColor('#E2E8F0')
          .lineWidth(0.7)
          .stroke();
        doc.restore();

        renderText(
          'DEV SPARK SOFT LIMITED (DevSpark Link) · This invoice is system-generated by DSLink Pay and valid without physical signature.',
          marginX,
          footerTopY + 9,
          {
            width: contentWidth,
            fontSize: 7.4,
            lineHeight: 10.5,
            color: '#64748B',
            align: 'center',
          }
        );
        const pageLabel =
          range.count > 1
            ? `devsparksoft.com.bd  ·  ${VERIFIED_BANGLA_QR_PHONE}  ·  Page ${i - range.start + 1} of ${range.count}`
            : `devsparksoft.com.bd  ·  sales@devsparksoft.com.bd  ·  ${VERIFIED_BANGLA_QR_PHONE}`;
        renderText(pageLabel, marginX, footerTopY + 21, {
          width: contentWidth,
          fontSize: 7.4,
          lineHeight: 10.5,
          color: '#94A3B8',
          align: 'center',
        });
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
