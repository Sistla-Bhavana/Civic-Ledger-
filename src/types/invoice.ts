export type ConfidenceLevel = "high" | "medium" | "low";

export type DocumentType =
  | "invoice"
  | "credit_note"
  | "statement"
  | "quote"
  | "unknown";

export type ScanQuality =
  | "clean_digital"
  | "good_scan"
  | "degraded_scan"
  | "poor_legibility";

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  lineTotal: number;
  confidence: ConfidenceLevel;
}

export interface FieldConfidenceMap {
  vendorName: ConfidenceLevel;
  invoiceNumber: ConfidenceLevel;
  purchaseOrderNumber: ConfidenceLevel;
  invoiceDate: ConfidenceLevel;
  dueDate: ConfidenceLevel;
  subtotal: ConfidenceLevel;
  taxTotal: ConfidenceLevel;
  totalAmount: ConfidenceLevel;
  bankDetails: ConfidenceLevel;
}

export interface RawEvidenceSnippets {
  vendorSnippet: string;
  invoiceNumberSnippet: string;
  dateSnippet: string;
  totalSnippet: string;
}

export interface ExtractedInvoice {
  documentType: DocumentType;
  vendorName: string;
  vendorAddress: string;
  vendorTaxId: string;
  bankAccountLast4: string;
  bankSortCodeOrRouting: string;
  invoiceNumber: string;
  purchaseOrderNumber: string;
  invoiceDate: string; // YYYY-MM-DD
  rawInvoiceDate: string;
  dueDate: string; // YYYY-MM-DD
  rawDueDate: string;
  paymentTerms: string;
  currency: string;
  subtotal: number;
  taxTotal: number;
  totalAmount: number;
  lineItems: InvoiceLineItem[];
  fieldConfidence: FieldConfidenceMap;
  scanQuality: ScanQuality;
  hasHandwrittenEdits: boolean;
  extractionNotes: string[];
  rawEvidence: RawEvidenceSnippets;
}

export type CheckStatus = "pass" | "review" | "block";

export type TriageVerdict = "safe_to_approve" | "needs_review" | "blocked";

export interface VerificationCheck {
  id: string;
  category:
    | "Duplicate Control"
    | "Arithmetic"
    | "Completeness"
    | "Date Logic"
    | "Supplier & Fraud"
    | "Extraction Quality";
  title: string;
  status: CheckStatus;
  detail: string;
  matchedLedgerId?: string;
  affectedFields?: string[];
}

export interface ComputedMath {
  lineItemsSum: number;
  expectedTotalFromSubtotalAndTax: number;
  subtotalDiff: number;
  totalDiff: number;
  lineDiscrepancies: Array<{
    lineId: string;
    index: number;
    expected: number;
    printed: number;
    diff: number;
  }>;
}

export interface ApprovedSupplier {
  id: string;
  name: string;
  aliases: string[];
  vatNumber: string;
  bankAccountLast4: string;
  sortCode: string;
  department: string;
}

export interface DuplicateMatch {
  type: "exact" | "fuzzy_amount_date" | "invoice_number_collision";
  entry: LedgerEntry;
  reason: string;
}

export interface VerificationResult {
  verdict: TriageVerdict;
  summary: string;
  checks: VerificationCheck[];
  blockCount: number;
  reviewCount: number;
  passCount: number;
  computedMath: ComputedMath;
  matchedSupplier: ApprovedSupplier | null;
  duplicateMatch: DuplicateMatch | null;
}

export type LedgerStatus = "paid" | "approved" | "on_hold" | "rejected";

export interface LedgerEntry {
  id: string;
  vendorName: string;
  invoiceNumber: string;
  purchaseOrderNumber: string;
  invoiceDate: string;
  dueDate: string;
  currency: string;
  subtotal: number;
  taxTotal: number;
  totalAmount: number;
  bankAccountLast4: string;
  status: LedgerStatus;
  verdictAtReview: TriageVerdict;
  reviewedBy: string;
  reviewedAt: string;
  clerkNotes: string;
  editedFields: string[];
  fileName: string;
  lineItemsCount: number;
}

export interface CouncilPolicy {
  poRequiredThreshold: number;
  dualSignoffThreshold: number;
  staleInvoiceDays: number;
  duplicateDateWindowDays: number;
  mathTolerance: number;
  defaultCurrency: string;
}

export interface SampleInvoiceSpec {
  id: string;
  title: string;
  fileName: string;
  category: string;
  difficulty: "Clean" | "Duplicate Risk" | "Messy Scan" | "Fraud / Policy";
  expectedVerdict: TriageVerdict;
  description: string;
  whatItTests: string;
}

export interface QuestionAssumptionItem {
  id: string;
  topic: string;
  question: string;
  whyItMatters: string;
  assumption: string;
  impactInTool: string;
}

export interface VerificationLogItem {
  id: string;
  sampleId: string;
  invoiceLabel: string;
  documentCondition: string;
  groundTruthSummary: string;
  aiExtractionResult: string;
  whatWentWrongOrEdgeCase: string;
  howCheckedAndMitigated: string;
  finalVerdict: TriageVerdict;
}
