import { ArrowRight } from "lucide-react";
import type {
  ApprovedSupplier,
  CouncilPolicy,
  QuestionAssumptionItem,
  VerificationLogItem,
} from "../types/invoice";
import { formatMoney } from "../lib/verification";

interface QuestionsAssumptionsViewProps {
  items: QuestionAssumptionItem[];
  policy: CouncilPolicy;
  suppliers: ApprovedSupplier[];
  onUpdatePolicy: (patch: Partial<CouncilPolicy>) => void;
}

export function QuestionsAssumptionsView({
  items,
  policy,
  suppliers,
  onUpdatePolicy,
}: QuestionsAssumptionsViewProps) {
  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
          Questions & Assumptions for the Council
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          Discovery questions we would ask the City Council accounts team before production rollout, paired with the explicit assumptions encoded into this workbench (also documented in <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">QUESTIONS_AND_ASSUMPTIONS.md</code>).
        </p>
      </div>

      {/* Live Configurable Council Policy Assumptions */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Active Policy Assumptions (Live-Editable)
          </h2>
          <span className="text-xs text-slate-500">
            Changes immediately apply to verification checks
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mandatory PO Threshold (£)
            </label>
            <input
              type="number"
              min={0}
              step={50}
              value={policy.poRequiredThreshold}
              onChange={(e) =>
                onUpdatePolicy({ poRequiredThreshold: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Dual Sign-Off Threshold (£)
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={policy.dualSignoffThreshold}
              onChange={(e) =>
                onUpdatePolicy({ dualSignoffThreshold: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Near-Duplicate Window (Days)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              value={policy.duplicateDateWindowDays}
              onChange={(e) =>
                onUpdatePolicy({ duplicateDateWindowDays: Number(e.target.value) || 14 })
              }
              className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Stale Invoice Window (Days)
            </label>
            <input
              type="number"
              min={30}
              max={730}
              value={policy.staleInvoiceDays}
              onChange={(e) =>
                onUpdatePolicy({ staleInvoiceDays: Number(e.target.value) || 180 })
              }
              className="w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
            />
          </div>
        </div>
      </div>

      {/* Structured Q&A List */}
      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
        {items.map((item, idx) => (
          <div key={item.id} className="p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                0{idx + 1}. {item.topic}
              </h3>
              <span className="text-xs font-mono text-slate-400">{item.id}</span>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-500">
                Question for the Council
              </div>
              <p className="text-sm text-slate-900 font-medium">{item.question}</p>
              <p className="text-xs text-slate-600">{item.whyItMatters}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
              <div>
                <div className="font-semibold text-slate-700 mb-1">Working Assumption</div>
                <p className="text-slate-600 leading-relaxed">{item.assumption}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">How It Works in CivicLedger</div>
                <p className="text-slate-600 leading-relaxed">{item.impactInTool}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Seeded Approved Supplier Register Reference */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Seeded Approved Supplier Master File ({suppliers.length} suppliers)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Used to validate vendor registration and catch altered bank account digits (last-4 only). Currently enforcing PO above {formatMoney(policy.poRequiredThreshold)} and dual sign-off above {formatMoney(policy.dualSignoffThreshold)}.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
                <th className="py-2.5 px-4">Supplier ID</th>
                <th className="py-2.5 px-4">Legal Name</th>
                <th className="py-2.5 px-4">Department</th>
                <th className="py-2.5 px-4">VAT Reg</th>
                <th className="py-2.5 px-4 text-right">Verified Bank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{s.id}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{s.name}</td>
                  <td className="py-2.5 px-4 text-slate-600">{s.department}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{s.vatNumber}</td>
                  <td className="py-2.5 px-4 font-mono text-right text-slate-900">
                    {s.sortCode} · ****{s.bankAccountLast4}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface VerificationLogViewProps {
  entries: VerificationLogItem[];
  onRunSampleLive: (sampleId: string) => void;
}

export function VerificationLogView({
  entries,
  onRunSampleLive,
}: VerificationLogViewProps) {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
          Verification Log ({entries.length} Test Invoices)
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          Audit log documenting {entries.length} test invoices — spanning clean digital PDFs, exact &amp; fuzzy duplicates, coffee-stained skewed scans with supplier arithmetic errors, faded handwritten alterations, bank-redirection fraud, and a non-invoice statement — including what broke in early iterations and how each failure mode was checked and mitigated (also in <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">VERIFICATION_LOG.md</code>).
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
        {entries.map((entry) => (
          <div key={entry.id} className="p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-medium text-slate-700">{entry.id}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      entry.finalVerdict === "safe_to_approve"
                        ? "text-emerald-700 font-semibold"
                        : entry.finalVerdict === "blocked"
                          ? "text-red-700 font-semibold"
                          : "text-amber-700 font-semibold"
                    }
                  >
                    {entry.finalVerdict === "safe_to_approve"
                      ? "Safe to Approve"
                      : entry.finalVerdict === "blocked"
                        ? "Blocked"
                        : "Needs Human Review"}
                  </span>
                </div>
                <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                  {entry.invoiceLabel}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{entry.documentCondition}</p>
              </div>

              <button
                type="button"
                onClick={() => onRunSampleLive(entry.sampleId)}
                className="px-3 py-1.5 text-xs font-medium text-[#0F2A4A] bg-white border border-slate-300 hover:border-[#0F2A4A] hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Run Live Test</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs">
              <div>
                <div className="font-semibold text-slate-700 mb-1">Ground Truth</div>
                <p className="text-slate-600 leading-relaxed font-mono text-[11px]">
                  {entry.groundTruthSummary}
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-700 mb-1">Observed AI Extraction</div>
                <p className="text-slate-600 leading-relaxed">{entry.aiExtractionResult}</p>
              </div>
              <div>
                <div className="font-semibold text-amber-800 mb-1">
                  What Went Wrong / Edge Case Found
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {entry.whatWentWrongOrEdgeCase}
                </p>
              </div>
              <div>
                <div className="font-semibold text-emerald-800 mb-1">
                  How We Checked &amp; Mitigated It
                </div>
                <p className="text-slate-700 leading-relaxed">
                  {entry.howCheckedAndMitigated}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
