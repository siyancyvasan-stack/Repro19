import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  DollarSign,
  Download,
  Eye,
  FileText,
  Filter,
  Printer,
  ReceiptText,
  RefreshCw,
  Search,
  WalletCards,
  X,
} from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { invoiceApi } from "../services/invoiceApi";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { ExportButton } from "../components/common/ExportButton";
import { Heading } from "../components/factory/portalShared";

type Invoice = {
  id: string;
  invoiceNumber: string;
  issuedAt: string;
  dueAt: string;
  totalLkr: number | string;
  paidLkr: number | string;
  status: string;
  order: { shopName: string };
  salesperson: { name: string };
  payments: Array<{
    id: string;
    paidAt: string;
    method: string;
    amountLkr: number | string;
  }>;
};

type InvoiceList = {
  items: Invoice[];
  pagination: { page: number; pages: number };
};

const money = (value: number | string) =>
  `LKR ${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatInvoiceId = (id?: string) => {
  if (!id) return "0000000";
  const digits = id.replace(/\D/g, "");
  if (digits.length >= 7) return digits.slice(-7);
  return id.slice(-7).padStart(7, "0");
};

const displayInvoiceNumber = (invoice: Pick<Invoice, "id" | "invoiceNumber">) =>
  invoice.invoiceNumber || formatInvoiceId(invoice.id);

const statusTone: Record<string, string> = {
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-800",
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  PARTIAL: "border-blue-200 bg-blue-50 text-blue-800",
  OVERDUE: "border-rose-200 bg-rose-50 text-rose-800",
};

export const InvoiceManagementContent = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [data, setData] = useState<InvoiceList>({
    items: [],
    pagination: { page: 1, pages: 1 },
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Invoice>();
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const result = await invoiceApi.list(
        new URLSearchParams({
          page: String(page),
          limit: "20",
          search,
          ...(status ? { status } : {}),
        }).toString(),
      );
      setData(result as InvoiceList);
    } catch (error) {
      showToast(
        "Invoices unavailable",
        error instanceof Error ? error.message : "Please try again.",
        "error",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [page, status]);

  const viewInvoice = (invoice: Invoice) => {
    window.open(`/invoice/${encodeURIComponent(invoice.id)}`, "_blank", "noopener,noreferrer");
  };

  const pdf = async (invoice: Invoice, print = false) => {
    try {
      const blob = await invoiceApi.pdf(invoice.id);
      const url = URL.createObjectURL(blob);
      const win = window.open(url, "_blank", "noopener,noreferrer");
      if (print) win?.addEventListener("load", () => win.print());
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      showToast(
        "Invoice unavailable",
        error instanceof Error ? error.message : "Could not open the invoice.",
        "error",
      );
    }
  };

  const pay = async () => {
    if (!selected) return;
    const amountStr = window.prompt("Payment amount (LKR)");
    if (!amountStr) return;
    const amount = Number(amountStr);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Invalid amount", "Please enter a valid positive number.", "error");
      return;
    }
    const method =
      window.prompt("Method: CASH, CARD, BANK_TRANSFER or CREDIT") || "CASH";
    try {
      await invoiceApi.payment(selected.id, { amountLkr: amount, method });
      showToast("Payment recorded", "Invoice balance updated successfully.", "success");
      setSelected(undefined);
      await load();
    } catch (error) {
      showToast(
        "Payment failed",
        error instanceof Error ? error.message : "Please try again.",
        "error",
      );
    }
  };

  // Aggregate metrics
  const totals = useMemo(() => {
    let totalInvoiced = 0;
    let totalPaid = 0;
    let totalBalance = 0;
    let overdueCount = 0;

    data.items.forEach((item) => {
      const total = Number(item.totalLkr) || 0;
      const paid = Number(item.paidLkr) || 0;
      const balance = Math.max(0, total - paid);
      totalInvoiced += total;
      totalPaid += paid;
      totalBalance += balance;
      if (item.status === "OVERDUE" || (balance > 0 && new Date(item.dueAt) < new Date())) {
        overdueCount++;
      }
    });

    return { totalInvoiced, totalPaid, totalBalance, overdueCount };
  }, [data.items]);

  return (
    <div className="space-y-6">
      {/* Header with Export & Refresh */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          icon={ReceiptText}
          title="Invoice Management"
          subtitle="Track accounts receivable, review payment balances, and export documents"
        />
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {user?.role !== "factory_manager" && (
            <ExportButton
              dataset="invoices"
              variant="violet"
              filters={{ search, paymentStatus: status }}
            />
          )}
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Refresh invoices"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Invoices */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <ReceiptText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Total Invoices
            </p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-black text-slate-900">
                {data.items.length}
              </span>
              <span className="text-xs font-medium text-slate-500">records</span>
            </div>
          </div>
        </div>

        {/* Total Invoiced */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
            <DollarSign className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Total Invoiced
            </p>
            <p className="mt-0.5 truncate font-mono text-lg font-black text-slate-900">
              LKR {totals.totalInvoiced.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </p>
          </div>
        </div>

        {/* Collected */}
        <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Total Paid
            </p>
            <p className="mt-0.5 truncate font-mono text-lg font-black text-emerald-700">
              LKR {totals.totalPaid.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </p>
          </div>
        </div>

        {/* Outstanding Balance */}
        <div
          className={`flex items-center gap-3.5 rounded-2xl border p-4 shadow-xs ${
            totals.totalBalance > 0
              ? "border-rose-200/90 bg-rose-50/40"
              : "border-slate-200/90 bg-white"
          }`}
        >
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              totals.totalBalance > 0
                ? "bg-rose-100 text-rose-600"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <AlertCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p
              className={`text-[11px] font-extrabold uppercase tracking-wider ${
                totals.totalBalance > 0 ? "text-rose-700" : "text-slate-400"
              }`}
            >
              Outstanding Due
            </p>
            <p
              className={`mt-0.5 truncate font-mono text-lg font-black ${
                totals.totalBalance > 0 ? "text-rose-700" : "text-slate-900"
              }`}
            >
              LKR {totals.totalBalance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </p>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        {/* Status quick filter tabs */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          {[
            { id: "", label: "All" },
            { id: "PENDING", label: "Pending" },
            { id: "PARTIAL", label: "Partial" },
            { id: "PAID", label: "Paid" },
            { id: "OVERDUE", label: "Overdue" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setStatus(item.id);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 transition ${
                status === item.id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "border border-slate-200 bg-slate-50/80 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Search input form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void load();
          }}
          className="flex flex-1 items-center gap-2 lg:max-w-md lg:justify-end"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice #, shop, salesperson…"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-xs sm:text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                  void load();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-9 shrink-0 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50"
          >
            Search
          </button>
        </form>
      </div>

      {/* Main Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="w-px whitespace-nowrap px-4 py-2.5">Invoice #</th>
                <th className="px-4 py-2.5">Shop / Salesperson</th>
                <th className="w-px whitespace-nowrap px-3.5 py-2.5">Issued Date</th>
                <th className="w-px whitespace-nowrap px-3.5 py-2.5">Due Date</th>
                <th className="w-px whitespace-nowrap px-3.5 py-2.5 text-right">Total</th>
                <th className="w-px whitespace-nowrap px-3.5 py-2.5 text-right">Paid</th>
                <th className="w-px whitespace-nowrap px-3.5 py-2.5 text-right">Balance</th>
                <th className="w-px whitespace-nowrap px-3.5 py-2.5 text-center">Status</th>
                <th className="w-px whitespace-nowrap px-4 py-2.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((invoice, index) => {
                const total = Number(invoice.totalLkr) || 0;
                const paid = Number(invoice.paidLkr) || 0;
                const balance = Math.max(0, total - paid);
                const isOverdue =
                  invoice.status === "OVERDUE" ||
                  (balance > 0 && new Date(invoice.dueAt) < new Date());

                return (
                  <tr
                    key={invoice.id}
                    className={`group transition-colors duration-150 hover:bg-slate-50/70 ${
                      index % 2 === 1 ? "bg-slate-50/30" : "bg-white"
                    }`}
                  >
                    <td className="w-px whitespace-nowrap px-4 py-2.5">
                      <button type="button" onClick={() => viewInvoice(invoice)} className="inline-flex rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-1 font-mono text-xs font-black text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100">
                        {displayInvoiceNumber(invoice)}
                      </button>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="min-w-[180px]">
                        <p className="font-bold text-slate-900 leading-snug">
                          {invoice.order?.shopName || "—"}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-slate-500">
                          {invoice.salesperson?.name || "Unassigned"}
                        </p>
                      </div>
                    </td>
                    <td className="w-px whitespace-nowrap px-3.5 py-2.5 text-xs font-medium text-slate-600">
                      {invoice.issuedAt
                        ? new Date(invoice.issuedAt).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="w-px whitespace-nowrap px-3.5 py-2.5 text-xs font-medium">
                      <span
                        className={
                          isOverdue && balance > 0
                            ? "font-bold text-rose-600"
                            : "text-slate-600"
                        }
                      >
                        {invoice.dueAt
                          ? new Date(invoice.dueAt).toLocaleDateString()
                          : "—"}
                      </span>
                    </td>
                    <td className="w-px whitespace-nowrap px-3.5 py-2.5 text-right font-mono text-sm font-bold text-slate-900">
                      {money(invoice.totalLkr)}
                    </td>
                    <td className="w-px whitespace-nowrap px-3.5 py-2.5 text-right font-mono text-sm font-semibold text-emerald-700">
                      {money(invoice.paidLkr)}
                    </td>
                    <td
                      className={`w-px whitespace-nowrap px-3.5 py-2.5 text-right font-mono text-sm font-black ${
                        balance > 0 ? "text-rose-700" : "text-slate-500"
                      }`}
                    >
                      {money(balance)}
                    </td>
                    <td className="w-px whitespace-nowrap px-3.5 py-2.5 text-center">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide ${
                          statusTone[invoice.status] ??
                          "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        {invoice.status}
                      </span>
                    </td>
                    <td className="w-px whitespace-nowrap px-4 py-2.5 text-center">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          title="View Invoice"
                          aria-label={`View Invoice #${formatInvoiceId(invoice.id)}`}
                          onClick={() => viewInvoice(invoice)}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-100 hover:text-indigo-900"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="View payments"
                          aria-label={`View payments for #${formatInvoiceId(invoice.id)}`}
                          onClick={() => setSelected(invoice)}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-100 hover:text-emerald-900"
                        >
                          <WalletCards className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile View */}
        <div className="grid gap-3 p-3.5 md:hidden">
          {data.items.map((invoice) => {
            const balance = Math.max(
              0,
              Number(invoice.totalLkr || 0) - Number(invoice.paidLkr || 0),
            );
            return (
              <article
                key={invoice.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <button type="button" onClick={() => viewInvoice(invoice)} className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-black text-indigo-700 hover:bg-indigo-100">
                      {displayInvoiceNumber(invoice)}
                    </button>
                    <h4 className="mt-1.5 font-extrabold text-slate-950 text-sm">
                      {invoice.order?.shopName}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {invoice.salesperson?.name || "Unassigned"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${
                      statusTone[invoice.status] ?? ""
                    }`}
                  >
                    {invoice.status}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="font-extrabold uppercase text-[10px] text-slate-400">Total</p>
                    <p className="mt-0.5 font-mono font-bold text-slate-900">
                      {money(invoice.totalLkr)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2">
                    <p className="font-extrabold uppercase text-[10px] text-slate-400">Balance</p>
                    <p
                      className={`mt-0.5 font-mono font-bold ${
                        balance > 0 ? "text-rose-700" : "text-slate-600"
                      }`}
                    >
                      {money(balance)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    title="View Invoice"
                    aria-label={`View Invoice #${formatInvoiceId(invoice.id)}`}
                    onClick={() => viewInvoice(invoice)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="View payments"
                    onClick={() => setSelected(invoice)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  >
                    <WalletCards className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Empty state */}
        {!loading && data.items.length === 0 && (
          <div className="grid min-h-60 place-items-center p-8 text-center">
            <div>
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                <FileText className="h-6 w-6" />
              </span>
              <h4 className="mt-3 text-base font-extrabold text-slate-900">
                No invoices found
              </h4>
              <p className="mt-1 text-xs text-slate-500">
                Try adjusting your search criteria or status filter.
              </p>
            </div>
          </div>
        )}

        {/* Pagination Footer */}
        <footer className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 sm:px-5">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((value) => value - 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Previous
          </button>
          <span className="text-xs font-semibold text-slate-600">
            Page <b className="text-slate-950">{page}</b> of{" "}
            <b className="text-slate-950">
              {Math.max(1, data.pagination.pages)}
            </b>
          </span>
          <button
            type="button"
            disabled={page >= data.pagination.pages || loading}
            onClick={() => setPage((value) => value + 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-100 disabled:opacity-40"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </footer>
      </div>

      {/* Payment History Popup Modal (fits on screen) */}
      {selected && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-sm"
          onMouseDown={() => setSelected(undefined)}
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-history-title"
            className="relative flex flex-col w-full max-w-lg max-h-[88vh] overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200 !bg-white bg-white text-slate-900 shadow-2xl"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="flex shrink-0 items-start justify-between border-b border-slate-100 bg-slate-50/70 p-4 sm:p-5">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600">
                  Accounts Receivable
                </p>
                <h3
                  id="payment-history-title"
                  className="mt-0.5 text-lg sm:text-xl font-black text-slate-950"
                >
                  Payment History
                </h3>
                <p className="mt-1 font-mono text-xs font-bold text-indigo-700">
                  #{formatInvoiceId(selected.id)} • {selected.order?.shopName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(undefined)}
                aria-label="Close payment history"
                className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-2.5">
              {/* Payment Summary */}
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                <div>
                  <span className="text-slate-400 font-extrabold uppercase text-[10px]">Total Invoice</span>
                  <p className="font-mono font-bold text-slate-900 text-sm mt-0.5">
                    {money(selected.totalLkr)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-extrabold uppercase text-[10px]">Remaining Balance</span>
                  <p className="font-mono font-bold text-rose-700 text-sm mt-0.5">
                    {money(
                      Math.max(
                        0,
                        Number(selected.totalLkr || 0) - Number(selected.paidLkr || 0),
                      ),
                    )}
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Transactions ({selected.payments.length})
                </p>
                {selected.payments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 hover:bg-slate-50/60 transition"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        {payment.method.replaceAll("_", " ")}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {new Date(payment.paidAt).toLocaleString()}
                      </p>
                    </div>
                    <b className="whitespace-nowrap font-mono text-xs font-black text-emerald-700">
                      {money(payment.amountLkr)}
                    </b>
                  </div>
                ))}
                {selected.payments.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500">
                    No payments recorded yet for this invoice.
                  </p>
                )}
              </div>
            </div>

            <footer className="shrink-0 border-t border-slate-100 bg-slate-50/80 p-4 sm:p-5">
              <button
                type="button"
                onClick={() => void pay()}
                className="h-10 w-full rounded-xl bg-emerald-600 text-xs sm:text-sm font-extrabold text-white shadow-md shadow-emerald-200 transition hover:bg-emerald-700 focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                Record Payment
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
};

export const InvoiceManagementPage = () => (
  <FactoryLayout>
    <InvoiceManagementContent />
  </FactoryLayout>
);

export default InvoiceManagementPage;
