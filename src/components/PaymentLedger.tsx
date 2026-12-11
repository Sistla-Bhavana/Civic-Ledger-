import { useMemo, useState } from "react";
import { Download, RotateCcw, Search } from "lucide-react";
import type { LedgerEntry, LedgerStatus } from "../types/invoice";
import { exportLedgerToCsv, formatMoney } from "../lib/verification";

interface PaymentLedgerProps {
  entries: LedgerEntry[];
  highlightedId: string | null;
  onClearHighlight: () => void;
  onMarkPaid: (id: string) => void;
  onResetDemoLedger: () => void;
}

const STATUS_FILTERS: Array<{ value: "all" | LedgerStatus; label: string }> = [
  { value: "all", label: "All" },
  { value: "approved", label: "Approved" },
  { value: "paid", label: "Paid" },
  { value: "on_hold", label: "On Hold" },
  { value: "rejected", label: "Rejected" },
];

function statusLabel(status: LedgerStatus): { text: string; className: string } {
  switch (status) {
    case "paid":
      return { text: "Paid", className: "text-emerald-700 font-medium" };
    case "approved":
      return { text: "Approved", className: "text-[#0F2A4A] font-medium" };
    case "on_hold":
      return { text: "On Hold", className: "text-amber-700 font-medium" };
    case "rejected":
      return { text: "Rejected", className: "text-red-700 font-medium" };
  }
}

export function PaymentLedger({
  entries,
  highlightedId,
  onClearHighlight,
  onMarkPaid,
  onResetDemoLedger,
}: PaymentLedgerProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LedgerStatus>("all");
  const [selectedId, setSelectedId] = useState<string | null>(highlightedId);

  const activeSelectedId = highlightedId || selectedId;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (statusFilter !== "all" && entry.status !== statusFilter) return false;
      if (!q) return true;
      return (
        entry.vendorName.toLowerCase().includes(q) ||
        entry.invoiceNumber.toLowerCase().includes(q) ||
        entry.purchaseOrderNumber.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q)
      );
    });
  }, [entries, search, statusFilter]);

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === activeSelectedId) || null,
    [entries, activeSelectedId]
  );

  const totals = useMemo(() => {
    const approvedSum = entries
      .filter((e) => e.status === "approved")
      .reduce((s, e) => s + e.totalAmount, 0);
    const paidSum = entries
      .filter((e) => e.status === "paid")
      .reduce((s, e) => s + e.totalAmount, 0);
    const holdCount = entries.filter((e) => e.status === "on_hold").length;
    return { approvedSum, paidSum, holdCount };
  }, [entries]);

  const handleExportCsv = () => {
    const csv = exportLedgerToCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `council-payment-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Payment Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Active council invoice register used live for exact and near-duplicate detection before payment release.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetDemoLedger}
            className="px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Seed Data</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F2A4A] hover:bg-[#173A63] rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Payment CSV</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-4 border-y border-slate-200">
        <div>
          <div className="text-xs text-slate-500">Total Records</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
            {entries.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Approved (Ready for BACS)</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-[#0F2A4A]">
            {formatMoney(totals.approvedSum)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Settled / Paid</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-emerald-700">
            {formatMoney(totals.paidSum)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">On Hold for Query</div>
          <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-amber-700">
            {totals.holdCount}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === f.value
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendor, invoice #, PO..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-md text-slate-900"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Ledger ID</th>
                <th className="py-2.5 px-4">Supplier</th>
                <th className="py-2.5 px-4">Invoice #</th>
                <th className="py-2.5 px-4">PO #</th>
                <th className="py-2.5 px-4">Invoice Date</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                    No ledger invoices match the current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => {
                  const st = statusLabel(entry.status);
                  const isHighlighted = entry.id === activeSelectedId;
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => {
                        onClearHighlight();
                        setSelectedId(entry.id === selectedId ? null : entry.id);
                      }}
                      className={`cursor-pointer transition-colors ${
                        isHighlighted
                          ? "bg-slate-100/90"
                          : "hover:bg-slate-50/80"
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {entry.id}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {entry.vendorName}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                        {entry.invoiceNumber}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {entry.purchaseOrderNumber || "—"}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {entry.invoiceDate}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-sm font-medium tabular-nums text-right text-slate-900 whitespace-nowrap">
                        {formatMoney(entry.totalAmount, entry.currency)}
                      </td>
                      <td className="py-2.5 px-4 text-xs whitespace-nowrap">
                        <span className={st.className}>{st.text}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Audit Detail Drawer/Section */}
      {selectedEntry && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-slate-500">
                {selectedEntry.id} · {selectedEntry.fileName}
              </div>
              <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                {selectedEntry.vendorName} — {selectedEntry.invoiceNumber}
              </h2>
            </div>
            {selectedEntry.status === "approved" && (
              <button
                type="button"
                onClick={() => onMarkPaid(selectedEntry.id)}
                className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap"
              >
                Mark Paid (BACS Settled)
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs border-t border-slate-200 pt-4">
            <div>
              <div className="text-slate-500">Net / Tax / Gross</div>
              <div className="mt-1 font-mono tabular-nums text-slate-900">
                {formatMoney(selectedEntry.subtotal, selectedEntry.currency)} +{" "}
                {formatMoney(selectedEntry.taxTotal, selectedEntry.currency)} ={" "}
                <strong>{formatMoney(selectedEntry.totalAmount, selectedEntry.currency)}</strong>
              </div>
            </div>
            <div>
              <div className="text-slate-500">Bank Remittance</div>
              <div className="mt-1 font-mono text-slate-900">
                {selectedEntry.bankAccountLast4
                  ? `****${selectedEntry.bankAccountLast4}`
                  : "ERP Master File"}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Reviewed By</div>
              <div className="mt-1 text-slate-900">{selectedEntry.reviewedBy}</div>
            </div>
            <div>
              <div className="text-slate-500">Reviewed Timestamp</div>
              <div className="mt-1 font-mono text-slate-700">
                {new Date(selectedEntry.reviewedAt).toLocaleString("en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-700 border-t border-slate-200 pt-3 flex flex-wrap gap-x-6 gap-y-2">
            <div>
              <span className="text-slate-500">Clerk Notes: </span>
              <span>{selectedEntry.clerkNotes || "None recorded."}</span>
            </div>
            {selectedEntry.editedFields.length > 0 && (
              <div>
                <span className="text-slate-500">Clerk Edited Fields: </span>
                <span className="font-mono text-[#0F2A4A]">
                  {selectedEntry.editedFields.join(", ")}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
