import { createRequire } from 'module';
import path from 'path';
import { pathToFileURL } from 'url';
import QRCode from 'qrcode';
import {
  formatBdTaka,
  formatMinutesHuman,
  type SaaSSubscriptionInvoice,
  type WifiMerchantPublic,
  type WifiVoucher,
} from './wifiBillingTypes';

let cachedPdfKitConstructor: any = null;

async function loadPdfKitConstructor(): Promise<any> {
  if (cachedPdfKitConstructor) return cachedPdfKitConstructor;

  if (typeof require === 'function') {
    const mod = require('pdfkit');
    cachedPdfKitConstructor = mod?.default || mod;
    return cachedPdfKitConstructor;
  }

  const entryUrl = pathToFileURL(path.join(process.cwd(), 'package.json')).href;
  const nodeRequire = createRequire(entryUrl);
  const mod = nodeRequire('pdfkit');
  cachedPdfKitConstructor = mod?.default || mod;
  return cachedPdfKitConstructor;
}

export async function generateVoucherCardsPdfBuffer(opts: {
  merchant: WifiMerchantPublic;
  vouchers: WifiVoucher[];
  portalOrigin: string;
}): Promise<Buffer> {
  const PDFDocument = await loadPdfKitConstructor();
  const doc = new PDFDocument({
    size: 'A4',
    margin: 28,
    info: {
      Title: `${opts.merchant.businessName} — WiFi Voucher Cards`,
      Author: 'DSLink WiFi Billing (DevSpark Soft)',
    },
  });

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));

  const qrBuffers: Buffer[] = [];
  for (const v of opts.vouchers.slice(0, 60)) {
    const scanUrl = `${opts.portalOrigin.replace(/\/+$/, '')}/wifibill/portal/${encodeURIComponent(
      opts.merchant.subdomain
    )}?voucher=${encodeURIComponent(v.code)}`;
    const png = await QRCode.toBuffer(scanUrl, {
      width: 140,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    });
    qrBuffers.push(png);
  }

  const pageWidth = 595.28;
  const margin = 28;
  const colGap = 12;
  const rowGap = 12;
  const cardWidth = (pageWidth - margin * 2 - colGap) / 2;
  const cardHeight = 148;
  const cardsPerPage = 8; // 2 cols x 4 rows
  const items = opts.vouchers.slice(0, 60);

  for (let idx = 0; idx < items.length; idx++) {
    const posOnPage = idx % cardsPerPage;
    if (idx > 0 && posOnPage === 0) {
      doc.addPage();
    }

    if (posOnPage === 0) {
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#0f172a')
        .text(`${opts.merchant.businessName} · WiFi Hotspot Voucher Batch`, margin, 16);
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#475569')
        .text(
          `WiFi SSID: ${opts.merchant.wifiSsid} · Portal: ${opts.merchant.portalDomain} · Powered by DSLink WiFi Billing`,
          margin,
          30
        );
    }

    const col = posOnPage % 2;
    const row = Math.floor(posOnPage / 2);
    const x = margin + col * (cardWidth + colGap);
    const y = 48 + row * (cardHeight + rowGap);

    const v = items[idx];
    const qrBuf = qrBuffers[idx];

    doc.save();
    doc.roundedRect(x, y, cardWidth, cardHeight, 8).lineWidth(1).strokeColor('#cbd5e1').fillAndStroke('#ffffff', '#cbd5e1');
    doc.rect(x, y, cardWidth, 26).fill('#0f172a');
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#ffffff')
      .text(opts.merchant.businessName.slice(0, 28), x + 10, y + 8, { width: cardWidth - 85 });
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#38bdf8')
      .text(formatBdTaka(v.priceBdt), x + cardWidth - 72, y + 8, { width: 62, align: 'right' });

    if (qrBuf) {
      doc.image(qrBuf, x + cardWidth - 76, y + 36, { width: 64, height: 64 });
    }

    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#64748b')
      .text('VOUCHER CODE', x + 10, y + 35);
    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor('#0284c7')
      .text(v.code, x + 10, y + 46, { width: cardWidth - 92 });

    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#0f172a')
      .text(v.packageName.slice(0, 26), x + 10, y + 66, { width: cardWidth - 92 });

    const dataLabel = v.dataLimitMb ? `${v.dataLimitMb} MB` : 'Unlimited Data';
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#334155')
      .text(`Validity: ${formatMinutesHuman(v.durationMinutes)} · ${dataLabel}`, x + 10, y + 82, {
        width: cardWidth - 92,
      });
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#334155')
      .text(`Devices: Up to ${v.deviceLimit} · WiFi: ${opts.merchant.wifiSsid}`, x + 10, y + 95, {
        width: cardWidth - 92,
      });

    doc
      .moveTo(x + 10, y + 114)
      .lineTo(x + cardWidth - 10, y + 114)
      .lineWidth(0.5)
      .strokeColor('#e2e8f0')
      .stroke();

    doc
      .font('Helvetica')
      .fontSize(7.2)
      .fillColor('#475569')
      .text(
        opts.merchant.branding.voucherCardFooter ||
          `Scan QR or connect WiFi "${opts.merchant.wifiSsid}" to activate. Support: ${opts.merchant.mobile}`,
        x + 10,
        y + 120,
        { width: cardWidth - 20 }
      );
    doc.restore();
  }

  return await new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

export async function generateSaasSubscriptionInvoicePdfBuffer(opts: {
  invoice: SaaSSubscriptionInvoice;
  merchant: WifiMerchantPublic;
}): Promise<Buffer> {
  const PDFDocument = await loadPdfKitConstructor();
  const doc = new PDFDocument({
    size: 'A4',
    margin: 42,
    info: {
      Title: `DSLink WiFi Billing Invoice ${opts.invoice.invoiceNumber}`,
      Author: 'DEV SPARK SOFT LIMITED',
    },
  });

  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));

  doc.rect(0, 0, 595.28, 92).fill('#0b1220');
  doc.font('Helvetica-Bold').fontSize(18).fillColor('#ffffff').text('DSLink WiFi Billing', 42, 26);
  doc.font('Helvetica').fontSize(9.5).fillColor('#94a3b8').text('Developed by DEV SPARK SOFT LIMITED · Trade License DNCC/037306', 42, 50);
  doc.font('Helvetica-Bold').fontSize(14).fillColor('#38bdf8').text(opts.invoice.invoiceNumber, 360, 32, {
    width: 193,
    align: 'right',
  });

  doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('Billed To Merchant', 42, 118);
  doc.font('Helvetica').fontSize(10).fillColor('#334155')
    .text(opts.merchant.businessName, 42, 136)
    .text(`Owner: ${opts.merchant.ownerName}`, 42, 151)
    .text(`Portal: ${opts.merchant.portalDomain}`, 42, 166)
    .text(`Mobile: ${opts.merchant.mobile} · ${opts.merchant.email}`, 42, 181);

  doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('Invoice Summary', 340, 118);
  doc.font('Helvetica').fontSize(10).fillColor('#334155')
    .text(`Status: ${opts.invoice.status.toUpperCase()}`, 340, 136)
    .text(`Issued: ${opts.invoice.issuedAt.slice(0, 10)}`, 340, 151)
    .text(`Period: ${opts.invoice.periodStart.slice(0, 10)} to ${opts.invoice.periodEnd.slice(0, 10)}`, 340, 166)
    .text(`TrxID: ${opts.invoice.trxId || 'N/A'}`, 340, 181);

  doc.rect(42, 218, 511, 28).fill('#f1f5f9');
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a')
    .text('Subscription Plan Description', 54, 227)
    .text('Amount (BDT)', 430, 227, { width: 110, align: 'right' });

  doc.font('Helvetica').fontSize(10).fillColor('#0f172a')
    .text(`DSLink WiFi Billing SaaS — ${opts.invoice.planName}`, 54, 260)
    .text(formatBdTaka(opts.invoice.amountBdt), 430, 260, { width: 110, align: 'right' });

  doc.moveTo(42, 294).lineTo(553, 294).lineWidth(0.75).strokeColor('#cbd5e1').stroke();
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f172a')
    .text('Total Payable', 310, 310)
    .text(formatBdTaka(opts.invoice.amountBdt), 430, 310, { width: 110, align: 'right' });

  doc.font('Helvetica').fontSize(9).fillColor('#64748b')
    .text(
      'Pricing Policy: First 3 months completely free for newly registered merchants. Thereafter: ৳300/month, ৳1,500/6 months, or ৳3,000/year. Generated by DevSpark Soft SaaS Billing Engine.',
      42,
      365,
      { width: 511 }
    );

  return await new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}
