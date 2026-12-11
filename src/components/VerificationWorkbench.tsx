import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  Download,
  FileUp,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  ApprovedSupplier,
  ConfidenceLevel,
  CouncilPolicy,
  DocumentType,
  ExtractedInvoice,
  InvoiceLineItem,
  LedgerEntry,
  LedgerStatus,
  SampleInvoiceSpec,
  VerificationResult,
} from "../types/invoice";
import { evaluateInvoice, formatMoney } from "../lib/verification";
import { renderSampleInvoiceDataUrl } from "../lib/sampleInvoices";
import { DocumentViewer } from "./DocumentViewer";

interface VerificationWorkbenchProps {
  policy: CouncilPolicy;
  suppliers: ApprovedSupplier[];
  ledger: LedgerEntry[];
  samples: SampleInvoiceSpec[];
  // Active document state lifted to App so tab switches don't lose work
  previewUrl: string | null;
  mimeType: string;
  fileName: string;
  invoice: ExtractedInvoice | null;
  originalInvoice: ExtractedInvoice | null;
  elapsedMs: number | null;
  isExtracting: boolean;
  extractionError: string | null;
  clerkVerifiedFields: Set<string>;
  onUploadFile: (file: File) => void;
  onLoadSample: (sampleId: string) => void;
  onRetryExtraction: () => void;
  onResetDocument: () => void;
  onUpdateInvoice: (next: ExtractedInvoice) => void;
  onToggleFieldVerified: (fieldKey: string) => void;
  onCommitDecision: (
    status: LedgerStatus,
    verdict: VerificationResult["verdict"],
    clerkName: string,
    clerkNotes: string,
    editedFields: string[]
  ) => void;
  onInspectLedgerEntry: (ledgerId: string) => void;
}

function getEditedFields(
  current: ExtractedInvoice | null,
  original: ExtractedInvoice | null
): string[] {
  if (!current || !original) return [];
  const edited: string[] = [];
  const keys: Array<keyof ExtractedInvoice> = [
    "documentType",
    "vendorName",
    "invoiceNumber",
    "purchaseOrderNumber",
    "invoiceDate",
    "dueDate",
    "currency",
    "bankAccountLast4",
    "subtotal",
    "taxTotal",
    "totalAmount",
  ];
  for (const key of keys) {
    if (current[key] !== original[key]) {
      edited.push(String(key));
    }
  }
  if (JSON.stringify(current.lineItems) !== JSON.stringify(original.lineItems)) {
    edited.push("lineItems");
  }
  return edited;
}

function ConfidenceLabel({
  level,
  isEdited,
  isVerified,
  onVerify,
}: {
  level?: ConfidenceLevel;
  isEdited: boolean;
  isVerified: boolean;
  onVerify?: () => void;
}) {
  if (isEdited) {
    return <span className="text-xs text-[#0F2A4A] font-medium">Clerk edited</span>;
  }
  if (isVerified) {
    return <span className="text-xs text-emerald-700 font-medium">Clerk verified</span>;
  }
  if (!level || level === "high") {
    return <span className="text-xs text-slate-400">High OCR</span>;
  }
  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <span className={level === "low" ? "text-red-700 font-medium" : "text-amber-700 font-medium"}>
        {level === "low" ? "Low OCR" : "Medium OCR"}
      </span>
      {onVerify && (
        <button
          type="button"
          onClick={onVerify}
          className="text-[#0F2A4A] underline hover:text-slate-900 font-medium"
        >
          Confirm
        </button>
      )}
    </span>
  );
}

export function VerificationWorkbench({
  policy,
  suppliers,
  ledger,
  samples,
  previewUrl,
  mimeType,
  fileName,
  invoice,
  originalInvoice,
  elapsedMs,
  isExtracting,
  extractionError,
  clerkVerifiedFields,
  onUploadFile,
  onLoadSample,
  onRetryExtraction,
  onResetDocument,
  onUpdateInvoice,
  onToggleFieldVerified,
  onCommitDecision,
  onInspectLedgerEntry,
}: VerificationWorkbenchProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [clerkName, setClerkName] = useState("A. Patel (AP Clerk)");
  const [clerkNotes, setClerkNotes] = useState("");
  const [overrideConfirmed, setOverrideConfirmed] = useState(false);
  const [decisionMessage, setDecisionMessage] = useState<string | null>(null);

  const editedFields = useMemo(
    () => getEditedFields(invoice, originalInvoice),
    [invoice, originalInvoice]
  );

  const verification = useMemo(() => {
    if (!invoice) return null;
    // Fields actively edited by the clerk count as human-verified for OCR confidence checks
    const combinedVerified = new Set<string>([...clerkVerifiedFields, ...editedFields]);
    return evaluateInvoice(invoice, ledger, suppliers, policy, combinedVerified);
  }, [invoice, ledger, suppliers, policy, clerkVerifiedFields, editedFields]);

  const handleFileSelection = (file: File | undefined) => {
    if (!file) return;
    setDecisionMessage(null);
    setClerkNotes("");
    setOverrideConfirmed(false);
    onUploadFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) handleFileSelection(dropped);
  };

  const updateField = <K extends keyof ExtractedInvoice>(
    key: K,
    value: ExtractedInvoice[K]
  ) => {
    if (!invoice) return;
    setDecisionMessage(null);
    onUpdateInvoice({ ...invoice, [key]: value });
  };

  const updateLineItem = (
    id: string,
    patch: Partial<InvoiceLineItem>
  ) => {
    if (!invoice) return;
    setDecisionMessage(null);
    const nextLines = invoice.lineItems.map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    onUpdateInvoice({ ...invoice, lineItems: nextLines });
  };

  const addLineItem = () => {
    if (!invoice) return;
    const newItem: InvoiceLineItem = {
      id: `line-${Date.now()}`,
      description: "",
      quantity: 1,
      unitPrice: 0,
      taxRate: 20,
      lineTotal: 0,
      confidence: "high",
    };
    onUpdateInvoice({ ...invoice, lineItems: [...invoice.lineItems, newItem] });
  };

  const removeLineItem = (id: string) => {
    if (!invoice) return;
    onUpdateInvoice({
      ...invoice,
      lineItems: invoice.lineItems.filter((item) => item.id !== id),
    });
  };

  const recalculateFromLines = () => {
    if (!invoice) return;
    const fixedLines = invoice.lineItems.map((li) => ({
      ...li,
      lineTotal: Number((li.quantity * li.unitPrice).toFixed(2)),
    }));
    const newSubtotal = Number(
      fixedLines.reduce((sum, li) => sum + li.lineTotal, 0).toFixed(2)
    );
    const inferredTaxRate =
      invoice.subtotal > 0 && invoice.taxTotal > 0
        ? invoice.taxTotal / invoice.subtotal
        : 0;
    const newTax = Number((newSubtotal * inferredTaxRate).toFixed(2));
    const newTotal = Number((newSubtotal + newTax).toFixed(2));
    onUpdateInvoice({
      ...invoice,
      lineItems: fixedLines,
      subtotal: newSubtotal,
      taxTotal: newTax,
      totalAmount: newTotal,
    });
  };

  const handleDownloadJson = () => {
    if (!invoice || !verification) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      fileName,
      verdict: verification.verdict,
      summary: verification.summary,
      editedFields,
      invoice,
      verificationChecks: verification.checks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${invoice.invoiceNumber || "invoice"}-verified.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDecision = (status: LedgerStatus) => {
    if (!verification) return;
    if (
      status === "approved" &&
      verification.verdict === "blocked" &&
      (!overrideConfirmed || !clerkNotes.trim())
    ) {
      setDecisionMessage(
        "Blocked invoices require checking supervisor escalation override and entering an audit justification note."
      );
      return;
    }
    if (
      status === "approved" &&
      verification.verdict === "needs_review" &&
      !clerkNotes.trim() &&
      editedFields.length === 0
    ) {
      setDecisionMessage(
        "Please add a short clerk verification note (or correct the flagged fields) before approving a flagged invoice."
      );
      return;
    }

    onCommitDecision(
      status,
      verification.verdict,
      clerkName.trim() || "AP Clerk",
      clerkNotes.trim(),
      editedFields
    );
    setClerkNotes("");
    setOverrideConfirmed(false);
    setDecisionMessage(null);
  };

  // Empty state: Upload dropzone + built-in test invoices
  if (!previewUrl && !isExtracting) {
    return (
      <div className="max-w-6xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Supplier Invoice Verification
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-3xl">
            Upload a supplier PDF or scanned image. CivicLedger extracts structured payment fields with Gemini Vision and runs deterministic duplicate, arithmetic, supplier bank, and council threshold checks so clerks know what is safe to approve.
          </p>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`bg-white border border-dashed rounded-lg p-10 text-center transition-colors ${
            isDragging
              ? "border-[#0F2A4A] bg-slate-50"
              : "border-slate-300 hover:border-slate-400"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleFileSelection(e.target.files?.[0])}
          />
          <div className="mx-auto w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center text-[#0F2A4A]">
            <FileUp className="w-5 h-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            Drop a supplier invoice PDF or scan here
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Supports PDF, PNG, JPEG, and WEBP up to 15 MB · Processed transiently on the server
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F2A4A] hover:bg-[#173A63] rounded-md transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" />
              <span>Select Invoice File</span>
            </button>
          </div>
        </div>

        {/* Council Policy Summary Row (Unboxed clean metrics) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-4 border-y border-slate-200">
          <div>
            <div className="text-xs text-slate-500">Mandatory PO Threshold</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
              {formatMoney(policy.poRequiredThreshold, policy.defaultCurrency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Dual Sign-Off Limit</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
              {formatMoney(policy.dualSignoffThreshold, policy.defaultCurrency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Fuzzy Duplicate Window</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
              ±{policy.duplicateDateWindowDays} days
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Active Ledger Records</div>
            <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
              {ledger.length} invoices
            </div>
          </div>
        </div>

        {/* Built-in Realistic Council Sample Suite */}
        <div className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Test with Realistic Council Invoices
              </h2>
              <p className="text-sm text-slate-500">
                Each sample is rendered as a genuine invoice image (including skewed/coffee-stained scans and duplicate submissions) and extracted live via Gemini Vision.
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            {samples.map((sample) => (
              <div
                key={sample.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{sample.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span>{sample.category}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        sample.expectedVerdict === "safe_to_approve"
                          ? "text-emerald-700 font-medium"
                          : sample.expectedVerdict === "blocked"
                            ? "text-red-700 font-medium"
                            : "text-amber-700 font-medium"
                      }
                    >
                      Expected:{" "}
                      {sample.expectedVerdict === "safe_to_approve"
                        ? "Safe to Approve"
                        : sample.expectedVerdict === "blocked"
                          ? "Blocked"
                          : "Needs Human Review"}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">
                    {sample.title}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
                    {sample.description}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                  <button
                    type="button"
                    onClick={() => {
                      const dataUrl = renderSampleInvoiceDataUrl(sample.id);
                      if (!dataUrl) return;
                      const a = document.createElement("a");
                      a.href = dataUrl;
                      a.download = sample.fileName;
                      a.click();
                    }}
                    className="p-2 text-slate-500 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-md transition-colors"
                    title={`Download ${sample.fileName} to test manual upload`}
                    aria-label={`Download ${sample.fileName}`}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDecisionMessage(null);
                      setClerkNotes("");
                      setOverrideConfirmed(false);
                      onLoadSample(sample.id);
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-[#0F2A4A] bg-white border border-slate-300 hover:border-[#0F2A4A] hover:bg-slate-50 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <span>Run Extraction</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Compact Workspace Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-slate-900 truncate">
            {invoice?.vendorName || fileName || "Analyzing Invoice"}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
            <span className="font-mono">{invoice?.invoiceNumber || "Extracting reference..."}</span>
            {invoice?.purchaseOrderNumber && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">PO {invoice.purchaseOrderNumber}</span>
              </>
            )}
            {editedFields.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#0F2A4A] font-medium">
                  {editedFields.length} field{editedFields.length > 1 ? "s" : ""} edited by clerk
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {invoice && verification && (
            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
          )}
          <button
            type="button"
            onClick={onResetDocument}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            New Upload
          </button>
        </div>
      </div>

      {/* Side-by-Side Split: Document Viewer (Left) + Extraction & Verification (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Source Document */}
        <div className="xl:col-span-5 xl:sticky xl:top-4">
          {previewUrl && (
            <DocumentViewer
              previewUrl={previewUrl}
              mimeType={mimeType}
              fileName={fileName}
              scanQuality={invoice?.scanQuality}
              elapsedMs={elapsedMs}
            />
          )}
        </div>

        {/* Right: Structured Verification Panel */}
        <div className="xl:col-span-7 space-y-6">
          {/* Extracting Skeleton State */}
          {isExtracting && (
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
              <div className="flex items-center gap-3">
                <RefreshCw className="w-4 h-4 text-[#0F2A4A] animate-spin shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Reading invoice document with Gemini Vision...
                  </div>
                  <div className="text-xs text-slate-500">
                    Extracting vendor, references, line items, bank last-4 digits, and legibility checks
                  </div>
                </div>
              </div>
              <div className="space-y-3 pt-2">
                <div className="h-10 bg-slate-100 rounded animate-pulse" />
                <div className="grid grid-cols-2 gap-3">
                  <div className="h-12 bg-slate-100 rounded animate-pulse" />
                  <div className="h-12 bg-slate-100 rounded animate-pulse" />
                  <div className="h-12 bg-slate-100 rounded animate-pulse" />
                  <div className="h-12 bg-slate-100 rounded animate-pulse" />
                </div>
                <div className="h-28 bg-slate-100 rounded animate-pulse" />
              </div>
            </div>
          )}

          {/* Error State */}
          {!isExtracting && extractionError && (
            <div className="bg-white border border-red-200 rounded-lg p-6 space-y-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-red-800">
                    Extraction failed
                  </h2>
                  <p className="text-sm text-slate-700">{extractionError}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onRetryExtraction}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F2A4A] hover:bg-[#173A63] rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Extraction</span>
                </button>
                <button
                  type="button"
                  onClick={onResetDocument}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                >
                  Choose Different File
                </button>
              </div>
            </div>
          )}

          {/* Populated Verification State */}
          {!isExtracting && !extractionError && invoice && verification && (
            <>
              {/* 1. Triage Verdict Banner (Clean surface contrast, no thick left bar, no pills) */}
              <div
                className={`rounded-lg border p-5 ${
                  verification.verdict === "safe_to_approve"
                    ? "bg-emerald-50/50 border-emerald-200"
                    : verification.verdict === "blocked"
                      ? "bg-red-50/60 border-red-200"
                      : "bg-amber-50/60 border-amber-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {verification.verdict === "safe_to_approve" ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    ) : verification.verdict === "blocked" ? (
                      <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div
                        className={`text-base font-semibold ${
                          verification.verdict === "safe_to_approve"
                            ? "text-emerald-900"
                            : verification.verdict === "blocked"
                              ? "text-red-900"
                              : "text-amber-900"
                        }`}
                      >
                        {verification.verdict === "safe_to_approve"
                          ? "Safe to Approve"
                          : verification.verdict === "blocked"
                            ? "Blocked — Do Not Pay Without Escalation"
                            : "Needs Human Review Before Approval"}
                      </div>
                      <p className="text-sm text-slate-700 mt-0.5">
                        {verification.summary}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600 shrink-0">
                    <span className="text-emerald-700 font-medium">
                      {verification.passCount} pass
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700 font-medium">
                      {verification.reviewCount} review
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-700 font-medium">
                      {verification.blockCount} block
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. Deterministic Verification Checks */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Automated Control Checks
                  </h2>
                  <span className="text-xs text-slate-500">
                    Re-runs automatically as you edit fields
                  </span>
                </div>

                <div className="divide-y divide-slate-200">
                  {verification.checks.map((check) => (
                    <div
                      key={check.id}
                      className="px-5 py-3 flex items-start justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {check.status === "pass" ? (
                          <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                        ) : check.status === "block" ? (
                          <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-slate-900">
                              {check.title}
                            </span>
                            <span className="text-xs text-slate-400">
                              {check.category}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                            {check.detail}
                          </p>
                          {check.matchedLedgerId && (
                            <button
                              type="button"
                              onClick={() => onInspectLedgerEntry(check.matchedLedgerId!)}
                              className="mt-1.5 text-xs font-medium text-red-700 hover:text-red-900 underline inline-flex items-center gap-1"
                            >
                              <span>Inspect conflicting ledger record {check.matchedLedgerId}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <span
                        className={`text-xs font-semibold shrink-0 whitespace-nowrap ${
                          check.status === "pass"
                            ? "text-emerald-700"
                            : check.status === "block"
                              ? "text-red-700"
                              : "text-amber-700"
                        }`}
                      >
                        {check.status === "pass"
                          ? "Pass"
                          : check.status === "block"
                            ? "Block"
                            : "Review"}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Extraction Notes & Handwritten Sign-Off */}
                {(invoice.extractionNotes.length > 0 || invoice.hasHandwrittenEdits) && (
                  <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 space-y-2">
                    <div className="text-xs font-semibold text-slate-700">
                      Document Legibility Notes
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                      {invoice.extractionNotes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                    {invoice.hasHandwrittenEdits && (
                      <label className="pt-1 flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={clerkVerifiedFields.has("handwrittenOverride")}
                          onChange={() => onToggleFieldVerified("handwrittenOverride")}
                          className="rounded border-slate-300 text-[#0F2A4A]"
                        />
                        <span>
                          I have inspected the handwritten markings on the original scan and confirmed authorized initials.
                        </span>
                      </label>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Extracted & Editable Header Fields */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Extracted Invoice Header
                  </h2>
                  <span className="text-xs text-slate-500">
                    Click any field to correct before approving
                  </span>
                </div>

                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Vendor Name */}
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-medium text-slate-700">
                        Supplier / Vendor Name
                      </label>
                      <ConfidenceLabel
                        level={invoice.fieldConfidence.vendorName}
                        isEdited={editedFields.includes("vendorName")}
                        isVerified={clerkVerifiedFields.has("vendorName")}
                        onVerify={() => onToggleFieldVerified("vendorName")}
                      />
                    </div>
                    <input
                      type="text"
                      value={invoice.vendorName}
                      onChange={(e) => updateField("vendorName", e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                    {invoice.rawEvidence.vendorSnippet && (
                      <div className="mt-1 text-xs text-slate-400 truncate">
                        Source text: “{invoice.rawEvidence.vendorSnippet}”
                      </div>
                    )}
                  </div>

                  {/* Invoice Number */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-medium text-slate-700">
                        Invoice Number
                      </label>
                      <ConfidenceLabel
                        level={invoice.fieldConfidence.invoiceNumber}
                        isEdited={editedFields.includes("invoiceNumber")}
                        isVerified={clerkVerifiedFields.has("invoiceNumber")}
                        onVerify={() => onToggleFieldVerified("invoiceNumber")}
                      />
                    </div>
                    <input
                      type="text"
                      value={invoice.invoiceNumber}
                      onChange={(e) => updateField("invoiceNumber", e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>

                  {/* PO Number */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-medium text-slate-700">
                        Purchase Order (PO) Number
                      </label>
                      <ConfidenceLabel
                        level={invoice.fieldConfidence.purchaseOrderNumber}
                        isEdited={editedFields.includes("purchaseOrderNumber")}
                        isVerified={clerkVerifiedFields.has("purchaseOrderNumber")}
                        onVerify={() => onToggleFieldVerified("purchaseOrderNumber")}
                      />
                    </div>
                    <input
                      type="text"
                      value={invoice.purchaseOrderNumber}
                      placeholder="Missing PO"
                      onChange={(e) => updateField("purchaseOrderNumber", e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>

                  {/* Invoice Date */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-medium text-slate-700">
                        Invoice Date (YYYY-MM-DD)
                      </label>
                      <ConfidenceLabel
                        level={invoice.fieldConfidence.invoiceDate}
                        isEdited={editedFields.includes("invoiceDate")}
                        isVerified={clerkVerifiedFields.has("invoiceDate")}
                        onVerify={() => onToggleFieldVerified("invoiceDate")}
                      />
                    </div>
                    <input
                      type="date"
                      value={invoice.invoiceDate}
                      onChange={(e) => updateField("invoiceDate", e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                    {invoice.rawInvoiceDate && (
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-400">
                        <span>Printed: {invoice.rawInvoiceDate}</span>
                        {!clerkVerifiedFields.has("invoiceDate") && (
                          <button
                            type="button"
                            onClick={() => onToggleFieldVerified("invoiceDate")}
                            className="text-[#0F2A4A] underline hover:text-slate-900"
                          >
                            Confirm date
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Due Date */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-medium text-slate-700">
                        Payment Due Date
                      </label>
                      <ConfidenceLabel
                        level={invoice.fieldConfidence.dueDate}
                        isEdited={editedFields.includes("dueDate")}
                        isVerified={clerkVerifiedFields.has("dueDate")}
                        onVerify={() => onToggleFieldVerified("dueDate")}
                      />
                    </div>
                    <input
                      type="date"
                      value={invoice.dueDate}
                      onChange={(e) => updateField("dueDate", e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>

                  {/* Document Type */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Document Classification
                    </label>
                    <select
                      value={invoice.documentType}
                      onChange={(e) =>
                        updateField("documentType", e.target.value as DocumentType)
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900"
                    >
                      <option value="invoice">Supplier Tax Invoice</option>
                      <option value="credit_note">Credit Note</option>
                      <option value="statement">Account Statement</option>
                      <option value="quote">Quote / Proforma</option>
                      <option value="unknown">Unknown Document</option>
                    </select>
                  </div>

                  {/* Bank Last 4 + Currency */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <label className="text-xs font-medium text-slate-700">
                          Bank Last 4
                        </label>
                        {verification.matchedSupplier && (
                          <span className="text-xs font-mono text-slate-400">
                            Master: {verification.matchedSupplier.bankAccountLast4}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        maxLength={4}
                        value={invoice.bankAccountLast4}
                        placeholder="----"
                        onChange={(e) =>
                          updateField("bankAccountLast4", e.target.value.replace(/\D/g, "").slice(0, 4))
                        }
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Currency
                      </label>
                      <select
                        value={invoice.currency || "GBP"}
                        onChange={(e) => updateField("currency", e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-md text-slate-900"
                      >
                        <option value="GBP">GBP (£)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="USD">USD ($)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Line Items & Totals Table */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Line Items & Totals
                    </h2>
                    <span className="text-xs text-slate-400 font-mono tabular-nums">
                      ({invoice.lineItems.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {(Math.abs(verification.computedMath.subtotalDiff) > policy.mathTolerance ||
                      Math.abs(verification.computedMath.totalDiff) > policy.mathTolerance ||
                      verification.computedMath.lineDiscrepancies.length > 0) && (
                      <button
                        type="button"
                        onClick={recalculateFromLines}
                        className="px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Calculator className="w-3.5 h-3.5" />
                        <span>Recalculate from Lines</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={addLineItem}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Line</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-4">Description</th>
                        <th className="py-2.5 px-3 text-right w-20">Qty</th>
                        <th className="py-2.5 px-3 text-right w-28">Unit Price</th>
                        <th className="py-2.5 px-3 text-right w-28">Line Total</th>
                        <th className="py-2.5 px-3 text-right w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {invoice.lineItems.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 px-4 text-center text-xs text-slate-500">
                            No line items extracted. Click “Add Line” to record itemized charges if needed.
                          </td>
                        </tr>
                      ) : (
                        invoice.lineItems.map((item) => {
                          const rowExpected = Number((item.quantity * item.unitPrice).toFixed(2));
                          const rowMismatch =
                            item.quantity > 0 &&
                            item.unitPrice > 0 &&
                            Math.abs(item.lineTotal - rowExpected) > policy.mathTolerance;

                          return (
                            <tr
                              key={item.id}
                              className={rowMismatch ? "bg-amber-50/50" : "hover:bg-slate-50/60"}
                            >
                              <td className="py-2 px-4">
                                <input
                                  type="text"
                                  value={item.description}
                                  onChange={(e) =>
                                    updateLineItem(item.id, { description: e.target.value })
                                  }
                                  className="w-full text-sm text-slate-900 bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0F2A4A] focus:bg-white rounded px-1.5 py-1"
                                />
                                {item.confidence !== "high" && (
                                  <div className="text-xs text-amber-700 px-1.5">
                                    {item.confidence} legibility on scan
                                  </div>
                                )}
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  step="any"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateLineItem(item.id, {
                                      quantity: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full text-right text-sm font-mono tabular-nums text-slate-900 bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0F2A4A] focus:bg-white rounded px-1.5 py-1"
                                />
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.unitPrice}
                                  onChange={(e) =>
                                    updateLineItem(item.id, {
                                      unitPrice: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full text-right text-sm font-mono tabular-nums text-slate-900 bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0F2A4A] focus:bg-white rounded px-1.5 py-1"
                                />
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.lineTotal}
                                  onChange={(e) =>
                                    updateLineItem(item.id, {
                                      lineTotal: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className={`w-full text-right text-sm font-mono tabular-nums bg-transparent border border-transparent hover:border-slate-300 focus:border-[#0F2A4A] focus:bg-white rounded px-1.5 py-1 ${
                                    rowMismatch ? "text-amber-800 font-semibold" : "text-slate-900"
                                  }`}
                                />
                                {rowMismatch && (
                                  <div className="text-right text-[11px] font-mono text-amber-700">
                                    Calc: {rowExpected.toFixed(2)}
                                  </div>
                                )}
                              </td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => removeLineItem(item.id)}
                                  className="p-1 text-slate-400 hover:text-red-700 rounded"
                                  aria-label="Remove line item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Summary Totals Grid */}
                <div className="px-5 py-4 bg-slate-50/70 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-slate-600">
                        Subtotal (Net)
                      </label>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        Lines: {formatMoney(verification.computedMath.lineItemsSum, invoice.currency)}
                      </span>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      value={invoice.subtotal}
                      onChange={(e) =>
                        updateField("subtotal", parseFloat(e.target.value) || 0)
                      }
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums text-right bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-slate-600">
                        VAT / Tax Total
                      </label>
                      <ConfidenceLabel
                        level={invoice.fieldConfidence.taxTotal}
                        isEdited={editedFields.includes("taxTotal")}
                        isVerified={clerkVerifiedFields.has("taxTotal")}
                      />
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      value={invoice.taxTotal}
                      onChange={(e) =>
                        updateField("taxTotal", parseFloat(e.target.value) || 0)
                      }
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums text-right bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-900">
                        Total Payable
                      </label>
                      <ConfidenceLabel
                        level={invoice.fieldConfidence.totalAmount}
                        isEdited={editedFields.includes("totalAmount")}
                        isVerified={clerkVerifiedFields.has("totalAmount")}
                        onVerify={() => onToggleFieldVerified("totalAmount")}
                      />
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      value={invoice.totalAmount}
                      onChange={(e) =>
                        updateField("totalAmount", parseFloat(e.target.value) || 0)
                      }
                      className="w-full px-3 py-1.5 text-sm font-mono font-semibold tabular-nums text-right bg-white border border-slate-400 rounded-md text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* 5. Clerk Decision & Audit Trail Panel */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Clerk Sign-Off & Audit Trail
                  </h2>
                  <span className="text-xs text-slate-500">
                    Committed decisions update the live Payment Ledger
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Reviewing Clerk
                    </label>
                    <input
                      type="text"
                      value={clerkName}
                      onChange={(e) => setClerkName(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Verification Note{" "}
                      {verification.verdict !== "safe_to_approve" && (
                        <span className="text-amber-700 font-normal">
                          (Required for flagged/override approval)
                        </span>
                      )}
                    </label>
                    <input
                      type="text"
                      value={clerkNotes}
                      onChange={(e) => setClerkNotes(e.target.value)}
                      placeholder="e.g., Confirmed retrospective PO-45102 with Highways manager..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900"
                    />
                  </div>
                </div>

                {verification.verdict === "blocked" && (
                  <label className="flex items-start gap-2.5 text-xs text-red-800 bg-red-50/70 border border-red-200 rounded-md p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={overrideConfirmed}
                      onChange={(e) => setOverrideConfirmed(e.target.checked)}
                      className="mt-0.5 rounded border-red-300"
                    />
                    <span>
                      <strong>Supervisor escalation override:</strong> I confirm this blocker (duplicate or bank-detail mismatch) has been investigated offline and authorized for payment.
                    </span>
                  </label>
                )}

                {decisionMessage && (
                  <p className="text-xs text-red-700 font-medium">{decisionMessage}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecision("approved")}
                      disabled={verification.verdict === "blocked" && !overrideConfirmed}
                      className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        verification.verdict === "blocked" && !overrideConfirmed
                          ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                          : "bg-[#0F2A4A] text-white hover:bg-[#173A63]"
                      }`}
                    >
                      Approve for Payment
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision("on_hold")}
                      className="px-4 py-2 text-sm font-medium text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      Hold for Query
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecision("rejected")}
                      className="px-4 py-2 text-sm font-medium text-red-800 bg-white border border-red-300 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                    >
                      Reject Invoice
                    </button>
                  </div>

                  <div className="text-xs font-mono tabular-nums text-slate-600">
                    Payable:{" "}
                    <span className="text-sm font-semibold text-slate-900">
                      {formatMoney(invoice.totalAmount, invoice.currency)}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
