import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

const MAX_BASE64_CHARS = 22 * 1024 * 1024; // ~16 MB binary limit

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const extractionSchema = {
  type: Type.OBJECT,
  properties: {
    documentType: {
      type: Type.STRING,
      description:
        "One of: invoice, credit_note, statement, quote, unknown. Choose strictly based on the document heading and wording.",
    },
    vendorName: {
      type: Type.STRING,
      description: "Legal or trading name of the supplier issuing the invoice.",
    },
    vendorAddress: {
      type: Type.STRING,
      description: "Supplier mailing address if printed, else empty string.",
    },
    vendorTaxId: {
      type: Type.STRING,
      description: "VAT registration number, Tax ID, or EIN if printed, else empty string.",
    },
    bankAccountLast4: {
      type: Type.STRING,
      description:
        "Last 4 digits ONLY of the supplier bank account number shown in remittance details, or empty string if absent.",
    },
    bankSortCodeOrRouting: {
      type: Type.STRING,
      description:
        "Sort code or routing number shown in payment instructions if present, else empty string.",
    },
    invoiceNumber: {
      type: Type.STRING,
      description: "Exact invoice reference number printed on the document.",
    },
    purchaseOrderNumber: {
      type: Type.STRING,
      description:
        "Council Purchase Order (PO) number if present, otherwise empty string. Do not invent one.",
    },
    invoiceDate: {
      type: Type.STRING,
      description:
        "Invoice issue date normalized to ISO YYYY-MM-DD (assume UK DD/MM/YYYY if numeric and ambiguous, and note the ambiguity in extractionNotes). Empty string if missing.",
    },
    rawInvoiceDate: {
      type: Type.STRING,
      description: "Exact date string verbatim as printed on the invoice.",
    },
    dueDate: {
      type: Type.STRING,
      description:
        "Payment due date normalized to ISO YYYY-MM-DD if printed, otherwise empty string.",
    },
    rawDueDate: {
      type: Type.STRING,
      description: "Exact due date string verbatim as printed, or empty string.",
    },
    paymentTerms: {
      type: Type.STRING,
      description: "Payment terms such as 'Net 30', 'Due on receipt', etc.",
    },
    currency: {
      type: Type.STRING,
      description: "3-letter ISO currency code (e.g., GBP, USD, EUR). Default to GBP only if £ is shown.",
    },
    subtotal: {
      type: Type.NUMBER,
      description: "Printed subtotal before tax/VAT. Use 0 if not explicitly printed.",
    },
    taxTotal: {
      type: Type.NUMBER,
      description: "Printed total tax / VAT amount. Use 0 if not explicitly printed.",
    },
    totalAmount: {
      type: Type.NUMBER,
      description:
        "Final printed total amount payable on the document (do NOT silently fix supplier arithmetic errors—extract exactly what is printed).",
    },
    lineItems: {
      type: Type.ARRAY,
      description: "All itemized charges listed on the invoice.",
      items: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING },
          quantity: { type: Type.NUMBER },
          unitPrice: { type: Type.NUMBER },
          taxRate: {
            type: Type.NUMBER,
            description: "Tax percentage (e.g., 20 for 20% VAT), or 0 if not shown per line.",
          },
          lineTotal: {
            type: Type.NUMBER,
            description: "Exact printed line total on the document without silently correcting math.",
          },
          confidence: {
            type: Type.STRING,
            description: "high, medium, or low depending on legibility of this line.",
          },
        },
        required: ["description", "quantity", "unitPrice", "taxRate", "lineTotal", "confidence"],
      },
    },
    fieldConfidence: {
      type: Type.OBJECT,
      description:
        "Honest OCR legibility confidence (high, medium, or low) for each key field. Mark medium or low if blurred, smudged, skewed, handwritten, faded, cropped, or ambiguous.",
      properties: {
        vendorName: { type: Type.STRING },
        invoiceNumber: { type: Type.STRING },
        purchaseOrderNumber: { type: Type.STRING },
        invoiceDate: { type: Type.STRING },
        dueDate: { type: Type.STRING },
        subtotal: { type: Type.STRING },
        taxTotal: { type: Type.STRING },
        totalAmount: { type: Type.STRING },
        bankDetails: { type: Type.STRING },
      },
      required: [
        "vendorName",
        "invoiceNumber",
        "purchaseOrderNumber",
        "invoiceDate",
        "dueDate",
        "subtotal",
        "taxTotal",
        "totalAmount",
        "bankDetails",
      ],
    },
    scanQuality: {
      type: Type.STRING,
      description: "clean_digital, good_scan, degraded_scan, or poor_legibility.",
    },
    hasHandwrittenEdits: {
      type: Type.BOOLEAN,
      description: "True if any handwritten annotations, crossed-out numbers, or pen marks appear.",
    },
    extractionNotes: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "Concise, factual notes for the clerk about any legibility issues, smudges, handwritten changes, ambiguous numeric dates, or unusual formatting.",
    },
    rawEvidence: {
      type: Type.OBJECT,
      description: "Short verbatim text snippets read directly from the document for clerk cross-checking.",
      properties: {
        vendorSnippet: { type: Type.STRING },
        invoiceNumberSnippet: { type: Type.STRING },
        dateSnippet: { type: Type.STRING },
        totalSnippet: { type: Type.STRING },
      },
      required: ["vendorSnippet", "invoiceNumberSnippet", "dateSnippet", "totalSnippet"],
    },
  },
  required: [
    "documentType",
    "vendorName",
    "vendorAddress",
    "vendorTaxId",
    "bankAccountLast4",
    "bankSortCodeOrRouting",
    "invoiceNumber",
    "purchaseOrderNumber",
    "invoiceDate",
    "rawInvoiceDate",
    "dueDate",
    "rawDueDate",
    "paymentTerms",
    "currency",
    "subtotal",
    "taxTotal",
    "totalAmount",
    "lineItems",
    "fieldConfidence",
    "scanQuality",
    "hasHandwrittenEdits",
    "extractionNotes",
    "rawEvidence",
  ],
};

const SYSTEM_INSTRUCTION = `You are a careful accounts payable document extraction engine supporting a City Council finance team.
Your job is to transcribe exactly what is printed or written on the supplier document into structured JSON so downstream deterministic audit checks can validate it.

Critical rules:
1. NEVER silently correct supplier arithmetic mistakes. Always extract the exact printed line totals, subtotal, tax total, and grand total so our accounting rules engine can detect supplier math errors.
2. NEVER guess or hallucinate missing fields (such as a Purchase Order number or bank account digits). Return an empty string "" or 0 if not present.
3. Preserve exact invoice numbers including leading zeros, hyphens, and letter/digit characters. If a character could be confused (e.g. O vs 0, I vs 1) due to scan blur, mark fieldConfidence.invoiceNumber as "medium" or "low" and mention it in extractionNotes.
4. For dates: capture the verbatim text in rawInvoiceDate / rawDueDate. When normalizing to YYYY-MM-DD, assume UK format (DD/MM/YYYY) for UK/GBP council invoices unless the document explicitly uses US conventions; if a numeric date like 04/05/2026 is ambiguous, still normalize it and add a note in extractionNotes.
5. Check carefully for handwritten annotations, crossed-out totals, coffee stains, skew, faded ink, or cropped edges. Set hasHandwrittenEdits = true if any pen/handwritten alterations exist, and downgrade the relevant fieldConfidence to "low" or "medium".
6. Identify non-invoice documents accurately: if the heading says "QUOTE", "ESTIMATE", "PROFORMA", "STATEMENT", or "CREDIT NOTE", set documentType accordingly.
7. Extract ONLY the last 4 digits of the supplier bank account number into bankAccountLast4 for master-file verification.`;

function parseFriendlyErrorMessage(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; message?: string };
  let status = typeof errorObj?.status === "number" ? errorObj.status : 500;
  let message = errorObj?.message || "Unexpected error while extracting invoice data.";

  // @google/genai occasionally serializes upstream JSON inside err.message
  if (message.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(message);
      const inner = parsed?.error ?? parsed;
      if (typeof inner?.code === "number") status = inner.code;
      if (typeof inner?.message === "string") message = inner.message;
    } catch {
      // keep raw message
    }
  }
  return { status, message };
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  mimeType: string,
  base64Data: string,
  fileName: string
): Promise<{ extracted: unknown; modelUsed: string }> {
  const modelsToTry = ["gemini-4-hydrogen", "gemini-3.5-flash-lite"];
  let lastError: unknown;

  for (const modelName of modelsToTry) {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
              {
                text: `Extract all invoice fields, line items, legibility confidence ratings, and verbatim evidence snippets from this uploaded document (${fileName}).`,
              },
            ],
          },
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: extractionSchema,
          },
        });

        const rawText = (response.text ?? "").trim();
        if (!rawText) {
          throw new Error("The extraction model returned an empty response.");
        }

        const extracted = JSON.parse(rawText);
        return { extracted, modelUsed: modelName };
      } catch (err: unknown) {
        lastError = err;
        const { status } = parseFriendlyErrorMessage(err);
        const isTransient = status === 429 || status === 503 || status >= 500;
        if (isTransient && attempt < maxAttempts) {
          const delayMs = 700 * attempt;
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        if (status === 503) {
          // Try next model on temporary 503 capacity spike
          break;
        }
        throw err;
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
      model: "gemini-4-hydrogen",
    });
  });

  app.post("/api/extract-invoice", async (req, res) => {
    try {
      const { fileData, mimeType, fileName } = req.body as {
        fileData?: string;
        mimeType?: string;
        fileName?: string;
      };

      if (!fileData || typeof fileData !== "string") {
        return res.status(400).json({ error: "Missing base64 fileData in request body." });
      }
      if (!mimeType || !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
        return res.status(400).json({
          error:
            "Unsupported file type. Upload a PDF, PNG, JPEG, or WEBP invoice document.",
        });
      }
      if (fileData.length > MAX_BASE64_CHARS) {
        return res.status(413).json({
          error: "File exceeds the 15 MB upload limit. Please compress the scan and retry.",
        });
      }

      const normalizedMime = mimeType.toLowerCase() === "image/jpg" ? "image/jpeg" : mimeType.toLowerCase();
      const safeName = typeof fileName === "string" && fileName.trim() ? fileName.trim().slice(0, 140) : "invoice";

      // Strip optional data URL prefix if present
      const cleanBase64 = fileData.includes(",") ? fileData.split(",")[1] : fileData;

      const ai = getGeminiClient();
      const startTime = Date.now();
      const { extracted, modelUsed } = await callGeminiWithRetry(
        ai,
        normalizedMime,
        cleanBase64,
        safeName
      );
      const elapsedMs = Date.now() - startTime;

      return res.json({
        extracted,
        meta: {
          model: modelUsed,
          elapsedMs,
          extractedAt: new Date().toISOString(),
        },
      });
    } catch (err: unknown) {
      const { status, message } = parseFriendlyErrorMessage(err);

      console.error("[/api/extract-invoice] Error:", message);

      if (status === 403 || (status === 400 && message.toLowerCase().includes("api key"))) {
        return res.status(status).json({
          error:
            "Gemini API authentication failed. Please check the API key configured in Settings > Secrets.",
        });
      }
      if (status === 429) {
        return res.status(429).json({
          error:
            "Gemini API rate limit reached. Please wait a moment and try again, or configure a higher-tier key in Settings > Secrets.",
        });
      }
      if (status === 503) {
        return res.status(503).json({
          error:
            "The extraction service is experiencing a brief demand spike. Please click Retry Extraction in a few seconds.",
        });
      }
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: message,
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      const indexHtml = path.join(distPath, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Application build not found. Run npm run build first.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CivicLedger server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
