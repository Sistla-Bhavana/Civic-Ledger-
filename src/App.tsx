import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ClipboardCheck,
  FileSearch,
  HelpCircle,
  Menu,
  Upload,
  X,
} from "lucide-react";
import type {
  CouncilPolicy,
  ExtractedInvoice,
  LedgerEntry,
  LedgerStatus,
  TriageVerdict,
} from "./types/invoice";
import {
  APPROVED_SUPPLIERS,
  DEFAULT_POLICY,
  INITIAL_LEDGER,
  QUESTIONS_AND_ASSUMPTIONS,
  SAMPLE_INVOICES,
  VERIFICATION_LOG_ENTRIES,
} from "./data/councilData";
import { renderSampleInvoiceDataUrl } from "./lib/sampleInvoices";
import { VerificationWorkbench } from "./components/VerificationWorkbench";
import { PaymentLedger } from "./components/PaymentLedger";
import {
  QuestionsAssumptionsView,
  VerificationLogView,
} from "./components/ChallengeDocsView";

type ActiveTab = "verify" | "ledger" | "questions" | "log";

const LEDGER_STORAGE_KEY = "civicledger_payment_ledger_v1";
const POLICY_STORAGE_KEY = "civicledger_council_policy_v1";

function loadStoredLedger(): LedgerEntry[] {
  try {
    const raw = localStorage.getItem(LEDGER_STORAGE_KEY);
    if (!raw) return INITIAL_LEDGER;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_LEDGER;
  } catch {
    return INITIAL_LEDGER;
  }
}

function loadStoredPolicy(): CouncilPolicy {
  try {
    const raw = localStorage.getItem(POLICY_STORAGE_KEY);
    if (!raw) return DEFAULT_POLICY;
    return { ...DEFAULT_POLICY, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_POLICY;
  }
}

function normalizeExtractedPayload(raw: Record<string, unknown>): ExtractedInvoice {
  const rawLines = Array.isArray(raw.lineItems) ? raw.lineItems : [];
  const lineItems = rawLines.map((item: Record<string, unknown>, idx: number) => ({
    id: `line-${idx}-${Date.now()}`,
    description: String(item.description ?? ""),
    quantity: Number(item.quantity ?? 0),
    unitPrice: Number(item.unitPrice ?? 0),
    taxRate: Number(item.taxRate ?? 0),
    lineTotal: Number(item.lineTotal ?? 0),
    confidence: (item.confidence === "low" || item.confidence === "medium"
      ? item.confidence
      : "high") as "high" | "medium" | "low",
  }));

  const fc = (raw.fieldConfidence || {}) as Record<string, unknown>;
  const conf = (k: string): "high" | "medium" | "low" =>
    fc[k] === "low" || fc[k] === "medium" ? (fc[k] as "low" | "medium") : "high";

  const ev = (raw.rawEvidence || {}) as Record<string, unknown>;

  return {
    documentType: (["invoice", "credit_note", "statement", "quote", "unknown"].includes(
      String(raw.documentType)
    )
      ? String(raw.documentType)
      : "invoice") as ExtractedInvoice["documentType"],
    vendorName: String(raw.vendorName ?? ""),
    vendorAddress: String(raw.vendorAddress ?? ""),
    vendorTaxId: String(raw.vendorTaxId ?? ""),
    bankAccountLast4: String(raw.bankAccountLast4 ?? "").replace(/\D/g, "").slice(-4),
    bankSortCodeOrRouting: String(raw.bankSortCodeOrRouting ?? ""),
    invoiceNumber: String(raw.invoiceNumber ?? ""),
    purchaseOrderNumber: String(raw.purchaseOrderNumber ?? ""),
    invoiceDate: String(raw.invoiceDate ?? ""),
    rawInvoiceDate: String(raw.rawInvoiceDate ?? ""),
    dueDate: String(raw.dueDate ?? ""),
    rawDueDate: String(raw.rawDueDate ?? ""),
    paymentTerms: String(raw.paymentTerms ?? ""),
    currency: String(raw.currency || "GBP").toUpperCase().slice(0, 3),
    subtotal: Number(raw.subtotal ?? 0),
    taxTotal: Number(raw.taxTotal ?? 0),
    totalAmount: Number(raw.totalAmount ?? 0),
    lineItems,
    fieldConfidence: {
      vendorName: conf("vendorName"),
      invoiceNumber: conf("invoiceNumber"),
      purchaseOrderNumber: conf("purchaseOrderNumber"),
      invoiceDate: conf("invoiceDate"),
      dueDate: conf("dueDate"),
      subtotal: conf("subtotal"),
      taxTotal: conf("taxTotal"),
      totalAmount: conf("totalAmount"),
      bankDetails: conf("bankDetails"),
    },
    scanQuality: (["clean_digital", "good_scan", "degraded_scan", "poor_legibility"].includes(
      String(raw.scanQuality)
    )
      ? String(raw.scanQuality)
      : "good_scan") as ExtractedInvoice["scanQuality"],
    hasHandwrittenEdits: Boolean(raw.hasHandwrittenEdits),
    extractionNotes: Array.isArray(raw.extractionNotes)
      ? raw.extractionNotes.map((n) => String(n))
      : [],
    rawEvidence: {
      vendorSnippet: String(ev.vendorSnippet ?? ""),
      invoiceNumberSnippet: String(ev.invoiceNumberSnippet ?? ""),
      dateSnippet: String(ev.dateSnippet ?? ""),
      totalSnippet: String(ev.totalSnippet ?? ""),
    },
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("verify");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Persisted ledger & policy
  const [ledger, setLedger] = useState<LedgerEntry[]>(loadStoredLedger);
  const [policy, setPolicy] = useState<CouncilPolicy>(loadStoredPolicy);
  const [highlightedLedgerId, setHighlightedLedgerId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Active document extraction state
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [lastBase64Payload, setLastBase64Payload] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<ExtractedInvoice | null>(null);
  const [originalInvoice, setOriginalInvoice] = useState<ExtractedInvoice | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionError, setExtractionError] = useState<string | null>(null);
  const [clerkVerifiedFields, setClerkVerifiedFields] = useState<Set<string>>(new Set());

  const headerUploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(ledger));
    } catch {
      // Ignore storage quota errors
    }
  }, [ledger]);

  useEffect(() => {
    try {
      localStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(policy));
    } catch {
      // Ignore storage quota errors
    }
  }, [policy]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const runExtraction = async (
    base64DataUrl: string,
    docMimeType: string,
    docFileName: string
  ) => {
    setActiveTab("verify");
    setPreviewUrl(base64DataUrl);
    setMimeType(docMimeType);
    setFileName(docFileName);
    setLastBase64Payload(base64DataUrl);
    setInvoice(null);
    setOriginalInvoice(null);
    setElapsedMs(null);
    setExtractionError(null);
    setClerkVerifiedFields(new Set());
    setIsExtracting(true);

    try {
      const res = await fetch("/api/extract-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileData: base64DataUrl,
          mimeType: docMimeType,
          fileName: docFileName,
        }),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error || `Extraction request failed (HTTP ${res.status}).`);
      }

      const normalized = normalizeExtractedPayload(body.extracted || {});
      setInvoice(normalized);
      setOriginalInvoice(structuredClone(normalized));
      setElapsedMs(typeof body.meta?.elapsedMs === "number" ? body.meta.elapsedMs : null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to extract invoice fields. Please retry.";
      setExtractionError(msg);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleUploadFile = (file: File) => {
    const allowed = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
    if (!allowed.includes(file.type)) {
      setExtractionError("Unsupported file format. Please upload a PDF, PNG, JPEG, or WEBP file.");
      setPreviewUrl(null);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setExtractionError("File exceeds the 15 MB upload limit.");
      setPreviewUrl(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        void runExtraction(reader.result, file.type, file.name);
      }
    };
    reader.onerror = () => {
      setExtractionError("Failed to read file from disk.");
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSample = (sampleId: string) => {
    const spec = SAMPLE_INVOICES.find((s) => s.id === sampleId);
    const dataUrl = renderSampleInvoiceDataUrl(sampleId);
    if (!dataUrl) return;
    void runExtraction(dataUrl, "image/png", spec?.fileName || `${sampleId}.png`);
  };

  const handleRetryExtraction = () => {
    if (!lastBase64Payload || !mimeType) return;
    void runExtraction(lastBase64Payload, mimeType, fileName);
  };

  const handleResetDocument = () => {
    setPreviewUrl(null);
    setMimeType("");
    setFileName("");
    setLastBase64Payload(null);
    setInvoice(null);
    setOriginalInvoice(null);
    setElapsedMs(null);
    setExtractionError(null);
    setClerkVerifiedFields(new Set());
  };

  const handleToggleFieldVerified = (fieldKey: string) => {
    setClerkVerifiedFields((prev) => {
      const next = new Set(prev);
      if (next.has(fieldKey)) next.delete(fieldKey);
      else next.add(fieldKey);
      return next;
    });
  };

  const handleCommitDecision = (
    status: LedgerStatus,
    verdict: TriageVerdict,
    clerkName: string,
    clerkNotes: string,
    editedFields: string[]
  ) => {
    if (!invoice) return;

    const newEntry: LedgerEntry = {
      id: `LED-2026-${String(ledger.length + 830).padStart(4, "0")}`,
      vendorName: invoice.vendorName || "Unnamed Supplier",
      invoiceNumber: invoice.invoiceNumber || "NO-REF",
      purchaseOrderNumber: invoice.purchaseOrderNumber,
      invoiceDate: invoice.invoiceDate || new Date().toISOString().slice(0, 10),
      dueDate: invoice.dueDate,
      currency: invoice.currency || "GBP",
      subtotal: invoice.subtotal,
      taxTotal: invoice.taxTotal,
      totalAmount: invoice.totalAmount,
      bankAccountLast4: invoice.bankAccountLast4,
      status,
      verdictAtReview: verdict,
      reviewedBy: clerkName,
      reviewedAt: new Date().toISOString(),
      clerkNotes,
      editedFields,
      fileName,
      lineItemsCount: invoice.lineItems.length,
    };

    setLedger((prev) => [newEntry, ...prev]);
    setHighlightedLedgerId(newEntry.id);
    handleResetDocument();
    setActiveTab("ledger");

    const verb =
      status === "approved"
        ? "approved for payment"
        : status === "on_hold"
          ? "placed on hold"
          : "rejected";
    setToast(`Invoice ${newEntry.invoiceNumber} ${verb} and logged as ${newEntry.id}.`);
  };

  const handleInspectLedgerEntry = (ledgerId: string) => {
    setHighlightedLedgerId(ledgerId);
    setActiveTab("ledger");
  };

  const handleMarkPaid = (id: string) => {
    setLedger((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: "paid" } : item))
    );
    setToast(`Ledger entry ${id} marked as Paid.`);
  };

  const handleResetDemoLedger = () => {
    setLedger(INITIAL_LEDGER);
    setHighlightedLedgerId(null);
    setToast("Payment Ledger reset to seeded council history.");
  };

  const breadcrumbLabel: Record<ActiveTab, string> = {
    verify: "Verify Invoice",
    ledger: "Payment Ledger",
    questions: "Questions & Assumptions",
    log: "Verification Log",
  };

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof FileSearch;
    count?: number;
  }> = [
    { id: "verify", label: "Verify Invoice", icon: FileSearch },
    { id: "ledger", label: "Payment Ledger", icon: ClipboardCheck, count: ledger.length },
    { id: "questions", label: "Questions & Assumptions", icon: HelpCircle },
    { id: "log", label: "Verification Log", icon: BookOpen, count: VERIFICATION_LOG_ENTRIES.length },
  ];

  const approvedCount = ledger.filter((l) => l.status === "approved").length;
  const paidCount = ledger.filter((l) => l.status === "paid").length;
  const holdCount = ledger.filter((l) => l.status === "on_hold").length;

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* Hidden global file input for Top Bar CTA */}
      <input
        ref={headerUploadInputRef}
        type="file"
        accept=".pdf,image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleUploadFile(f);
          e.target.value = "";
        }}
      />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200">
        <div className="h-14 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab("verify")}
            className="text-lg font-bold tracking-tight text-[#0F2A4A] whitespace-nowrap shrink-0"
          >
            CivicLedger
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Workspace sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? "bg-slate-100 text-[#0F2A4A] font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === "number" && (
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quiet Footer Summary (No pills, no decorative dots) */}
        <div className="px-6 py-4 border-t border-slate-200 text-xs text-slate-500 space-y-1.5">
          <div className="font-medium text-slate-700">Council Ledger Summary</div>
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>Approved</span>
            <span className="text-slate-900">{approvedCount}</span>
          </div>
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>Paid</span>
            <span className="text-slate-900">{paidCount}</span>
          </div>
          <div className="flex items-center justify-between font-mono tabular-nums">
            <span>On Hold</span>
            <span className="text-slate-900">{holdCount}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-lg font-bold tracking-tight text-[#0F2A4A]">
                CivicLedger
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-md ${
                      active
                        ? "bg-slate-100 text-[#0F2A4A] font-semibold"
                        : "text-slate-600 hover:bg-slate-50 font-medium"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === "number" && (
                      <span className="text-xs font-mono text-slate-400">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar (SaaS Dashboard Top Bar Contract: Breadcrumb left, 1 primary CTA right) */}
        <header className="h-14 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 rounded"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 whitespace-nowrap">Accounts Payable</span>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {breadcrumbLabel[activeTab]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => headerUploadInputRef.current?.click()}
            className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F2A4A] hover:bg-[#173A63] rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Invoice</span>
          </button>
        </header>

        {/* Subtle Action Toast */}
        {toast && (
          <div className="px-4 sm:px-6 pt-4">
            <div className="max-w-6xl mx-auto px-4 py-2.5 bg-[#0F2A4A] text-white text-xs rounded-md flex items-center justify-between gap-4">
              <span>{toast}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-slate-300 hover:text-white underline whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Viewport */}
        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">
          {activeTab === "verify" && (
            <VerificationWorkbench
              policy={policy}
              suppliers={APPROVED_SUPPLIERS}
              ledger={ledger}
              samples={SAMPLE_INVOICES}
              previewUrl={previewUrl}
              mimeType={mimeType}
              fileName={fileName}
              invoice={invoice}
              originalInvoice={originalInvoice}
              elapsedMs={elapsedMs}
              isExtracting={isExtracting}
              extractionError={extractionError}
              clerkVerifiedFields={clerkVerifiedFields}
              onUploadFile={handleUploadFile}
              onLoadSample={handleLoadSample}
              onRetryExtraction={handleRetryExtraction}
              onResetDocument={handleResetDocument}
              onUpdateInvoice={setInvoice}
              onToggleFieldVerified={handleToggleFieldVerified}
              onCommitDecision={handleCommitDecision}
              onInspectLedgerEntry={handleInspectLedgerEntry}
            />
          )}

          {activeTab === "ledger" && (
            <PaymentLedger
              entries={ledger}
              highlightedId={highlightedLedgerId}
              onClearHighlight={() => setHighlightedLedgerId(null)}
              onMarkPaid={handleMarkPaid}
              onResetDemoLedger={handleResetDemoLedger}
            />
          )}

          {activeTab === "questions" && (
            <QuestionsAssumptionsView
              items={QUESTIONS_AND_ASSUMPTIONS}
              policy={policy}
              suppliers={APPROVED_SUPPLIERS}
              onUpdatePolicy={(patch) => setPolicy((p) => ({ ...p, ...patch }))}
            />
          )}

          {activeTab === "log" && (
            <VerificationLogView
              entries={VERIFICATION_LOG_ENTRIES}
              onRunSampleLive={handleLoadSample}
            />
          )}
        </main>
      </div>
    </div>
  );
}
