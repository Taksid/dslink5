// @ts-nocheck
import React, { useState, useEffect, useRef } from "react";
import {
  Printer,
  FileText,
  Tag,
  Settings,
  PlusCircle,
  Search,
  CheckCircle2,
  AlertTriangle,
  Download,
  QrCode,
  Scissors,
  HelpCircle,
} from "lucide-react";

export interface AdminThermalPrinterHubProps {
  adminEmail?: string;
}

const normalizeBdPhone = (raw?: string): string => {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  if (digits.startsWith("8801") && digits.length === 13) return digits.slice(2);
  if (digits.startsWith("01") && digits.length === 11) return digits;
  return digits;
};

export const AdminThermalPrinterHub: React.FC<AdminThermalPrinterHubProps> = ({
  adminEmail = "",
}) => {
  const [activeTab, setActiveTab] = useState<"sticker" | "thermal-invoice" | "new-invoice" | "settings">("sticker");
  const [matchedExistingCustomer, setMatchedExistingCustomer] = useState<any | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Printer Configuration Settings
  const [printerConfig, setPrinterConfig] = useState({
    paperWidthMm: 50,
    printableWidthMm: 48,
    leftMarginMm: 1,
    rightMarginMm: 1,
    stickerPreset: "50x40", // 50x30, 50x40, 50x50, custom
    customHeightMm: 40,
    isContinuousRoll: false,
  });

  // New Invoice / Customer state
  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [existingCustomers, setExistingCustomers] = useState<any[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);

  // New customer form fields
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [newCustEmail, setNewCustEmail] = useState("");
  const [newCustAddress, setNewCustAddress] = useState("");
  const [newCustKitNumber, setNewCustKitNumber] = useState("");

  // Invoice line items & amounts
  const [invoiceItems, setInvoiceItems] = useState([
    { name: "Starlink Standard Kit 4X", quantity: 1, unitPrice: 41500 },
  ]);
  const [shippingFeeBdt, setShippingFeeBdt] = useState(0);
  const [discountBdt, setDiscountBdt] = useState(0);
  const [amountPaidBdt, setAmountPaidBdt] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState("Awaiting Payment");
  const [includeQrCode, setIncludeQrCode] = useState(true);

  // Saved invoices & customers for selection
  const [savedInvoices, setSavedInvoices] = useState<any[]>([]);
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<any | null>(null);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => `INV-KEY-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  const loadPrinterData = async () => {
    const emailHeader =
      adminEmail.trim() ||
      (typeof window !== "undefined" ? window.localStorage.getItem("dslink_admin_email") || "" : "");
    setLoadingData(true);
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (emailHeader) headers["x-admin-email"] = emailHeader;
      const res = await fetch("/api/admin/overview", { headers, cache: "no-store" });
      const text = await res.text();
      let data: any = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }

      const mergedCustomers: any[] = [];
      const seenKeys = new Set<string>();
      const pushCustomer = (c: any) => {
        const key = normalizeBdPhone(c.customerWhatsapp || c.phone) || c.customerEmail || c.customerId;
        if (key && seenKeys.has(key)) return;
        if (key) seenKeys.add(key);
        mergedCustomers.push(c);
      };

      if (data && Array.isArray(data.subscribers)) {
        data.subscribers.forEach(pushCustomer);
      }
      if (data && Array.isArray(data.orders)) {
        data.orders.forEach((ord: any) => {
          pushCustomer({
            customerId: ord.orderId || ord.id || `ORD-${Math.random().toString(36).slice(2, 6)}`,
            customerName: ord.customerName || ord.fullName || "Customer",
            customerWhatsapp: ord.customerPhone || ord.phone || "",
            customerEmail: ord.customerEmail || ord.email || "",
            kitNumber: ord.starlinkKitNumber || ord.kitNumber || ord.orderId || "N/A",
            kitCategoryName: ord.productName || ord.kitName || "Starlink Order",
            address: ord.address || ord.district || "Bangladesh",
            deliveryAddress: ord.address || ord.district || "Bangladesh",
            orderId: ord.orderId,
            paymentMethod: ord.paymentMethod,
            paymentStatus: ord.paymentStatus,
            totalAmount: ord.totalAmount || ord.orderTotalAmount || 0,
          });
        });
      }

      const mergedInvoices: any[] = [];
      if (data && Array.isArray(data.invoices)) {
        mergedInvoices.push(...data.invoices);
      }
      if (data && Array.isArray(data.orders)) {
        data.orders.forEach((ord: any) => {
          if (ord.invoiceNumber || ord.orderId) {
            mergedInvoices.push({
              id: ord.orderId || ord.invoiceNumber,
              invoiceNumber: ord.invoiceNumber || ord.orderId,
              customerName: ord.customerName || ord.fullName || "Customer",
              customerWhatsapp: ord.customerPhone || ord.phone || "",
              customerEmail: ord.customerEmail || ord.email || "",
              address: ord.address || ord.district || "Bangladesh",
              kitNumber: ord.starlinkKitNumber || ord.kitNumber || "",
              issueDate: (ord.createdAt || new Date().toISOString()).slice(0, 10),
              lineItems: Array.isArray(ord.items) && ord.items.length > 0
                ? ord.items.map((it: any) => ({
                    description: it.name || "Starlink Kit",
                    quantity: Number(it.quantity) || 1,
                    unitAmount: Number(it.unitPrice || it.unitPriceBdt) || 0,
                    lineTotal: Number(it.lineTotal || it.lineTotalBdt) || 0,
                  }))
                : [
                    {
                      description: ord.productName || "Starlink Kit",
                      quantity: Number(ord.quantity) || 1,
                      unitAmount: Number(ord.unitPrice || ord.totalAmount) || 0,
                      lineTotal: Number(ord.totalAmount) || 0,
                    },
                  ],
              subtotalAmount: Number(ord.subtotal || ord.subtotalBdt || ord.totalAmount) || 0,
              shippingFeeBdt: Number(ord.shippingFee || ord.shippingFeeBdt) || 0,
              totalAmount: Number(ord.totalAmount || ord.orderTotalAmount) || 0,
              paidAmount: Number(ord.paidAmount || ord.paidAmountBdt) || 0,
              remainingBalanceAmount: Number(ord.remainingBalanceAmount ?? ord.remainingBalanceBdt ?? ord.totalAmount) || 0,
              paymentStatus: ord.paymentStatus || ord.status || "Pending",
            });
          }
        });
      }

      if (mergedCustomers.length > 0) {
        setExistingCustomers(mergedCustomers);
        setSelectedCustomer((prev: any) => prev || mergedCustomers[0]);
      }
      if (mergedInvoices.length > 0) {
        setSavedInvoices(mergedInvoices);
        setSelectedInvoiceForPrint((prev: any) => prev || mergedInvoices[0]);
      }
    } catch {
      // Keep existing state if offline
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadPrinterData();
  }, [adminEmail]);

  const handlePhoneChange = (val: string) => {
    setNewCustPhone(val);
    const cleanedPhone = normalizeBdPhone(val);
    if (cleanedPhone.length < 7) {
      setMatchedExistingCustomer(null);
      return;
    }
    const match = existingCustomers.find((c) => {
      const existingPhone = normalizeBdPhone(c.customerWhatsapp || c.phone);
      return Boolean(existingPhone && existingPhone === cleanedPhone);
    });
    setMatchedExistingCustomer(match || null);
  };

  const handleEmailChange = (val: string) => {
    setNewCustEmail(val);
    const cleaned = val.trim().toLowerCase();
    if (!cleaned || !cleaned.includes("@")) return;
    const match = existingCustomers.find(
      (c) => c.customerEmail && c.customerEmail.toLowerCase() === cleaned
    );
    if (match) setMatchedExistingCustomer(match);
  };

  const handleSaveInvoiceWithCustomer = async () => {
    setStatusMessage(null);
    const emailHeader =
      adminEmail.trim() ||
      (typeof window !== "undefined" ? window.localStorage.getItem("dslink_admin_email") || "" : "");
    try {
      const payload = {
        idempotencyKey,
        customerMode,
        customer:
          customerMode === "existing" && selectedCustomer
            ? selectedCustomer
            : {
                name: newCustName,
                phone: newCustPhone,
                email: newCustEmail,
                address: newCustAddress,
                kitNumber: newCustKitNumber,
              },
        items: invoiceItems,
        shippingFeeBdt,
        discountBdt,
        amountPaidBdt,
        paymentStatus,
        includeQrCode,
      };

      const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
      if (emailHeader) headers["x-admin-email"] = emailHeader;

      const res = await fetch("/api/admin/invoices/create-with-customer", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const text = await res.text();
      let data: any = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }
      if (res.ok && data?.success) {
        setStatusMessage(
          `Invoice ${data.invoice?.invoiceNumber || ""} & customer saved and linked!`
        );
        setIdempotencyKey(`INV-KEY-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
        if (data.customer) {
          setExistingCustomers((prev) => [
            data.customer,
            ...prev.filter((c) => c.customerId !== data.customer.customerId),
          ]);
          setSelectedCustomer(data.customer);
        }
        if (data.invoice) {
          setSavedInvoices((prev) => [
            data.invoice,
            ...prev.filter((i) => i.id !== data.invoice.id),
          ]);
          setSelectedInvoiceForPrint(data.invoice);
          setActiveTab("thermal-invoice");
        }
      } else {
        setStatusMessage(data?.error || `Failed to create invoice (HTTP ${res.status}).`);
      }
    } catch (err: any) {
      setStatusMessage("Error saving invoice: " + (err?.message || "network error"));
    }
  };

  // Sticker calculation
  const getStickerHeightPx = () => {
    if (printerConfig.isContinuousRoll) return "auto";
    if (printerConfig.stickerPreset === "50x30") return "113px"; // ~30mm at 96 DPI
    if (printerConfig.stickerPreset === "50x40") return "151px"; // ~40mm
    if (printerConfig.stickerPreset === "50x50") return "189px"; // ~50mm
    return `${Math.round(printerConfig.customHeightMm * 3.78)}px`;
  };

  return (
    <div className="space-y-6 text-white text-sm">
      {/* Header & Mode Tabs */}
      <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Printer className="w-5 h-5 text-emerald-400" />
              Thermal Printer &amp; Customer Invoicing Hub (50 mm)
            </h2>
            <p className="text-neutral-400 text-xs">
              Supports portable monochrome thermal printers for customer sticker labels, full-length 50mm thermal invoices, test prints, and automatic customer linking.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab("sticker")}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === "sticker" ? "bg-emerald-600 text-white" : "bg-white/10 text-neutral-300 hover:bg-white/20"
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              Print Sticker Label
            </button>
            <button
              onClick={() => setActiveTab("thermal-invoice")}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === "thermal-invoice" ? "bg-emerald-600 text-white" : "bg-white/10 text-neutral-300 hover:bg-white/20"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Thermal Invoice (50mm)
            </button>
            <button
              onClick={() => setActiveTab("new-invoice")}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === "new-invoice" ? "bg-emerald-600 text-white" : "bg-white/10 text-neutral-300 hover:bg-white/20"
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              New Invoice &amp; Customer
            </button>
            <button
              onClick={() => setActiveTab("settings")}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 ${
                activeTab === "settings" ? "bg-emerald-600 text-white" : "bg-white/10 text-neutral-300 hover:bg-white/20"
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Printer Setup &amp; Test
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}
      </div>

      {/* TAB 1: PRINT STICKER LABEL */}
      {activeTab === "sticker" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Tag className="w-4 h-4 text-emerald-400" />
              Select Customer or Order for Sticker Label
            </h3>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-neutral-400 block mb-1">Search Customer (Name / Phone / Kit #)</label>
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-neutral-500" />
                  <input
                    type="text"
                    placeholder="Type name, phone or kit number..."
                    value={customerSearchQuery}
                    onChange={(e) => setCustomerSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-2 border border-white/10 rounded-lg p-2 bg-black/40">
                {existingCustomers
                  .filter(
                    (c) =>
                      !customerSearchQuery ||
                      (c.customerName || "").toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
                      (c.customerWhatsapp || "").includes(customerSearchQuery) ||
                      (c.kitNumber || "").toLowerCase().includes(customerSearchQuery.toLowerCase())
                  )
                  .map((cust, idx) => (
                    <div
                      key={cust.customerId || idx}
                      onClick={() => setSelectedCustomer(cust)}
                      className={`p-2 rounded-lg cursor-pointer transition text-xs border ${
                        selectedCustomer?.customerId === cust.customerId
                          ? "border-emerald-500 bg-emerald-950/40 text-white"
                          : "border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10"
                      }`}
                    >
                      <div className="font-bold">{cust.customerName}</div>
                      <div className="text-neutral-400 text-[11px]">
                        {cust.customerWhatsapp || cust.phone || "No phone"} · Kit: {cust.kitNumber || "N/A"}
                      </div>
                      <div className="text-neutral-500 truncate text-[10px]">{cust.address || cust.deliveryAddress}</div>
                    </div>
                  ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-xs text-neutral-400 block mb-1">Sticker Preset Size</label>
                  <select
                    value={printerConfig.stickerPreset}
                    onChange={(e) => setPrinterConfig({ ...printerConfig, stickerPreset: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white text-xs focus:outline-none focus:border-emerald-500"
                  >
                    <option value="50x30">50 × 30 mm</option>
                    <option value="50x40">50 × 40 mm (Default)</option>
                    <option value="50x50">50 × 50 mm</option>
                    <option value="custom">Custom Height</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-neutral-400 block mb-1">Roll Mode</label>
                  <label className="flex items-center gap-2 mt-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={printerConfig.isContinuousRoll}
                      onChange={(e) => setPrinterConfig({ ...printerConfig, isContinuousRoll: e.target.checked })}
                      className="rounded border-white/20 bg-black text-emerald-500 focus:ring-0"
                    />
                    <span className="text-xs text-neutral-300">Continuous Adhesive Roll</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  Print Sticker Label ({printerConfig.paperWidthMm}mm)
                </button>
              </div>
            </div>
          </div>

          {/* Sticker Preview Box */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <h3 className="font-bold text-sm text-white flex items-center justify-between">
              <span>Thermal Sticker Preview ({printerConfig.paperWidthMm}mm wide)</span>
              <span className="text-xs text-neutral-400">
                {printerConfig.isContinuousRoll ? "Continuous Roll" : `Fixed ${printerConfig.stickerPreset} mm`}
              </span>
            </h3>

            <div className="flex justify-center bg-neutral-900 p-6 rounded-lg border border-dashed border-neutral-700">
              <div
                id="thermal-sticker-output"
                className="bg-white text-black p-3 font-mono text-[11px] leading-tight shadow-xl flex flex-col justify-between"
                style={{
                  width: `${printerConfig.paperWidthMm * 3.78}px`,
                  minHeight: getStickerHeightPx(),
                  border: "1px solid #000",
                }}
              >
                <div>
                  <div className="text-center font-bold border-b border-black pb-1 mb-1 text-[12px]">
                    DEV SPARK LINK (DSLink)
                  </div>
                  <div className="font-bold text-[13px] truncate">
                    {selectedCustomer?.customerName || "Md. Rahim Uddin"}
                  </div>
                  <div className="text-[10px] text-neutral-800">
                    Ph: {selectedCustomer?.customerWhatsapp || selectedCustomer?.phone || "+8801712345678"}
                  </div>
                  <div className="mt-1 font-semibold text-[10px] bg-neutral-100 p-1 border border-neutral-300">
                    Kit: {selectedCustomer?.kitNumber || "KIT39182345"}
                  </div>
                  <div className="mt-1.5 text-[10px] leading-snug whitespace-pre-wrap">
                    {selectedCustomer?.address ||
                      selectedCustomer?.deliveryAddress ||
                      "House 12, Road 4, Banani, Dhaka - 1213, Bangladesh"}
                  </div>
                </div>
                <div className="text-[9px] text-center border-t border-black pt-1 mt-2 text-neutral-600">
                  DSLink Dispatch · Secure Thermal Label
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: THERMAL INVOICE (50mm) */}
      {activeTab === "thermal-invoice" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-400" />
              Select Invoice to Print (50 mm Thermal)
            </h3>

            <div className="space-y-3">
              <div className="max-h-60 overflow-y-auto space-y-2 border border-white/10 rounded-lg p-2 bg-black/40">
                {savedInvoices.map((inv, idx) => (
                  <div
                    key={inv.id || idx}
                    onClick={() => setSelectedInvoiceForPrint(inv)}
                    className={`p-2.5 rounded-lg cursor-pointer transition text-xs border ${
                      selectedInvoiceForPrint?.id === inv.id
                        ? "border-emerald-500 bg-emerald-950/40 text-white"
                        : "border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10"
                    }`}
                  >
                    <div className="flex justify-between font-bold">
                      <span>{inv.invoiceNumber || `INV-${idx + 1}`}</span>
                      <span>৳{Number(inv.totalAmount || inv.total || 0).toLocaleString()}</span>
                    </div>
                    <div className="text-neutral-400 text-[11px]">
                      Customer: {inv.customerName || "Valued Customer"} · Status: {inv.paymentStatus || inv.status || "Unpaid"}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeQrCode}
                    onChange={(e) => setIncludeQrCode(e.target.checked)}
                    className="rounded border-white/20 bg-black text-emerald-500 focus:ring-0"
                  />
                  <span className="text-xs text-neutral-300">Include DSLink Pay QR Code</span>
                </label>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  Print Thermal Invoice (50mm)
                </button>
              </div>
            </div>
          </div>

          {/* Thermal Invoice Preview */}
          <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-5 space-y-4">
            <h3 className="font-bold text-sm text-white flex items-center justify-between">
              <span>Full-Length Thermal Invoice Preview (50mm)</span>
              <span className="text-xs text-neutral-400">Vertical Scroll</span>
            </h3>

            <div className="flex justify-center bg-neutral-900 p-6 rounded-lg border border-dashed border-neutral-700 max-h-[500px] overflow-y-auto">
              {(() => {
                const inv = selectedInvoiceForPrint;
                const invItems = Array.isArray(inv?.lineItems) && inv.lineItems.length > 0
                  ? inv.lineItems
                  : invoiceItems.map((it) => ({
                      description: it.name,
                      quantity: it.quantity,
                      unitAmount: it.unitPrice,
                      lineTotal: it.unitPrice * it.quantity,
                    }));
                const invSubtotal = Number(inv?.subtotalAmount ?? invItems.reduce((s: number, i: any) => s + Number(i.lineTotal || 0), 0));
                const invShipping = Number(inv?.shippingFeeBdt ?? shippingFeeBdt ?? 0);
                const invTotal = Number(inv?.totalAmount ?? invSubtotal + invShipping);
                const invPaid = Number(inv?.paidAmount ?? amountPaidBdt ?? 0);
                const invDue = Math.max(0, Number(inv?.remainingBalanceAmount ?? invTotal - invPaid));
                const invStatus = String(inv?.paymentStatus || inv?.status || paymentStatus || "Awaiting Payment").toUpperCase();
                return (
                  <div
                    id="thermal-invoice-output"
                    className="bg-white text-black p-3 font-mono text-[11px] leading-tight shadow-xl space-y-2"
                    style={{ width: `${Math.round(printerConfig.paperWidthMm * 3.78)}px`, border: "1px solid #000" }}
                  >
                    <div className="text-center font-bold border-b border-black pb-1">
                      <div className="text-[12px]">DEV SPARK SOFT LIMITED</div>
                      <div className="text-[9px] text-neutral-700">DSLink Bangladesh</div>
                      <div className="text-[9px] text-neutral-700">WhatsApp: +880 1326-370218</div>
                    </div>

                    <div className="text-[10px] space-y-0.5 border-b border-black pb-1">
                      <div><b>Inv #:</b> {inv?.invoiceNumber || "INV-DRAFT"}</div>
                      <div><b>Date:</b> {inv?.issueDate || new Date().toISOString().slice(0, 10)}</div>
                      <div><b>Cust:</b> {inv?.customerName || selectedCustomer?.customerName || "Valued Customer"}</div>
                      <div><b>Phone:</b> {inv?.customerWhatsapp || selectedCustomer?.customerWhatsapp || "—"}</div>
                      <div><b>Addr:</b> {inv?.address || inv?.deliveryAddress || selectedCustomer?.address || "Dhaka, Bangladesh"}</div>
                      {(inv?.kitNumber || selectedCustomer?.kitNumber) && (
                        <div><b>Kit #:</b> {inv?.kitNumber || selectedCustomer?.kitNumber}</div>
                      )}
                    </div>

                    <div className="border-b border-black pb-1">
                      <div className="font-bold text-[10px]">ITEMS:</div>
                      <div className="space-y-1 text-[10px]">
                        {invItems.map((item: any, idx: number) => (
                          <div key={idx}>
                            <div>{item.quantity}x {item.description || item.name}</div>
                            <div className="flex justify-between pl-2 text-neutral-700">
                              <span>৳{Number(item.unitAmount || item.unitPrice || 0).toLocaleString()}</span>
                              <span>৳{Number(item.lineTotal || 0).toLocaleString()}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="text-[10px] space-y-0.5 border-b border-black pb-1">
                      <div className="flex justify-between"><span>Subtotal:</span><span>৳{invSubtotal.toLocaleString()}</span></div>
                      <div className="flex justify-between"><span>Shipping:</span><span>৳{invShipping.toLocaleString()}</span></div>
                      <div className="flex justify-between font-bold text-[11px]"><span>Total:</span><span>৳{invTotal.toLocaleString()}</span></div>
                      <div className="flex justify-between"><span>Paid:</span><span>৳{invPaid.toLocaleString()}</span></div>
                      <div className="flex justify-between font-bold"><span>Balance Due:</span><span>৳{invDue.toLocaleString()}</span></div>
                      <div className="text-center font-bold mt-1 bg-neutral-100 p-0.5 border border-black">
                        STATUS: {invStatus}
                      </div>
                    </div>

                    {includeQrCode && (
                      <div className="text-center pt-1">
                        <div className="text-[9px] font-bold mb-1">DSLink Pay QR</div>
                        <div className="inline-block bg-neutral-200 p-2 border border-black">
                          <QrCode className="w-12 h-12 mx-auto text-black" />
                        </div>
                        <div className="text-[8px] text-neutral-600 mt-0.5">Scan to Pay via DSLink Pay / Bangla QR</div>
                      </div>
                    )}

                    <div className="text-[8px] text-center text-neutral-600 pt-1 border-t border-black">
                      Thank you for choosing DSLink! devsparksoft.com.bd
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: NEW INVOICE & CUSTOMER CREATION */}
      {activeTab === "new-invoice" && (
        <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-6 space-y-5 max-w-3xl mx-auto">
          <h3 className="font-bold text-base text-white flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-emerald-400" />
            Create New Invoice &amp; Automatic Customer Record
          </h3>

          <div className="space-y-4 text-xs">
            {/* Customer Mode Selection */}
            <div className="flex items-center gap-4 bg-black/50 p-3 rounded-lg border border-white/10">
              <label className="text-neutral-300 font-bold">Customer Option:</label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="custMode"
                  checked={customerMode === "existing"}
                  onChange={() => setCustomerMode("existing")}
                  className="text-emerald-500 focus:ring-0"
                />
                <span>Existing Customer</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="custMode"
                  checked={customerMode === "new"}
                  onChange={() => setCustomerMode("new")}
                  className="text-emerald-500 focus:ring-0"
                />
                <span>New Customer</span>
              </label>
            </div>

            {customerMode === "existing" ? (
              <div className="space-y-3">
                <label className="text-neutral-400 block">Search Existing Customer</label>
                <input
                  type="text"
                  placeholder="Type name, phone (+8801...) or email..."
                  value={customerSearchQuery}
                  onChange={(e) => setCustomerSearchQuery(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                />
                <div className="max-h-40 overflow-y-auto space-y-1 bg-black/40 p-2 rounded-lg border border-white/10">
                  {existingCustomers
                    .filter(
                      (c) =>
                        !customerSearchQuery ||
                        (c.customerName || "").toLowerCase().includes(customerSearchQuery.toLowerCase()) ||
                        (c.customerWhatsapp || "").includes(customerSearchQuery)
                    )
                    .map((cust, idx) => (
                      <div
                        key={idx}
                        onClick={() => setSelectedCustomer(cust)}
                        className={`p-2 rounded cursor-pointer border ${
                          selectedCustomer?.customerId === cust.customerId
                            ? "border-emerald-500 bg-emerald-950/40 text-white font-bold"
                            : "border-white/10 bg-white/5 text-neutral-300 hover:bg-white/10"
                        }`}
                      >
                        {cust.customerName} ({cust.customerWhatsapp || cust.phone || "No phone"}) — {cust.address || "No address"}
                      </div>
                    ))}
                </div>
                {selectedCustomer && (
                  <div className="p-3 bg-emerald-950/30 border border-emerald-500/30 rounded-lg text-emerald-300">
                    Selected: <b>{selectedCustomer.customerName}</b> ({selectedCustomer.customerWhatsapp})
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-neutral-400 block mb-1">Customer Full Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Tanvir Ahmed"
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Phone / WhatsApp * (01XXXXXXXXX or +8801...)</label>
                  <input
                    type="text"
                    placeholder="+8801712345678"
                    value={newCustPhone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Email Address (Optional)</label>
                  <input
                    type="email"
                    placeholder="customer@example.com"
                    value={newCustEmail}
                    onChange={(e) => handleEmailChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Starlink Kit Number (Optional)</label>
                  <input
                    type="text"
                    placeholder="KIT39182345"
                    value={newCustKitNumber}
                    onChange={(e) => setNewCustKitNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                {matchedExistingCustomer && (
                  <div className="md:col-span-2 p-3 rounded-lg border border-amber-400/50 bg-amber-950/35 text-amber-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong>Existing customer match found:</strong> {matchedExistingCustomer.customerName} (
                      {matchedExistingCustomer.customerWhatsapp || matchedExistingCustomer.phone})
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(matchedExistingCustomer);
                        setCustomerMode("existing");
                        setMatchedExistingCustomer(null);
                      }}
                      className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-black font-bold cursor-pointer"
                    >
                      Use Saved Customer
                    </button>
                  </div>
                )}
                <div className="md:col-span-2">
                  <label className="text-neutral-400 block mb-1">Delivery Address *</label>
                  <textarea
                    rows={2}
                    placeholder="House, Road, Area, City - Postal Code"
                    value={newCustAddress}
                    onChange={(e) => setNewCustAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            <div className="border-t border-white/10 pt-4 space-y-3">
              <h4 className="font-bold text-white">Invoice Line Items &amp; Payment</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-neutral-400 block mb-1">Shipping Fee (BDT)</label>
                  <input
                    type="number"
                    value={shippingFeeBdt}
                    onChange={(e) => setShippingFeeBdt(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Amount Paid (BDT)</label>
                  <input
                    type="number"
                    value={amountPaidBdt}
                    onChange={(e) => setAmountPaidBdt(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-neutral-400 block mb-1">Payment Status</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Awaiting Payment">Awaiting Payment</option>
                    <option value="Paid / Verified">Paid / Verified</option>
                    <option value="COD Selected">COD Selected</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-3 flex gap-3">
              <button
                type="button"
                onClick={handleSaveInvoiceWithCustomer}
                className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                Save Invoice &amp; Auto-Link Customer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PRINTER SETUP & TEST */}
      {activeTab === "settings" && (
        <div className="rounded-xl border border-white/15 bg-[#0b0b0e] p-6 space-y-5 max-w-3xl mx-auto">
          <h3 className="font-bold base text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-emerald-400" />
            Thermal Printer Setup &amp; Test Print
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-neutral-400 block mb-1">Paper Width (mm)</label>
              <input
                type="number"
                value={printerConfig.paperWidthMm}
                onChange={(e) => setPrinterConfig({ ...printerConfig, paperWidthMm: Number(e.target.value) || 50 })}
                className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-neutral-400 block mb-1">Printable Width (mm)</label>
              <input
                type="number"
                value={printerConfig.printableWidthMm}
                onChange={(e) => setPrinterConfig({ ...printerConfig, printableWidthMm: Number(e.target.value) || 48 })}
                className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-neutral-400 block mb-1">Left / Right Margins (mm)</label>
              <input
                type="number"
                value={printerConfig.leftMarginMm}
                onChange={(e) => setPrinterConfig({ ...printerConfig, leftMarginMm: Number(e.target.value) || 1 })}
                className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-neutral-400 block mb-1">Sticker Height Preset</label>
              <select
                value={printerConfig.stickerPreset}
                onChange={(e) => setPrinterConfig({ ...printerConfig, stickerPreset: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-black/55 border border-white/15 text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="50x30">50 × 30 mm</option>
                <option value="50x40">50 × 40 mm (Default)</option>
                <option value="50x50">50 × 50 mm</option>
                <option value="custom">Custom Height</option>
              </select>
            </div>
          </div>

          {/* Test Print Preview Box */}
          <div className="border border-white/15 rounded-lg p-4 bg-black/40 space-y-3">
            <h4 className="font-bold text-white flex items-center justify-between">
              <span>Test Print &amp; Alignment Ruler</span>
              <button
                onClick={() => window.print()}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Run Test Print
              </button>
            </h4>

            <div className="flex justify-center bg-neutral-900 p-4 rounded border border-dashed border-neutral-700">
              <div
                className="bg-white text-black p-3 font-mono text-[10px] space-y-1"
                style={{ width: `${printerConfig.paperWidthMm * 3.78}px`, border: "1px solid #000" }}
              >
                <div className="text-center font-bold border-b border-black pb-0.5">DSLINK THERMAL TEST PRINT</div>
                <div className="flex justify-between text-[9px] text-neutral-600 border-b border-black pb-0.5">
                  <span>0mm</span>
                  <span>Width Ruler ({printerConfig.paperWidthMm}mm)</span>
                  <span>{printerConfig.paperWidthMm}mm</span>
                </div>
                <div className="bg-black text-white text-center font-bold py-0.5 text-[9px]">BORDER ALIGNMENT CHECK</div>
                <div className="text-center">বাংলা টেক্সট: দেব স্পার্ক লিংক (DSLink)</div>
                <div className="text-center">English: Starlink &amp; Thermal Printer 12345</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
