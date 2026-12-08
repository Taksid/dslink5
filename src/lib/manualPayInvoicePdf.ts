import fs from 'fs';
import path from 'path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import type PDFDocument from 'pdfkit';
import {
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

const FONT_PATHS = {
  latinRegular: '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
  latinBold: '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  bengaliRegular: '/usr/share/fonts/truetype/noto/NotoSansBengali-Regular.ttf',
  bengaliBold: '/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf',
};

function hasBengaliChars(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

function splitBilingualSegments(input: string): Array<{ text: string; isBengali: boolean }> {
  const str = String(input || '');
  if (!str) return [];
  const segments: Array<{ text: string; isBengali: boolean }> = [];
  const regex = /([\u0980-\u09FF]+(?:\s+[\u0980-\u09FF]+)*|[^\u0980-\u09FF]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(str)) !== null) {
    const chunk = match[0];
    if (!chunk) continue;
    segments.push({ text: chunk, isBengali: hasBengaliChars(chunk) });
  }
  return segments;
}

function formatStatusLabel(status: string): { label: string; bg: string; fg: string } {
  switch (status) {
    case 'paid':
      return { label: 'PAID / পরিশোধিত', bg: '#DCFCE7', fg: '#166534' };
    case 'under_review':
      return { label: 'UNDER REVIEW / যাচাই চলছে', bg: '#FEF3C7', fg: '#92400E' };
    case 'cancelled':
    case 'revoked':
      return { label: 'CANCELLED / বাতিল', bg: '#FEE2E2', fg: '#991B1B' };
    case 'expired':
      return { label: 'EXPIRED / মেয়াদ শেষ', bg: '#F1F5F9', fg: '#475569' };
    default:
      return { label: 'UNPAID / অপেক্ষমাণ', bg: '#E0F2FE', fg: '#075985' };
  }
}

export async function generateManualPaymentInvoicePdfBuffer(
  input: ManualPaymentLinkInvoiceInput
): Promise<Buffer> {
  const PDFDocumentCtor = loadPdfKitConstructor();
  return new Promise((resolve, reject) => {
    try {
      const doc: PDFKit.PDFDocument = new PDFDocumentCtor({
        size: 'A4',
        margin: 44,
        info: {
          Title: `DSLink Invoice ${input.invoiceNumber}`,
          Author: 'DEV SPARK SOFT LIMITED (DevSpark Link)',
          Subject: `${input.paymentCategory} Payment Request — ${input.invoiceNumber}`,
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const hasLatinReg = fs.existsSync(FONT_PATHS.latinRegular);
      const hasLatinBold = fs.existsSync(FONT_PATHS.latinBold);
      const hasBnReg = fs.existsSync(FONT_PATHS.bengaliRegular);
      const hasBnBold = fs.existsSync(FONT_PATHS.bengaliBold);

      if (hasLatinReg) doc.registerFont('LatinReg', FONT_PATHS.latinRegular);
      if (hasLatinBold) doc.registerFont('LatinBold', FONT_PATHS.latinBold);
      if (hasBnReg) doc.registerFont('BnReg', FONT_PATHS.bengaliRegular);
      if (hasBnBold) doc.registerFont('BnBold', FONT_PATHS.bengaliBold);

      const latinReg = hasLatinReg ? 'LatinReg' : 'Helvetica';
      const latinBold = hasLatinBold ? 'LatinBold' : 'Helvetica-Bold';
      const bnReg = hasBnReg ? 'BnReg' : latinReg;
      const bnBold = hasBnBold ? 'BnBold' : latinBold;

      const drawMixedText = (
        text: string,
        x: number,
        y: number,
        opts: {
          bold?: boolean;
          size?: number;
          color?: string;
          width?: number;
          align?: 'left' | 'right' | 'center';
        } = {}
      ) => {
        const size = opts.size ?? 10;
        const color = opts.color ?? '#0F172A';
        const segs = splitBilingualSegments(text);
        doc.fillColor(color).fontSize(size);

        if (segs.length <= 1) {
          const isBn = segs[0]?.isBengali ?? false;
          doc.font(opts.bold ? (isBn ? bnBold : latinBold) : isBn ? bnReg : latinReg);
          doc.text(text || '', x, y, {
            width: opts.width,
            align: opts.align || 'left',
          });
          return;
        }

        // For multi-script lines, render continued runs cleanly
        let first = true;
        for (let i = 0; i < segs.length; i++) {
          const seg = segs[i];
          const isLast = i === segs.length - 1;
          doc.font(opts.bold ? (seg.isBengali ? bnBold : latinBold) : seg.isBengali ? bnReg : latinReg);
          if (first) {
            doc.text(seg.text, x, y, {
              width: opts.width,
              align: opts.align || 'left',
              continued: !isLast,
            });
            first = false;
          } else {
            doc.text(seg.text, { continued: !isLast });
          }
        }
      };

      const pageWidth = doc.page.width;
      const contentWidth = pageWidth - 88;
      const leftX = 44;

      // Top dark brand header bar
      doc.save();
      doc.rect(0, 0, pageWidth, 108).fill('#0B1120');
      doc.restore();

      drawMixedText('DEVSPARK LINK', leftX, 28, {
        bold: true,
        size: 19,
        color: '#38BDF8',
      });
      drawMixedText('DEV SPARK SOFT LIMITED · DSLink Pay Official Invoice', leftX, 54, {
        size: 9.5,
        color: '#CBD5E1',
      });
      drawMixedText(
        `Support / WhatsApp: ${VERIFIED_BANGLA_QR_PHONE} · https://devsparksoft.com.bd`,
        leftX,
        70,
        {
          size: 8.5,
          color: '#94A3B8',
        }
      );

      // Right header invoice meta
      drawMixedText('INVOICE', leftX + contentWidth - 190, 26, {
        bold: true,
        size: 10,
        color: '#94A3B8',
        width: 190,
        align: 'right',
      });
      drawMixedText(input.invoiceNumber, leftX + contentWidth - 190, 42, {
        bold: true,
        size: 16,
        color: '#FFFFFF',
        width: 190,
        align: 'right',
      });
      const issuedDate = new Date(input.createdAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      drawMixedText(`Issued: ${issuedDate}`, leftX + contentWidth - 190, 66, {
        size: 9,
        color: '#CBD5E1',
        width: 190,
        align: 'right',
      });

      // Status & Category strip
      let y = 126;
      const st = formatStatusLabel(input.status);
      doc.save();
      doc.roundedRect(leftX, y, 220, 26, 6).fill(st.bg);
      doc.restore();
      drawMixedText(`Status: ${st.label}`, leftX + 10, y + 7, {
        bold: true,
        size: 9.5,
        color: st.fg,
        width: 200,
      });

      doc.save();
      doc.roundedRect(leftX + contentWidth - 210, y, 210, 26, 6).fill('#F1F5F9');
      doc.restore();
      drawMixedText(`Category: ${input.paymentCategory}`, leftX + contentWidth - 200, y + 7, {
        bold: true,
        size: 9.5,
        color: '#0F172A',
        width: 190,
        align: 'right',
      });

      // Customer Details Card
      y += 42;
      const customerBoxStartY = y;
      const customerRows: Array<[string, string]> = [
        ['Customer Name', input.customerName],
        ['Email', input.customerEmail],
      ];
      if (input.whatsappNumber) customerRows.push(['WhatsApp', input.whatsappNumber]);
      if (input.kitNumber) customerRows.push(['KIT Number', input.kitNumber]);
      if (input.address) customerRows.push(['Address', input.address]);

      const customerCardHeight = 32 + customerRows.length * 19 + 10;
      doc.save();
      doc
        .roundedRect(leftX, customerBoxStartY, contentWidth, customerCardHeight, 8)
        .fillAndStroke('#F8FAFC', '#E2E8F0');
      doc.restore();

      drawMixedText('BILL TO / গ্রাহকের তথ্য', leftX + 14, customerBoxStartY + 11, {
        bold: true,
        size: 8.5,
        color: '#475569',
      });

      let rowY = customerBoxStartY + 30;
      for (const [label, value] of customerRows) {
        drawMixedText(`${label}:`, leftX + 14, rowY, {
          bold: true,
          size: 9.5,
          color: '#334155',
          width: 110,
        });
        drawMixedText(value, leftX + 126, rowY, {
          size: 9.5,
          color: '#0F172A',
          width: contentWidth - 142,
        });
        rowY += 19;
      }

      // Payment Purpose / Line Item Table
      y = customerBoxStartY + customerCardHeight + 20;
      doc.save();
      doc.roundedRect(leftX, y, contentWidth, 26, 6).fill('#0F172A');
      doc.restore();
      drawMixedText('PAYMENT DESCRIPTION / কিসের জন্য পেমেন্ট', leftX + 14, y + 8, {
        bold: true,
        size: 9,
        color: '#FFFFFF',
        width: contentWidth - 150,
      });
      drawMixedText('AMOUNT (BDT)', leftX + contentWidth - 135, y + 8, {
        bold: true,
        size: 9,
        color: '#FFFFFF',
        width: 121,
        align: 'right',
      });

      y += 32;
      const purposeStartY = y;
      const formattedAmount = `BDT ${Math.round(input.amountBdt).toLocaleString('en-US')}`;

      drawMixedText(`${input.paymentCategory} — Payment Request`, leftX + 14, y + 4, {
        bold: true,
        size: 10.5,
        color: '#0F172A',
        width: contentWidth - 155,
      });
      drawMixedText(formattedAmount, leftX + contentWidth - 135, y + 4, {
        bold: true,
        size: 11.5,
        color: '#0F172A',
        width: 121,
        align: 'right',
      });

      y += 22;
      drawMixedText(input.paymentPurpose, leftX + 14, y, {
        size: 10,
        color: '#334155',
        width: contentWidth - 155,
      });
      const purposeEndY = Math.max(doc.y + 12, purposeStartY + 56);

      doc.save();
      doc
        .moveTo(leftX, purposeEndY)
        .lineTo(leftX + contentWidth, purposeEndY)
        .strokeColor('#E2E8F0')
        .lineWidth(1)
        .stroke();
      doc.restore();

      // Total Payable Summary Box
      y = purposeEndY + 14;
      doc.save();
      doc
        .roundedRect(leftX + contentWidth - 235, y, 235, 48, 8)
        .fillAndStroke('#F0F9FF', '#BAE6FD');
      doc.restore();
      drawMixedText('TOTAL PAYABLE / মোট টাকা', leftX + contentWidth - 221, y + 9, {
        bold: true,
        size: 8.5,
        color: '#0369A1',
        width: 207,
        align: 'right',
      });
      drawMixedText(formattedAmount, leftX + contentWidth - 221, y + 23, {
        bold: true,
        size: 15,
        color: '#0C4A6E',
        width: 207,
        align: 'right',
      });

      // Payment Link Box
      y += 66;
      doc.save();
      doc
        .roundedRect(leftX, y, contentWidth, 68, 8)
        .fillAndStroke('#F8FAFC', '#CBD5E1');
      doc.restore();
      drawMixedText('OFFICIAL DSLINK PAY LINK / অনলাইন পেমেন্ট লিংক', leftX + 14, y + 11, {
        bold: true,
        size: 9,
        color: '#0F172A',
      });
      doc
        .font(latinBold)
        .fontSize(9.5)
        .fillColor('#0369A1')
        .text(input.paymentUrl, leftX + 14, y + 28, {
          width: contentWidth - 28,
          link: input.paymentUrl,
          underline: true,
        });
      drawMixedText(
        `Merchant: ${VERIFIED_BANGLA_QR_MERCHANT_NAME} · Bangla QR ID: ${VERIFIED_BANGLA_QR_MERCHANT_ID}`,
        leftX + 14,
        y + 47,
        {
          size: 8.5,
          color: '#475569',
          width: contentWidth - 28,
        }
      );

      // Verification Note (if paid or submitted)
      if (input.submittedTrxId || input.verifiedAt) {
        y += 82;
        const lines: string[] = [];
        if (input.submittedTrxId) lines.push(`Transaction Reference: ${input.submittedTrxId}`);
        if (input.submittedMethod) lines.push(`Method: ${input.submittedMethod}`);
        if (input.verifiedAt) {
          lines.push(`Verified At: ${new Date(input.verifiedAt).toLocaleString('en-GB')}`);
        }
        drawMixedText(lines.join('  ·  '), leftX, y, {
          size: 9,
          color: '#334155',
          width: contentWidth,
        });
      }

      // Footer
      drawMixedText(
        'DEV SPARK SOFT LIMITED (DevSpark Link) · This invoice is system-generated by DSLink Pay and valid without physical signature.',
        leftX,
        doc.page.height - 56,
        {
          size: 8,
          color: '#64748B',
          width: contentWidth,
          align: 'center',
        }
      );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
