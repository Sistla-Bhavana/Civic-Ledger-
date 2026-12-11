# CivicLedger — Municipal Accounts Payable Invoice Verification Workbench

CivicLedger is a lightweight full-stack web workbench built for a City Council accounts payable team. A clerk uploads a supplier invoice (PDF or scanned image), inspects the original document side-by-side with AI-extracted structured fields, and sees an auditable triage verdict (**Safe to Approve**, **Needs Human Review**, or **Blocked**) backed by deterministic financial controls.

---

## Quick Start & Setup

### Prerequisites
- Node.js 20+
- A Gemini API key (`GEMINI_API_KEY`)

### Local Development
```bash
npm install
cp .env.example .env
# Add your GEMINI_API_KEY in .env
npm run dev
```
The Express + Vite server starts at `http://localhost:3000`.

### Verification & Automated Tests
```bash
npm test          # Runs 8 deterministic verification & CSV export tests
npm run lint      # TypeScript type-check (tsc --noEmit)
npm run build     # Production Vite bundle
```

### Production Build & Run
```bash
npm run build
NODE_ENV=production npm start
```

### Free Hosting Deployment
CivicLedger runs as a single Node.js service (`server.ts` serves both `/api/*` and the built Vite SPA in `dist/`), and includes a ready-to-use `render.yaml` blueprint for **Render Free Web Service** (or works identically on Railway, Fly.io, or Google Cloud Run):
1. Connect your GitHub repository on Render (or use `render.yaml` Blueprint deploy).
2. Build command: `npm install && npm run build`
3. Start command: `NODE_ENV=production npm start`
4. Environment variable: `GEMINI_API_KEY=<your key>`

---

## Design Choices: How a Clerk Can Trust the Output

An accounts payable clerk should **never** blindly trust a single LLM confidence score. CivicLedger separates **probabilistic extraction** from **deterministic accounting controls**:

1. **AI Extracts Verbatim, Never Silently "Fixes" Math**:
   - The server route (`POST /api/extract-invoice`) sends the PDF/image transiently to `gemini-4-hydrogen` (with automatic retry and transient 503 failover to `gemini-3.5-flash-lite`) using a strict JSON `responseSchema`.
   - The system prompt explicitly instructs the model **not** to correct supplier arithmetic mistakes or invent missing fields (such as PO numbers), and to capture verbatim source snippets (`rawEvidence`) and handwritten annotation flags (`hasHandwrittenEdits`).
2. **Deterministic Verification Engine (`src/lib/verification.ts`)**:
   - **Duplicate Control (Exact + Fuzzy)**: Checks every incoming invoice against active Payment Ledger records using (a) normalized Vendor + Invoice Number, (b) OCR homoglyph skeletons (`I/l/1`, `O/0` to catch `CC-882I` vs paid `CC-8821`), and (c) identical Vendor + Total Amount within ±14 days.
   - **Arithmetic Reconciliation**: Deterministically checks `quantity × unitPrice == lineTotal`, `sum(lineTotals) == subtotal`, and `subtotal + taxTotal == totalAmount` within a ±£0.02 rounding tolerance.
   - **Supplier Master & Bank Fraud (BEC) Check**: Extracts only the last 4 bank account digits (data minimization) and hard-blocks any invoice whose bank digits contradict the verified Supplier Master File.
   - **Council Standing Order & Policy Checks**: Enforces mandatory Purchase Order numbers above £500, flags dual sign-off above £5,000, blocks non-invoices (`quote`, `statement`, `credit_note`), and flags ambiguous numeric dates (`04/05/2026`).
3. **Side-by-Side Human-in-the-Loop Workbench**:
   - Original PDF or scan sits beside editable structured fields with Zoom, 90° Rotate, and a High-Contrast Scan Enhancement filter for faded photocopies.
   - Editing any field records an audit trail (`editedFields`) and **immediately re-runs all deterministic checks live**.
   - Blocked invoices cannot be approved without checking an explicit supervisor escalation override and entering an audit justification note.
4. **Built-in 7-Invoice Realistic Test Suite (+ Live Re-Upload Test)**:
   - Includes 7 programmatically rendered council supplier documents (clean digital invoice, exact paid duplicate, skewed coffee-stained scan with £60 supplier math error, fuzzy near-duplicate `CC-882I`, faded handwritten-alteration scan with ambiguous date, bank-detail mismatch high-value invoice, and a non-invoice Account Statement).
   - Every sample can be run in one click **or downloaded as a PNG** and manually drag-and-drop uploaded. Approving Sample 1 (`GA-2026-1094`) and re-uploading it immediately triggers a live **Blocked — Exact Duplicate** alert against the entry you just approved.

---

## Assumptions & Known Limits

See [`QUESTIONS_AND_ASSUMPTIONS.md`](./QUESTIONS_AND_ASSUMPTIONS.md) for the complete list of council discovery questions and stated assumptions, and [`VERIFICATION_LOG.md`](./VERIFICATION_LOG.md) for our 6-invoice test audit log.

### Known Limits (Current Prototype)
- **Single-Invoice Uploads Only**: Multi-invoice bundled PDFs (e.g., 20 invoices scanned into one PDF) are not split automatically yet.
- **Browser-Local Ledger Persistence**: For zero-friction demo and deployment, the Payment Ledger persists in `localStorage` (pre-seeded with 6 historical council records). Production rollout requires a shared database (PostgreSQL / Firestore) synced with the council's ERP.
- **No SSO / RBAC Yet**: Reviewing clerk identity is currently a text field rather than enforced Active Directory / Entra ID SSO with separate Junior Clerk vs. Senior Approver permissions.
- **No Automated 3-Way PO Matching**: Checks PO presence and format, but does not yet query live PO balances or Goods Received Notes (GRNs) in the council's ERP.
- **Data Residency**: Uses standard Gemini API transit; production UK council deployment would use a zero-data-retention Vertex AI UK/EU endpoint after DPIA sign-off.

---

## How AI Tools Were Used

- **Runtime AI**: Google Gemini (`gemini-4-hydrogen` via `@google/genai` server-side SDK) performs multimodal OCR and structured JSON extraction on uploaded PDFs and scanned images.
- **Engineering Workflow**: AI coding assistance was used to scaffold React/TypeScript components, Tailwind layout, Express API plumbing, and programmatic HTML5 Canvas test invoices. Every verification rule (duplicate matching, homoglyph normalization, arithmetic tolerances, bank-detail checks, and audit override gating) was reviewed, tested against the 6 sample scenarios, and verified line-by-line.
