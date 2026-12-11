# Questions & Assumptions — City Council Accounts Payable

Before deploying an AI invoice verification tool into a real municipal finance team, there are operational, financial-control, and governance questions that cannot be guessed safely. Below are the exact discovery questions we would ask the City Council, why each matters, and what we assumed to build this working prototype.

---

## 1. Payment System & ERP Integration
- **Question for the Council**: Which finance/ERP platform do you run (e.g., Civica Financials, Unit4/Agresso, SAP, Oracle Fusion), and what exact fields (cost centre, GL/nominal code, supplier ID, VAT tax code) are required to import approved invoices?
- **Why it matters**: Eliminating manual retyping only works end-to-end if exported records match the payment system's import schema or API contract.
- **Assumption**: A standardized CSV payment batch export (from the Payment Ledger) plus per-invoice structured JSON is an immediate phase-1 bridge while ERP API credentials are provisioned.

## 2. Historical Duplicate Detection Scope
- **Question for the Council**: How many years of paid invoice history should we check for duplicates, and can we sync paid invoice headers (vendor, invoice #, date, gross total) nightly from the ERP? Also, how did last month's duplicate payment slip through (exact resubmission, altered suffix like `-A`, or OCR/typo confusion)?
- **Why it matters**: An LLM reading a single PDF has no memory of previously paid invoices. Preventing double payments requires cross-referencing historical ledger state with both exact and fuzzy matching.
- **Assumption**: Duplicate detection runs deterministically against all non-rejected ledger records using three layers:
  1. Exact match on normalized `vendor + invoiceNumber` (hard **Block**).
  2. Homoglyph skeleton match (`I/l/1` and `O/0` equivalence, e.g., `CC-882I` vs `CC-8821`) on the same vendor (hard **Block**).
  3. Fuzzy match on same `vendor + identical totalAmount` within a **±14-day** window (hard **Block**).

## 3. Purchase Order ("No PO, No Pay") & Sign-Off Thresholds
- **Question for the Council**: Do you enforce a strict "No PO, No Pay" policy? Which spend categories are exempt (utilities, adult social care, emergency works, low-value invoices), and what are your Standing Order approval tiers?
- **Why it matters**: Flagging every exempt £50 invoice causes alert fatigue; letting a £15,000 invoice pass single-clerk approval violates municipal financial regulations.
- **Assumption**:
  - Mandatory Purchase Order threshold: **£500.00** (invoices `>= £500` without a PO are flagged `Needs Human Review`).
  - Dual / Senior AP sign-off threshold: **£5,000.00** (invoices `>= £5,000` are flagged `Needs Human Review`).
  - Both thresholds are live-editable inside the app's **Questions & Assumptions** view so the council can tune them without code changes.

## 4. Supplier Master File & Bank Redirection Fraud (BEC)
- **Question for the Council**: Can we cross-check remittance bank details on incoming invoices against your verified Supplier Master File? What is your call-back procedure when a supplier claims to have changed bank accounts?
- **Why it matters**: Local authorities are frequent targets for supplier bank-change fraud. Clerks manually keying totals rarely double-check sort codes and account numbers on familiar suppliers.
- **Assumption**: An approved supplier master register with verified **last-4 bank account digits** is available (seeded with 7 realistic municipal suppliers). CivicLedger extracts only the last 4 digits (minimizing sensitive bank data exposure) and **hard-blocks** any mismatch against the master file.

## 5. Tax / VAT & Arithmetic Rounding Rules
- **Question for the Council**: Are all invoices in GBP under UK VAT rules (0%, 5%, 20%, exempt), or do you also process Construction Industry Scheme (CIS) reverse-charge invoices and foreign currency bills?
- **Why it matters**: Line-level VAT rounding can legitimately differ by 1–2 pence from summary totals, whereas supplier overcharges or misprinted VAT must be stopped.
- **Assumption**: Default currency is GBP (supporting EUR/USD when printed), and deterministic arithmetic checks allow a **±£0.02** rounding tolerance across line-item totals (`qty × unitPrice`), subtotal sums, and `subtotal + tax == total`.

## 6. Information Governance, UK GDPR & Audit Retention
- **Question for the Council**: What are your DPIA requirements for processing supplier invoices (which may contain sole-trader personal names/addresses) via cloud AI? Do you require UK/EU data residency, zero-data-retention guarantees, and 6+1 year statutory audit logging?
- **Why it matters**: Public-sector procurement cannot send personal/financial records to consumer-tier endpoints that retain prompts for training.
- **Assumption**: The prototype proxies documents transiently through a server-side API route (never exposing API keys to the browser and never writing uploaded documents to server disk). Production deployment would use an enterprise zero-retention Vertex AI UK/EU endpoint, Entra ID SSO, and immutable audit logs.

## 7. Non-Invoices, Credit Notes & Bundled Scans
- **Question for the Council**: How often do suppliers email statements, quotes, proformas, credit notes, or multi-invoice PDF packets into the same accounts inbox?
- **Why it matters**: Paying a statement duplicates individual invoices; paying a credit note sends money out instead of applying credit.
- **Assumption**: Phase 1 handles one document per upload and classifies document type (`invoice`, `credit_note`, `statement`, `quote`, `unknown`), automatically **blocking** non-invoices from standard payment approval.
