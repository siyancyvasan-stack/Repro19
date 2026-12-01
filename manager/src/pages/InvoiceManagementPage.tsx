import React, { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Filter,
  ReceiptText,
  Search,
  WalletCards,
  X,
  CreditCard,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { ManagerLayout } from "../components/layout/ManagerLayout";
import { invoiceApi } from "../services/invoiceApi";
import { useToast } from "../context/ToastContext";
import { useAuth } from "../context/AuthContext";
import { ExportButton } from "../components/common/ExportButton";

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

const statusTone: Record<string, string> = {
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-700",
  PENDING: "border-amber-200 bg-amber-50 text-amber-700",
  PARTIAL: "border-blue-200 bg-blue-50 text-blue-700",
  OVERDUE: "border-rose-200 bg-rose-50 text-rose-700",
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

  const pay = async () => {
    if (!selected) return;
    const amount = Number(window.prompt("Payment amount (LKR)"));
    if (!Number.isFinite(amount) || amount <= 0) return;
    const method =
      window.prompt("Method: CASH, CARD, BANK_TRANSFER or CREDIT") || "CASH";
    try {
      await invoiceApi.payment(selected.id, { amountLkr: amount, method });
      showToast("Payment recorded", "Invoice balance updated.", "success");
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

  // KPI calculations
  const totalInvoiced = data.items.reduce(
    (sum, inv) => sum + Number(inv.totalLkr || 0),
    0,
  );
  const totalPaid = data.items.reduce(
    (sum, inv) => sum + Number(inv.paidLkr || 0),
    0,
  );
  const totalOutstanding = Math.max(0, totalInvoiced - totalPaid);

  return (
    <section className="space-y-5">
      {/* Header */}
      <header className="flex flex-col gap-4 pb-2 border-b border-slate-200/80 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-cyan-700">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-100 text-cyan-800">
              <ReceiptText className="h-4 w-4" />
            </span>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-cyan-800">
              Accounts Receivable
            </p>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-black tracking-tight text-slate-950">
            Invoice Management
          </h1>
          <p className="mt-1 max-w-2xl text-xs sm:text-sm text-slate-500">
            Track invoices, review balances, monitor customer settlements, and record payments.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {user?.role !== "factory_manager" && (
            <ExportButton
              dataset="invoices"
              variant="violet"
              filters={{ search, paymentStatus: status }}
            />
          )}
        </div>
      </header>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Total Invoices
            </span>
            <ReceiptText className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-black text-slate-950">
            {data.items.length}
          </p>
          <span className="mt-1 inline-block text-[11px] font-medium text-slate-400">
            Current page records
          </span>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between text-indigo-600">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Invoiced (Page)
            </span>
            <CreditCard className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-black text-indigo-950">
            {money(totalInvoiced)}
          </p>
          <span className="mt-1 inline-block text-[11px] font-medium text-indigo-500/80">
            Total billing value
          </span>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between text-emerald-600">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Collected
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-black text-emerald-700">
            {money(totalPaid)}
          </p>
          <span className="mt-1 inline-block text-[11px] font-medium text-emerald-600">
            Received payments
          </span>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:p-4 shadow-xs">
          <div className="flex items-center justify-between text-rose-600">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Outstanding
            </span>
            <AlertCircle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-black text-rose-700">
            {money(totalOutstanding)}
          </p>
          <span className="mt-1 inline-block text-[11px] font-medium text-rose-600">
            Pending receivable
          </span>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          void load();
        }}
        className="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3 shadow-xs"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Search invoices</span>
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search invoice number, shop, or salesperson…"
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 text-xs sm:text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </label>
          <label className="relative sm:w-52">
            <span className="sr-only">Filter by status</span>
            <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50/50 pl-9 pr-8 text-xs sm:text-sm font-bold text-slate-700 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            >
              <option value="">All statuses</option>
              {["PAID", "PENDING", "PARTIAL", "OVERDUE"].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            disabled={loading}
            className="h-10 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60"
          >
            {loading ? "Loading…" : "Filter"}
          </button>
        </div>
      </form>

      {/* Main Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                {[
                  "Invoice",
                  "Retailer / Rep",
                  "Issued",
                  "Due",
                  "Total",
                  "Paid",
                  "Balance",
                  "Status",
                  "Actions",
                ].map((heading) => (
                  <th
                    key={heading}
                    className={`px-3.5 py-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 ${
                      heading === "Actions" ? "text-right" : ""
                    } ${["Total", "Paid", "Balance"].includes(heading) ? "text-right" : ""}`}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.items.map((invoice) => {
                const total = Number(invoice.totalLkr || 0);
                const paid = Number(invoice.paidLkr || 0);
                const balance = Math.max(0, total - paid);
                return (
                  <tr
                    key={invoice.id}
                    className="transition hover:bg-indigo-50/30"
                  >
                    <td className="px-3.5 py-2.5">
                      <div className="flex flex-col">
                        <span className="font-mono text-xs font-black text-indigo-700">
                          #{formatInvoiceId(invoice.id)}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {invoice.invoiceNumber}
                        </span>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <p className="font-extrabold text-slate-900 leading-tight">
                        {invoice.order?.shopName || "—"}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                        {invoice.salesperson?.name || "Unassigned"}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-xs text-slate-600">
                      {new Date(invoice.issuedAt).toLocaleDateString()}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-xs text-slate-600">
                      {new Date(invoice.dueAt).toLocaleDateString()}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-mono font-bold text-slate-950">
                      {money(total)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-mono font-bold text-emerald-700">
                      {money(paid)}
                    </td>
                    <td
                      className={`whitespace-nowrap px-3.5 py-2.5 text-right font-mono font-black ${
                        balance > 0 ? "text-rose-700" : "text-slate-400"
                      }`}
                    >
                      {money(balance)}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-black uppercase tracking-wider ${
                          statusTone[invoice.status] ??
                          "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        {invoice.status}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex justify-end gap-1.5">
                        <IconButton
                          label="View invoice"
                          onClick={() =>
                            window.open(`/invoice/${invoice.id}`, "_blank")
                          }
                        >
                          <Eye />
                        </IconButton>
                        <IconButton
                          label="View payments"
                          onClick={() => setSelected(invoice)}
                        >
                          <WalletCards />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile List View */}
        <div className="grid gap-2.5 p-3 md:hidden">
          {data.items.map((invoice) => {
            const total = Number(invoice.totalLkr || 0);
            const paid = Number(invoice.paidLkr || 0);
            const balance = Math.max(0, total - paid);
            return (
              <article
                key={invoice.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-black text-indigo-700">
                        #{formatInvoiceId(invoice.id)}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        ({invoice.invoiceNumber})
                      </span>
                    </div>
                    <h2 className="mt-1 text-sm font-black text-slate-950">
                      {invoice.order?.shopName || "—"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {invoice.salesperson?.name || "Unassigned"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-black uppercase ${
                      statusTone[invoice.status] ?? ""
                    }`}
                  >
                    {invoice.status}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Metric label="Total" value={money(total)} />
                  <Metric label="Balance" value={money(balance)} />
                </div>
                <div className="mt-3 flex justify-end gap-1.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      window.open(`/invoice/${invoice.id}`, "_blank")
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <Eye className="h-3.5 w-3.5 text-slate-500" />
                    <span>View Invoice</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected(invoice)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    <WalletCards className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Payments</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {!loading && data.items.length === 0 && (
          <div className="grid min-h-60 place-items-center p-8 text-center">
            <div>
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-slate-100 text-slate-400">
                <FileText className="h-6 w-6" />
              </span>
              <h2 className="mt-3 text-base font-extrabold text-slate-900">
                No invoices found
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Try adjusting your search criteria or status filter.
              </p>
            </div>
          </div>
        )}

        {/* Footer Pagination */}
        <footer className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3.5 py-2.5 sm:px-4">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((value) => value - 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Previous
          </button>
          <span className="text-xs font-medium text-slate-600">
            Page <b className="font-bold text-slate-950">{page}</b> of{" "}
            <b className="font-bold text-slate-950">
              {Math.max(1, data.pagination.pages)}
            </b>
          </span>
          <button
            type="button"
            disabled={page >= data.pagination.pages || loading}
            onClick={() => setPage((value) => value + 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-100 disabled:opacity-40"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </footer>
      </div>

      {/* Payment History Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onMouseDown={() => setSelected(undefined)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-history-title"
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="flex items-start justify-between border-b border-slate-200 p-5">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-700">
                  Accounts Receivable
                </p>
                <h2
                  id="payment-history-title"
                  className="mt-0.5 text-xl font-black text-slate-950"
                >
                  Payment History
                </h2>
                <p className="mt-0.5 font-mono text-xs font-bold text-indigo-700">
                  #{formatInvoiceId(selected.id)} ({selected.invoiceNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(undefined)}
                aria-label="Close payment history"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="max-h-72 space-y-2 overflow-y-auto p-5">
              {selected.payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div>
                    <p className="text-xs font-black text-slate-900">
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
                <p className="rounded-xl bg-slate-50 p-5 text-center text-xs text-slate-500 italic">
                  No payments recorded yet for this invoice.
                </p>
              )}
            </div>
            <footer className="border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={() => void pay()}
                className="h-10 w-full rounded-xl bg-emerald-600 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700"
              >
                Record Payment
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
};

const IconButton = ({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactElement<{ className?: string }>;
}) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={onClick}
    className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
  >
    {React.cloneElement(children, { className: "h-3.5 w-3.5" })}
  </button>
);

const Metric = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg bg-slate-50 p-2.5">
    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
      {label}
    </p>
    <p className="mt-0.5 text-xs font-black text-slate-900">{value}</p>
  </div>
);

export const InvoiceManagementPage = () => (
  <ManagerLayout wide>
    <div className="w-full max-w-7xl mx-auto space-y-5 pb-8">
      <InvoiceManagementContent />
    </div>
  </ManagerLayout>
);

export default InvoiceManagementPage;
