/**
 * Programmatic HTML5 Canvas invoice generator for the 6 council test invoices.
 * Renders realistic clean digital PDFs AND messy flatbed scans (skew, coffee ring,
 * speckle noise, faded low-contrast photocopy, handwritten red-ink cross-out)
 * into real PNG data URLs that are both previewed side-by-side AND sent directly
 * to the real /api/extract-invoice Gemini Vision endpoint.
 */

interface RenderLine {
  desc: string;
  qty: string;
  unit: string;
  total: string;
}

interface CanvasInvoiceTemplate {
  supplier: string;
  tagline: string;
  address: string;
  vatNo: string;
  docHeading: string;
  invoiceNo: string;
  poNo: string;
  invoiceDate: string;
  dueDate: string;
  terms: string;
  billTo: string;
  lines: RenderLine[];
  subtotal: string;
  vatLabel: string;
  vatAmount: string;
  grandTotal: string;
  bankName: string;
  sortCode: string;
  accountNo: string;
  accentColor: string;
  style: "clean" | "skew_coffee" | "noisy_scan" | "faded_handwritten";
  handwrittenNote?: {
    crossedOut: string;
    newTotal: string;
    note: string;
  };
}

const TEMPLATES: Record<string, CanvasInvoiceTemplate> = {
  "clean-municipal-pdf": {
    supplier: "GreenSpace Arboriculture Ltd",
    tagline: "Municipal Tree Surgery & Woodland Management",
    address: "Unit 4, Meadow Lane Business Park, Oxford OX4 1AB",
    vatNo: "GB 719 5521 84",
    docHeading: "TAX INVOICE",
    invoiceNo: "GA-2026-1094",
    poNo: "PO-44912",
    invoiceDate: "02 Dec 2026",
    dueDate: "01 Jan 2027",
    terms: "Net 30 Days",
    billTo: "Accounts Payable, City Council Civic Centre, High Street",
    lines: [
      { desc: "Crown lifting — Victoria Park Elm Avenue (12 trees)", qty: "12", unit: "£55.00", total: "£660.00" },
      { desc: "Emergency storm limb clearance — River Walk", qty: "3", unit: "£85.00", total: "£255.00" },
      { desc: "Green waste chipping & licensed disposal (loads)", qty: "3", unit: "£45.00", total: "£135.00" },
    ],
    subtotal: "£1,050.00",
    vatLabel: "VAT (20%)",
    vatAmount: "£210.00",
    grandTotal: "£1,260.00",
    bankName: "HSBC UK Business",
    sortCode: "40-11-04",
    accountNo: "52108842",
    accentColor: "#14532d",
    style: "clean",
  },
  "exact-duplicate-paid": {
    supplier: "Thames Valley Roadworks Ltd",
    tagline: "Civil Engineering & Highway Maintenance",
    address: "18 Station Approach, Reading RG1 1LZ",
    vatNo: "GB 842 1904 22",
    docHeading: "TAX INVOICE",
    invoiceNo: "INV-2026-4412",
    poNo: "PO-43108",
    invoiceDate: "12 Nov 2026",
    dueDate: "12 Dec 2026",
    terms: "Net 30 Days",
    billTo: "Highways Accounts Payable, City Council Civic Centre",
    lines: [
      { desc: "Carriageway pothole resurfacing — Ring Road East", qty: "40", unit: "£45.00", total: "£1,800.00" },
      { desc: "Temporary two-way traffic light deployment (days)", qty: "4", unit: "£175.00", total: "£700.00" },
      { desc: "Thermoplastic white line reinstatement", qty: "1", unit: "£400.00", total: "£400.00" },
    ],
    subtotal: "£2,900.00",
    vatLabel: "VAT (20%)",
    vatAmount: "£580.00",
    grandTotal: "£3,480.00",
    bankName: "Barclays Corporate",
    sortCode: "20-45-18",
    accountNo: "88346190",
    accentColor: "#1e3a5f",
    style: "clean",
  },
  "messy-scan-math-error": {
    supplier: "Metro Office Supplies Ltd",
    tagline: "Public Sector Stationery & Print Consumables",
    address: "72 Industrial Way, Coventry CV1 4RT",
    vatNo: "GB 910 4428 15",
    docHeading: "INVOICE",
    invoiceNo: "MOS-7741",
    poNo: "PO-45003",
    invoiceDate: "03 Dec 2026",
    dueDate: "02 Jan 2027",
    terms: "30 Days",
    billTo: "Central Procurement, City Council Accounts Payable",
    lines: [
      { desc: "A4 Recycled Copier Paper 80gsm (Box of 5 reams)", qty: "15", unit: "£18.00", total: "£270.00" },
      { desc: "Heavy-Duty Archive Storage Boxes (Pack of 10)", qty: "10", unit: "£22.50", total: "£225.00" },
      { desc: "High-Yield Black Toner Cartridge TN-3480", qty: "6", unit: "£25.00", total: "£150.00" },
    ],
    // Intentional £50 net / £60 gross supplier arithmetic overcharge! (True net = £645.00, True VAT = £129.00, True Total = £774.00)
    subtotal: "£695.00",
    vatLabel: "VAT (20%)",
    vatAmount: "£139.00",
    grandTotal: "£834.00",
    bankName: "Lloyds Commercial",
    sortCode: "30-98-12",
    accountNo: "41001209",
    accentColor: "#334155",
    style: "skew_coffee",
  },
  "fuzzy-near-duplicate": {
    supplier: "CivicClean Facilities Services",
    tagline: "Commercial & Municipal Building Care",
    address: "9 Guildhall Mews, Bath BA1 5AW",
    vatNo: "GB 604 3319 07",
    docHeading: "TAX INVOICE",
    invoiceNo: "CC-882I",
    poNo: "PO-44219",
    invoiceDate: "28 Nov 2026",
    dueDate: "28 Dec 2026",
    terms: "Net 30",
    billTo: "Corporate Property AP, City Council Civic Centre",
    lines: [
      { desc: "Civic Centre Evening Janitorial Contract — November", qty: "1", unit: "£1,350.00", total: "£1,350.00" },
      { desc: "Deep-clean sanitisation — Public Council Chamber", qty: "1", unit: "£250.00", total: "£250.00" },
    ],
    subtotal: "£1,600.00",
    vatLabel: "VAT (20%)",
    vatAmount: "£320.00",
    grandTotal: "£1,920.00",
    bankName: "NatWest Business",
    sortCode: "60-02-41",
    accountNo: "77413055",
    accentColor: "#0f4c5c",
    style: "noisy_scan",
  },
  "faded-handwritten-ambiguous": {
    supplier: "Midlands Drainage & Gully Co.",
    tagline: "24/7 Emergency Jetting & Culvert Clearance",
    address: "Depot 2, Canal Basin, Warwick CV34 4AA",
    vatNo: "GB 291 0048 11",
    docHeading: "INVOICE",
    invoiceNo: "MDG-319",
    poNo: "",
    invoiceDate: "04/05/2026",
    dueDate: "04/06/2026",
    terms: "Due 30 days",
    billTo: "City Council Highways / Drainage Desk",
    lines: [
      { desc: "Emergency high-pressure culvert jetting — Mill Lane", qty: "4", unit: "£140.00", total: "£560.00" },
      { desc: "CCTV pipe inspection & report", qty: "1", unit: "£140.00", total: "£140.00" },
    ],
    subtotal: "£700.00",
    vatLabel: "VAT 20%",
    vatAmount: "£140.00",
    grandTotal: "£840.00",
    bankName: "Santander Business",
    sortCode: "09-01-28",
    accountNo: "66302194",
    accentColor: "#475569",
    style: "faded_handwritten",
    handwrittenNote: {
      crossedOut: "£840.00",
      newTotal: "£960.00",
      note: "+£120 weekend callout agreed on site — D.R.",
    },
  },
  "bank-mismatch-high-value": {
    supplier: "Northgate IT Systems PLC",
    tagline: "Enterprise Public Sector Cloud & Licensing",
    address: "200 Park Plaza, Milton Keynes MK9 1AB",
    vatNo: "GB 551 8872 60",
    docHeading: "TAX INVOICE",
    invoiceNo: "NG-2026-9015",
    poNo: "PO-45210",
    invoiceDate: "05 Dec 2026",
    dueDate: "04 Jan 2027",
    terms: "Net 30 Days",
    billTo: "Digital & ICT Finance, City Council Civic Centre",
    lines: [
      { desc: "Annual Enterprise Licensing — Revenues & Benefits Suite", qty: "1", unit: "£5,200.00", total: "£5,200.00" },
      { desc: "Security Patching & Penetration Test Remediation", qty: "2", unit: "£650.00", total: "£1,300.00" },
    ],
    subtotal: "£6,500.00",
    vatLabel: "VAT (20%)",
    vatAmount: "£1,300.00",
    grandTotal: "£7,800.00",
    bankName: "Barclays Corporate (NEW REMITTANCE ACCOUNT)",
    sortCode: "20-99-41",
    accountNo: "71829914", // Altered from master file 4410!
    accentColor: "#0f2a4a",
    style: "clean",
  },
  "supplier-statement-not-invoice": {
    supplier: "Westbrook Street Lighting Co",
    tagline: "Highway Illumination & LED Bollard Maintenance",
    address: "14 Foundry Road, Bristol BS2 0QR",
    vatNo: "GB 488 9012 31",
    docHeading: "ACCOUNT STATEMENT",
    invoiceNo: "STMT-2026-12",
    poNo: "",
    invoiceDate: "06 Dec 2026",
    dueDate: "06 Dec 2026",
    terms: "Statement Summary — Do Not Pay Twice",
    billTo: "Highways Accounts Payable, City Council Civic Centre",
    lines: [
      { desc: "Invoice WSL-00912 (04 Nov 2026) — Ring Road Lamps", qty: "1", unit: "£1,452.00", total: "£1,452.00" },
      { desc: "Invoice WSL-00948 (29 Nov 2026) — High St LED Bollards", qty: "1", unit: "£2,568.00", total: "£2,568.00" },
      { desc: "Invoice WSL-00961 (04 Dec 2026) — Emergency Callout", qty: "1", unit: "£800.00", total: "£800.00" },
    ],
    subtotal: "£4,820.00",
    vatLabel: "VAT (Included in Invoices)",
    vatAmount: "£0.00",
    grandTotal: "£4,820.00",
    bankName: "HSBC UK Business",
    sortCode: "40-32-19",
    accountNo: "61927723",
    accentColor: "#7c2d12",
    style: "clean",
  },
};

export function renderSampleInvoiceDataUrl(sampleId: string): string {
  const tpl = TEMPLATES[sampleId] ?? TEMPLATES["clean-municipal-pdf"];
  const width = 920;
  const height = 1220;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Paper backdrop
  ctx.fillStyle = tpl.style === "clean" ? "#ffffff" : "#f7f5ef";
  ctx.fillRect(0, 0, width, height);

  ctx.save();

  // Apply realistic flatbed scan skew for messy samples
  if (tpl.style === "skew_coffee") {
    ctx.translate(width / 2, height / 2);
    ctx.rotate((2.4 * Math.PI) / 180);
    ctx.translate(-width / 2, -height / 2);
  } else if (tpl.style === "noisy_scan") {
    ctx.translate(width / 2, height / 2);
    ctx.rotate((-1.3 * Math.PI) / 180);
    ctx.translate(-width / 2, -height / 2);
  } else if (tpl.style === "faded_handwritten") {
    ctx.translate(width / 2, height / 2);
    ctx.rotate((1.6 * Math.PI) / 180);
    ctx.translate(-width / 2, -height / 2);
  }

  const inkAlpha = tpl.style === "faded_handwritten" ? 0.52 : tpl.style === "clean" ? 1 : 0.88;
  ctx.globalAlpha = inkAlpha;

  // Top header band / rule
  ctx.fillStyle = tpl.accentColor;
  ctx.fillRect(60, 58, width - 120, 6);

  // Supplier name & details
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 28px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText(tpl.supplier, 60, 108);

  ctx.fillStyle = "#475569";
  ctx.font = "400 14px 'Public Sans', Arial, sans-serif";
  ctx.fillText(tpl.tagline, 60, 132);
  ctx.fillText(tpl.address, 60, 154);
  ctx.fillText(`VAT Reg: ${tpl.vatNo}`, 60, 176);

  // Document heading right-aligned
  ctx.textAlign = "right";
  ctx.fillStyle = tpl.accentColor;
  ctx.font = "700 30px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText(tpl.docHeading, width - 60, 108);
  ctx.textAlign = "left";

  // Metadata grid box
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(60, 210, width - 120, 138);

  // Bill To (left)
  ctx.fillStyle = "#64748b";
  ctx.font = "600 12px 'Public Sans', Arial, sans-serif";
  ctx.fillText("BILL TO", 80, 238);

  ctx.fillStyle = "#0f172a";
  ctx.font = "500 15px 'Public Sans', Arial, sans-serif";
  ctx.fillText(tpl.billTo, 80, 264);
  ctx.fillStyle = "#475569";
  ctx.font = "400 14px 'Public Sans', Arial, sans-serif";
  ctx.fillText("United Kingdom", 80, 288);
  ctx.fillText(`Payment Terms: ${tpl.terms}`, 80, 322);

  // Key references (right)
  const metaXLabel = 530;
  const metaXVal = 680;
  const metaRows: Array<[string, string]> = [
    ["Invoice Number:", tpl.invoiceNo],
    ["Purchase Order:", tpl.poNo || "(Not Provided)"],
    ["Invoice Date:", tpl.invoiceDate],
    ["Due Date:", tpl.dueDate],
  ];
  metaRows.forEach(([label, val], i) => {
    const y = 240 + i * 28;
    ctx.fillStyle = "#64748b";
    ctx.font = "600 13px 'Public Sans', Arial, sans-serif";
    ctx.fillText(label, metaXLabel, y);
    ctx.fillStyle = "#0f172a";
    ctx.font = "600 14px 'IBM Plex Mono', monospace";
    ctx.fillText(val, metaXVal, y);
  });

  // Line Items Table Header
  const tableTop = 388;
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(60, tableTop, width - 120, 38);
  ctx.strokeStyle = "#cbd5e1";
  ctx.strokeRect(60, tableTop, width - 120, 38);

  ctx.fillStyle = "#334155";
  ctx.font = "600 13px 'Public Sans', Arial, sans-serif";
  ctx.fillText("Description", 76, tableTop + 24);
  ctx.textAlign = "right";
  ctx.fillText("Qty", 585, tableTop + 24);
  ctx.fillText("Unit Price", 710, tableTop + 24);
  ctx.fillText("Line Total", width - 76, tableTop + 24);
  ctx.textAlign = "left";

  // Table rows
  let rowY = tableTop + 38;
  tpl.lines.forEach((line, idx) => {
    const rowH = 54;
    if (idx % 2 === 1) {
      ctx.fillStyle = "#fafafa";
      ctx.fillRect(60, rowY, width - 120, rowH);
    }
    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(60, rowY + rowH);
    ctx.lineTo(width - 60, rowY + rowH);
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "400 14px 'Public Sans', Arial, sans-serif";
    ctx.fillText(line.desc, 76, rowY + 32);

    ctx.font = "500 14px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(line.qty, 585, rowY + 32);
    ctx.fillText(line.unit, 710, rowY + 32);
    ctx.fillText(line.total, width - 76, rowY + 32);
    ctx.textAlign = "left";
    rowY += rowH;
  });

  // Totals Block
  const totalsTop = rowY + 38;
  const labelRight = 710;
  const valueRight = width - 76;

  ctx.textAlign = "right";
  ctx.fillStyle = "#475569";
  ctx.font = "500 15px 'Public Sans', Arial, sans-serif";
  ctx.fillText("Subtotal (Net):", labelRight, totalsTop);
  ctx.fillStyle = "#0f172a";
  ctx.font = "500 15px 'IBM Plex Mono', monospace";
  ctx.fillText(tpl.subtotal, valueRight, totalsTop);

  ctx.fillStyle = "#475569";
  ctx.font = "500 15px 'Public Sans', Arial, sans-serif";
  ctx.fillText(`${tpl.vatLabel}:`, labelRight, totalsTop + 32);
  ctx.fillStyle = "#0f172a";
  ctx.font = "500 15px 'IBM Plex Mono', monospace";
  ctx.fillText(tpl.vatAmount, valueRight, totalsTop + 32);

  // Divider before grand total
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(520, totalsTop + 50);
  ctx.lineTo(width - 60, totalsTop + 50);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = "700 18px 'Plus Jakarta Sans', Arial, sans-serif";
  ctx.fillText("TOTAL DUE:", labelRight, totalsTop + 82);
  ctx.font = "700 20px 'IBM Plex Mono', monospace";
  ctx.fillText(tpl.grandTotal, valueRight, totalsTop + 82);
  ctx.textAlign = "left";

  // Remittance / Bank Details Box
  const bankTop = 890;
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(60, bankTop, width - 120, 140);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1;
  ctx.strokeRect(60, bankTop, width - 120, 140);

  ctx.fillStyle = "#0f172a";
  ctx.font = "700 13px 'Public Sans', Arial, sans-serif";
  ctx.fillText("REMITTANCE & BACS PAYMENT INSTRUCTIONS", 80, bankTop + 30);

  ctx.fillStyle = "#334155";
  ctx.font = "400 14px 'Public Sans', Arial, sans-serif";
  ctx.fillText(`Bank: ${tpl.bankName}`, 80, bankTop + 60);
  ctx.font = "600 14px 'IBM Plex Mono', monospace";
  ctx.fillText(`Sort Code: ${tpl.sortCode}     Account Number: ${tpl.accountNo}`, 80, bankTop + 88);
  ctx.font = "400 13px 'Public Sans', Arial, sans-serif";
  ctx.fillStyle = "#64748b";
  ctx.fillText(`Please quote invoice number ${tpl.invoiceNo} on all remittance advices.`, 80, bankTop + 118);

  // Footer
  ctx.fillStyle = "#94a3b8";
  ctx.font = "400 12px 'Public Sans', Arial, sans-serif";
  ctx.fillText(`Registered in England & Wales · ${tpl.supplier}`, 60, 1150);

  // Handwritten red-ink alteration for faded scan sample
  if (tpl.handwrittenNote) {
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = "#b91c1c";
    ctx.lineWidth = 3;
    // Strike through printed total
    ctx.beginPath();
    ctx.moveTo(740, totalsTop + 75);
    ctx.lineTo(855, totalsTop + 72);
    ctx.moveTo(742, totalsTop + 82);
    ctx.lineTo(852, totalsTop + 79);
    ctx.stroke();

    // Handwritten updated amount and margin note
    ctx.fillStyle = "#b91c1c";
    ctx.font = "italic 700 28px Georgia, serif";
    ctx.fillText(tpl.handwrittenNote.newTotal, 725, totalsTop + 124);
    ctx.font = "italic 600 16px Georgia, serif";
    ctx.fillText(tpl.handwrittenNote.note, 445, totalsTop + 154);
  }

  // Coffee ring stain & scan artifacts
  if (tpl.style === "skew_coffee") {
    ctx.globalAlpha = 0.24;
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(690, 520, 74, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.08;
    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    ctx.arc(690, 520, 70, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Add subtle scan speckle noise for messy scans
  if (tpl.style !== "clean") {
    ctx.fillStyle = tpl.style === "faded_handwritten" ? "rgba(100,116,139,0.16)" : "rgba(15,23,42,0.12)";
    let seed = sampleId.length * 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const count = tpl.style === "faded_handwritten" ? 1800 : 900;
    for (let i = 0; i < count; i++) {
      const x = rand() * width;
      const y = rand() * height;
      const sz = rand() * 2 + 0.6;
      ctx.fillRect(x, y, sz, sz);
    }

    // Subtle scan shadow along right edge
    const grad = ctx.createLinearGradient(width - 42, 0, width, 0);
    grad.addColorStop(0, "rgba(15,23,42,0)");
    grad.addColorStop(1, "rgba(15,23,42,0.12)");
    ctx.fillStyle = grad;
    ctx.fillRect(width - 42, 0, 42, height);
  }

  return canvas.toDataURL("image/png");
}
