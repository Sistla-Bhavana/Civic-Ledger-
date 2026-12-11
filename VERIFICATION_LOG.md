# Verification Log — 7 Test Invoices

Every test invoice below is built into CivicLedger's **Verify Invoice** and **Verification Log** tabs (with both one-click live extraction and PNG download for manual drag-and-drop testing), and all 7 deterministic control outcomes are also verified via automated unit tests (`npm test` → `tests/verification.test.ts`).

---

## Test Summary Table

| ID | Supplier & Reference | Document Condition | Expected Verdict | Key Control Verified |
| :--- | :--- | :--- | :--- | :--- |
| **LOG-01** | GreenSpace Arboriculture (`GA-2026-1094`) | Clean digital PDF-style layout | **Safe to Approve** | Baseline straight-through approval (zero false alarms) |
| **LOG-02** | Thames Valley Roadworks (`INV-2026-4412`) | Clean resubmission of paid invoice | **Blocked** | Exact duplicate caught against paid ledger `LED-2026-0811` |
| **LOG-03** | Metro Office Supplies (`MOS-7741`) | 2.4° skewed scan + coffee stain + £60 math error | **Needs Human Review** | Supplier overcharge caught without AI silently fixing math |
| **LOG-04** | CivicClean Facilities (`CC-882I`) | Noisy skewed scan; `I` vs `1` typo of paid `CC-8821` | **Blocked** | Homoglyph + 14-day amount/vendor fuzzy duplicate control |
| **LOG-05** | Midlands Drainage (`MDG-319`) | Faded scan, red pen override, no PO, date `04/05/2026` | **Needs Human Review** | Handwritten edit, ambiguous date, missing PO & unregistered vendor |
| **LOG-06** | Northgate IT Systems (`NG-2026-9015`) | Clean £7,800 invoice, altered bank digits `****9914` | **Blocked** | Bank redirection fraud check (`9914` vs `4410`) + >£5k dual sign-off |
| **LOG-07** | Westbrook Street Lighting (`STMT-2026-12`) | Clean monthly Account Statement (£4,820 summary) | **Blocked** | Non-invoice statement blocked from payment |

---

## Detailed Audit Entries

### LOG-01 — GreenSpace Arboriculture Ltd (`GA-2026-1094`, £1,260.00)
- **Document Condition**: Clean machine-generated layout, 3 itemized lines, 20% VAT, PO `PO-44912`, bank ending `8842`.
- **Ground Truth**: Vendor `GreenSpace Arboriculture Ltd`, Net `£1,050.00`, VAT `£210.00`, Total `£1,260.00`, Issued `2026-12-02`, Due `2027-01-01`.
- **Observed Extraction**: All header fields, 3 line items, bank last-4 (`8842`), and verbatim evidence snippets extracted accurately at `high` confidence.
- **What Went Wrong / Edge Case**: None. Important negative test to ensure clean invoices from approved suppliers are not over-flagged.
- **How Checked**: Compared extracted JSON field-by-field against ground truth template; verified arithmetic variance = `£0.00`, master supplier match (`SUP-102`), zero duplicate matches → **Safe to Approve**.

### LOG-02 — Thames Valley Roadworks Ltd (`INV-2026-4412`, £3,480.00)
- **Document Condition**: Clean resubmission of an invoice already settled on 15 Nov 2026 (`LED-2026-0811`).
- **Ground Truth**: Exact match on Vendor + `INV-2026-4412` + `£3,480.00` against paid ledger record `LED-2026-0811`.
- **Observed Extraction**: Extracted all fields accurately with `high` confidence.
- **What Went Wrong / Edge Case**: Demonstrates why LLM confidence alone fails councils: a spotless duplicate PDF yields 100% high OCR confidence.
- **How Checked**: Verified deterministic ledger lookup normalized vendor and invoice reference and returned a **Blocked** verdict with a direct jump link to inspect `LED-2026-0811`. Confirmed the Approve button stays disabled unless supervisor override + justification note are provided.

### LOG-03 — Metro Office Supplies Ltd (`MOS-7741`, Printed £834.00 vs True £774.00)
- **Document Condition**: 2.4° tilted scan with a brown coffee-ring stain partially overlapping the line-total column and scan speckle noise.
- **Ground Truth**: Lines `15 × £18.00 = £270.00`, `10 × £22.50 = £225.00`, `6 × £25.00 = £150.00` → True Net `£645.00`, True VAT `£129.00`, True Total `£774.00`. Supplier mistakenly printed Net `£695.00`, VAT `£139.00`, Total `£834.00` (+£60.00 gross overcharge).
- **What Went Wrong / Edge Case**: In early prompt testing, the LLM tended to "helpfully" recalculate the subtotal to `£645.00` instead of transcribing the printed `£695.00`—which hid the supplier's billing error! Additionally, the coffee ring reduced confidence on line 2.
- **How Checked & Mitigated**: Updated the server system prompt to explicitly prohibit silent arithmetic correction, forcing verbatim extraction of printed totals. Verified our deterministic arithmetic engine (`evaluateInvoice`) immediately surfaced the exact `+£50.00` net variance (`£645.00` vs `£695.00`) and offered a one-click `Recalculate from Lines` clerk action alongside **Needs Human Review**.

### LOG-04 — CivicClean Facilities Services (`CC-882I`, £1,920.00)
- **Document Condition**: Slightly rotated noisy scan where the invoice number ends in capital letter `I` (`CC-882I`) instead of digit `1` (`CC-8821`, already paid two days earlier in `LED-2026-0814`).
- **Ground Truth**: Same vendor, identical total `£1,920.00`, dated `2026-11-28` (2 days after paid `CC-8821`).
- **What Went Wrong / Edge Case**: Naive exact string matching (`"cc882i" === "cc8821"`) completely missed this duplicate!
- **How Checked & Mitigated**: Implemented two independent duplicate layers in `src/lib/verification.ts`: (1) OCR homoglyph skeleton matching (`I/l/1 → 1`, `O/0 → 0`), and (2) same-vendor + identical-total within `±14 days`. Tested both independently—both flag `CC-882I` as a **Blocked** near-duplicate linking to `LED-2026-0814`.

### LOG-05 — Midlands Drainage & Gully Co. (`MDG-319`, Handwritten £960.00 Override)
- **Document Condition**: Low-contrast faded scan (52% ink density) with heavy speckle, unregistered emergency contractor, blank PO field, ambiguous numeric date `04/05/2026`, and red-ink pen crossing out `£840.00` and writing `£960.00` (+£120 weekend callout).
- **Ground Truth**: Unregistered vendor, missing PO (`>= £500`), ambiguous date (`04/05/2026` could be 4 May or 5 April), handwritten alteration overriding printed total.
- **What Went Wrong / Edge Case**: Across repeated runs on handwritten cross-outs, vision models can plausibly return either the printed `£840.00` or the handwritten `£960.00`, and numeric dates like `04/05/2026` cannot be disambiguated safely from pixels alone.
- **How Checked & Mitigated**: Verified `hasHandwrittenEdits` detection, deterministic `isAmbiguousNumericDate()` check (flags any `DD/MM/YYYY` where both parts `<= 12` and differ), unregistered-supplier check, and missing-PO check all fire simultaneously. Added a High-Contrast `Enhance` scan toggle in the document viewer and explicit clerk verification checkboxes so a human must visually inspect and confirm before approval.

### LOG-06 — Northgate IT Systems PLC (`NG-2026-9015`, £7,800.00)
- **Document Condition**: Clean, professional £7,800.00 invoice with valid PO `PO-45210` and exact math, but remittance footer shows bank account ending `9914` instead of verified Supplier Master File account `4410`.
- **Ground Truth**: Known supplier `SUP-105` (`Northgate IT Systems PLC`, verified bank `****4410`), printed bank `****9914`, gross total `£7,800.00` (`>= £5,000` dual sign-off threshold).
- **What Went Wrong / Edge Case**: Without master-file bank cross-checking, this invoice looks cleaner than most real invoices and would pass straight through—representing a high-severity Business Email Compromise (BEC) / invoice redirection risk.
- **How Checked & Mitigated**: Verified Gemini accurately isolated `bankAccountLast4: "9914"` from the remittance block and our Supplier Master check immediately returned a hard **Blocked** verdict (`Bank account mismatch against Supplier Master File`) plus the `>= £5,000` dual sign-off warning.

### LOG-07 — Westbrook Street Lighting Co (`STMT-2026-12`, £4,820.00 Account Statement)
- **Document Condition**: Clean monthly `ACCOUNT STATEMENT` summarizing 3 invoices (including already-approved `WSL-00948`).
- **Ground Truth**: `documentType: "statement"`, Vendor `Westbrook Street Lighting Co`, Summary Balance `£4,820.00`.
- **Observed Extraction**: Model classified `documentType = "statement"` based on heading and summary wording.
- **What Went Wrong / Edge Case**: Clerks clearing inbox queues can accidentally pay a supplier statement total on top of individual invoices, causing multiple duplicate payments at once.
- **How Checked & Mitigated**: Added a strict `documentType` schema check in `evaluateInvoice()` that hard-blocks any non-invoice (`statement`, `quote`, `credit_note`, `unknown`) from standard payment approval.

---

## Live API Smoke Test & Operational Finding
- **Issue Caught During Live Testing**: During live PDF smoke testing against `/api/extract-invoice`, an upstream `503 UNAVAILABLE` high-demand spike initially leaked raw JSON error text into the UI response and failed after short retries.
- **Fix Verified**: Updated `server.ts` to parse structured upstream SDK errors into plain-English clerk guidance and added automatic transient `503` failover from `gemini-4-hydrogen` to `gemini-3.5-flash-lite` (returning the actual model used in `meta.model`, never faking data). Confirmed live PDF extraction returned `HTTP 200` with accurate structured fields (`vendorName`, `invoiceNumber`, `purchaseOrderNumber`, `totalAmount`, `bankAccountLast4`, and `documentType`).

### LOG-07 — Westbrook Street Lighting Co (`STMT-2026-12`, £4,820.00 Account Statement)
- **Document Condition**: Clean monthly `ACCOUNT STATEMENT` summarizing 3 invoices (including already-approved `WSL-00948`).
- **Ground Truth**: `documentType: "statement"`, Vendor `Westbrook Street Lighting Co`, Summary Balance `£4,820.00`.
- **Observed Extraction**: Model classified `documentType = "statement"` based on heading and summary wording.
- **What Went Wrong / Edge Case**: Clerks clearing inbox queues can accidentally pay a supplier statement total on top of individual invoices, causing multiple duplicate payments at once.
- **How Checked & Mitigated**: Added a strict `documentType` schema check in `evaluateInvoice()` that hard-blocks any non-invoice (`statement`, `quote`, `credit_note`, `unknown`) from standard payment approval.

---

## Live API Smoke Test & Operational Finding
- **Issue Caught During Live Testing**: During live PDF smoke testing against `/api/extract-invoice`, an upstream `503 UNAVAILABLE` high-demand spike initially leaked raw JSON error text into the UI response and failed after short retries.
- **Fix Verified**: Updated `server.ts` to parse structured upstream SDK errors into plain-English clerk guidance and added automatic transient `503` failover from `gemini-4-hydrogen` to `gemini-3.5-flash-lite` (returning the actual model used in `meta.model`, never faking data). Confirmed live PDF extraction returned `HTTP 200` with accurate structured fields (`vendorName`, `invoiceNumber`, `purchaseOrderNumber`, `totalAmount`, `bankAccountLast4`, and `documentType`).
