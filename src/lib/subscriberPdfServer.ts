import fs from "fs";
import path from "path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import type PDFDocument from "pdfkit";
import {
  computeDSLinkPayTenPercentRule,
  DSLinkPayTenPercentConfig,
  formatSubscriberMoney,
  SubscriberBillingInvoice,
} from "./subscriberBillingTypes";

function loadPdfKitConstructor(): any {
  if (typeof require === "function") {
    const mod: any = require("pdfkit");
    return mod.default || mod;
  }
  const baseUrl =
    typeof import.meta !== "undefined" && import.meta.url
      ? import.meta.url
      : pathToFileURL(path.join(process.cwd(), "package.json")).href;
  const req = createRequire(baseUrl);
  const mod: any = req("pdfkit");
  return mod.default || mod;
}

function resolveSubscriberFontPath(filename: string): string {
  const bundled = path.join(process.cwd(), "server", "fonts", filename);
  if (fs.existsSync(bundled)) return bundled;
  const altBundled = path.join(process.cwd(), "..", "server", "fonts", filename);
  if (fs.existsSync(altBundled)) return altBundled;
  return `/usr/share/fonts/truetype/noto/${filename}`;
}

const FONT_PATHS = {
  latinRegular: resolveSubscriberFontPath("NotoSans-Regular.ttf"),
  latinBold: resolveSubscriberFontPath("NotoSans-Bold.ttf"),
};

function hasEmbeddedLatinFonts(): boolean {
  try {
    return (
      fs.existsSync(FONT_PATHS.latinRegular) &&
      fs.existsSync(FONT_PATHS.latinBold)
    );
  } catch {
    return false;
  }
}

export async function renderSubscriberBillingInvoicePdfBuffer(
  invoice: SubscriberBillingInvoice,
  tenPercentConfig: DSLinkPayTenPercentConfig,
  appOrigin: string
): Promise<Buffer> {
  const PDFDocumentCtor = loadPdfKitConstructor();
  return new Promise<Buffer>((resolve, reject) => {
    try {
      const doc: PDFKit.PDFDocument = new PDFDocumentCtor({
        size: "A4",
        margin: 40,
        info: {
          Title: `${invoice.documentTitle} - ${invoice.invoiceNumber}`,
          Author: "DEV SPARK SOFT LIMITED (DevSpark Link)",
          Subject: `${invoice.documentTitle} for ${invoice.customerName}`,
        },
      });

      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", (err) => reject(err));

      const embeddedFonts = hasEmbeddedLatinFonts();
      if (embeddedFonts) {
        doc.registerFont("NotoSans-Regular", FONT_PATHS.latinRegular);
        doc.registerFont("NotoSans-Bold", FONT_PATHS.latinBold);
      }
      const fontRegular = embeddedFonts ? "NotoSans-Regular" : "Helvetica";
      const fontBold = embeddedFonts ? "NotoSans-Bold" : "Helvetica-Bold";

      const pageWidth = doc.page.width;
      const pageHeight = doc.page.height;
      const contentWidth = pageWidth - 80;

      // White page background
      doc.rect(0, 0, pageWidth, pageHeight).fill("#ffffff");

      // Top brand bar
      doc.rect(0, 0, pageWidth, 6).fill("#0f172a");

      let y = 34;

      // Logo + company identity (approved circular DSLink mark)
      const logoFile = path.join(process.cwd(), "public", "assets", "brand", "dslink-mark.png");
      let logoOffset = 0;
      if (fs.existsSync(logoFile)) {
        try {
          doc.save();
          doc.circle(40 + 18, y + 18, 18).clip();
          doc.image(logoFile, 40, y, { width: 36, height: 36 });
          doc.restore();
          logoOffset = 46;
        } catch {
          logoOffset = 0;
        }
      }

      doc
        .font(fontBold)
        .fontSize(15)
        .fillColor("#0f172a")
        .text("DevSpark Link", 40 + logoOffset, y + 1);
      doc
        .font(fontRegular)
        .fontSize(8.5)
        .fillColor("#475569")
        .text("DEV SPARK SOFT LIMITED", 40 + logoOffset, y + 19);
      doc
        .font(fontRegular)
        .fontSize(8)
        .fillColor("#64748b")
        .text("sales@devsparksoft.com.bd  ·  devsparksoft.com.bd", 40 + logoOffset, y + 31);

      // Distinct document title + status badge on top-right
      const documentTitle = invoice.documentTitle || "Monthly Subscription Invoice";
      doc
        .font(fontBold)
        .fontSize(16)
        .fillColor("#0f172a")
        .text(documentTitle.toUpperCase(), 260, y, {
          width: pageWidth - 300,
          align: "right",
        });

      const statusMap: Record<
        SubscriberBillingInvoice["status"],
        { label: string; bg: string; fg: string }
      > = {
        paid: { label: "PAID", bg: "#ecfdf5", fg: "#065f46" },
        waived: { label: "ACTIVATION FEE WAIVED", bg: "#ecfdf5", fg: "#065f46" },
        partially_paid: { label: "PARTIALLY PAID", bg: "#fffbeb", fg: "#92400e" },
        under_review: { label: "PAYMENT UNDER REVIEW", bg: "#eff6ff", fg: "#1e40af" },
        overdue: { label: "OVERDUE", bg: "#fef2f2", fg: "#991b1b" },
        unpaid: { label: "PAYMENT DUE", bg: "#f8fafc", fg: "#0f172a" },
        cancelled: { label: "CANCELLED", bg: "#f1f5f9", fg: "#475569" },
        void: { label: "VOID", bg: "#f1f5f9", fg: "#475569" },
      };
      const badge = statusMap[invoice.status] || statusMap.unpaid;

      doc
        .font(fontBold)
        .fontSize(8.5)
        .fillColor(badge.fg)
        .text(`${badge.label}  ·  ${invoice.invoiceNumber}`, 260, y + 23, {
          width: pageWidth - 300,
          align: "right",
        });

      y += 52;
      doc
        .moveTo(40, y)
        .lineTo(pageWidth - 40, y)
        .lineWidth(1)
        .strokeColor("#e2e8f0")
        .stroke();

      y += 14;

      // Two-column metadata block: Subscriber & Kit details (left) / Invoice & Dates (right)
      const colLeftX = 40;
      const colRightX = 310;
      const colWidth = 240;

      doc
        .font(fontBold)
        .fontSize(8)
        .fillColor("#64748b")
        .text("SUBSCRIBER & STARLINK KIT", colLeftX, y);
      doc
        .font(fontBold)
        .fontSize(8)
        .fillColor("#64748b")
        .text("INVOICE DETAILS (ASIA/DHAKA)", colRightX, y);

      y += 13;
      const startMetaY = y;

      // Left column
      doc
        .font(fontBold)
        .fontSize(10.5)
        .fillColor("#0f172a")
        .text(invoice.customerName, colLeftX, y, { width: colWidth });
      y += 14;
      doc
        .font(fontRegular)
        .fontSize(8.5)
        .fillColor("#334155")
        .text(`Email: ${invoice.customerEmail}`, colLeftX, y, { width: colWidth });
      y += 12;
      if (invoice.customerWhatsapp) {
        doc.text(`WhatsApp: ${invoice.customerWhatsapp}`, colLeftX, y, { width: colWidth });
        y += 12;
      }
      doc
        .font(fontBold)
        .fontSize(8.5)
        .fillColor("#0f172a")
        .text(`Starlink Kit: ${invoice.starlinkKitNumber}`, colLeftX, y, { width: colWidth });
      y += 12;
      doc
        .font(fontRegular)
        .fontSize(8.5)
        .fillColor("#334155")
        .text(
          `Model / Category: ${invoice.kitModelName} · ${invoice.kitCategoryName}`,
          colLeftX,
          y,
          { width: colWidth }
        );
      y += 12;
      doc.text(
        `Package: ${invoice.packageName}${
          invoice.packageVariantLabel ? ` (${invoice.packageVariantLabel})` : ""
        }`,
        colLeftX,
        y,
        { width: colWidth }
      );
      const leftBottomY = y + 14;

      // Right column
      let ry = startMetaY;
      const drawMetaRow = (label: string, val: string, boldVal = false) => {
        doc
          .font(fontRegular)
          .fontSize(8.5)
          .fillColor("#64748b")
          .text(label, colRightX, ry, { width: 105 });
        doc
          .font(boldVal ? fontBold : fontRegular)
          .fontSize(8.5)
          .fillColor("#0f172a")
          .text(val, colRightX + 108, ry, {
            width: pageWidth - 40 - (colRightX + 108),
            align: "right",
          });
        ry += 13;
      };

      drawMetaRow("Invoice Number:", invoice.invoiceNumber, true);
      drawMetaRow("Document Type:", documentTitle);
      drawMetaRow("Issue Date:", invoice.issueDate);
      drawMetaRow("Due Date:", invoice.dueDate, true);
      drawMetaRow(
        "Billing Period:",
        `${invoice.billingPeriodStart} to ${invoice.billingPeriodEnd}`
      );
      drawMetaRow("Currency:", invoice.currency, true);

      y = Math.max(leftBottomY, ry) + 12;

      // Itemized table header
      doc.rect(40, y, contentWidth, 22).fill("#f8fafc");
      doc
        .moveTo(40, y)
        .lineTo(pageWidth - 40, y)
        .lineWidth(0.75)
        .strokeColor("#cbd5e1")
        .stroke();
      doc
        .moveTo(40, y + 22)
        .lineTo(pageWidth - 40, y + 22)
        .lineWidth(0.75)
        .strokeColor("#cbd5e1")
        .stroke();

      doc
        .font(fontBold)
        .fontSize(8)
        .fillColor("#475569")
        .text("DESCRIPTION", 48, y + 7, { width: 280 })
        .text("QTY", 335, y + 7, { width: 45, align: "right" })
        .text("UNIT FEE", 385, y + 7, { width: 75, align: "right" })
        .text("LINE TOTAL", 465, y + 7, { width: 82, align: "right" });

      y += 26;

      // Item rows
      for (const item of invoice.lineItems) {
        doc
          .font(fontBold)
          .fontSize(9)
          .fillColor("#0f172a")
          .text((item as any).label || (item as any).name || (item as any).description || "Line Item", 48, y, { width: 280 });
        let rowHeight = 13;
        if (item.description) {
          doc
            .font(fontRegular)
            .fontSize(7.8)
            .fillColor("#64748b")
            .text(item.description, 48, y + 12, { width: 280 });
          rowHeight = 25;
        }
        doc
          .font(fontRegular)
          .fontSize(9)
          .fillColor("#0f172a")
          .text(String(item.quantity), 335, y, { width: 45, align: "right" })
          .text(formatSubscriberMoney(item.unitAmount, invoice.currency), 385, y, {
            width: 75,
            align: "right",
          })
          .font(fontBold)
          .text(formatSubscriberMoney(item.lineTotal, invoice.currency), 465, y, {
            width: 82,
            align: "right",
          });

        y += rowHeight + 4;
        doc
          .moveTo(40, y)
          .lineTo(pageWidth - 40, y)
          .lineWidth(0.5)
          .strokeColor("#e2e8f0")
          .stroke();
        y += 6;
      }

      // Totals and 10% DSLink Pay rule calculation (skip dynamic rule if top-up 10% discount is already saved on the invoice)
      const tenRule = invoice.topUpTenPercentApplied
        ? computeDSLinkPayTenPercentRule({
            currentInvoiceBalance: invoice.remainingBalanceAmount,
            currency: invoice.currency,
            invoiceKind: invoice.invoiceKind,
            config: {
              ...tenPercentConfig,
              enabled: false,
              mode: "inactive",
            },
          })
        : computeDSLinkPayTenPercentRule({
            currentInvoiceBalance: invoice.remainingBalanceAmount,
            currency: invoice.currency,
            invoiceKind: invoice.invoiceKind,
            config: tenPercentConfig,
          });

      const totalsX = 310;
      const totalsWidth = pageWidth - 40 - totalsX;

      const drawSummaryLine = (
        label: string,
        val: string,
        opts?: { bold?: boolean; color?: string }
      ) => {
        doc
          .font(opts?.bold ? fontBold : fontRegular)
          .fontSize(opts?.bold ? 9.5 : 8.5)
          .fillColor(opts?.color || "#334155")
          .text(label, totalsX, y, { width: 145 });
        doc
          .font(opts?.bold ? fontBold : fontRegular)
          .fontSize(opts?.bold ? 9.5 : 8.5)
          .fillColor(opts?.color || "#0f172a")
          .text(val, totalsX + 148, y, {
            width: totalsWidth - 148,
            align: "right",
          });
        y += 14;
      };

      drawSummaryLine(
        "Subtotal:",
        formatSubscriberMoney(invoice.subtotalAmount, invoice.currency)
      );
      if ((Number(invoice.serviceFeeAmount) || 0) > 0) {
        drawSummaryLine(
          "Service / Processing Fee:",
          `+ ${formatSubscriberMoney(Number(invoice.serviceFeeAmount) || 0, invoice.currency)}`
        );
      }
      if (invoice.surchargeAmount > 0) {
        drawSummaryLine(
          "DSLink Pay 10% Surcharge:",
          `+ ${formatSubscriberMoney(invoice.surchargeAmount, invoice.currency)}`
        );
      }
      if (invoice.discountCreditAmount > 0) {
        drawSummaryLine(
          invoice.topUpTenPercentApplied
            ? "Starlink Top-Up 10% Discount:"
            : "DSLink Pay 10% Discount Credit:",
          `- ${formatSubscriberMoney(invoice.discountCreditAmount, invoice.currency)}`,
          { color: "#065f46" }
        );
      }
      if (invoice.appliedCreditAmount > 0) {
        drawSummaryLine(
          "Applied Credits / Adjustments:",
          `- ${formatSubscriberMoney(invoice.appliedCreditAmount, invoice.currency)}`,
          { color: "#065f46" }
        );
      }
      if (invoice.paidAmount > 0) {
        drawSummaryLine(
          "Verified Amount Paid:",
          `- ${formatSubscriberMoney(invoice.paidAmount, invoice.currency)}`,
          { color: "#065f46" }
        );
      }

      if (invoice.status === "waived") {
        drawSummaryLine("Activation Fee Status:", "Activation fee waived", {
          bold: true,
          color: "#065f46",
        });
      }

      doc
        .moveTo(totalsX, y)
        .lineTo(pageWidth - 40, y)
        .lineWidth(0.75)
        .strokeColor("#94a3b8")
        .stroke();
      y += 6;

      drawSummaryLine(
        "Remaining Balance:",
        formatSubscriberMoney(invoice.remainingBalanceAmount, invoice.currency),
        { bold: true, color: "#0f172a" }
      );

      if (tenRule.ruleApplied && invoice.remainingBalanceAmount > 0) {
        y += 2;
        drawSummaryLine(
          tenRule.adjustmentLabel,
          formatSubscriberMoney(tenRule.adjustmentAmount, invoice.currency),
          { color: "#1e40af" }
        );
        drawSummaryLine(
          "Amount Payable Now via DSLink Pay:",
          formatSubscriberMoney(tenRule.payableNowAmount, invoice.currency),
          { bold: true, color: "#0f172a" }
        );
        if (tenRule.mode === "partial_10_percent_now") {
          drawSummaryLine(
            "Remaining Balance After 10% Payment:",
            formatSubscriberMoney(
              tenRule.remainingAfterPayableNowAmount,
              invoice.currency
            ),
            { color: "#475569" }
          );
        }
      }

      y += 8;

      // Applied payments / credits mini ledger if any exist
      if (invoice.appliedPayments.length > 0 || invoice.appliedCredits.length > 0) {
        doc
          .font(fontBold)
          .fontSize(8.5)
          .fillColor("#0f172a")
          .text("APPLIED PAYMENTS & CREDITS", 40, y);
        y += 12;

        for (const p of invoice.appliedPayments) {
          doc
            .font(fontRegular)
            .fontSize(8)
            .fillColor("#334155")
            .text(
              `• Payment (${p.method}${p.transactionReference ? ` · Ref: ${p.transactionReference}` : ""}) on ${p.paidAt.slice(0, 10)}: ${formatSubscriberMoney(p.amount, invoice.currency)}`,
              46,
              y,
              { width: contentWidth - 10 }
            );
          y += 11;
        }
        for (const c of invoice.appliedCredits) {
          doc
            .font(fontRegular)
            .fontSize(8)
            .fillColor("#065f46")
            .text(
              `• Credit (${c.reason}) on ${c.createdAt.slice(0, 10)}: -${formatSubscriberMoney(c.amount, invoice.currency)}`,
              46,
              y,
              { width: contentWidth - 10 }
            );
          y += 11;
        }
        y += 6;
      }

      // Separate Account Balance Summary box for prior unpaid invoices (including unpaid activation invoices)
      if (invoice.priorUnpaidInvoices && invoice.priorUnpaidInvoices.length > 0) {
        const boxHeight = 30 + invoice.priorUnpaidInvoices.length * 13;
        doc
          .rect(40, y, contentWidth, boxHeight)
          .fillAndStroke("#fffbeb", "#fde68a");
        doc
          .font(fontBold)
          .fontSize(8.5)
          .fillColor("#92400e")
          .text(
            "ACCOUNT BALANCE SUMMARY — OTHER UNPAID INVOICES (TRACKED SEPARATELY)",
            50,
            y + 8
          );
        let py = y + 22;
        for (const prior of invoice.priorUnpaidInvoices) {
          doc
            .font(fontRegular)
            .fontSize(8)
            .fillColor("#78350f")
            .text(
              `${prior.invoiceNumber} (${
                prior.invoiceKind === "activation"
                  ? "One-time Activation Charge"
                  : "Monthly Subscription"
              }) · Due ${prior.dueDate}`,
              50,
              py,
              { width: 340 }
            );
          doc
            .font(fontBold)
            .fontSize(8)
            .fillColor("#92400e")
            .text(
              formatSubscriberMoney(prior.remainingBalanceAmount, prior.currency),
              395,
              py,
              { width: pageWidth - 50 - 395, align: "right" }
            );
          py += 13;
        }
        y += boxHeight + 10;
      }

      // Clickable Payment & Policy Links Box
      const cleanOrigin = (appOrigin || "https://devsparksoft.com.bd").replace(/\/+$/, "");
      const dslinkPayUrl = invoice.dslinkPayToken
        ? `${cleanOrigin}/pay/${encodeURIComponent(invoice.dslinkPayToken)}`
        : "";
      const onlineInvoiceUrl = `${cleanOrigin}/invoice/${encodeURIComponent(
        invoice.id
      )}${
        invoice.publicAccessToken
          ? `?token=${encodeURIComponent(invoice.publicAccessToken)}`
          : ""
      }`;
      const billingPolicyUrl = `${cleanOrigin}/billing-policy`;
      const showStarlinkLink =
        invoice.invoiceKind === "monthly" &&
        invoice.eligibleForStarlinkDirectPay &&
        invoice.remainingBalanceAmount > 0 &&
        invoice.status !== "paid" &&
        invoice.status !== "waived";

      doc
        .rect(40, y, contentWidth, showStarlinkLink ? 86 : 62)
        .fillAndStroke("#f8fafc", "#e2e8f0");

      let ly = y + 9;
      doc
        .font(fontBold)
        .fontSize(8.5)
        .fillColor("#0f172a")
        .text("PAYMENT & BILLING LINKS", 50, ly);
      ly += 13;

      if (
        dslinkPayUrl &&
        invoice.remainingBalanceAmount > 0 &&
        invoice.status !== "paid" &&
        invoice.status !== "waived"
      ) {
        doc
          .font(fontBold)
          .fontSize(8.5)
          .fillColor("#0f172a")
          .text("Pay with DSLink Pay: ", 50, ly, { continued: true })
          .font(fontRegular)
          .fillColor("#1d4ed8")
          .text(dslinkPayUrl, { link: dslinkPayUrl, underline: true });
        ly += 13;
      }

      if (showStarlinkLink) {
        doc
          .font(fontBold)
          .fontSize(8.5)
          .fillColor("#0f172a")
          .text("Pay with Starlink: ", 50, ly, { continued: true })
          .font(fontRegular)
          .fillColor("#1d4ed8")
          .text("https://www.starlink.com/billing", {
            link: "https://www.starlink.com/billing",
            underline: true,
          });
        ly += 11;
        doc
          .font(fontRegular)
          .fontSize(7.5)
          .fillColor("#475569")
          .text(
            "Pay directly in your Starlink account. If you already paid, submit your payment confirmation to DevSpark Link for review.",
            50,
            ly,
            { width: contentWidth - 20 }
          );
        ly += 13;
      }

      doc
        .font(fontBold)
        .fontSize(8)
        .fillColor("#334155")
        .text("View Online Invoice: ", 50, ly, { continued: true })
        .font(fontRegular)
        .fillColor("#1d4ed8")
        .text(onlineInvoiceUrl, { link: onlineInvoiceUrl, underline: true });
      ly += 12;

      doc
        .font(fontBold)
        .fontSize(8)
        .fillColor("#334155")
        .text("Public Billing Policy: ", 50, ly, { continued: true })
        .font(fontRegular)
        .fillColor("#1d4ed8")
        .text(billingPolicyUrl, { link: billingPolicyUrl, underline: true });

      // Footer
      const footerY = pageHeight - 54;
      doc
        .moveTo(40, footerY)
        .lineTo(pageWidth - 40, footerY)
        .lineWidth(0.5)
        .strokeColor("#e2e8f0")
        .stroke();
      doc
        .font(fontRegular)
        .fontSize(7.5)
        .fillColor("#64748b")
        .text(
          "DEV SPARK SOFT LIMITED (DevSpark Link) · Reply-To & Billing Support: sales@devsparksoft.com.bd · Billing Timezone: Asia/Dhaka",
          40,
          footerY + 6,
          { width: contentWidth, align: "center" }
        );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
