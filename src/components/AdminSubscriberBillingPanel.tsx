// @ts-nocheck
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivationFeeStatus,
  BillingKitCategory,
  BillingKitModel,
  BillingPackageCatalogItem,
  BillingSchedulerRunLog,
  DSLinkPayTenPercentConfig,
  DSLinkPayTenPercentMode,
  formatSubscriberMoney,
  getMonthlyCycleDueDateDhaka,
  ProrationPolicyMode,
  SubscriberBillingDashboardMetrics,
  SubscriberBillingEmailJob,
  SubscriberBillingInvoice,
  SubscriberCurrency,
  SubscriberRecord,
  SubscriptionStatus,
} from "../lib/subscriberBillingTypes";
import { getAdminAccessToken, supabaseBrowser } from "../lib/supabaseBrowser";

export type SubscriberBillingSubTab =
  | "dashboard"
  | "subscribers"
  | "catalogs"
  | "scheduler_settings"
  | "emails";

interface CustomerCombinedBalanceRow {
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerWhatsapp: string;
  kitsCount: number;
  balancesByCurrency: {
    BDT: {
      activationUnpaid: number;
      monthlyUnpaid: number;
      totalCombinedUnpaid: number;
    };
    USD: {
      activationUnpaid: number;
      monthlyUnpaid: number;
      totalCombinedUnpaid: number;
    };
  };
}

export default function AdminSubscriberBillingPanel({
  adminEmail = "taksidwalid150@gmail.com",
  initialSubTab = "dashboard",
}: {
  adminEmail?: string;
  initialSubTab?: SubscriberBillingSubTab;
}) {
  const [subTab, setSubTab] = useState<SubscriberBillingSubTab>(initialSubTab);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [referenceDate, setReferenceDate] = useState(() =>
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })
  );

  const [metrics, setMetrics] =
    useState<SubscriberBillingDashboardMetrics | null>(null);
  const [kitModels, setKitModels] = useState<BillingKitModel[]>([]);
  const [kitCategories, setKitCategories] = useState<BillingKitCategory[]>([]);
  const [packages, setPackages] = useState<BillingPackageCatalogItem[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>([]);
  const [customerBalances, setCustomerBalances] = useState<
    CustomerCombinedBalanceRow[]
  >([]);
  const [invoices, setInvoices] = useState<SubscriberBillingInvoice[]>([]);
  const [emailJobs, setEmailJobs] = useState<SubscriberBillingEmailJob[]>([]);
  const [tenPercentConfig, setTenPercentConfig] =
    useState<DSLinkPayTenPercentConfig>({
      mode: "inactive",
      applyToMonthlyInvoices: true,
      applyToActivationInvoices: false,
      updatedAt: "",
      updatedBy: "",
    });
  const [schedulerLogs, setSchedulerLogs] = useState<BillingSchedulerRunLog[]>(
    []
  );

  // Dashboard filters
  const [searchFilter, setSearchFilter] = useState("");
  const [packageFilter, setPackageFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");
  const [emailStatusFilter, setEmailStatusFilter] = useState("all");
  const [dateFromFilter, setDateFromFilter] = useState("");
  const [dateToFilter, setDateToFilter] = useState("");

  // Subscriber Editor Form State
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerWhatsapp, setCustomerWhatsapp] = useState("+880");
  const [starlinkKitNumber, setStarlinkKitNumber] = useState("");
  const [kitModelId, setKitModelId] = useState("model_standard_4x");
  const [kitCategoryId, setKitCategoryId] = useState("cat_bd_rental");
  const [packageId, setPackageId] = useState("pkg_residential");
  const [packageVariantId, setPackageVariantId] = useState("");
  const [currency, setCurrency] = useState<SubscriberCurrency>("BDT");
  const [agreedMonthlyFee, setAgreedMonthlyFee] = useState("6000");
  const [agreedActivationFee, setAgreedActivationFee] = useState("0");
  const [activationFeeStatus, setActivationFeeStatus] =
    useState<ActivationFeeStatus>("waived");
  const [priceConfirmed, setPriceConfirmed] = useState(false);
  const [priceOverrideReason, setPriceOverrideReason] = useState("");
  const [priceOverrideEffectiveDate, setPriceOverrideEffectiveDate] = useState(
    () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })
  );
  const [actualServiceStartDate, setActualServiceStartDate] = useState(() =>
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })
  );
  const [firstEligibleBillingCycle, setFirstEligibleBillingCycle] = useState(
    () =>
      new Date()
        .toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })
        .slice(0, 7)
  );
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>("Draft");
  const [isExistingSubscriberNoHistory, setIsExistingSubscriberNoHistory] =
    useState(false);
  const [prorationPolicy, setProrationPolicy] =
    useState<ProrationPolicyMode>("none");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [openingBalanceReason, setOpeningBalanceReason] = useState("");
  const [privateStaffNotes, setPrivateStaffNotes] = useState("");
  const [eligibleForStarlinkDirectPay, setEligibleForStarlinkDirectPay] =
    useState(true);

  // Payment / Credit / Activation Modal States
  const [paymentModalInvoice, setPaymentModalInvoice] =
    useState<SubscriberBillingInvoice | null>(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState("");
  const [paymentMethodInput, setPaymentMethodInput] = useState(
    "DSLink Pay / Manual Verified"
  );
  const [paymentRefInput, setPaymentRefInput] = useState("");

  const [creditModalInvoice, setCreditModalInvoice] =
    useState<SubscriberBillingInvoice | null>(null);
  const [creditAmountInput, setCreditAmountInput] = useState("");
  const [creditReasonInput, setCreditReasonInput] = useState("");

  const [activationModalSub, setActivationModalSub] =
    useState<SubscriberRecord | null>(null);
  const [activationHandlingChoice, setActivationHandlingChoice] = useState<
    "unpaid" | "collected" | "waived"
  >("unpaid");
  const [activationCollectedRef, setActivationCollectedRef] = useState("");

  // Package & Category Catalog Editor States
  const [newPkgName, setNewPkgName] = useState("");
  const [newPkgMonthlyFee, setNewPkgMonthlyFee] = useState("6000");
  const [newPkgActivationFee, setNewPkgActivationFee] = useState("0");
  const [newPkgAllowance, setNewPkgAllowance] = useState("Unlimited Data");
  const [newPkgCurrency, setNewPkgCurrency] =
    useState<SubscriberCurrency>("BDT");

  const [newModelName, setNewModelName] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");

  // Scheduler Target Date
  const [schedulerTargetDate, setSchedulerTargetDate] = useState(() =>
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" })
  );

  const [adminJwt, setAdminJwt] = useState(() => getAdminAccessToken());

  useEffect(() => {
    let active = true;
    const memToken = getAdminAccessToken();
    if (memToken) {
      setAdminJwt(memToken);
    }
    supabaseBrowser?.auth
      .getSession()
      .then((res) => {
        const token = res?.data?.session?.access_token;
        if (active && token) {
          setAdminJwt(token);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const adminHeaders = useMemo(
    () => {
      const token = adminJwt || getAdminAccessToken();
      return {
        "Content-Type": "application/json",
        ...(adminEmail ? { "x-admin-email": adminEmail } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      };
    },
    [adminEmail, adminJwt]
  );

  const fetchOverview = useCallback(
    async (refDateOverride?: string) => {
      setLoading(true);
      setErrorMessage("");
      try {
        const targetRef = refDateOverride || referenceDate;
        const resp = await fetch(
          `/api/admin/billing/overview?referenceDate=${encodeURIComponent(
            targetRef
          )}`,
          {
            headers: adminHeaders,
          }
        );
        const data = await resp.json();
        if (!resp.ok || !data?.success) {
          setErrorMessage(data?.error || "Failed to load subscriber billing.");
        } else {
          setMetrics(data.metrics);
          setKitModels(data.kitModels || []);
          setKitCategories(data.kitCategories || []);
          setPackages(data.packages || []);
          setSubscribers(data.subscribers || []);
          setCustomerBalances(data.customerBalances || []);
          setInvoices(data.invoices || []);
          setEmailJobs(data.emailJobs || []);
          if (data.tenPercentConfig) {
            setTenPercentConfig(data.tenPercentConfig);
          }
          setSchedulerLogs(data.schedulerLogs || []);
        }
      } catch (err: any) {
        setErrorMessage(err?.message || "Network error loading billing data.");
      } finally {
        setLoading(false);
      }
    },
    [adminHeaders, referenceDate]
  );

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  // Eligible packages for selected category
  const eligiblePackagesForCategory = useMemo(() => {
    return packages.filter(
      (p) =>
        p.active &&
        (p.eligibleCategoryIds.length === 0 ||
          p.eligibleCategoryIds.includes(kitCategoryId))
    );
  }, [packages, kitCategoryId]);

  const selectedPackageObj = useMemo(
    () => packages.find((p) => p.id === packageId),
    [packages, packageId]
  );

  // Preview of first monthly invoice due date (29th or Feb 28/29)
  const previewFirstMonthlyDueDate = useMemo(() => {
    const [y, m] = (firstEligibleBillingCycle || "2026-11")
      .split("-")
      .map(Number);
    return getMonthlyCycleDueDateDhaka(y || 2026, m || 11);
  }, [firstEligibleBillingCycle]);

  const handleSelectPackage = (nextPkgId: string) => {
    setPackageId(nextPkgId);
    const found = packages.find((p) => p.id === nextPkgId);
    if (found) {
      setCurrency(found.currency);
      if (found.variants && found.variants.length > 0) {
        const firstVar = found.variants[0];
        setPackageVariantId(firstVar.id);
        setAgreedMonthlyFee(String(firstVar.monthlyFee));
        setAgreedActivationFee(String(firstVar.activationFee));
        setActivationFeeStatus(
          firstVar.activationFee === 0 ? "waived" : "unpaid"
        );
      } else {
        setPackageVariantId("");
        setAgreedMonthlyFee(String(found.monthlyFee));
        setAgreedActivationFee(String(found.defaultActivationFee));
        setActivationFeeStatus(
          found.defaultActivationFee === 0 ? "waived" : "unpaid"
        );
      }
    }
  };

  const handleSelectVariant = (nextVarId: string) => {
    setPackageVariantId(nextVarId);
    const v = selectedPackageObj?.variants.find((item) => item.id === nextVarId);
    if (v) {
      setAgreedMonthlyFee(String(v.monthlyFee));
      setAgreedActivationFee(String(v.activationFee));
      setActivationFeeStatus(v.activationFee === 0 ? "waived" : "unpaid");
    }
  };

  const resetSubscriberForm = () => {
    setEditingSubId(null);
    setCustomerName("");
    setCustomerEmail("");
    setCustomerWhatsapp("+880");
    setStarlinkKitNumber("");
    setKitModelId(kitModels[0]?.id || "model_standard_4x");
    setKitCategoryId(kitCategories[0]?.id || "cat_bd_rental");
    setPackageId(packages[1]?.id || "pkg_residential");
    setPackageVariantId("");
    setCurrency("BDT");
    setAgreedMonthlyFee("6000");
    setAgreedActivationFee("0");
    setActivationFeeStatus("waived");
    setPriceConfirmed(false);
    setPriceOverrideReason("");
    setSubStatus("Draft");
    setIsExistingSubscriberNoHistory(false);
    setProrationPolicy("none");
    setOpeningBalance("0");
    setOpeningBalanceReason("");
    setPrivateStaffNotes("");
    setEligibleForStarlinkDirectPay(true);
  };

  const loadSubscriberIntoForm = (sub: SubscriberRecord) => {
    setEditingSubId(sub.id);
    setCustomerName(sub.customerName);
    setCustomerEmail(sub.customerEmail);
    setCustomerWhatsapp(sub.customerWhatsapp);
    setStarlinkKitNumber(sub.starlinkKitNumber);
    setKitModelId(sub.kitModelId);
    setKitCategoryId(sub.kitCategoryId);
    setPackageId(sub.packageId);
    setPackageVariantId(sub.packageVariantId || "");
    setCurrency(sub.currency);
    setAgreedMonthlyFee(String(sub.agreedMonthlyFee));
    setAgreedActivationFee(String(sub.agreedActivationFee));
    setActivationFeeStatus(sub.activationFeeStatus);
    setPriceConfirmed(sub.priceConfirmed);
    setActualServiceStartDate(sub.actualServiceStartDate);
    setFirstEligibleBillingCycle(sub.firstEligibleBillingCycle);
    setSubStatus(sub.status);
    setIsExistingSubscriberNoHistory(sub.isExistingSubscriberNoHistory);
    setProrationPolicy(sub.prorationPolicy);
    setOpeningBalance(String(sub.openingBalance || 0));
    setOpeningBalanceReason(sub.openingBalanceReason || "");
    setPrivateStaffNotes(sub.privateStaffNotes || "");
    setEligibleForStarlinkDirectPay(sub.eligibleForStarlinkDirectPay);
    setSubTab("subscribers");
  };

  const handleSaveSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage("");
    setErrorMessage("");
    try {
      const resp = await fetch("/api/admin/billing/subscribers", {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({
          id: editingSubId || undefined,
          customerName,
          customerEmail,
          customerWhatsapp,
          starlinkKitNumber,
          kitModelId,
          kitCategoryId,
          packageId,
          packageVariantId: packageVariantId || undefined,
          currency,
          agreedMonthlyFee: Number(agreedMonthlyFee) || 0,
          agreedActivationFee: Number(agreedActivationFee) || 0,
          activationFeeStatus:
            Number(agreedActivationFee) === 0 ? "waived" : activationFeeStatus,
          priceConfirmed,
          priceOverrideReason: priceOverrideReason || undefined,
          priceOverrideEffectiveDate: priceOverrideEffectiveDate || undefined,
          actualServiceStartDate,
          firstEligibleBillingCycle,
          status: subStatus,
          isExistingSubscriberNoHistory,
          prorationPolicy,
          openingBalance: Number(openingBalance) || 0,
          openingBalanceReason,
          privateStaffNotes,
          eligibleForStarlinkDirectPay,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Failed to save subscriber.");
      } else {
        setStatusMessage(
          `Saved subscriber ${data.subscriber.customerName} (${data.subscriber.starlinkKitNumber}).`
        );
        resetSubscriberForm();
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Error saving subscriber.");
    }
  };

  const handleActivateSubscriber = async () => {
    if (!activationModalSub) return;
    setStatusMessage("");
    setErrorMessage("");
    try {
      const resp = await fetch(
        `/api/admin/billing/subscribers/${encodeURIComponent(
          activationModalSub.id
        )}/activate`,
        {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            activationFeeHandling:
              activationModalSub.agreedActivationFee === 0
                ? "waived"
                : activationHandlingChoice,
            collectedPaymentMethod: "Collected at Activation",
            collectedTransactionRef: activationCollectedRef.trim() || undefined,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Activation failed.");
      } else {
        setStatusMessage(
          data.alreadyActivatedIdempotent
            ? `Subscription ${activationModalSub.starlinkKitNumber} was already active (duplicate activation charge prevented).`
            : `Activated ${activationModalSub.starlinkKitNumber}. One-time Activation Charge status: ${data.subscriber.activationFeeStatus}.`
        );
        setActivationModalSub(null);
        setActivationCollectedRef("");
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Activation request failed.");
    }
  };

  const handleIssueMonthlyInvoice = async (sub: SubscriberRecord) => {
    setStatusMessage("");
    setErrorMessage("");
    try {
      const cycle =
        sub.firstEligibleBillingCycle ||
        referenceDate.slice(0, 7);
      const resp = await fetch(
        `/api/admin/billing/subscribers/${encodeURIComponent(
          sub.id
        )}/issue-monthly-invoice`,
        {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            billingCycle: cycle,
            sendEmailNow: true,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Could not issue monthly invoice.");
      } else {
        setStatusMessage(
          data.newlyCreated
            ? `Issued monthly invoice ${data.invoice.invoiceNumber} for ${sub.customerName} (${cycle}).`
            : `Reused existing monthly invoice ${data.invoice.invoiceNumber} for cycle ${cycle} (duplicate prevented).`
        );
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Error issuing monthly invoice.");
    }
  };

  const handleConfirmSuspension = async (sub: SubscriberRecord) => {
    setStatusMessage("");
    setErrorMessage("");
    try {
      const resp = await fetch(
        `/api/admin/billing/subscribers/${encodeURIComponent(sub.id)}/status`,
        {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            status: "Suspended",
            reason:
              "Confirmed administrative suspension after 4-day unpaid billing notice schedule",
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Could not suspend subscription.");
      } else {
        setStatusMessage(
          `Confirmed suspension for ${sub.customerName} (${sub.starlinkKitNumber}) and sent suspension confirmation email.`
        );
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Suspension error.");
    }
  };

  const handleUpdateSubStatus = async (
    sub: SubscriberRecord,
    nextStatus: SubscriptionStatus
  ) => {
    if (nextStatus === "Suspended") {
      await handleConfirmSuspension(sub);
      return;
    }
    setStatusMessage("");
    setErrorMessage("");
    try {
      const resp = await fetch(
        `/api/admin/billing/subscribers/${encodeURIComponent(sub.id)}/status`,
        {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Status update failed.");
      } else {
        setStatusMessage(
          `Updated ${sub.starlinkKitNumber} status to ${nextStatus}.`
        );
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Status update error.");
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalInvoice) return;
    setStatusMessage("");
    setErrorMessage("");
    try {
      const resp = await fetch(
        `/api/admin/billing/invoices/${encodeURIComponent(
          paymentModalInvoice.id
        )}/record-payment`,
        {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            amount: Number(paymentAmountInput),
            method: paymentMethodInput,
            transactionReference: paymentRefInput.trim() || undefined,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Failed to record payment.");
      } else {
        setStatusMessage(
          `Recorded payment on ${data.invoice.invoiceNumber}. Remaining balance: ${formatSubscriberMoney(
            data.invoice.remainingBalanceAmount,
            data.invoice.currency
          )}.`
        );
        setPaymentModalInvoice(null);
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Payment recording error.");
    }
  };

  const handleApplyCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!creditModalInvoice) return;
    setStatusMessage("");
    setErrorMessage("");
    try {
      const resp = await fetch(
        `/api/admin/billing/invoices/${encodeURIComponent(
          creditModalInvoice.id
        )}/apply-credit`,
        {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            amount: Number(creditAmountInput),
            reason: creditReasonInput,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Failed to apply credit.");
      } else {
        setStatusMessage(
          `Applied credit to ${data.invoice.invoiceNumber}. Remaining balance: ${formatSubscriberMoney(
            data.invoice.remainingBalanceAmount,
            data.invoice.currency
          )}.`
        );
        setCreditModalInvoice(null);
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Credit application error.");
    }
  };

  const handleReviewConfirmation = async (
    invoiceId: string,
    confirmationId: string,
    decision: "approved" | "rejected"
  ) => {
    setStatusMessage("");
    setErrorMessage("");
    try {
      const resp = await fetch(
        `/api/admin/billing/invoices/${encodeURIComponent(
          invoiceId
        )}/review-confirmation`,
        {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({
            confirmationId,
            decision,
            rejectionReason:
              decision === "rejected"
                ? "Payment reference could not be verified by billing team."
                : undefined,
          }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Failed to review confirmation.");
      } else {
        setStatusMessage(
          `Payment confirmation ${decision} for invoice ${data.invoice.invoiceNumber}.`
        );
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Confirmation review error.");
    }
  };

  const handleSendManualReminder = async (
    invoiceId: string,
    stage: string
  ) => {
    setStatusMessage("");
    setErrorMessage("");
    try {
      const resp = await fetch(
        `/api/admin/billing/invoices/${encodeURIComponent(
          invoiceId
        )}/send-reminder`,
        {
          method: "POST",
          headers: adminHeaders,
          body: JSON.stringify({ stage }),
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Failed to send reminder.");
      } else {
        setStatusMessage(`Dispatched ${stage} email pair (customer + internal copy).`);
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Manual reminder error.");
    }
  };

  const handleSaveTenPercentConfig = async (
    nextMode: DSLinkPayTenPercentMode,
    applyMonthly: boolean,
    applyActivation: boolean
  ) => {
    setStatusMessage("");
    setErrorMessage("");
    try {
      const resp = await fetch("/api/admin/billing/ten-percent-config", {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({
          mode: nextMode,
          applyToMonthlyInvoices: applyMonthly,
          applyToActivationInvoices: applyActivation,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Failed to update 10% setting.");
      } else {
        setTenPercentConfig(data.tenPercentConfig);
        setStatusMessage(
          `Updated DSLink Pay 10% Setting to "${nextMode}" and synchronized live checkout links.`
        );
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Error updating 10% setting.");
    }
  };

  const handleRunScheduler = async (dateOverride?: string) => {
    setStatusMessage("");
    setErrorMessage("");
    try {
      const target = dateOverride || schedulerTargetDate;
      const resp = await fetch("/api/admin/billing/scheduler/run", {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({ targetDateDhaka: target }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Scheduler run failed.");
      } else {
        const log: BillingSchedulerRunLog = data.runLog;
        setStatusMessage(
          `Ran Asia/Dhaka scheduler for ${log.targetDateDhaka}: Issued ${log.invoicesIssued} invoices · Day1: ${log.day1Sent} · Day2: ${log.day2Sent} · Day3: ${log.day3Sent} · Day4: ${log.day4Sent} · Flagged for suspension: ${log.flaggedForSuspensionCount}.`
        );
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Scheduler error.");
    }
  };

  const handleRetryEmailJob = async (jobId: string) => {
    setStatusMessage("");
    setErrorMessage("");
    try {
      const resp = await fetch(
        `/api/admin/billing/email-jobs/${encodeURIComponent(jobId)}/retry`,
        {
          method: "POST",
          headers: adminHeaders,
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data?.success) {
        setErrorMessage(data?.error || "Failed to retry recipient email.");
      } else {
        setStatusMessage(
          `Retried single recipient email (${data.job.recipientEmail}) — Status: ${data.job.status}.`
        );
        await fetchOverview();
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Email retry error.");
    }
  };

  // Filtered invoices for Billing Dashboard
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (searchFilter.trim()) {
        const q = searchFilter.trim().toLowerCase();
        const match =
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          inv.customerEmail.toLowerCase().includes(q) ||
          inv.starlinkKitNumber.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (packageFilter !== "all" && inv.packageName !== packageFilter) {
        return false;
      }
      if (categoryFilter !== "all" && inv.kitCategoryName !== categoryFilter) {
        return false;
      }
      if (
        paymentStatusFilter !== "all" &&
        inv.status !== paymentStatusFilter
      ) {
        return false;
      }
      if (dateFromFilter && inv.dueDate < dateFromFilter) {
        return false;
      }
      if (dateToFilter && inv.dueDate > dateToFilter) {
        return false;
      }
      if (emailStatusFilter !== "all") {
        const invJobs = emailJobs.filter((j) => j.invoiceId === inv.id);
        if (
          emailStatusFilter === "failed" &&
          !invJobs.some((j) => j.status === "failed")
        ) {
          return false;
        }
        if (
          emailStatusFilter === "sent" &&
          !invJobs.some((j) => j.status === "sent")
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    invoices,
    searchFilter,
    packageFilter,
    categoryFilter,
    paymentStatusFilter,
    dateFromFilter,
    dateToFilter,
    emailStatusFilter,
    emailJobs,
  ]);

  const exportSubscribersCsv = () => {
    const headers = [
      "Subscriber ID",
      "Customer Name",
      "Email",
      "WhatsApp",
      "Kit Number",
      "Kit Model",
      "Kit Category",
      "Package",
      "Currency",
      "Monthly Fee",
      "Activation Fee",
      "Status",
      "Service Start Date",
      "First Billing Cycle",
    ];
    const rows = subscribers.map((sub) => [
      sub.id,
      `"${(sub.customerName || "").replace(/"/g, '""')}"`,
      `"${(sub.customerEmail || "").replace(/"/g, '""')}"`,
      `"${(sub.customerWhatsapp || "").replace(/"/g, '""')}"`,
      `"${(sub.starlinkKitNumber || "").replace(/"/g, '""')}"`,
      `"${(sub.kitModelName || "").replace(/"/g, '""')}"`,
      `"${(sub.kitCategoryName || "").replace(/"/g, '""')}"`,
      `"${(sub.packageName || "").replace(/"/g, '""')}"`,
      sub.currency,
      sub.agreedMonthlyFee,
      sub.agreedActivationFee,
      sub.status,
      sub.actualServiceStartDate,
      sub.firstEligibleBillingCycle,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `dslink_subscribers_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportCustomersCsv = () => {
    const headers = [
      "Customer ID",
      "Customer Name",
      "Email",
      "WhatsApp",
      "Active Kits Count",
      "BDT Activation Unpaid",
      "BDT Monthly Unpaid",
      "BDT Total Unpaid",
      "USD Activation Unpaid",
      "USD Monthly Unpaid",
      "USD Total Unpaid",
    ];
    const rows = customerBalances.map((c) => [
      c.customerId,
      `"${(c.customerName || "").replace(/"/g, '""')}"`,
      `"${(c.customerEmail || "").replace(/"/g, '""')}"`,
      `"${(c.customerWhatsapp || "").replace(/"/g, '""')}"`,
      c.kitsCount,
      c.balancesByCurrency.BDT.activationUnpaid,
      c.balancesByCurrency.BDT.monthlyUnpaid,
      c.balancesByCurrency.BDT.totalCombinedUnpaid,
      c.balancesByCurrency.USD.activationUnpaid,
      c.balancesByCurrency.USD.monthlyUnpaid,
      c.balancesByCurrency.USD.totalCombinedUnpaid,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `dslink_customers_bulk_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 text-slate-900">
      {/* Top Sub-Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
            DEV SPARK SOFT LIMITED · ASIA/DHAKA BILLING ENGINE
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            Subscriber Billing, Packages & 29th Monthly Schedule
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "dashboard", label: "Billing Dashboard & Payments" },
              {
                id: "subscribers",
                label: `Subscribers (${subscribers.length})`,
              },
              { id: "catalogs", label: "Packages & Kit Categories" },
              {
                id: "scheduler_settings",
                label: "29th Scheduler & 10% Rule",
              },
              {
                id: "emails",
                label: `Email Outbox (${emailJobs.length})`,
              },
            ] as Array<{ id: SubscriberBillingSubTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                subTab === tab.id
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
          <button
            type="button"
            onClick={exportSubscribersCsv}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            ↓ Export Subscribers CSV
          </button>
          <button
            type="button"
            onClick={exportCustomersCsv}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            ↓ Export Bulk Customers CSV
          </button>
          <a
            href="/billing-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Public Billing Policy ↗
          </a>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-900">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-900">
          {errorMessage}
        </div>
      )}

      {/* =====================================================================
          TAB 1: BILLING DASHBOARD & PAYMENTS
         ===================================================================== */}
      {subTab === "dashboard" && (
        <div className="space-y-6">
          {/* Reference Date Projection Controls (Available all month, e.g., on the 2nd shows projected charges for the 29th) */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <div className="text-xs font-bold text-slate-800">
                All-Month Billing Dashboard & 29th Cycle Projection
              </div>
              <p className="text-xs text-slate-500">
                Available on any day of the month (e.g., on the 2nd, shows
                projected charges for the{" "}
                <strong>{metrics?.upcomingCycleDueDate || "29th"}</strong> plus
                all outstanding balances from earlier invoices). Total
                Outstanding includes only issued unpaid balances.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-600">
                Dashboard Reference Date (Asia/Dhaka):
              </label>
              <input
                type="date"
                value={referenceDate}
                onChange={(e) => {
                  setReferenceDate(e.target.value);
                  fetchOverview(e.target.value);
                }}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-900"
              />
              <button
                type="button"
                onClick={() => fetchOverview(referenceDate)}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
              >
                Refresh
              </button>
            </div>
          </div>

          {/* Metrics Grouped by Currency (BDT & USD) */}
          {metrics && (
            <div className="space-y-4">
              {(["BDT", "USD"] as SubscriberCurrency[]).map((curr) => {
                const b = metrics.byCurrency[curr];
                const hasAny =
                  curr === "BDT" ||
                  b.upcomingMonthlyChargesProjected > 0 ||
                  b.issuedMonthlyInvoicesAmount > 0 ||
                  b.totalOutstandingAmount > 0 ||
                  b.appliedPaymentsAmount > 0;
                if (!hasAny) return null;
                return (
                  <div
                    key={curr}
                    className="rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                        {curr} LEDGER METRICS (CYCLE DUE:{" "}
                        {metrics.upcomingCycleDueDate})
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                        Currency: {curr}
                      </span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Upcoming 29th Projected
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                          {formatSubscriberMoney(
                            b.upcomingMonthlyChargesProjected,
                            curr
                          )}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Issued Monthly Invoices
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                          {formatSubscriberMoney(
                            b.issuedMonthlyInvoicesAmount,
                            curr
                          )}
                        </div>
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                        <div className="text-[11px] font-semibold text-amber-800">
                          Unpaid Activation Invoices
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-amber-950">
                          {formatSubscriberMoney(
                            b.outstandingActivationInvoicesAmount,
                            curr
                          )}
                        </div>
                      </div>
                      <div className="rounded-lg border border-red-200 bg-red-50/60 p-3">
                        <div className="text-[11px] font-semibold text-red-800">
                          Overdue Amounts
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-red-900">
                          {formatSubscriberMoney(b.overdueAmounts, curr)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-900 bg-slate-900 p-3 text-white">
                        <div className="text-[11px] font-semibold text-slate-300">
                          Total Outstanding (Issued)
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-white">
                          {formatSubscriberMoney(
                            b.totalOutstandingAmount,
                            curr
                          )}
                        </div>
                      </div>
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                        <div className="text-[11px] font-semibold text-emerald-800">
                          Applied Payments
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-emerald-900">
                          {formatSubscriberMoney(b.appliedPaymentsAmount, curr)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Applied Credits
                        </div>
                        <div className="mt-1 font-mono text-sm font-bold text-emerald-700">
                          {formatSubscriberMoney(b.appliedCreditsAmount, curr)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Operational Alert Queue Counts */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3">
                  <span className="text-xs font-bold text-blue-900">
                    Pending Payment Verifications
                  </span>
                  <span className="font-mono text-base font-bold text-blue-950">
                    {metrics.pendingVerificationsCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50/70 px-4 py-3">
                  <span className="text-xs font-bold text-red-900">
                    Flagged for Suspension Review (Day 4)
                  </span>
                  <span className="font-mono text-base font-bold text-red-950">
                    {metrics.flaggedForSuspensionCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
                  <span className="text-xs font-bold text-amber-900">
                    Failed Recipient Emails
                  </span>
                  <span className="font-mono text-base font-bold text-amber-950">
                    {metrics.failedEmailsCount}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Subscriptions Flagged for Suspension Review Queue */}
          {subscribers.some(
            (s) => s.flaggedForSuspensionReview && s.status === "Active"
          ) && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-4">
              <div className="text-xs font-bold tracking-wider text-red-900 uppercase">
                Day 4 Admin Suspension Review Queue (Requires Separate
                Authorized Confirmation)
              </div>
              <div className="mt-3 space-y-2">
                {subscribers
                  .filter(
                    (s) => s.flaggedForSuspensionReview && s.status === "Active"
                  )
                  .map((sub) => (
                    <div
                      key={sub.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-white p-3 text-xs"
                    >
                      <div>
                        <strong className="text-slate-900">
                          {sub.customerName}
                        </strong>{" "}
                        · Kit{" "}
                        <span className="font-mono font-bold">
                          {sub.starlinkKitNumber}
                        </span>{" "}
                        ({sub.packageName})
                      </div>
                      <button
                        type="button"
                        onClick={() => handleConfirmSuspension(sub)}
                        className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-800"
                      >
                        Confirm Service Suspension & Send Notice
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Search customer, kit, or invoice #..."
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
              <select
                value={packageFilter}
                onChange={(e) => setPackageFilter(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              >
                <option value="all">All Packages</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              >
                <option value="all">All Kit Categories</option>
                {kitCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={paymentStatusFilter}
                onChange={(e) => setPaymentStatusFilter(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              >
                <option value="all">All Payment Statuses</option>
                <option value="unpaid">Unpaid</option>
                <option value="overdue">Overdue</option>
                <option value="partially_paid">Partially Paid</option>
                <option value="under_review">Payment Under Review</option>
                <option value="paid">Paid</option>
                <option value="waived">Activation Fee Waived</option>
              </select>
              <select
                value={emailStatusFilter}
                onChange={(e) => setEmailStatusFilter(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
              >
                <option value="all">All Email Statuses</option>
                <option value="sent">Email Sent</option>
                <option value="failed">Email Failed</option>
              </select>
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={dateFromFilter}
                  onChange={(e) => setDateFromFilter(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
                  title="Due Date From"
                />
                <input
                  type="date"
                  value={dateToFilter}
                  onChange={(e) => setDateToFilter(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
                  title="Due Date To"
                />
              </div>
            </div>
          </div>

          {/* Invoices & Payment Ledger Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-600 uppercase">
                  <th className="px-4 py-3">Invoice / Type</th>
                  <th className="px-4 py-3">Customer & Kit</th>
                  <th className="px-4 py-3">Package & Category</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Total / Paid</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3">Status & Stage</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No subscriber invoices match the current filter. Create or
                      activate a subscriber in the Subscribers tab or run the
                      29th scheduler.
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv) => {
                    const pendingConf = inv.paymentConfirmations.find(
                      (c) => c.status === "under_review"
                    );
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 align-top">
                          <a
                            href={`/invoice/${encodeURIComponent(inv.id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono font-bold text-blue-700 underline"
                          >
                            {inv.invoiceNumber}
                          </a>
                          <div className="text-[11px] text-slate-500">
                            {inv.documentTitle} ({inv.billingCycle})
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-semibold text-slate-900">
                            {inv.customerName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {inv.customerEmail}
                          </div>
                          <div className="font-mono text-[11px] font-semibold text-slate-700">
                            Kit: {inv.starlinkKitNumber}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-semibold text-slate-900">
                            {inv.packageName}
                            {inv.packageVariantLabel
                              ? ` (${inv.packageVariantLabel})`
                              : ""}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {inv.kitModelName} · {inv.kitCategoryName}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top font-mono text-slate-800">
                          {inv.dueDate}
                        </td>
                        <td className="px-4 py-3 align-top text-right font-mono">
                          <div className="font-semibold text-slate-900">
                            {formatSubscriberMoney(
                              inv.totalAmount,
                              inv.currency
                            )}
                          </div>
                          <div className="text-[11px] text-emerald-700">
                            Paid:{" "}
                            {formatSubscriberMoney(
                              inv.paidAmount,
                              inv.currency
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top text-right font-mono font-bold text-slate-900">
                          {formatSubscriberMoney(
                            inv.remainingBalanceAmount,
                            inv.currency
                          )}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span className="inline-block rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-bold uppercase">
                            {inv.status === "waived"
                              ? "Activation fee waived"
                              : inv.status.replace("_", " ")}
                          </span>
                          {inv.lastReminderStage && (
                            <div className="mt-1 text-[10px] text-slate-500">
                              Stage: {inv.lastReminderStage}
                            </div>
                          )}
                          {pendingConf && (
                            <div className="mt-1.5 rounded-md border border-blue-200 bg-blue-50 p-1.5 text-[11px]">
                              <div className="font-bold text-blue-900">
                                Proof: {pendingConf.transactionReference}
                              </div>
                              <div className="mt-1 flex gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleReviewConfirmation(
                                      inv.id,
                                      pendingConf.id,
                                      "approved"
                                    )
                                  }
                                  className="rounded bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleReviewConfirmation(
                                      inv.id,
                                      pendingConf.id,
                                      "rejected"
                                    )
                                  }
                                  className="rounded bg-red-700 px-2 py-0.5 text-[10px] font-bold text-white"
                                >
                                  Reject
                                </button>
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top text-right">
                          <div className="flex flex-wrap justify-end gap-1">
                            <a
                              href={`/api/billing/invoices/${encodeURIComponent(
                                inv.id
                              )}/pdf${
                                inv.publicAccessToken || inv.viewToken
                                  ? `?token=${encodeURIComponent(
                                      inv.publicAccessToken || inv.viewToken
                                    )}`
                                  : ''
                              }`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                            >
                              PDF
                            </a>
                            {inv.dslinkPayToken &&
                              inv.remainingBalanceAmount > 0 && (
                                <a
                                  href={`/pay/${encodeURIComponent(
                                    inv.dslinkPayToken
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                                >
                                  DSLink Pay
                                </a>
                              )}
                            {inv.remainingBalanceAmount > 0 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPaymentModalInvoice(inv);
                                    setPaymentAmountInput(
                                      String(inv.remainingBalanceAmount)
                                    );
                                    setPaymentRefInput("");
                                  }}
                                  className="rounded bg-slate-900 px-2 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
                                >
                                  Record Pay
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCreditModalInvoice(inv);
                                    setCreditAmountInput("");
                                    setCreditReasonInput("");
                                  }}
                                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  Credit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSendManualReminder(
                                      inv.id,
                                      inv.invoiceKind === "activation"
                                        ? "activation_invoice"
                                        : "day1_issued"
                                    )
                                  }
                                  className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  Remind
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: SUBSCRIBERS (MANUAL ENTRY, MULTI-KIT LEDGER, ACTIVATION)
         ===================================================================== */}
      {subTab === "subscribers" && (
        <div className="space-y-6">
          {/* Subscriber Form */}
          <form
            onSubmit={handleSaveSubscriber}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingSubId
                    ? "Edit Subscriber & Subscription"
                    : "Add New Subscriber & Starlink Kit Subscription"}
                </h3>
                <p className="text-xs text-slate-500">
                  Supports multiple Starlink kits and subscriptions per
                  customer, subscriber-specific price overrides with effective
                  dates, and One-time Activation Charges.
                </p>
              </div>
              {editingSubId && (
                <button
                  type="button"
                  onClick={resetSubscriberForm}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Cancel Edit / New Subscriber
                </button>
              )}
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full Name / Organization"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Customer Email *
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="subscriber@example.com"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  WhatsApp Number (with country code) *
                </label>
                <input
                  type="text"
                  required
                  value={customerWhatsapp}
                  onChange={(e) => setCustomerWhatsapp(e.target.value)}
                  placeholder="+8801700000000"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Starlink Kit Number *
                </label>
                <input
                  type="text"
                  required
                  value={starlinkKitNumber}
                  onChange={(e) => setStarlinkKitNumber(e.target.value)}
                  placeholder="KIT004829104"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Kit Model
                </label>
                <select
                  value={kitModelId}
                  onChange={(e) => setKitModelId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  {kitModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Kit Category
                </label>
                <select
                  value={kitCategoryId}
                  onChange={(e) => setKitCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  {kitCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Eligible Package
                </label>
                <select
                  value={packageId}
                  onChange={(e) => handleSelectPackage(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  {eligiblePackagesForCategory.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatSubscriberMoney(p.monthlyFee, p.currency)}
                      )
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Package Variant / Priority Tier
                </label>
                <select
                  value={packageVariantId}
                  onChange={(e) => handleSelectVariant(e.target.value)}
                  disabled={
                    !selectedPackageObj ||
                    selectedPackageObj.variants.length === 0
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 disabled:bg-slate-100"
                >
                  <option value="">Standard / Default Tier</option>
                  {selectedPackageObj?.variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} ({v.dataAllowanceLabel} ·{" "}
                      {formatSubscriberMoney(
                        v.monthlyFee,
                        selectedPackageObj.currency
                      )}
                      )
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) =>
                    setCurrency(e.target.value as SubscriberCurrency)
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="BDT">BDT (৳)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Agreed Monthly Fee ({currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={agreedMonthlyFee}
                  onChange={(e) => setAgreedMonthlyFee(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  One-time Activation Fee ({currency}, 0 = Waived)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={agreedActivationFee}
                  onChange={(e) => {
                    setAgreedActivationFee(e.target.value);
                    if (Number(e.target.value) === 0) {
                      setActivationFeeStatus("waived");
                    }
                  }}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Activation Fee Handling
                </label>
                <select
                  value={
                    Number(agreedActivationFee) === 0
                      ? "waived"
                      : activationFeeStatus
                  }
                  onChange={(e) =>
                    setActivationFeeStatus(
                      e.target.value as ActivationFeeStatus
                    )
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="unpaid">
                    Unpaid (Issue Activation Invoice)
                  </option>
                  <option value="collected">
                    Already Collected (Send Payment Receipt)
                  </option>
                  <option value="waived">
                    Waived / BDT 0 (Show "Activation fee waived")
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Actual Service Start Date
                </label>
                <input
                  type="date"
                  value={actualServiceStartDate}
                  onChange={(e) => setActualServiceStartDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  First Eligible Monthly Billing Cycle
                </label>
                <input
                  type="month"
                  value={firstEligibleBillingCycle}
                  onChange={(e) => setFirstEligibleBillingCycle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Partial-Month Proration Policy
                </label>
                <select
                  value={prorationPolicy}
                  onChange={(e) =>
                    setProrationPolicy(e.target.value as ProrationPolicyMode)
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="none">
                    No Proration (Standard Monthly Fee)
                  </option>
                  <option value="prorate_days">
                    Prorate Partial First Month by Active Days
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Subscription Status
                </label>
                <select
                  value={subStatus}
                  onChange={(e) =>
                    setSubStatus(e.target.value as SubscriptionStatus)
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="Draft">Draft</option>
                  <option value="Paused">Paused</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Opening Balance ({currency}, Optional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Opening Balance Adjustment Reason
                </label>
                <input
                  type="text"
                  value={openingBalanceReason}
                  onChange={(e) => setOpeningBalanceReason(e.target.value)}
                  placeholder="Carryover balance reason"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Price Override Reason (If Overriding Fee)
                </label>
                <input
                  type="text"
                  value={priceOverrideReason}
                  onChange={(e) => setPriceOverrideReason(e.target.value)}
                  placeholder="Approved custom contract rate"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Price Override Effective Date
                </label>
                <input
                  type="date"
                  value={priceOverrideEffectiveDate}
                  onChange={(e) =>
                    setPriceOverrideEffectiveDate(e.target.value)
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Private Staff Notes (Internal Only — Never Shown to Customers)
                </label>
                <textarea
                  rows={2}
                  value={privateStaffNotes}
                  onChange={(e) => setPrivateStaffNotes(e.target.value)}
                  placeholder="Internal account notes, installation engineer remarks..."
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>

              {/* Pre-Activation Fee & First Monthly Invoice Date Confirmation Box */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="font-bold text-slate-900">
                  Pre-Activation Fee & Schedule Summary
                </div>
                <div className="mt-1.5 space-y-1 text-slate-700">
                  <div>
                    • Agreed Monthly Package Fee:{" "}
                    <strong className="font-mono text-slate-900">
                      {formatSubscriberMoney(
                        Number(agreedMonthlyFee) || 0,
                        currency
                      )}
                    </strong>
                  </div>
                  <div>
                    • One-time Activation Charge:{" "}
                    <strong className="font-mono text-slate-900">
                      {Number(agreedActivationFee) === 0 ||
                      activationFeeStatus === "waived"
                        ? "BDT 0 (Activation fee waived)"
                        : formatSubscriberMoney(
                            Number(agreedActivationFee) || 0,
                            currency
                          )}
                    </strong>
                  </div>
                  <div>
                    • First Monthly Invoice Due Date:{" "}
                    <strong className="font-mono text-slate-900">
                      {previewFirstMonthlyDueDate} (Asia/Dhaka)
                    </strong>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-4 border-t border-slate-200 pt-2">
                  <label className="flex items-center gap-2 font-bold text-slate-900">
                    <input
                      type="checkbox"
                      checked={priceConfirmed}
                      onChange={(e) => setPriceConfirmed(e.target.checked)}
                    />
                    Confirm Agreed Monthly & Activation Fees Before Activation
                  </label>
                  <label className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={isExistingSubscriberNoHistory}
                      onChange={(e) =>
                        setIsExistingSubscriberNoHistory(e.target.checked)
                      }
                    />
                    Existing subscriber (do not generate historical invoices)
                  </label>
                  <label className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={eligibleForStarlinkDirectPay}
                      onChange={(e) =>
                        setEligibleForStarlinkDirectPay(e.target.checked)
                      }
                    />
                    Eligible for "Pay with Starlink" on Monthly Invoices
                  </label>
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                {editingSubId
                  ? "Save Subscriber Changes"
                  : "Save Subscriber Record"}
              </button>
            </div>
          </form>

          {/* Combined Customer Balance by Currency (Multi-Kit Customer Summary) */}
          {customerBalances.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-bold text-slate-900">
                Combined Customer Balances by Currency (Multi-Kit / Multi-Subscription Accounts)
              </h3>
              <p className="text-xs text-slate-500">
                Activation balances and monthly subscription balances are tracked
                separately per invoice and summarized per customer below.
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-600 uppercase">
                      <th className="px-3 py-2">Customer</th>
                      <th className="px-3 py-2">Kits</th>
                      <th className="px-3 py-2 text-right">
                        BDT Activation Unpaid
                      </th>
                      <th className="px-3 py-2 text-right">
                        BDT Monthly Unpaid
                      </th>
                      <th className="px-3 py-2 text-right">
                        BDT Combined Balance
                      </th>
                      <th className="px-3 py-2 text-right">
                        USD Combined Balance
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {customerBalances.map((cb) => (
                      <tr key={cb.customerId}>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">
                            {cb.customerName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {cb.customerEmail} · {cb.customerWhatsapp}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-mono font-bold">
                          {cb.kitsCount}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-amber-800">
                          {formatSubscriberMoney(
                            cb.balancesByCurrency.BDT.activationUnpaid,
                            "BDT"
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-800">
                          {formatSubscriberMoney(
                            cb.balancesByCurrency.BDT.monthlyUnpaid,
                            "BDT"
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                          {formatSubscriberMoney(
                            cb.balancesByCurrency.BDT.totalCombinedUnpaid,
                            "BDT"
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                          {formatSubscriberMoney(
                            cb.balancesByCurrency.USD.totalCombinedUnpaid,
                            "USD"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Subscribers List */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-600 uppercase">
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Starlink Kit & Category</th>
                  <th className="px-4 py-3">Package & Agreed Fees</th>
                  <th className="px-4 py-3">First Monthly Invoice</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {subscribers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No subscribers added yet. Use the form above to add a
                      subscriber.
                    </td>
                  </tr>
                ) : (
                  subscribers.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 align-top">
                        <div className="font-bold text-slate-900">
                          {sub.customerName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {sub.customerEmail}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {sub.customerWhatsapp}
                        </div>
                        {sub.privateStaffNotes && (
                          <div className="mt-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                            Staff Note: {sub.privateStaffNotes}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-mono font-bold text-slate-900">
                          {sub.starlinkKitNumber}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          {sub.kitModelName} · {sub.kitCategoryName}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-slate-900">
                          {sub.packageName}
                          {sub.packageVariantLabel
                            ? ` (${sub.packageVariantLabel})`
                            : ""}
                        </div>
                        <div className="font-mono text-[11px] text-slate-700">
                          Monthly:{" "}
                          {formatSubscriberMoney(
                            sub.agreedMonthlyFee,
                            sub.currency
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-slate-600">
                          Activation:{" "}
                          {sub.agreedActivationFee === 0 ||
                          sub.activationFeeStatus === "waived"
                            ? "Waived (0)"
                            : `${formatSubscriberMoney(
                                sub.agreedActivationFee,
                                sub.currency
                              )} (${sub.activationFeeStatus})`}
                        </div>
                        {sub.priceOverrideHistory.length > 0 && (
                          <div className="mt-1 text-[10px] text-blue-700">
                            {sub.priceOverrideHistory.length} price override(s)
                            (latest eff.{" "}
                            {
                              sub.priceOverrideHistory[
                                sub.priceOverrideHistory.length - 1
                              ].effectiveDate
                            }
                            )
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top font-mono text-[11px]">
                        <div>Cycle: {sub.firstEligibleBillingCycle}</div>
                        <div className="font-bold text-slate-900">
                          Due: {sub.firstMonthlyInvoiceDate}
                        </div>
                        <div className="text-slate-500">
                          Start: {sub.actualServiceStartDate}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <span className="inline-block rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-bold">
                          {sub.status}
                        </span>
                        <div className="mt-1 text-[10px] text-slate-500">
                          {sub.priceConfirmed
                            ? "✓ Price Confirmed"
                            : "⚠ Price Unconfirmed"}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-right">
                        <div className="flex flex-wrap justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => loadSubscriberIntoForm(sub)}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          {sub.status !== "Active" && (
                            <button
                              type="button"
                              onClick={() => {
                                setActivationModalSub(sub);
                                setActivationHandlingChoice(
                                  sub.agreedActivationFee === 0
                                    ? "waived"
                                    : sub.activationFeeStatus
                                );
                              }}
                              className="rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                            >
                              Activate
                            </button>
                          )}
                          {sub.status === "Active" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleIssueMonthlyInvoice(sub)}
                                className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
                              >
                                Issue Monthly Invoice
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateSubStatus(sub, "Paused")
                                }
                                className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                              >
                                Pause
                              </button>
                              <button
                                type="button"
                                onClick={() => handleConfirmSuspension(sub)}
                                className="rounded border border-red-300 bg-red-50 px-2 py-1 text-[11px] font-bold text-red-800"
                              >
                                Suspend
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: PACKAGES, KIT MODELS & KIT CATEGORIES
         ===================================================================== */}
      {subTab === "catalogs" && (
        <div className="space-y-6">
          {/* Packages Table + Quick Add/Edit */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-bold text-slate-900">
              Editable Monthly Package Catalog
            </h3>
            <p className="text-xs text-slate-500">
              Seeded with Residential Lite (BDT 4,200), Residential (BDT 6,000),
              Roam 50GB (BDT 6,000), Roam Unlimited (BDT 12,000), Local Priority
              tiers, and Global Priority tiers.
            </p>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-600 uppercase">
                    <th className="px-3 py-2.5">Package Name</th>
                    <th className="px-3 py-2.5">Monthly Fee</th>
                    <th className="px-3 py-2.5">Default Activation Fee</th>
                    <th className="px-3 py-2.5">Data Allowance & Variants</th>
                    <th className="px-3 py-2.5">Eligible Categories</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {packages.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2.5 font-bold text-slate-900">
                        {p.name}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                        {formatSubscriberMoney(p.monthlyFee, p.currency)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-700">
                        {formatSubscriberMoney(
                          p.defaultActivationFee,
                          p.currency
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        <div>{p.dataAllowanceLabel}</div>
                        {p.variants.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {p.variants.map((v) => (
                              <span
                                key={v.id}
                                className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px]"
                              >
                                {v.label}:{" "}
                                {formatSubscriberMoney(
                                  v.monthlyFee,
                                  p.currency
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-slate-600">
                        {kitCategories
                          .filter((c) => p.eligibleCategoryIds.includes(c.id))
                          .map((c) => c.name)
                          .join(", ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Add / Update Package Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newPkgName.trim()) return;
                const resp = await fetch(
                  "/api/admin/billing/catalog/packages",
                  {
                    method: "POST",
                    headers: adminHeaders,
                    body: JSON.stringify({
                      name: newPkgName.trim(),
                      currency: newPkgCurrency,
                      monthlyFee: Number(newPkgMonthlyFee) || 0,
                      defaultActivationFee: Number(newPkgActivationFee) || 0,
                      dataAllowanceLabel: newPkgAllowance,
                      eligibleCategoryIds: kitCategories.map((c) => c.id),
                    }),
                  }
                );
                const data = await resp.json();
                if (data?.success) {
                  setNewPkgName("");
                  setStatusMessage(`Saved package "${data.package.name}".`);
                  await fetchOverview();
                }
              }}
              className="mt-4 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-5"
            >
              <input
                type="text"
                value={newPkgName}
                onChange={(e) => setNewPkgName(e.target.value)}
                placeholder="New Package Name..."
                className="rounded-md border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="number"
                value={newPkgMonthlyFee}
                onChange={(e) => setNewPkgMonthlyFee(e.target.value)}
                placeholder="Monthly Fee"
                className="rounded-md border border-slate-300 px-3 py-2 font-mono text-xs"
              />
              <input
                type="number"
                value={newPkgActivationFee}
                onChange={(e) => setNewPkgActivationFee(e.target.value)}
                placeholder="Default Activation Fee"
                className="rounded-md border border-slate-300 px-3 py-2 font-mono text-xs"
              />
              <input
                type="text"
                value={newPkgAllowance}
                onChange={(e) => setNewPkgAllowance(e.target.value)}
                placeholder="Data Allowance Label"
                className="rounded-md border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                Add Package
              </button>
            </form>
          </div>

          {/* Kit Models & Kit Categories */}
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-sm font-bold text-slate-900">
                Starlink Kit Models (Separate Field)
              </h3>
              <ul className="mt-3 divide-y divide-slate-200 text-xs">
                {kitModels.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between py-2"
                  >
                    <span className="font-semibold text-slate-900">
                      {m.name}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {m.code}
                    </span>
                  </li>
                ))}
              </ul>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newModelName.trim()) return;
                  const resp = await fetch(
                    "/api/admin/billing/catalog/kit-models",
                    {
                      method: "POST",
                      headers: adminHeaders,
                      body: JSON.stringify({ name: newModelName.trim() }),
                    }
                  );
                  const data = await resp.json();
                  if (data?.success) {
                    setNewModelName("");
                    setStatusMessage(`Added kit model "${data.kitModel.name}".`);
                    await fetchOverview();
                  }
                }}
                className="mt-4 flex gap-2"
              >
                <input
                  type="text"
                  value={newModelName}
                  onChange={(e) => setNewModelName(e.target.value)}
                  placeholder="Add kit model (e.g. Flat High Performance)..."
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Add
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-sm font-bold text-slate-900">
                Kit Categories & Package Eligibility
              </h3>
              <ul className="mt-3 divide-y divide-slate-200 text-xs">
                {kitCategories.map((c) => (
                  <li key={c.id} className="py-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {c.name}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {c.code}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      Eligible Packages:{" "}
                      {packages
                        .filter((p) => c.eligiblePackageIds.includes(p.id))
                        .map((p) => p.name)
                        .join(", ")}
                    </div>
                  </li>
                ))}
              </ul>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newCategoryName.trim()) return;
                  const resp = await fetch(
                    "/api/admin/billing/catalog/kit-categories",
                    {
                      method: "POST",
                      headers: adminHeaders,
                      body: JSON.stringify({
                        name: newCategoryName.trim(),
                        eligiblePackageIds: packages.map((p) => p.id),
                      }),
                    }
                  );
                  const data = await resp.json();
                  if (data?.success) {
                    setNewCategoryName("");
                    setStatusMessage(
                      `Added kit category "${data.kitCategory.name}".`
                    );
                    await fetchOverview();
                  }
                }}
                className="mt-4 flex gap-2"
              >
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Add kit category..."
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Add
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: 29TH SCHEDULER & DSLINK PAY 10% SETTING
         ===================================================================== */}
      {subTab === "scheduler_settings" && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* DSLink Pay 10% Setting */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              CONFIGURABLE DSLINK PAY 10% RULE
            </div>
            <h3 className="mt-1 text-base font-bold text-slate-900">
              DSLink Pay 10% Setting
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Inactive by default until an admin selects an active mode. Shows
              original balance, 10% adjustment/installment, amount payable now,
              and remaining balance consistently across checkout, emails,
              invoice page, PDF, and public billing policy.
            </p>

            <div className="mt-4 space-y-3 text-xs">
              {(
                [
                  {
                    mode: "inactive",
                    title: "Inactive (Default — 100% Standard Balance)",
                    desc: "No 10% adjustment is applied.",
                  },
                  {
                    mode: "surcharge",
                    title: "10% DSLink Pay Processing Surcharge",
                    desc: "Adds a separate 10% DSLink Pay surcharge line item to the payable amount.",
                  },
                  {
                    mode: "discount",
                    title: "10% DSLink Pay Promotional Discount Credit",
                    desc: "Applies a 10% discount credit reducing the amount payable now.",
                  },
                  {
                    mode: "partial_10_percent_now",
                    title: "10% Payable Now (Keep 90% Open on Invoice)",
                    desc: "Collects 10% now as a partial installment and leaves the remaining 90% open on the invoice.",
                  },
                ] as Array<{
                  mode: DSLinkPayTenPercentMode;
                  title: string;
                  desc: string;
                }>
              ).map((opt) => (
                <label
                  key={opt.mode}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${
                    tenPercentConfig.mode === opt.mode
                      ? "border-slate-900 bg-slate-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <input
                    type="radio"
                    name="tenPercentMode"
                    checked={tenPercentConfig.mode === opt.mode}
                    onChange={() =>
                      handleSaveTenPercentConfig(
                        opt.mode,
                        tenPercentConfig.applyToMonthlyInvoices,
                        tenPercentConfig.applyToActivationInvoices
                      )
                    }
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-slate-900">{opt.title}</div>
                    <div className="text-slate-500">{opt.desc}</div>
                  </div>
                </label>
              ))}

              <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-200 pt-3">
                <label className="flex items-center gap-2 font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={tenPercentConfig.applyToMonthlyInvoices}
                    onChange={(e) =>
                      handleSaveTenPercentConfig(
                        tenPercentConfig.mode,
                        e.target.checked,
                        tenPercentConfig.applyToActivationInvoices
                      )
                    }
                  />
                  Apply to Monthly Subscription Invoices
                </label>
                <label className="flex items-center gap-2 font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={tenPercentConfig.applyToActivationInvoices}
                    onChange={(e) =>
                      handleSaveTenPercentConfig(
                        tenPercentConfig.mode,
                        tenPercentConfig.applyToMonthlyInvoices,
                        e.target.checked
                      )
                    }
                  />
                  Apply to One-time Activation Invoices
                </label>
              </div>
            </div>
          </div>

          {/* Monthly Billing & 4-Day Notification Scheduler Runner */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              ASIA/DHAKA 29TH BILLING & 4-DAY REMINDER ENGINE
            </div>
            <h3 className="mt-1 text-base font-bold text-slate-900">
              Run / Simulate Billing & 4-Day Notification Schedule
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Issues monthly invoices on the 29th (or Feb 28 / 29) and dispatches
              Day 1 (+0d), Day 2 (+1d), Day 3 (+2d), and Day 4 (+3d + suspension
              review flag) notifications. Recovers cleanly on missed runs by
              sending only the single currently applicable stage.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={schedulerTargetDate}
                onChange={(e) => setSchedulerTargetDate(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={() => handleRunScheduler(schedulerTargetDate)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Run Scheduler for {schedulerTargetDate}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setSchedulerTargetDate("2026-11-29");
                  handleRunScheduler("2026-11-29");
                }}
                className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono font-semibold text-slate-700 hover:bg-slate-100"
              >
                Day 1 (2026-11-29)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSchedulerTargetDate("2026-11-30");
                  handleRunScheduler("2026-11-30");
                }}
                className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono font-semibold text-slate-700 hover:bg-slate-100"
              >
                Day 2 (2026-11-30)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSchedulerTargetDate("2026-12-01");
                  handleRunScheduler("2026-12-01");
                }}
                className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono font-semibold text-slate-700 hover:bg-slate-100"
              >
                Day 3 (2026-12-01)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSchedulerTargetDate("2026-12-02");
                  handleRunScheduler("2026-12-02");
                }}
                className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono font-semibold text-slate-700 hover:bg-slate-100"
              >
                Day 4 (2026-12-02)
              </button>
            </div>

            {/* Recent Scheduler Run Logs */}
            <div className="mt-5 space-y-2 border-t border-slate-200 pt-4">
              <div className="text-xs font-bold text-slate-700">
                Recent Scheduler Runs
              </div>
              {schedulerLogs.length === 0 ? (
                <div className="text-xs text-slate-500">
                  No scheduler runs executed yet.
                </div>
              ) : (
                schedulerLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
                  >
                    <div className="flex justify-between font-mono font-bold text-slate-900">
                      <span>Target Date: {log.targetDateDhaka}</span>
                      <span>
                        Issued: {log.invoicesIssued} · D1:{log.day1Sent} D2:
                        {log.day2Sent} D3:{log.day3Sent} D4:{log.day4Sent}
                      </span>
                    </div>
                    {log.details.length > 0 && (
                      <ul className="mt-1 list-disc pl-4 text-[11px] text-slate-600">
                        {log.details.map((d, idx) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: EMAIL OUTBOX & SINGLE-RECIPIENT RETRY
         ===================================================================== */}
      {subTab === "emails" && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-600 uppercase">
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Recipient & Role</th>
                <th className="px-4 py-3">Template / Stage</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">PDF</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {emailJobs.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No subscriber billing emails queued yet.
                  </td>
                </tr>
              ) : (
                emailJobs.map((job) => (
                  <tr key={job.id}>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {job.createdAt.slice(0, 19).replace("T", " ")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {job.recipientEmail}
                      </div>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] uppercase">
                        {job.recipientRole}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      <div>{job.templateKey}</div>
                      {job.stage && (
                        <div className="text-slate-500">{job.stage}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {job.subject}
                    </td>
                    <td className="px-4 py-3">
                      {job.hasPdfAttachment ? "Yes (A4 PDF)" : "No"}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[11px] font-bold uppercase ${
                          job.status === "sent"
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-red-100 text-red-900"
                        }`}
                      >
                        {job.status} (Attempts: {job.attempts})
                      </span>
                      {job.errorMessage && (
                        <div className="mt-1 text-[10px] text-red-700">
                          {job.errorMessage}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {job.status !== "sent" && (
                        <button
                          type="button"
                          onClick={() => handleRetryEmailJob(job.id)}
                          className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
                        >
                          Retry This Recipient Only
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* =====================================================================
          MODALS: RECORD PAYMENT, APPLY CREDIT, ACTIVATE SUBSCRIPTION
         ===================================================================== */}
      {paymentModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg"
          >
            <h3 className="text-base font-bold text-slate-900">
              Record Payment · {paymentModalInvoice.invoiceNumber}
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Supports partial or full payment. Remaining balance:{" "}
              <strong>
                {formatSubscriberMoney(
                  paymentModalInvoice.remainingBalanceAmount,
                  paymentModalInvoice.currency
                )}
              </strong>
            </p>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700">
                  Payment Amount ({paymentModalInvoice.currency}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={paymentAmountInput}
                  onChange={(e) => setPaymentAmountInput(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700">
                  Payment Method
                </label>
                <input
                  type="text"
                  value={paymentMethodInput}
                  onChange={(e) => setPaymentMethodInput(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700">
                  Transaction Reference
                </label>
                <input
                  type="text"
                  value={paymentRefInput}
                  onChange={(e) => setPaymentRefInput(e.target.value)}
                  placeholder="TrxID / Bank Ref / Starlink Receipt ID"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPaymentModalInvoice(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                Apply Payment & Send Receipt
              </button>
            </div>
          </form>
        </div>
      )}

      {creditModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleApplyCredit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg"
          >
            <h3 className="text-base font-bold text-slate-900">
              Issue Credit / Adjustment · {creditModalInvoice.invoiceNumber}
            </h3>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700">
                  Credit Amount ({creditModalInvoice.currency}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={creditAmountInput}
                  onChange={(e) => setCreditAmountInput(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700">
                  Adjustment Reason *
                </label>
                <input
                  type="text"
                  required
                  value={creditReasonInput}
                  onChange={(e) => setCreditReasonInput(e.target.value)}
                  placeholder="Promotional credit or billing adjustment"
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreditModalInvoice(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                Apply Credit
              </button>
            </div>
          </form>
        </div>
      )}

      {activationModalSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <h3 className="text-base font-bold text-slate-900">
              Activate Subscription · {activationModalSub.starlinkKitNumber}
            </h3>
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <div>
                Subscriber: <strong>{activationModalSub.customerName}</strong>
              </div>
              <div>
                Package: <strong>{activationModalSub.packageName}</strong>
              </div>
              <div>
                Agreed Monthly Fee:{" "}
                <strong className="font-mono">
                  {formatSubscriberMoney(
                    activationModalSub.agreedMonthlyFee,
                    activationModalSub.currency
                  )}
                </strong>
              </div>
              <div>
                One-time Activation Charge:{" "}
                <strong className="font-mono">
                  {activationModalSub.agreedActivationFee === 0
                    ? "BDT 0 (Activation fee waived)"
                    : formatSubscriberMoney(
                        activationModalSub.agreedActivationFee,
                        activationModalSub.currency
                      )}
                </strong>
              </div>
              <div>
                First Monthly Invoice Date:{" "}
                <strong className="font-mono">
                  {activationModalSub.firstMonthlyInvoiceDate} (Asia/Dhaka)
                </strong>
              </div>
            </div>

            {!activationModalSub.priceConfirmed && (
              <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                Please confirm the agreed prices on the subscriber record before
                activating.
              </div>
            )}

            <div className="mt-4 space-y-2 text-xs">
              <label className="block font-bold text-slate-700">
                One-time Activation Charge Handling
              </label>
              <select
                value={activationHandlingChoice}
                onChange={(e) =>
                  setActivationHandlingChoice(e.target.value as any)
                }
                className="w-full rounded-md border border-slate-300 px-3 py-2"
              >
                <option value="unpaid">
                  Unpaid — Issue Activation Invoice & DSLink Pay Link
                </option>
                <option value="collected">
                  Already Collected — Record Payment & Send Receipt
                </option>
                <option value="waived">
                  Waived / 0 — Show "Activation fee waived"
                </option>
              </select>

              {activationHandlingChoice === "collected" && (
                <input
                  type="text"
                  value={activationCollectedRef}
                  onChange={(e) => setActivationCollectedRef(e.target.value)}
                  placeholder="Optional Receipt / TrxID Reference"
                  className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2 font-mono"
                />
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActivationModalSub(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleActivateSubscriber}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                Confirm Activation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
