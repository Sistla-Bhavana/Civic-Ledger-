import test from "node:test";
import assert from "node:assert/strict";
import { evaluateInvoice, exportLedgerToCsv } from "../src/lib/verification";
import {
  APPROVED_SUPPLIERS,
  DEFAULT_POLICY,
  INITIAL_LEDGER,
} from "../src/data/councilData";
import type { ExtractedInvoice } from "../src/types/invoice";

function makeBaseInvoice(overrides: Partial<ExtractedInvoice> = {}): ExtractedInvoice {
  return {
    documentType: "invoice",
    vendorName: "GreenSpace Arboriculture Ltd",
    vendorAddress: "Unit 4, Meadow Lane Business Park, Oxford OX4 1AB",
    vendorTaxId: "GB 719 5521 84",
    bankAccountLast4: "8842",
    bankSortCodeOrRouting: "40-11-04",
    invoiceNumber: "GA-2026-1094",
    purchaseOrderNumber: "PO-44912",
    invoiceDate: "2026-12-02",
    rawInvoiceDate: "02 Dec 2026",
    dueDate: "2027-01-01",
    rawDueDate: "01 Jan 2027",
    paymentTerms: "Net 30 Days",
    currency: "GBP",
    subtotal: 1050.0,
    taxTotal: 210.0,
    totalAmount: 1260.0,
    lineItems: [
      {
        id: "l1",
        description: "Crown lifting",
        quantity: 12,
        unitPrice: 55.0,
        taxRate: 20,
        lineTotal: 660.0,
        confidence: "high",
      },
      {
        id: "l2",
        description: "Storm limb clearance",
        quantity: 3,
        unitPrice: 85.0,
        taxRate: 20,
        lineTotal: 255.0,
        confidence: "high",
      },
      {
        id: "l3",
        description: "Green waste chipping",
        quantity: 3,
        unitPrice: 45.0,
        taxRate: 20,
        lineTotal: 135.0,
        confidence: "high",
      },
    ],
    fieldConfidence: {
      vendorName: "high",
      invoiceNumber: "high",
      purchaseOrderNumber: "high",
      invoiceDate: "high",
      dueDate: "high",
      subtotal: "high",
      taxTotal: "high",
      totalAmount: "high",
      bankDetails: "high",
    },
    scanQuality: "clean_digital",
    hasHandwrittenEdits: false,
    extractionNotes: [],
    rawEvidence: {
      vendorSnippet: "GreenSpace Arboriculture Ltd",
      invoiceNumberSnippet: "GA-2026-1094",
      dateSnippet: "02 Dec 2026",
      totalSnippet: "£1,260.00",
    },
    ...overrides,
  };
}

test("LOG-01: clean valid invoice from approved supplier is Safe to Approve", () => {
  const result = evaluateInvoice(
    makeBaseInvoice(),
    INITIAL_LEDGER,
    APPROVED_SUPPLIERS,
    DEFAULT_POLICY
  );
  assert.equal(result.verdict, "safe_to_approve");
  assert.equal(result.blockCount, 0);
  assert.equal(result.reviewCount, 0);
  assert.equal(result.matchedSupplier?.id, "SUP-102");
});

test("LOG-02: exact resubmitted paid invoice is Blocked with matching ledger ID", () => {
  const dup = makeBaseInvoice({
    vendorName: "Thames Valley Roadworks Ltd",
    invoiceNumber: "INV-2026-4412",
    purchaseOrderNumber: "PO-43108",
    invoiceDate: "2026-11-12",
    dueDate: "2026-12-12",
    bankAccountLast4: "6190",
    subtotal: 2900,
    taxTotal: 580,
    totalAmount: 3480,
    lineItems: [
      {
        id: "t1",
        description: "Carriageway resurfacing",
        quantity: 1,
        unitPrice: 2900,
        taxRate: 20,
        lineTotal: 2900,
        confidence: "high",
      },
    ],
  });
  const result = evaluateInvoice(dup, INITIAL_LEDGER, APPROVED_SUPPLIERS, DEFAULT_POLICY);
  assert.equal(result.verdict, "blocked");
  assert.equal(result.duplicateMatch?.type, "exact");
  assert.equal(result.duplicateMatch?.entry.id, "LED-2026-0811");
});

test("LOG-03: supplier arithmetic overcharge is caught deterministically", () => {
  const mathError = makeBaseInvoice({
    vendorName: "Metro Office Supplies Ltd",
    invoiceNumber: "MOS-7741",
    purchaseOrderNumber: "PO-45003",
    bankAccountLast4: "1209",
    subtotal: 695.0,
    taxTotal: 139.0,
    totalAmount: 834.0,
    scanQuality: "degraded_scan",
    lineItems: [
      { id: "m1", description: "Paper", quantity: 15, unitPrice: 18, taxRate: 20, lineTotal: 270, confidence: "high" },
      { id: "m2", description: "Boxes", quantity: 10, unitPrice: 22.5, taxRate: 20, lineTotal: 225, confidence: "medium" },
      { id: "m3", description: "Toner", quantity: 6, unitPrice: 25, taxRate: 20, lineTotal: 150, confidence: "high" },
    ],
  });
  const result = evaluateInvoice(mathError, INITIAL_LEDGER, APPROVED_SUPPLIERS, DEFAULT_POLICY);
  assert.equal(result.verdict, "needs_review");
  assert.equal(result.computedMath.lineItemsSum, 645);
  assert.equal(result.computedMath.subtotalDiff, 50);
  const mathCheck = result.checks.find((c) => c.id === "math-check");
  assert.equal(mathCheck?.status, "review");
});

test("LOG-04: homoglyph near-duplicate (CC-882I vs paid CC-8821) is Blocked", () => {
  const fuzzyDup = makeBaseInvoice({
    vendorName: "CivicClean Facilities Services",
    invoiceNumber: "CC-882I",
    purchaseOrderNumber: "PO-44219",
    invoiceDate: "2026-11-28",
    dueDate: "2026-12-28",
    bankAccountLast4: "3055",
    subtotal: 1600,
    taxTotal: 320,
    totalAmount: 1920,
    lineItems: [
      { id: "c1", description: "Janitorial contract", quantity: 1, unitPrice: 1600, taxRate: 20, lineTotal: 1600, confidence: "high" },
    ],
  });
  const result = evaluateInvoice(fuzzyDup, INITIAL_LEDGER, APPROVED_SUPPLIERS, DEFAULT_POLICY);
  assert.equal(result.verdict, "blocked");
  assert.equal(result.duplicateMatch?.type, "fuzzy_amount_date");
  assert.equal(result.duplicateMatch?.entry.id, "LED-2026-0814");
});

test("LOG-05: handwritten override, missing PO, unregistered supplier, and ambiguous date trigger Needs Human Review", () => {
  const messy = makeBaseInvoice({
    vendorName: "Midlands Drainage & Gully Co.",
    invoiceNumber: "MDG-319",
    purchaseOrderNumber: "",
    invoiceDate: "2026-05-04",
    rawInvoiceDate: "04/05/2026",
    dueDate: "2026-06-04",
    bankAccountLast4: "2194",
    subtotal: 700,
    taxTotal: 140,
    totalAmount: 960,
    hasHandwrittenEdits: true,
    scanQuality: "poor_legibility",
    lineItems: [
      { id: "d1", description: "Jetting", quantity: 4, unitPrice: 140, taxRate: 20, lineTotal: 560, confidence: "medium" },
      { id: "d2", description: "CCTV", quantity: 1, unitPrice: 140, taxRate: 20, lineTotal: 140, confidence: "low" },
    ],
  });
  const result = evaluateInvoice(messy, INITIAL_LEDGER, APPROVED_SUPPLIERS, DEFAULT_POLICY);
  assert.equal(result.verdict, "needs_review");
  assert.equal(result.checks.find((c) => c.id === "po-check")?.status, "review");
  assert.equal(result.checks.find((c) => c.id === "supplier-master")?.status, "review");
  assert.equal(result.checks.find((c) => c.id === "date-logic")?.status, "review");
  assert.equal(result.checks.find((c) => c.id === "handwritten-edits")?.status, "review");
});

test("LOG-06: bank account mismatch against master file is Blocked + high-value dual sign-off flagged", () => {
  const fraud = makeBaseInvoice({
    vendorName: "Northgate IT Systems PLC",
    invoiceNumber: "NG-2026-9015",
    purchaseOrderNumber: "PO-45210",
    bankAccountLast4: "9914", // Master file is 4410
    subtotal: 6500,
    taxTotal: 1300,
    totalAmount: 7800,
    lineItems: [
      { id: "n1", description: "Licensing", quantity: 1, unitPrice: 6500, taxRate: 20, lineTotal: 6500, confidence: "high" },
    ],
  });
  const result = evaluateInvoice(fraud, INITIAL_LEDGER, APPROVED_SUPPLIERS, DEFAULT_POLICY);
  assert.equal(result.verdict, "blocked");
  assert.equal(result.checks.find((c) => c.id === "bank-mismatch")?.status, "block");
  assert.equal(result.checks.find((c) => c.id === "high-value")?.status, "review");
});

test("LOG-07: non-invoice account statement is Blocked from payment", () => {
  const statement = makeBaseInvoice({
    documentType: "statement",
    vendorName: "Westbrook Street Lighting Co",
    invoiceNumber: "STMT-2026-12",
    purchaseOrderNumber: "",
    bankAccountLast4: "7723",
    subtotal: 4820,
    taxTotal: 0,
    totalAmount: 4820,
    lineItems: [
      { id: "s1", description: "Balance brought forward", quantity: 1, unitPrice: 4820, taxRate: 0, lineTotal: 4820, confidence: "high" },
    ],
  });
  const result = evaluateInvoice(statement, INITIAL_LEDGER, APPROVED_SUPPLIERS, DEFAULT_POLICY);
  assert.equal(result.verdict, "blocked");
  assert.equal(result.checks.find((c) => c.id === "doc-type")?.status, "block");
});

test("CSV export properly escapes commas and quotes", () => {
  const csv = exportLedgerToCsv([
    {
      ...INITIAL_LEDGER[0],
      clerkNotes: 'Checked PO, confirmed "ok"',
    },
  ]);
  assert.ok(csv.includes('"Checked PO, confirmed ""ok"""'));
});
