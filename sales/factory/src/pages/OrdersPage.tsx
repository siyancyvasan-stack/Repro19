import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  ClipboardList,
  Eye,
  Loader2,
  MapPin,
  Search,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { factoryApi, FactoryPage } from "../services/factoryApi";
import { deleteOrder } from "../services/domainApi";
import { downloadFactoryOrdersReport } from "../services/factoryOrdersExport";
import { ExportButton } from "../components/common/ExportButton";
import { Badge } from "../components/common/Badge";
import { Modal } from "../components/common/Modal";
import { useToast } from "../context/ToastContext";

type AnyRow = Record<string, any>;

const titleCase = (value?: string) =>
  (value ?? "—")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const date = (value?: string) =>
  value ? new Date(value).toLocaleDateString() : "—";

const finiteNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const statusTone = (status?: string) => {
  const value = status ?? "";
  if (/(READY|COMPLETED|DELIVERED|GOOD|WORKING|ACTIVE|LIVE)/.test(value))
    return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
  if (/(FAILED|REJECTED|CANCELLED|CRITICAL|ABSENT)/.test(value))
    return "bg-rose-50 text-rose-700 ring-rose-600/20";
  if (/(LOW|PAUSED|BREAK|DELAY|QUALITY)/.test(value))
    return "bg-amber-50 text-amber-700 ring-amber-600/20";
  return "bg-blue-50 text-blue-700 ring-blue-600/20";
};

const Status = ({ value }: { value?: string }) => (
  <span
    className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ring-1 ring-inset ${statusTone(value)}`}
  >
    {titleCase(value)}
  </span>
);

const Card = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <section
    className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}
  >
    {children}
  </section>
);

const Empty = ({ label = "No records found" }) => (
  <div className="grid min-h-40 place-items-center text-sm text-slate-400">
    {label}
  </div>
);

const PageNav = ({
  page,
  pages,
  onPage,
}: {
  page: number;
  pages: number;
  onPage: (page: number) => void;
}) => (
  <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
    <span>
      Page {page} of {pages}
    </span>
    <div className="flex gap-2">
      <button
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
      >
        Previous
      </button>
      <button
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
        className="rounded-lg border px-3 py-1.5 disabled:opacity-40"
      >
        Next
      </button>
    </div>
  </div>
);

const usePage = (loader: (query: string) => Promise<FactoryPage<any>>) => {
  const [data, setData] = useState<FactoryPage<any>>({
    items: [],
    pagination: { page: 1, limit: 20, total: 0, pages: 1 },
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(() => {
    setLoading(true);
    const query = new URLSearchParams({
      page: String(page),
      limit: "20",
      ...(search ? { search } : {}),
      ...(status ? { status } : {}),
    });
    return loader(query.toString())
      .then(setData)
      .finally(() => setLoading(false));
  }, [loader, page, search, status]);

  const removeItem = useCallback(
    (id: string) =>
      setData((current) => {
        const total = Math.max(0, current.pagination.total - 1);
        return {
          items: current.items.filter((item) => item.id !== id),
          pagination: {
            ...current.pagination,
            total,
            pages: Math.max(1, Math.ceil(total / current.pagination.limit)),
          },
        };
      }),
    [],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 250);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  return {
    data,
    search,
    setSearch,
    status,
    setStatus,
    page,
    setPage,
    loading,
    refresh,
    removeItem,
  };
};

export const OrderDetails = ({
  order,
  onClose,
}: {
  order?: AnyRow;
  onClose: () => void;
}) => {
  useEffect(() => {
    if (!order) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [order, onClose]);

  if (!order) return null;

  const quantity =
    order.items?.reduce(
      (sum: number, item: AnyRow) => sum + finiteNumber(item.casesQuantity),
      0,
    ) ?? 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 md:p-6 bg-slate-950/60 backdrop-blur-sm"
      onMouseDown={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-details-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="relative flex flex-col w-full max-w-3xl max-h-[90vh] sm:max-h-[85vh] overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200 !bg-white bg-white text-slate-900 shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-4 sm:px-6 sm:py-4.5 text-white shadow-sm">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-indigo-100">
              Sales order
            </p>
            <h3 id="order-details-title" className="mt-0.5 text-lg sm:text-xl font-black">
              #{order.id.slice(-8).toUpperCase()}
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close order details"
            className="rounded-xl bg-white/15 p-2 transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [UserRound, "Customer", order.shopName],
              [UserRound, "Salesperson", order.agent?.name ?? "—"],
              [CalendarDays, "Order date", date(order.createdAt)],
              [CalendarDays, "Expected ready", date(order.expectedReadyAt)],
            ].map(([Icon, label, value]) => (
              <div key={String(label)} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 sm:p-3.5">
                <Icon className="mb-2 h-4 w-4 text-indigo-500" />
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {label as string}
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900 truncate">
                  {value as React.ReactNode}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 sm:p-5">
              <h4 className="font-extrabold text-slate-900">
                Delivery details
              </h4>
              <div className="mt-3 flex gap-2.5 text-sm text-slate-600">
                <MapPin className="mt-0.5 h-4.5 w-4.5 shrink-0 text-indigo-500" />
                <span className="leading-relaxed">{order.shopAddress || "No address provided"}</span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                <span className="text-slate-500">Payment term</span>
                <b className="text-slate-900">{titleCase(order.paymentTerm)}</b>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/40 p-4 sm:p-5">
              <h4 className="font-extrabold text-slate-900">Order summary</h4>
              <div className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Total quantity</span>
                  <b>{quantity} cases</b>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Priority</span>
                  <Status value={order.priority} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Status</span>
                  <Status value={order.status} />
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2.5">
                  <span className="font-bold text-slate-700">Order total</span>
                  <b className="text-base font-black text-indigo-600">
                    LKR {finiteNumber(order.totalAmountLkr).toLocaleString()}
                  </b>
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3 sm:px-5">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
                Ordered products
              </h4>
            </div>
            <div className="divide-y divide-slate-100">
              {order.items?.map((item: AnyRow) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5 sm:py-3.5 hover:bg-slate-50/60 transition-colors"
                >
                  <div>
                    <p className="font-bold text-slate-900 text-sm">
                      {item.product?.name ?? "Product"}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">
                      {item.product?.sku ?? "No SKU"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-indigo-50 border border-indigo-100 px-3 py-1 font-mono text-xs sm:text-sm font-extrabold text-indigo-700">
                    {item.casesQuantity} cases
                  </span>
                </div>
              ))}
            </div>
          </div>

          {order.remarks && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                Remarks
              </p>
              <p className="mt-1 text-sm text-amber-950">{order.remarks}</p>
            </div>
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-end border-t border-slate-100 bg-slate-50/90 px-5 py-3 sm:px-6">
          <button
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            Close
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
};

export const OrdersContent = () => {
  const page = usePage(factoryApi.orders);
  const { showToast } = useToast();
  const [selectedOrder, setSelectedOrder] = useState<AnyRow>();
  const [orderToDelete, setOrderToDelete] = useState<AnyRow>();
  const [deleting, setDeleting] = useState(false);
  const deleteInFlight = useRef(false);

  const displayOrderId = (id: string) => `#${id.slice(-8).toUpperCase()}`;

  const update = async (id: string, status: string) => {
    await factoryApi.updateOrder(id, status);
    showToast(
      "Order updated",
      `Order moved to ${titleCase(status)}.`,
      "success",
    );
    void page.refresh();
  };

  const confirmDelete = async () => {
    if (!orderToDelete || deleteInFlight.current) return;
    deleteInFlight.current = true;
    setDeleting(true);
    const deletedOrder = orderToDelete;
    try {
      await deleteOrder(deletedOrder.id);
      page.removeItem(deletedOrder.id);
      if (selectedOrder?.id === deletedOrder.id) setSelectedOrder(undefined);
      if (page.data.items.length === 1 && page.page > 1)
        page.setPage(page.page - 1);
      setOrderToDelete(undefined);
      showToast(
        "Order deleted",
        `Order ${displayOrderId(deletedOrder.id)} deleted successfully.`,
        "success",
      );
    } catch {
      showToast(
        "Delete failed",
        "Unable to delete the order. Please try again.",
        "error",
      );
    } finally {
      deleteInFlight.current = false;
      setDeleting(false);
    }
  };

  const filters = [
    ["", "All"],
    ["APPROVED", "Approved"],
    ["PENDING", "Pending"],
    ["IN_PRODUCTION", "In Production"],
    ["DELIVERED", "Delivered"],
  ] as const;

  const orderStatus = (value?: string) => {
    const normalized = titleCase(value);
    if (normalized === "In Production" || normalized === "Production Required")
      return (
        <span className="inline-flex items-center whitespace-nowrap rounded-full border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-700 backdrop-blur-md">
          <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500" />
          {normalized}
        </span>
      );
    if (normalized === "Failed" || normalized === "Rejected")
      return (
        <span className="inline-flex items-center whitespace-nowrap rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-700 backdrop-blur-md">
          <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
          {normalized}
        </span>
      );
    return (
      <Badge
        status={normalized}
        className="!text-emerald-700 [&:has(.bg-amber-400)]:!text-amber-700 [&:has(.bg-rose-400)]:!text-rose-700"
      />
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-cyan-100/80 p-2.5 text-cyan-700">
            <ClipboardList className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-xl font-extrabold text-slate-950">
              Order
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Approved orders entering the factory workflow
            </p>
          </div>
        </div>
        <ExportButton
          dataset="factory_orders"
          pdf
          formats={["csv", "pdf"]}
          disabled={page.loading || page.data.items.length === 0}
          onExport={(format) =>
            downloadFactoryOrdersReport(
              page.data.items,
              format as "csv" | "pdf",
              page.status,
              page.search,
            )
          }
          busyLabel="Preparing export..."
          successMessage="Factory orders exported successfully."
          failureMessage="Unable to export orders. Please try again."
          emptyMessage="No orders available to export."
          formatLabels={{ csv: "Export CSV", pdf: "Export PDF" }}
        />
      </div>

      <Card className="flex flex-col items-stretch justify-between gap-4 p-4 sm:p-5 lg:flex-row lg:items-center">
        <label className="relative block w-full lg:w-96">
          <Search className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
          <input
            value={page.search}
            onChange={(event) => page.setSearch(event.target.value)}
            placeholder="Search Order ID, Customer or Product..."
            className="glass-input min-h-11 w-full rounded-xl py-2.5 pl-11 pr-4 text-sm font-semibold"
          />
        </label>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          {filters.map(([value, label]) => (
            <button
              key={label}
              onClick={() => page.setStatus(value)}
              className={`min-h-10 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition-all ${
                page.status === value
                  ? "bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20"
                  : "bg-slate-900/60 text-slate-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-4 sm:p-6">
        {page.loading ? (
          <div className="grid min-h-48 place-items-center">
            <Loader2 className="h-6 w-6 animate-spin text-cyan-500" />
          </div>
        ) : !page.data.items.length ? (
          <Empty />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-300/80 !bg-slate-100/45 font-sans shadow-lg shadow-slate-300/30 backdrop-blur-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-200/70 backdrop-blur-xl">
                  <tr className="border-b border-slate-300/80 text-xs font-black uppercase tracking-wider text-slate-900">
                    <th className="w-px whitespace-nowrap px-3.5 py-3.5">Order ID</th>
                    <th className="whitespace-nowrap px-3.5 py-3.5">Customer</th>
                    <th className="whitespace-nowrap px-3.5 py-3.5">Product</th>
                    <th className="w-px whitespace-nowrap px-3.5 py-3.5 text-center">Qty</th>
                    <th className="w-px whitespace-nowrap px-3.5 py-3.5">Order Date</th>
                    <th className="w-px whitespace-nowrap px-3.5 py-3.5">Priority</th>
                    <th className="w-px whitespace-nowrap px-3.5 py-3.5">Status</th>
                    <th className="w-px whitespace-nowrap px-3.5 py-3.5">Update Status</th>
                    <th className="w-px whitespace-nowrap px-3.5 py-3.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {page.data.items.map((r, index) => (
                    <tr
                      key={r.id}
                      className={`group ${
                        index % 2 === 0 ? "bg-white/40" : "bg-slate-200/35"
                      } transition-colors duration-150 hover:bg-white/80`}
                    >
                      <td className="w-px whitespace-nowrap px-3.5 py-3.5">
                        <span className="inline-flex whitespace-nowrap rounded-lg border border-cyan-300 bg-cyan-100/80 px-2.5 py-1 font-mono text-xs font-extrabold tracking-wide text-cyan-950">
                          {displayOrderId(r.id)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5">
                        <b className="text-slate-950 text-sm">{r.shopName}</b>
                        <p className="mt-0.5 text-xs font-medium text-slate-500">
                          {r.agent?.name}
                        </p>
                      </td>
                      <td className="px-3.5 py-3.5 font-medium text-slate-700">
                        <div
                          className="max-w-[260px] truncate"
                          title={r.items?.map((x: AnyRow) => x.product.name).join(", ")}
                        >
                          {r.items?.map((x: AnyRow) => x.product.name).join(", ")}
                        </div>
                      </td>
                      <td className="w-px whitespace-nowrap px-3.5 py-3.5 text-center font-bold text-slate-950">
                        {r.items?.reduce(
                          (n: number, x: AnyRow) =>
                            n + Number(x.cases ?? x.casesQuantity ?? 0),
                          0,
                        )}
                      </td>
                      <td className="w-px whitespace-nowrap px-3.5 py-3.5 font-medium text-slate-600 text-xs">
                        {date(r.createdAt)}
                      </td>
                      <td className="w-px whitespace-nowrap px-3.5 py-3.5">
                        <Status value={r.priority} />
                      </td>
                      <td className="w-px whitespace-nowrap px-3.5 py-3.5">
                        {orderStatus(r.status)}
                      </td>
                      <td className="w-px whitespace-nowrap px-3.5 py-3.5">
                        <select
                          aria-label={`Update order ${displayOrderId(r.id)} status`}
                          value={r.status}
                          onChange={(e) => void update(r.id, e.target.value)}
                          className="h-8 rounded-lg border border-slate-300 bg-white/90 px-2 text-xs font-semibold text-slate-800 shadow-sm transition-all hover:border-slate-400 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                        >
                          {[
                            "PRODUCTION_REQUIRED",
                            "IN_PRODUCTION",
                            "QUALITY_CHECK",
                            "READY",
                            "DISPATCHED",
                            "DELIVERED",
                            "CANCELLED",
                          ].map((x) => (
                            <option key={x} value={x}>
                              {titleCase(x)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="w-px whitespace-nowrap px-3.5 py-3.5 text-center">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(r)}
                            title="View Order Details"
                            aria-label={`View order ${displayOrderId(r.id)}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/80 bg-white/90 text-cyan-700 shadow-sm transition-all hover:border-cyan-500 hover:bg-cyan-50 hover:text-cyan-900 focus-visible:ring-2 focus-visible:ring-cyan-500"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setOrderToDelete(r)}
                            title="Delete Order"
                            aria-label={`Delete order ${displayOrderId(r.id)}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-300 bg-rose-50/90 text-rose-600 shadow-sm transition-all hover:border-rose-400 hover:bg-rose-100 hover:text-rose-800 focus-visible:ring-2 focus-visible:ring-rose-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <PageNav
          page={page.page}
          pages={page.data.pagination.pages}
          onPage={page.setPage}
        />
      </Card>

      <Modal
        isOpen={Boolean(orderToDelete)}
        onClose={() => {
          if (!deleteInFlight.current) setOrderToDelete(undefined);
        }}
        title="Delete Order?"
        maxWidth="sm"
      >
        <div className="space-y-5">
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-sm font-medium leading-6 text-slate-700">
            Are you sure you want to delete Order{" "}
            {orderToDelete ? displayOrderId(orderToDelete.id) : ""}? This action
            cannot be undone.
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setOrderToDelete(undefined)}
              className="min-h-11 rounded-xl border border-slate-300 bg-white/80 px-5 text-sm font-extrabold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void confirmDelete()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-extrabold text-white shadow-sm hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : "Delete Order"}
            </button>
          </div>
        </div>
      </Modal>

      <OrderDetails
        order={selectedOrder}
        onClose={() => setSelectedOrder(undefined)}
      />
    </div>
  );
};

export const OrdersPage = () => {
  return (
    <FactoryLayout>
      <OrdersContent />
    </FactoryLayout>
  );
};

export default OrdersPage;
