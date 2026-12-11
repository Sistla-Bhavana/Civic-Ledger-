import type {
  ApprovedSupplier,
  CouncilPolicy,
  LedgerEntry,
  QuestionAssumptionItem,
  SampleInvoiceSpec,
  VerificationLogItem,
} from "../types/invoice";

export const DEFAULT_POLICY: CouncilPolicy = {
  poRequiredThreshold: 500,
  dualSignoffThreshold: 5000,
  staleInvoiceDays: 180,
  duplicateDateWindowDays: 14,
  mathTolerance: 0.02,
  defaultCurrency: "GBP",
};

export const APPROVED_SUPPLIERS: ApprovedSupplier[] = [
  {
    id: "SUP-101",
    name: "Thames Valley Roadworks Ltd",
    aliases: ["Thames Valley Roadworks", "TV Roadworks Ltd"],
    vatNumber: "GB 842 1904 22",
    bankAccountLast4: "6190",
    sortCode: "20-45-18",
    department: "Highways & Transport",
  },
  {
    id: "SUP-102",
    name: "GreenSpace Arboriculture Ltd",
    aliases: ["GreenSpace Arboriculture", "GreenSpace Tree Care"],
    vatNumber: "GB 719 5521 84",
    bankAccountLast4: "8842",
    sortCode: "40-11-04",
    department: "Parks & Open Spaces",
  },
  {
    id: "SUP-103",
    name: "CivicClean Facilities Services",
    aliases: ["CivicClean Facilities", "CivicClean Ltd"],
    vatNumber: "GB 604 3319 07",
    bankAccountLast4: "3055",
    sortCode: "60-02-41",
    department: "Corporate Property",
  },
  {
    id: "SUP-104",
    name: "Metro Office Supplies Ltd",
    aliases: ["Metro Office Supplies", "Metro Stationery"],
    vatNumber: "GB 910 4428 15",
    bankAccountLast4: "1209",
    sortCode: "30-98-12",
    department: "Central Procurement",
  },
  {
    id: "SUP-105",
    name: "Northgate IT Systems PLC",
    aliases: ["Northgate IT Systems", "Northgate Digital"],
    vatNumber: "GB 551 8872 60",
    bankAccountLast4: "4410",
    sortCode: "20-00-00",
    department: "Digital & ICT",
  },
  {
    id: "SUP-106",
    name: "Westbrook Street Lighting Co",
    aliases: ["Westbrook Street Lighting", "Westbrook Electrical"],
    vatNumber: "GB 488 9012 31",
    bankAccountLast4: "7723",
    sortCode: "40-32-19",
    department: "Highways & Transport",
  },
  {
    id: "SUP-107",
    name: "Alder Community Care Trust",
    aliases: ["Alder Community Care", "Alder Care Trust"],
    vatNumber: "GB 330 7124 98",
    bankAccountLast4: "5518",
    sortCode: "08-92-99",
    department: "Adult Social Care",
  },
];

export const INITIAL_LEDGER: LedgerEntry[] = [
  {
    id: "LED-2026-0811",
    vendorName: "Thames Valley Roadworks Ltd",
    invoiceNumber: "INV-2026-4412",
    purchaseOrderNumber: "PO-43108",
    invoiceDate: "2026-11-12",
    dueDate: "2026-12-12",
    currency: "GBP",
    subtotal: 2900.0,
    taxTotal: 580.0,
    totalAmount: 3480.0,
    bankAccountLast4: "6190",
    status: "paid",
    verdictAtReview: "safe_to_approve",
    reviewedBy: "A. Patel (AP Clerk)",
    reviewedAt: "2026-11-15T10:22:00Z",
    clerkNotes: "Verified against Highway Maintenance work order #882.",
    editedFields: [],
    fileName: "thames_valley_INV-2026-4412.pdf",
    lineItemsCount: 3,
  },
  {
    id: "LED-2026-0814",
    vendorName: "CivicClean Facilities Services",
    invoiceNumber: "CC-8821",
    purchaseOrderNumber: "PO-44219",
    invoiceDate: "2026-11-26",
    dueDate: "2026-12-26",
    currency: "GBP",
    subtotal: 1600.0,
    taxTotal: 320.0,
    totalAmount: 1920.0,
    bankAccountLast4: "3055",
    status: "paid",
    verdictAtReview: "safe_to_approve",
    reviewedBy: "M. O'Connor (AP Clerk)",
    reviewedAt: "2026-11-28T14:05:00Z",
    clerkNotes: "Monthly Civic Centre janitorial contract — November.",
    editedFields: [],
    fileName: "civicclean_CC-8821.pdf",
    lineItemsCount: 2,
  },
  {
    id: "LED-2026-0819",
    vendorName: "Westbrook Street Lighting Co",
    invoiceNumber: "WSL-00948",
    purchaseOrderNumber: "PO-44502",
    invoiceDate: "2026-11-29",
    dueDate: "2026-12-29",
    currency: "GBP",
    subtotal: 2140.0,
    taxTotal: 428.0,
    totalAmount: 2568.0,
    bankAccountLast4: "7723",
    status: "approved",
    verdictAtReview: "safe_to_approve",
    reviewedBy: "A. Patel (AP Clerk)",
    reviewedAt: "2026-12-01T09:40:00Z",
    clerkNotes: "LED bollard replacements along High Street.",
    editedFields: [],
    fileName: "westbrook_WSL-00948.pdf",
    lineItemsCount: 2,
  },
  {
    id: "LED-2026-0822",
    vendorName: "Metro Office Supplies Ltd",
    invoiceNumber: "MOS-7602",
    purchaseOrderNumber: "PO-44610",
    invoiceDate: "2026-12-01",
    dueDate: "2026-12-31",
    currency: "GBP",
    subtotal: 312.5,
    taxTotal: 62.5,
    totalAmount: 375.0,
    bankAccountLast4: "1209",
    status: "approved",
    verdictAtReview: "safe_to_approve",
    reviewedBy: "J. Mensah (AP Clerk)",
    reviewedAt: "2026-12-02T11:15:00Z",
    clerkNotes: "Archive boxes and recycled copier paper.",
    editedFields: [],
    fileName: "metro_office_MOS-7602.pdf",
    lineItemsCount: 3,
  },
  {
    id: "LED-2026-0825",
    vendorName: "Northgate IT Systems PLC",
    invoiceNumber: "NG-2026-8840",
    purchaseOrderNumber: "PO-44790",
    invoiceDate: "2026-12-03",
    dueDate: "2027-01-02",
    currency: "GBP",
    subtotal: 3750.0,
    taxTotal: 750.0,
    totalAmount: 4500.0,
    bankAccountLast4: "4410",
    status: "approved",
    verdictAtReview: "safe_to_approve",
    reviewedBy: "S. Hughes (Senior AP)",
    reviewedAt: "2026-12-04T16:12:00Z",
    clerkNotes: "Q4 Council Tax portal support retainer.",
    editedFields: [],
    fileName: "northgate_NG-2026-8840.pdf",
    lineItemsCount: 1,
  },
  {
    id: "LED-2026-0828",
    vendorName: "Alder Community Care Trust",
    invoiceNumber: "ACCT-1192",
    purchaseOrderNumber: "",
    invoiceDate: "2026-12-04",
    dueDate: "2027-01-03",
    currency: "GBP",
    subtotal: 420.0,
    taxTotal: 0.0,
    totalAmount: 420.0,
    bankAccountLast4: "5518",
    status: "approved",
    verdictAtReview: "safe_to_approve",
    reviewedBy: "M. O'Connor (AP Clerk)",
    reviewedAt: "2026-12-05T10:02:00Z",
    clerkNotes: "VAT-exempt community transport voucher settlement (under £500 PO threshold).",
    editedFields: [],
    fileName: "alder_ACCT-1192.pdf",
    lineItemsCount: 2,
  },
];

export const SAMPLE_INVOICES: SampleInvoiceSpec[] = [
  {
    id: "clean-municipal-pdf",
    title: "GreenSpace Arboriculture — Clean Digital Invoice",
    fileName: "greenspace_GA-2026-1094.png",
    category: "Parks & Open Spaces",
    difficulty: "Clean",
    expectedVerdict: "safe_to_approve",
    description:
      "Crisp machine-generated invoice from a registered council supplier with valid PO, matching bank details, and exact 20% VAT math.",
    whatItTests:
      "Baseline straight-through verification: confirms Safe to Approve when all deterministic rules and legibility checks pass.",
  },
  {
    id: "exact-duplicate-paid",
    title: "Thames Valley Roadworks — Exact Duplicate Resubmission",
    fileName: "thames_valley_INV-2026-4412_resubmitted.png",
    category: "Highways & Transport",
    difficulty: "Duplicate Risk",
    expectedVerdict: "blocked",
    description:
      "Supplier re-emailed invoice INV-2026-4412 (£3,480.00) which was already settled on 15 Nov 2026 (LED-2026-0811).",
    whatItTests:
      "Hard duplicate prevention: blocks double payment immediately and links directly to the previously paid ledger entry.",
  },
  {
    id: "messy-scan-math-error",
    title: "Metro Office Supplies — Skewed Coffee-Stained Scan + £60 Math Error",
    fileName: "metro_office_MOS-7741_scan.png",
    category: "Central Procurement",
    difficulty: "Messy Scan",
    expectedVerdict: "needs_review",
    description:
      "Rotated 2.4° flatbed scan with a coffee ring near the line totals. Line items sum to £645.00 net, but supplier printed £695.00 net (£60 overcharge).",
    whatItTests:
      "Ensures AI does not silently 'fix' supplier math and deterministic arithmetic check catches the exact £60.00 / £72.00 discrepancy.",
  },
  {
    id: "fuzzy-near-duplicate",
    title: "CivicClean Facilities — OCR/Typo Near-Duplicate (CC-882I vs CC-8821)",
    fileName: "civicclean_CC-882I_reissue.png",
    category: "Corporate Property",
    difficulty: "Duplicate Risk",
    expectedVerdict: "blocked",
    description:
      "Slightly degraded scan where invoice number reads CC-882I (letter I) instead of already-paid CC-8821, for the identical £1,920.00 within 2 days.",
    whatItTests:
      "Fuzzy duplicate engine: catches near-duplicates (same vendor + same total + 14-day window / homoglyph invoice ID) that naive exact-string matching misses.",
  },
  {
    id: "faded-handwritten-ambiguous",
    title: "Midlands Drainage — Faded Scan, Pen Override, No PO & Ambiguous Date",
    fileName: "midlands_drainage_MDG-319_faded.png",
    category: "Emergency Works",
    difficulty: "Messy Scan",
    expectedVerdict: "needs_review",
    description:
      "Faint photocopy from an unregistered emergency contractor, no PO number, ambiguous numeric date 04/05/2026, and handwritten red-ink alteration to the total.",
    whatItTests:
      "Compound risk detection: flags handwritten edits, missing PO above £500, unregistered supplier, and ambiguous DD/MM vs MM/DD date simultaneously.",
  },
  {
    id: "bank-mismatch-high-value",
    title: "Northgate IT Systems — Bank Detail Mismatch & Dual Sign-Off (£7,800)",
    fileName: "northgate_NG-2026-9015_urgent.png",
    category: "Digital & ICT",
    difficulty: "Fraud / Policy",
    expectedVerdict: "blocked",
    description:
      "Clean £7,800.00 invoice from an existing supplier, but remittance shows bank ending 9914 instead of verified master-file account 4410.",
    whatItTests:
      "Payment fraud (BEC) & Standing Order threshold: hard-blocks altered bank details and flags >£5,000 supervisor dual-signoff requirement.",
  },
  {
    id: "supplier-statement-not-invoice",
    title: "Westbrook Street Lighting — Account Statement (Not a Payable Invoice)",
    fileName: "westbrook_STMT-2026-12_statement.png",
    category: "Highways & Transport",
    difficulty: "Duplicate Risk",
    expectedVerdict: "blocked",
    description:
      "Monthly Account Statement summarizing £4,820.00 across 3 previously billed invoices (including already-approved WSL-00948).",
    whatItTests:
      "Document-type classification guardrail: blocks statements, quotes, and credit notes so clerks never accidentally pay a statement total on top of individual invoices.",
  },
];

export const QUESTIONS_AND_ASSUMPTIONS: QuestionAssumptionItem[] = [
  {
    id: "QA-01",
    topic: "Payment System & ERP Integration",
    question:
      "Which finance/ERP system does the council use (e.g., Civica Financials, Agresso/Unit4, SAP, Oracle Fusion), and what exact import schema or API does it expect?",
    whyItMatters:
      "Determines required cost-centre codes, nominal/GL account mappings, supplier ID formats, and whether invoices can be pushed via API or batch CSV.",
    assumption:
      "The council can ingest a standardized CSV payment batch or structured JSON payload exported from this workbench as an immediate phase-1 workflow.",
    impactInTool:
      "Payment Ledger includes one-click CSV batch export (with supplier ID, PO, net/VAT/gross, status, and audit notes) plus per-invoice JSON export.",
  },
  {
    id: "QA-02",
    topic: "Duplicate Detection Scope & Historical Data",
    question:
      "How far back should duplicate checks look, and can we sync previously paid invoice headers (vendor, invoice #, date, gross total) from the ERP?",
    whyItMatters:
      "Last month's double payment likely involved either an exact resubmission or a slightly altered reference number (e.g. '-A' suffix or 'I' vs '1').",
    assumption:
      "Duplicate control must check both exact normalized (Vendor + Invoice #) across all history AND fuzzy near-duplicates (same Vendor + identical Total within ±14 days, plus O/0 and I/1 homoglyph normalization).",
    impactInTool:
      "Deterministic duplicate engine runs exact, homoglyph-normalized, and amount+date window matching against the live Payment Ledger before approval.",
  },
  {
    id: "QA-03",
    topic: "Purchase Order (PO) & Approval Thresholds",
    question:
      "Does the council enforce a strict 'No PO, No Pay' policy, what exemptions exist (utilities, social care, low-value), and what are the financial sign-off tiers?",
    whyItMatters:
      "Flagging every £40 petty invoice for a missing PO causes alert fatigue; failing to escalate £10,000 invoices breaches council Standing Orders.",
    assumption:
      "Assumed £500 minimum threshold for mandatory PO numbers, and £5,000 threshold requiring second-approver / Senior AP sign-off.",
    impactInTool:
      "Invoices >= £500 without a PO and invoices >= £5,000 automatically downgrade from Safe to Approve to Needs Human Review (thresholds are visible and transparent).",
  },
  {
    id: "QA-04",
    topic: "Supplier Master File & Bank Fraud Controls",
    question:
      "Can we cross-check extracted remittance bank details against the council's verified Supplier Master File to prevent invoice redirection (BEC) fraud?",
    whyItMatters:
      "UK local authorities are prime targets for supplier bank-change fraud. Re-typing invoices manually often lets subtle account-number swaps slip past.",
    assumption:
      "An approved supplier register with verified bank account last-4 digits is available (seeded with 7 realistic municipal suppliers for this prototype).",
    impactInTool:
      "Extracts only the last 4 bank digits (data minimization) and hard-blocks any invoice whose bank digits disagree with the Supplier Master File.",
  },
  {
    id: "QA-05",
    topic: "Tax / VAT & Multi-Currency Rules",
    question:
      "Are all supplier invoices in GBP with UK VAT (0%, 5%, 20% or exempt), or do you handle reverse-charge CIS construction invoices and foreign currency bills?",
    whyItMatters:
      "Mixed VAT rates on line items, VAT-exempt care trusts, and CIS deductions affect how net + tax reconciles to gross total.",
    assumption:
      "Primary currency is GBP (with ISO code extracted for EUR/USD if present), and arithmetic reconciliation allows a ±£0.02 rounding tolerance across line items and tax totals.",
    impactInTool:
      "Line-level and summary-level math checks run deterministically in code (never trusting the LLM's arithmetic) with £0.02 rounding tolerance.",
  },
  {
    id: "QA-06",
    topic: "Data Residency, Retention & UK GDPR",
    question:
      "Do council information governance policies restrict sending supplier invoices (which may include sole-trader personal names/addresses) to third-party cloud LLM APIs?",
    whyItMatters:
      "Public-sector DPIA approval requires knowing where documents are processed, zero-data-retention guarantees, and audit log retention (typically 6 years + current financial year under HMRC rules).",
    assumption:
      "Prototype processes documents transiently through a server-side Gemini API proxy (zero browser key exposure, no document persistence on the backend) and stores ledger metadata locally for demo purposes. Production deployment would require a council-approved enterprise DPA / zero-retention Vertex AI UK/EU endpoint and SSO/RBAC.",
    impactInTool:
      "Server route never writes uploaded files to disk and avoids storing full bank account numbers—only last-4 verification digits.",
  },
  {
    id: "QA-07",
    topic: "Document Volume, Batch PDFs & Non-Invoices",
    question:
      "Do suppliers send multi-invoice bundled PDFs, statements, quotes, or credit notes to the same accounts inbox?",
    whyItMatters:
      "Paying a supplier statement or quote causes double payments; paying a credit note pays the supplier instead of deducting credit.",
    assumption:
      "Single-invoice PDFs or scans per upload in v1, with explicit document-type classification so quotes, statements, and credit notes are intercepted before payment.",
    impactInTool:
      "Classifier distinguishes invoice, credit_note, statement, and quote; any non-invoice is blocked from standard payment approval.",
  },
];

export const VERIFICATION_LOG_ENTRIES: VerificationLogItem[] = [
  {
    id: "LOG-01",
    sampleId: "clean-municipal-pdf",
    invoiceLabel: "GreenSpace Arboriculture Ltd — GA-2026-1094 (£1,260.00)",
    documentCondition: "Clean digital layout, crisp typography, 3 line items, 20% VAT.",
    groundTruthSummary:
      "Vendor: GreenSpace Arboriculture Ltd | Inv: GA-2026-1094 | PO: PO-44912 | Date: 2026-12-02 | Net: £1,050.00 | VAT: £210.00 | Total: £1,260.00 | Bank: ****8842.",
    aiExtractionResult:
      "All header fields, 3 line items, bank last-4 (8842), and verbatim evidence snippets extracted with 100% accuracy and 'high' confidence.",
    whatWentWrongOrEdgeCase:
      "No extraction errors. Verified that a clean, valid invoice is NOT over-flagged so clerks don't suffer alert fatigue.",
    howCheckedAndMitigated:
      "Cross-checked extracted JSON against ground truth spec; confirmed deterministic math (£0.00 diff), supplier master match, and zero duplicate hits produced 'Safe to Approve'.",
    finalVerdict: "safe_to_approve",
  },
  {
    id: "LOG-02",
    sampleId: "exact-duplicate-paid",
    invoiceLabel: "Thames Valley Roadworks Ltd — INV-2026-4412 (£3,480.00)",
    documentCondition: "Clean resubmitted invoice previously settled on 15 Nov 2026.",
    groundTruthSummary:
      "Exact match on Vendor + Invoice Number INV-2026-4412 against paid ledger entry LED-2026-0811 (£3,480.00).",
    aiExtractionResult:
      "Extracted vendor, invoice number, PO, dates, and £3,480.00 accurately. AI alone cannot know if an invoice was already paid.",
    whatWentWrongOrEdgeCase:
      "Relying on LLM confidence alone would wrongly mark this clean PDF as 'safe'. Duplicate risk is a cross-document state problem.",
    howCheckedAndMitigated:
      "Deterministic ledger lookup normalizes invoice IDs (stripping spaces/punctuation/case) and blocked payment immediately with a direct link to LED-2026-0811.",
    finalVerdict: "blocked",
  },
  {
    id: "LOG-03",
    sampleId: "messy-scan-math-error",
    invoiceLabel: "Metro Office Supplies Ltd — MOS-7741 (£834.00 printed vs £774.00 true)",
    documentCondition: "2.4° skewed scan with coffee ring stain overlapping column 3 and subtle JPEG noise.",
    groundTruthSummary:
      "Lines: 15×£18.00=£270.00, 10×£22.50=£225.00, 6×£25.00=£150.00 (True Net £645.00, True VAT £129.00, True Total £774.00). Supplier mistakenly printed Net £695.00, VAT £139.00, Total £834.00.",
    aiExtractionResult:
      "Prompt instructs model NEVER to auto-correct supplier arithmetic. Extracted exact printed values (£695 / £139 / £834) and flagged degraded scan quality.",
    whatWentWrongOrEdgeCase:
      "Early prompt iterations caused the LLM to 'helpfully' recompute subtotal as £645.00, hiding the supplier's £60.00 billing mistake! Also coffee stain occasionally lowered confidence on line 2.",
    howCheckedAndMitigated:
      "Tightened system instruction to forbid silent math correction and built a deterministic TypeScript math verifier that surfaces the exact £50.00 net / £60.00 gross variance to the clerk.",
    finalVerdict: "needs_review",
  },
  {
    id: "LOG-04",
    sampleId: "fuzzy-near-duplicate",
    invoiceLabel: "CivicClean Facilities Services — CC-882I (£1,920.00)",
    documentCondition: "Slightly skewed noisy scan; invoice reference ends in capital 'I' instead of digit '1' (paid entry is CC-8821, 2 days earlier).",
    groundTruthSummary:
      "Vendor: CivicClean Facilities Services | Printed Ref: CC-882I | Date: 2026-11-28 | Total: £1,920.00 (identical amount to paid CC-8821 dated 2026-11-26).",
    aiExtractionResult:
      "Extracted 'CC-882I' verbatim (and flagged medium confidence on invoiceNumber due to scan speckle).",
    whatWentWrongOrEdgeCase:
      "A naive exact-match SQL/string check (`CC-882I === CC-8821`) completely missed this duplicate!",
    howCheckedAndMitigated:
      "Added two-layer duplicate matching: (1) OCR homoglyph skeleton normalization (`I/l/1 -> 1`, `O/0 -> 0`) and (2) same-vendor + identical-total within ±14 days window. Both caught CC-882I and blocked payment.",
    finalVerdict: "blocked",
  },
  {
    id: "LOG-05",
    sampleId: "faded-handwritten-ambiguous",
    invoiceLabel: "Midlands Drainage & Gully Co. — MDG-319 (£960.00 handwritten override)",
    documentCondition: "Low-contrast faded scan, red pen crossing out £840.00 and writing £960.00, no PO number, numeric date '04/05/2026'.",
    groundTruthSummary:
      "Unregistered vendor | Inv: MDG-319 | PO: missing | Raw Date: 04/05/2026 (ambiguous May 4 vs Apr 5) | Printed Net £700 + VAT £140 = £840, handwritten '£960.00 callout extra'.",
    aiExtractionResult:
      "Flagged `hasHandwrittenEdits: true`, `scanQuality: poor_legibility`, low confidence on totalAmount & invoiceDate, and captured verbatim raw date '04/05/2026'.",
    whatWentWrongOrEdgeCase:
      "Model sometimes extracts the crossed-out printed total (£840) and sometimes the handwritten total (£960) — both are risky without clerk inspection, and US/UK date ordering is inherently ambiguous.",
    howCheckedAndMitigated:
      "Added deterministic checks for `hasHandwrittenEdits`, numeric DD/MM vs MM/DD ambiguity (both parts <= 12), missing PO above £500, and unregistered supplier status. Also added a High-Contrast Scan Filter in the document viewer.",
    finalVerdict: "needs_review",
  },
  {
    id: "LOG-06",
    sampleId: "bank-mismatch-high-value",
    invoiceLabel: "Northgate IT Systems PLC — NG-2026-9015 (£7,800.00)",
    documentCondition: "Clean digital PDF, valid PO, exact arithmetic, but altered bank account digits (****9914 vs master file ****4410) and value > £5,000.",
    groundTruthSummary:
      "Vendor: Northgate IT Systems PLC | Inv: NG-2026-9015 | PO: PO-45210 | Total: £7,800.00 | Printed Bank Last-4: 9914 (Master file: 4410).",
    aiExtractionResult:
      "Accurately extracted all financial fields and isolated bankAccountLast4 = '9914' from the remittance footer.",
    whatWentWrongOrEdgeCase:
      "Visually looks like a spotless invoice—clerks manually retyping amounts rarely re-verify bank numbers on familiar vendors.",
    howCheckedAndMitigated:
      "Supplier Master File check compares extracted last-4 digits against stored verified digits and hard-blocks with a Bank Detail Mismatch alert, alongside the £5,000 dual-signoff warning.",
    finalVerdict: "blocked",
  },
  {
    id: "LOG-07",
    sampleId: "supplier-statement-not-invoice",
    invoiceLabel: "Westbrook Street Lighting Co — STMT-2026-12 (£4,820.00 Statement)",
    documentCondition: "Clean monthly ACCOUNT STATEMENT listing 3 open/recent invoices including already-approved WSL-00948.",
    groundTruthSummary:
      "Document Type: statement (NOT payable invoice) | Vendor: Westbrook Street Lighting Co | Balance Summary: £4,820.00.",
    aiExtractionResult:
      "Classified documentType = 'statement' based on heading and line-item wording ('Statement of Account — Not a Tax Invoice').",
    whatWentWrongOrEdgeCase:
      "Clerks working quickly through an inbox frequently mistake summary statements for payable invoices, causing mass duplicate payments across multiple invoices at once.",
    howCheckedAndMitigated:
      "Added explicit documentType schema enum and a hard-block rule in evaluateInvoice() rejecting any document whose type is not 'invoice'.",
    finalVerdict: "blocked",
  },
];
