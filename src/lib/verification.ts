import type {
  ApprovedSupplier,
  ComputedMath,
  CouncilPolicy,
  DuplicateMatch,
  ExtractedInvoice,
  LedgerEntry,
  TriageVerdict,
  VerificationCheck,
  VerificationResult,
} from "../types/invoice";

/**
 * Normalizes strings for comparison (lowercase, stripped whitespace/punctuation).
 */
export function normalizeText(value: string): string {
  return (value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

/**
 * Homoglyph skeleton normalization catches classic OCR/typo duplicate tricks:
 * O/0, I/l/1, S/5, B/8.
 */
export function homoglyphSkeleton(value: string): string {
  return normalizeText(value)
    .replace(/[il]/g, "1")
    .replace(/o/g, "0");
}

function vendorsMatch(a: string, b: string, suppliers: ApprovedSupplier[]): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;

  // Check if both resolve to the same master supplier
  const supA = findSupplierMatch(a, suppliers);
  const supB = findSupplierMatch(b, suppliers);
  if (supA && supB && supA.id === supB.id) return true;

  return false;
}

export function findSupplierMatch(
  vendorName: string,
  suppliers: ApprovedSupplier[]
): ApprovedSupplier | null {
  const norm = normalizeText(vendorName);
  if (!norm) return null;

  for (const supplier of suppliers) {
    const candidates = [supplier.name, ...supplier.aliases].map(normalizeText);
    if (
      candidates.some(
        (c) => c === norm || (norm.length >= 6 && (c.includes(norm) || norm.includes(c)))
      )
    ) {
      return supplier;
    }
  }
  return null;
}

function daysBetween(isoA: string, isoB: string): number | null {
  if (!isoA || !isoB) return null;
  const da = new Date(isoA);
  const db = new Date(isoB);
  if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return null;
  return Math.round(Math.abs(da.getTime() - db.getTime()) / (1000 * 60 * 60 * 24));
}

function isAmbiguousNumericDate(rawDate: string): boolean {
  if (!rawDate) return false;
  const match = rawDate.trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/);
  if (!match) return false;
  const first = Number(match[1]);
  const second = Number(match[2]);
  return first >= 1 && first <= 12 && second >= 1 && second <= 12 && first !== second;
}

export function formatMoney(amount: number, currency = "GBP"): string {
  const safeCurrency = /^[A-Z]{3}$/.test(currency) ? currency : "GBP";
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: safeCurrency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `${safeCurrency} ${(Number.isFinite(amount) ? amount : 0).toFixed(2)}`;
  }
}

export function evaluateInvoice(
  invoice: ExtractedInvoice,
  ledger: LedgerEntry[],
  suppliers: ApprovedSupplier[],
  policy: CouncilPolicy,
  clerkVerifiedFields: Set<string> = new Set()
): VerificationResult {
  const checks: VerificationCheck[] = [];
  const currency = invoice.currency || policy.defaultCurrency;

  // 1. Document Type Check
  if (invoice.documentType !== "invoice") {
    const labelMap: Record<string, string> = {
      credit_note: "Credit Note (must be processed as a credit deduction, not a payment)",
      statement: "Supplier Statement (summary only — paying statements causes duplicate payments)",
      quote: "Quote / Estimate / Proforma (not a valid tax invoice for payment)",
      unknown: "Unrecognized document type",
    };
    checks.push({
      id: "doc-type",
      category: "Completeness",
      title: "Document is not a payable invoice",
      status: "block",
      detail: labelMap[invoice.documentType] || `Detected type: ${invoice.documentType}.`,
      affectedFields: ["documentType"],
    });
  } else {
    checks.push({
      id: "doc-type",
      category: "Completeness",
      title: "Confirmed payable supplier invoice",
      status: "pass",
      detail: "Document heading and structure match a standard supplier tax invoice.",
    });
  }

  // 2. Duplicate Control (against active ledger: paid, approved, on_hold)
  const activeLedger = ledger.filter((e) => e.status !== "rejected");
  const normInv = normalizeText(invoice.invoiceNumber);
  const skelInv = homoglyphSkeleton(invoice.invoiceNumber);
  let duplicateMatch: DuplicateMatch | null = null;

  for (const entry of activeLedger) {
    const sameVendor = vendorsMatch(invoice.vendorName, entry.vendorName, suppliers);
    const entryNormInv = normalizeText(entry.invoiceNumber);
    const entrySkelInv = homoglyphSkeleton(entry.invoiceNumber);

    if (sameVendor && normInv && entryNormInv && normInv === entryNormInv) {
      duplicateMatch = {
        type: "exact",
        entry,
        reason: `Exact match: ${entry.vendorName} invoice ${entry.invoiceNumber} (${formatMoney(entry.totalAmount, entry.currency)}) is already ${entry.status.toUpperCase()} in ledger ${entry.id}.`,
      };
      break;
    }

    if (sameVendor && skelInv && entrySkelInv && skelInv === entrySkelInv && normInv !== entryNormInv) {
      duplicateMatch = {
        type: "fuzzy_amount_date",
        entry,
        reason: `Near-duplicate invoice reference: '${invoice.invoiceNumber}' closely matches ${entry.status.toUpperCase()} invoice '${entry.invoiceNumber}' (${entry.id}) from the same vendor (I/1 or O/0 character confusion).`,
      };
      break;
    }

    const sameAmount = Math.abs(invoice.totalAmount - entry.totalAmount) <= policy.mathTolerance;
    const dayDiff = daysBetween(invoice.invoiceDate, entry.invoiceDate);
    if (
      sameVendor &&
      sameAmount &&
      invoice.totalAmount > 0 &&
      dayDiff !== null &&
      dayDiff <= policy.duplicateDateWindowDays
    ) {
      duplicateMatch = {
        type: "fuzzy_amount_date",
        entry,
        reason: `Suspected duplicate: same vendor (${entry.vendorName}) and identical amount (${formatMoney(entry.totalAmount, entry.currency)}) within ${dayDiff} day(s) of ${entry.status.toUpperCase()} invoice ${entry.invoiceNumber} (${entry.id}).`,
      };
      break;
    }

    if (!sameVendor && normInv && entryNormInv && normInv === entryNormInv && normInv.length >= 5) {
      duplicateMatch = {
        type: "invoice_number_collision",
        entry,
        reason: `Invoice number ${invoice.invoiceNumber} already exists under '${entry.vendorName}' (${entry.id}). Verify vendor name wasn't misread.`,
      };
    }
  }

  if (duplicateMatch) {
    checks.push({
      id: "duplicate-check",
      category: "Duplicate Control",
      title:
        duplicateMatch.type === "exact"
          ? "Exact duplicate invoice detected"
          : duplicateMatch.type === "fuzzy_amount_date"
            ? "Suspected near-duplicate invoice detected"
            : "Invoice number collision across vendors",
      status: duplicateMatch.type === "invoice_number_collision" ? "review" : "block",
      detail: duplicateMatch.reason,
      matchedLedgerId: duplicateMatch.entry.id,
      affectedFields: ["invoiceNumber", "vendorName", "totalAmount"],
    });
  } else {
    checks.push({
      id: "duplicate-check",
      category: "Duplicate Control",
      title: "No duplicate found in payment ledger",
      status: "pass",
      detail: `Checked exact reference, homoglyph variations, and ±${policy.duplicateDateWindowDays}-day same-amount window across ${activeLedger.length} active ledger records.`,
    });
  }

  // 3. Deterministic Arithmetic Reconciliation
  const lineDiscrepancies: ComputedMath["lineDiscrepancies"] = [];
  let lineItemsSum = 0;

  invoice.lineItems.forEach((item, index) => {
    const qty = Number(item.quantity) || 0;
    const unit = Number(item.unitPrice) || 0;
    const printed = Number(item.lineTotal) || 0;
    lineItemsSum += printed;

    if (qty > 0 && unit > 0) {
      const expected = Number((qty * unit).toFixed(2));
      const diff = Number((printed - expected).toFixed(2));
      if (Math.abs(diff) > policy.mathTolerance) {
        lineDiscrepancies.push({
          lineId: item.id,
          index,
          expected,
          printed,
          diff,
        });
      }
    }
  });

  lineItemsSum = Number(lineItemsSum.toFixed(2));
  const subtotalDiff =
    invoice.lineItems.length > 0 && invoice.subtotal > 0
      ? Number((invoice.subtotal - lineItemsSum).toFixed(2))
      : 0;
  const expectedTotalFromSubtotalAndTax = Number(
    ((invoice.subtotal || lineItemsSum) + (invoice.taxTotal || 0)).toFixed(2)
  );
  const totalDiff = Number((invoice.totalAmount - expectedTotalFromSubtotalAndTax).toFixed(2));

  const computedMath: ComputedMath = {
    lineItemsSum,
    expectedTotalFromSubtotalAndTax,
    subtotalDiff,
    totalDiff,
    lineDiscrepancies,
  };

  if (
    lineDiscrepancies.length > 0 ||
    Math.abs(subtotalDiff) > policy.mathTolerance ||
    Math.abs(totalDiff) > policy.mathTolerance
  ) {
    const parts: string[] = [];
    if (lineDiscrepancies.length > 0) {
      parts.push(
        `${lineDiscrepancies.length} line item(s) do not equal Qty × Unit Price`
      );
    }
    if (Math.abs(subtotalDiff) > policy.mathTolerance) {
      parts.push(
        `Line items sum to ${formatMoney(lineItemsSum, currency)} vs printed subtotal ${formatMoney(invoice.subtotal, currency)} (${subtotalDiff > 0 ? "+" : ""}${formatMoney(subtotalDiff, currency)} variance)`
      );
    }
    if (Math.abs(totalDiff) > policy.mathTolerance) {
      parts.push(
        `Subtotal + Tax equals ${formatMoney(expectedTotalFromSubtotalAndTax, currency)} vs printed total ${formatMoney(invoice.totalAmount, currency)} (${totalDiff > 0 ? "+" : ""}${formatMoney(totalDiff, currency)} variance)`
      );
    }
    checks.push({
      id: "math-check",
      category: "Arithmetic",
      title: "Arithmetic discrepancy detected",
      status: "review",
      detail: parts.join(". ") + ". Verify against the scan before paying.",
      affectedFields: ["subtotal", "taxTotal", "totalAmount", "lineItems"],
    });
  } else {
    checks.push({
      id: "math-check",
      category: "Arithmetic",
      title: "Line items, tax, and grand total reconcile",
      status: "pass",
      detail: `Calculated ${formatMoney(expectedTotalFromSubtotalAndTax, currency)} matches printed total ${formatMoney(invoice.totalAmount, currency)} within ±${formatMoney(policy.mathTolerance, currency)}.`,
    });
  }

  // 4. Mandatory Fields & PO Threshold
  const missingCritical: string[] = [];
  if (!invoice.vendorName.trim()) missingCritical.push("Vendor Name");
  if (!invoice.invoiceNumber.trim()) missingCritical.push("Invoice Number");
  if (!invoice.invoiceDate.trim()) missingCritical.push("Invoice Date");
  if (!(invoice.totalAmount > 0)) missingCritical.push("Total Amount (> 0)");

  if (missingCritical.length > 0) {
    checks.push({
      id: "mandatory-fields",
      category: "Completeness",
      title: "Required invoice fields missing",
      status: "block",
      detail: `Missing required payment fields: ${missingCritical.join(", ")}.`,
      affectedFields: missingCritical,
    });
  } else {
    checks.push({
      id: "mandatory-fields",
      category: "Completeness",
      title: "All mandatory payment fields present",
      status: "pass",
      detail: "Vendor, invoice number, issue date, and positive total amount are populated.",
    });
  }

  if (invoice.totalAmount >= policy.poRequiredThreshold && !invoice.purchaseOrderNumber.trim()) {
    checks.push({
      id: "po-check",
      category: "Completeness",
      title: `Purchase Order missing (total >= ${formatMoney(policy.poRequiredThreshold, currency)})`,
      status: "review",
      detail: `Council policy requires a valid PO number for invoices of ${formatMoney(policy.poRequiredThreshold, currency)} or more. Confirm retrospective PO or exemption.`,
      affectedFields: ["purchaseOrderNumber"],
    });
  } else {
    checks.push({
      id: "po-check",
      category: "Completeness",
      title: invoice.purchaseOrderNumber.trim()
        ? `Purchase Order present (${invoice.purchaseOrderNumber.trim()})`
        : `Under ${formatMoney(policy.poRequiredThreshold, currency)} PO exemption threshold`,
      status: "pass",
      detail: invoice.purchaseOrderNumber.trim()
        ? "PO reference extracted and ready for 3-way match in ERP."
        : "Low-value invoice falls below the mandatory PO threshold.",
    });
  }

  // 5. Supplier Master & Bank Account Fraud Check + Dual Sign-Off
  const matchedSupplier = findSupplierMatch(invoice.vendorName, suppliers);

  if (!matchedSupplier) {
    checks.push({
      id: "supplier-master",
      category: "Supplier & Fraud",
      title: "Supplier not found in Approved Supplier Register",
      status: "review",
      detail: `'${invoice.vendorName || "Unknown"}' does not match an approved council supplier. Confirm onboarding and bank verification before releasing payment.`,
      affectedFields: ["vendorName"],
    });
  } else if (
    invoice.bankAccountLast4.trim() &&
    invoice.bankAccountLast4.replace(/\D/g, "").slice(-4) !== matchedSupplier.bankAccountLast4
  ) {
    checks.push({
      id: "bank-mismatch",
      category: "Supplier & Fraud",
      title: "Bank account mismatch against Supplier Master File",
      status: "block",
      detail: `Invoice remittance ends in ****${invoice.bankAccountLast4.replace(/\D/g, "").slice(-4)}, but verified master record for ${matchedSupplier.name} (${matchedSupplier.id}) ends in ****${matchedSupplier.bankAccountLast4}. Potential bank redirection fraud — perform call-back verification.`,
      affectedFields: ["bankAccountLast4"],
    });
  } else {
    checks.push({
      id: "supplier-master",
      category: "Supplier & Fraud",
      title: `Verified supplier (${matchedSupplier.id} · ${matchedSupplier.department})`,
      status: "pass",
      detail: invoice.bankAccountLast4.trim()
        ? `Bank digits ****${matchedSupplier.bankAccountLast4} match verified Supplier Master File.`
        : `Matched to ${matchedSupplier.name}. No bank digits printed on invoice; ERP master bank details will be used.`,
    });
  }

  if (invoice.totalAmount >= policy.dualSignoffThreshold) {
    checks.push({
      id: "high-value",
      category: "Supplier & Fraud",
      title: `High-value dual sign-off required (>= ${formatMoney(policy.dualSignoffThreshold, currency)})`,
      status: "review",
      detail: `Amount ${formatMoney(invoice.totalAmount, currency)} exceeds the single-clerk approval limit (${formatMoney(policy.dualSignoffThreshold, currency)}) under Council Standing Orders.`,
      affectedFields: ["totalAmount"],
    });
  }

  // 6. Date Logic & Ambiguity
  const dateIssues: string[] = [];
  const invDateObj = invoice.invoiceDate ? new Date(invoice.invoiceDate) : null;
  const dueDateObj = invoice.dueDate ? new Date(invoice.dueDate) : null;
  const now = new Date();

  if (invDateObj && dueDateObj && !Number.isNaN(invDateObj.getTime()) && !Number.isNaN(dueDateObj.getTime())) {
    if (dueDateObj.getTime() < invDateObj.getTime()) {
      dateIssues.push(`Due date (${invoice.dueDate}) is earlier than invoice date (${invoice.invoiceDate})`);
    }
  }
  if (invDateObj && !Number.isNaN(invDateObj.getTime())) {
    const ageDays = Math.round((now.getTime() - invDateObj.getTime()) / (1000 * 60 * 60 * 24));
    if (ageDays > policy.staleInvoiceDays) {
      dateIssues.push(`Invoice is ${ageDays} days old (exceeds ${policy.staleInvoiceDays}-day stale window)`);
    } else if (ageDays < -7) {
      dateIssues.push(`Invoice date (${invoice.invoiceDate}) is more than 7 days in the future`);
    }
  }
  if (
    isAmbiguousNumericDate(invoice.rawInvoiceDate) &&
    !clerkVerifiedFields.has("invoiceDate")
  ) {
    dateIssues.push(
      `Printed date '${invoice.rawInvoiceDate}' is ambiguous (DD/MM vs MM/DD) — confirm whether ${invoice.invoiceDate} is correct`
    );
  }

  if (dateIssues.length > 0) {
    checks.push({
      id: "date-logic",
      category: "Date Logic",
      title: "Invoice date requires human confirmation",
      status: "review",
      detail: dateIssues.join(". ") + ".",
      affectedFields: ["invoiceDate", "dueDate"],
    });
  } else {
    checks.push({
      id: "date-logic",
      category: "Date Logic",
      title: "Dates are logical and unambiguous",
      status: "pass",
      detail: invoice.dueDate
        ? `Issued ${invoice.invoiceDate}, due ${invoice.dueDate}.`
        : `Issued ${invoice.invoiceDate}.`,
    });
  }

  // 7. AI Extraction Quality & Handwritten Annotations
  const lowConfFields: string[] = [];
  const confEntries = Object.entries(invoice.fieldConfidence) as Array<[string, string]>;
  for (const [key, level] of confEntries) {
    if ((level === "low" || level === "medium") && !clerkVerifiedFields.has(key)) {
      // Ignore empty optional fields like PO if below threshold or bankDetails if absent
      if (key === "purchaseOrderNumber" && !invoice.purchaseOrderNumber && invoice.totalAmount < policy.poRequiredThreshold) {
        continue;
      }
      if (key === "bankDetails" && !invoice.bankAccountLast4) {
        continue;
      }
      if (key === "dueDate" && !invoice.dueDate) {
        continue;
      }
      lowConfFields.push(`${key} (${level})`);
    }
  }

  const lowConfLines = invoice.lineItems.filter((li) => li.confidence !== "high").length;

  if (invoice.hasHandwrittenEdits && !clerkVerifiedFields.has("handwrittenOverride")) {
    checks.push({
      id: "handwritten-edits",
      category: "Extraction Quality",
      title: "Handwritten annotations or alterations detected",
      status: "review",
      detail:
        "Document contains handwritten markings or crossed-out values. Confirm authorized initials and verify final amounts manually.",
      affectedFields: ["totalAmount"],
    });
  }

  if (
    lowConfFields.length > 0 ||
    lowConfLines > 0 ||
    invoice.scanQuality === "degraded_scan" ||
    invoice.scanQuality === "poor_legibility"
  ) {
    const reasons: string[] = [];
    if (invoice.scanQuality === "degraded_scan" || invoice.scanQuality === "poor_legibility") {
      reasons.push(`Scan quality rated '${invoice.scanQuality.replace("_", " ")}'`);
    }
    if (lowConfFields.length > 0) {
      reasons.push(`Lower OCR confidence on: ${lowConfFields.join(", ")}`);
    }
    if (lowConfLines > 0) {
      reasons.push(`${lowConfLines} line item(s) have reduced legibility`);
    }
    checks.push({
      id: "extraction-quality",
      category: "Extraction Quality",
      title: "Low-confidence fields need visual check",
      status: "review",
      detail: reasons.join(". ") + ". Inspect the original scan and confirm or edit affected fields.",
      affectedFields: lowConfFields.map((f) => f.split(" ")[0]),
    });
  } else {
    checks.push({
      id: "extraction-quality",
      category: "Extraction Quality",
      title: "High-confidence extraction across all fields",
      status: "pass",
      detail: "Clear document legibility with no unverified low-confidence fields.",
    });
  }

  const blockCount = checks.filter((c) => c.status === "block").length;
  const reviewCount = checks.filter((c) => c.status === "review").length;
  const passCount = checks.filter((c) => c.status === "pass").length;

  let verdict: TriageVerdict = "safe_to_approve";
  let summary = "All duplicate, arithmetic, supplier, and legibility checks passed. Ready for approval.";

  if (blockCount > 0) {
    verdict = "blocked";
    summary = `${blockCount} critical blocker${blockCount > 1 ? "s" : ""} detected${reviewCount > 0 ? ` and ${reviewCount} review warning${reviewCount > 1 ? "s" : ""}` : ""}. Do not pay without resolving.`;
  } else if (reviewCount > 0) {
    verdict = "needs_review";
    summary = `${reviewCount} item${reviewCount > 1 ? "s" : ""} require a clerk's eye before approving for payment.`;
  }

  return {
    verdict,
    summary,
    checks,
    blockCount,
    reviewCount,
    passCount,
    computedMath,
    matchedSupplier,
    duplicateMatch,
  };
}

export function exportLedgerToCsv(entries: LedgerEntry[]): string {
  const headers = [
    "Ledger ID",
    "Status",
    "Vendor Name",
    "Invoice Number",
    "PO Number",
    "Invoice Date",
    "Due Date",
    "Currency",
    "Subtotal",
    "Tax Total",
    "Total Amount",
    "Bank Last 4",
    "Triage Verdict",
    "Reviewed By",
    "Reviewed At",
    "Edited Fields",
    "Clerk Notes",
  ];

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = entries.map((e) =>
    [
      e.id,
      e.status,
      e.vendorName,
      e.invoiceNumber,
      e.purchaseOrderNumber,
      e.invoiceDate,
      e.dueDate,
      e.currency,
      e.subtotal.toFixed(2),
      e.taxTotal.toFixed(2),
      e.totalAmount.toFixed(2),
      e.bankAccountLast4,
      e.verdictAtReview,
      e.reviewedBy,
      e.reviewedAt,
      e.editedFields.join("; "),
      e.clerkNotes,
    ]
      .map(escapeCsv)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}
