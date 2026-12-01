import React, {
  FormEvent,
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Factory,
  CalendarDays,
  Eye,
  FileText,
  Gauge,
  Loader2,
  MapPin,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  Settings,
  Store,
  Trash2,
  Truck,
  UserRound,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import {
  factoryApi,
  FactoryDashboard,
  FactoryPage,
} from "../services/factoryApi";
import { deleteOrder, loadAgents } from "../services/domainApi";
import { useLiveAgentTracking } from "../hooks/useLiveAgentTracking";
import { Agent } from "../types";
import { ProfileAvatar } from "../components/common/ProfileAvatar";
import { useToast } from "../context/ToastContext";
const FactoryDashboardContent = lazy(() =>
  import("./FactoryDashboardPage").then((m) => ({ default: m.FactoryDashboardContent })),
);
const InvoiceManagementContent = lazy(() =>
  import("./InvoiceManagementPage").then((m) => ({ default: m.InvoiceManagementContent })),
);
const OrdersContent = lazy(() =>
  import("./OrdersPage").then((m) => ({ default: m.OrdersContent })),
);
const ProductionContent = lazy(() =>
  import("./ProductionPage").then((m) => ({ default: m.ProductionContent })),
);
const ProductsContent = lazy(() =>
  import("./ProductsPage").then((m) => ({ default: m.ProductsContent })),
);
const InventoryContent = lazy(() =>
  import("./InventoryPage").then((m) => ({ default: m.InventoryContent })),
);
const MembersContent = lazy(() =>
  import("./MembersPage").then((m) => ({ default: m.MembersContent })),
);
const DispatchContent = lazy(() =>
  import("./DispatchPage").then((m) => ({ default: m.DispatchContent })),
);
const SalesTrackingContent = lazy(() =>
  import("./SalesTrackingPage").then((m) => ({ default: m.SalesTrackingContent })),
);
const RetailersContent = lazy(() =>
  import("./RetailersPage").then((m) => ({ default: m.RetailersContent })),
);
const ReportsContent = lazy(() =>
  import("./ReportsPage").then((m) => ({ default: m.ReportsPage })),
);
const NotificationsContent = lazy(() =>
  import("./NotificationsPage").then((m) => ({ default: m.NotificationsPage })),
);
const SettingsContent = lazy(() =>
  import("./SettingsPage").then((m) => ({ default: m.SettingsContent })),
);
const ContactsContent = lazy(() =>
  import("./ContactsPage").then((m) => ({ default: m.ContactsContent })),
);
import { ExportButton } from "../components/common/ExportButton";
import { Badge } from "../components/common/Badge";
import { downloadProductionReport } from "../services/productionExport";
import { downloadFactoryOrdersReport } from "../services/factoryOrdersExport";
import { Modal } from "../components/common/Modal";

export const getProductImageUrl = (url?: string | null) => {
  if (!url) return "";
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:") ||
    url.startsWith("blob:")
  ) {
    return url;
  }
  return `https://api.reproutes.com${url.startsWith("/") ? "" : "/"}${url}`;
};

const InteractiveCityMap = lazy(() =>
  import("../components/map/InteractiveCityMap").then((module) => ({
    default: module.InteractiveCityMap,
  })),
);
type Section =
  | "dashboard"
  | "orders"
  | "production"
  | "products"
  | "inventory"
  | "members"
  | "dispatch"
  | "sales-tracking"
  | "retailers"
  | "contacts"
  | "invoices"
  | "reports"
  | "notifications"
  | "settings";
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
const safeNode = (value: React.ReactNode) =>
  typeof value === "number" && !Number.isFinite(value) ? "—" : value;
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
  key?: React.Key;
}) => (
  <section
    className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}
  >
    {children}
  </section>
);
const Heading = ({
  icon: Icon,
  title,
  subtitle,
  action,
}: {
  icon: React.ElementType;
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) => (
  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
    <div className="flex items-start gap-3">
      <span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <h2 className="text-xl font-extrabold text-slate-950">{title}</h2>
        <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
      </div>
    </div>
    {action}
  </div>
);
const Empty = ({ label = "No records found" }) => (
  <div className="grid min-h-40 place-items-center text-sm text-slate-400">
    {label}
  </div>
);
const SearchBox = ({
  value,
  onChange,
  placeholder = "Search records…",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) => (
  <label className="relative block w-full sm:w-72">
    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500"
    />
  </label>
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
  const refresh = React.useCallback(() => {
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
  const removeItem = React.useCallback(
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

const Table = ({
  columns,
  rows,
  loading,
}: {
  columns: Array<[string, (row: AnyRow) => React.ReactNode]>;
  rows: AnyRow[];
  loading?: boolean;
}) => (
  <div className="overflow-x-auto">
    {loading ? (
      <div className="grid min-h-48 place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
      </div>
    ) : !rows.length ? (
      <Empty />
    ) : (
      <table className="w-full min-w-[800px] text-left">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80">
            {columns.map(([label]) => (
              <th
                key={label}
                className="px-5 py-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-500"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className="border-b border-slate-100 text-sm hover:bg-slate-50"
            >
              {columns.map(([label, render]) => (
                <td key={label} className="px-5 py-4 text-slate-600">
                  {safeNode(render(row))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </div>
);

const OrderDetails = ({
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
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/55 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-details-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="my-6 w-full max-w-3xl overflow-hidden rounded-3xl border border-white bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 text-white">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-100">
              Sales order
            </p>
            <h3 id="order-details-title" className="mt-1 text-xl font-black">
              #{order.id.slice(-8).toUpperCase()}
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close order details"
            className="rounded-xl bg-white/15 p-2 transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="space-y-5 p-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [UserRound, "Customer", order.shopName],
              [UserRound, "Salesperson", order.agent?.name ?? "—"],
              [CalendarDays, "Order date", date(order.createdAt)],
              [CalendarDays, "Expected ready", date(order.expectedReadyAt)],
            ].map(([Icon, label, value]) => (
              <div key={String(label)} className="rounded-2xl bg-slate-50 p-4">
                <Icon className="mb-3 h-5 w-5 text-indigo-500" />
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {label as string}
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {value as React.ReactNode}
                </p>
              </div>
            ))}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 p-5">
              <h4 className="font-extrabold text-slate-900">
                Delivery details
              </h4>
              <div className="mt-4 flex gap-3 text-sm text-slate-600">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-indigo-500" />
                <span>{order.shopAddress || "No address provided"}</span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
                <span className="text-slate-500">Payment term</span>
                <b className="text-slate-900">{titleCase(order.paymentTerm)}</b>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 p-5">
              <h4 className="font-extrabold text-slate-900">Order summary</h4>
              <div className="mt-4 space-y-3 text-sm">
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
                <div className="flex justify-between border-t border-slate-100 pt-3">
                  <span className="font-bold text-slate-700">Order total</span>
                  <b className="text-base text-indigo-600">
                    LKR {finiteNumber(order.totalAmountLkr).toLocaleString()}
                  </b>
                </div>
              </div>
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
              <h4 className="font-extrabold text-slate-900">
                Ordered products
              </h4>
            </div>
            <div className="divide-y divide-slate-100">
              {order.items?.map((item: AnyRow) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 px-5 py-4"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {item.product?.name ?? "Product"}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.product?.sku ?? "No SKU"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-xl bg-indigo-50 px-3 py-1.5 text-sm font-extrabold text-indigo-700">
                    {item.casesQuantity} cases
                  </span>
                </div>
              ))}
            </div>
          </div>
          {order.remarks && (
            <div className="rounded-2xl bg-amber-50 p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                Remarks
              </p>
              <p className="mt-1 text-sm text-amber-900">{order.remarks}</p>
            </div>
          )}
          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

const ProductDetails = ({
  product,
  onClose,
}: {
  product?: AnyRow;
  onClose: () => void;
}) => {
  useEffect(() => {
    if (!product) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [product, onClose]);

  if (!product) return null;
  const available = Math.max(
    0,
    finiteNumber(product.stockCases) - finiteNumber(product.reservedStock),
  );
  const details = [
    [
      "Price per case",
      `LKR ${finiteNumber(product.pricePerCaseLkr).toLocaleString()}`,
    ],
    ["Units per case", finiteNumber(product.unitsPerCase).toLocaleString()],
    [
      "Available stock",
      `${available.toLocaleString()} ${titleCase(product.unitType).toLowerCase()}`,
    ],
    ["Reserved stock", finiteNumber(product.reservedStock).toLocaleString()],
    [
      "Pending production",
      finiteNumber(product.pendingProductionQuantity).toLocaleString(),
    ],
    [
      "Production capacity",
      finiteNumber(product.productionCapacity).toLocaleString(),
    ],
    [
      "Minimum stock level",
      finiteNumber(product.minimumStockLevel).toLocaleString(),
    ],
    ["Damaged stock", finiteNumber(product.damagedStock).toLocaleString()],
  ];

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/55 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-details-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="my-6 w-full max-w-2xl overflow-hidden rounded-3xl border border-white bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 text-white">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white/15">
              {product.imageUrl ? (
                <img
                  src={getProductImageUrl(product.imageUrl)}
                  alt={product.name || ""}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Package className="h-7 w-7" />
              )}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-100">
                {product.category || "Product"}
              </p>
              <h3
                id="product-details-title"
                className="mt-1 text-xl font-black"
              >
                {product.name}
              </h3>
              <p className="mt-0.5 text-sm text-indigo-100">
                SKU: {product.sku}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close product details"
            className="rounded-xl bg-white/15 p-2 transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="space-y-5 p-6">
          <div className="flex items-center justify-between rounded-2xl bg-slate-50 p-4">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Product status
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {product.active
                  ? "Available for operations"
                  : "Not currently available"}
              </p>
            </div>
            <Status value={product.active ? "ACTIVE" : "INACTIVE"} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-200 p-4"
              >
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {label}
                </p>
                <p className="mt-1.5 text-base font-black text-slate-900">
                  {value}
                </p>
              </div>
            ))}
          </div>
          {product.description && (
            <div className="rounded-2xl bg-indigo-50 p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500">
                Description
              </p>
              <p className="mt-1.5 text-sm leading-6 text-indigo-950">
                {product.description}
              </p>
            </div>
          )}
          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

const MemberDetails = ({
  member,
  onClose,
}: {
  member?: AnyRow;
  onClose: () => void;
}) => {
  useEffect(() => {
    if (!member) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [member, onClose]);
  if (!member) return null;
  const latestAttendance = member.attendance?.[0];
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/55 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="member-details-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="my-6 w-full max-w-2xl overflow-hidden rounded-3xl border border-white bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 text-white">
          <div className="flex items-center gap-4">
            <ProfileAvatar
              src={member.profileImage}
              name={member.name}
              className="h-14 w-14 rounded-2xl ring-2 ring-white/30"
            />
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-100">
                Factory member
              </p>
              <h3 id="member-details-title" className="mt-1 text-xl font-black">
                {member.name}
              </h3>
              <p className="text-sm text-indigo-100">{member.employeeId}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close member details"
            className="rounded-xl bg-white/15 p-2 hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="space-y-5 p-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Department", member.department],
              ["Status", titleCase(member.status)],
              ["Workload", `${finiteNumber(member.workload)} tasks`],
              ["Phone", member.phone || "Not provided"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-slate-50 p-4">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {label}
                </p>
                <p className="mt-1.5 text-sm font-bold text-slate-900">
                  {value}
                </p>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-slate-900">
                Current assignment
              </h4>
              <Status value={member.status} />
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {member.currentTask || "No task is currently assigned."}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 p-5">
            <h4 className="font-extrabold text-slate-900">Latest attendance</h4>
            {latestAttendance ? (
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                {[
                  ["Date", date(latestAttendance.date)],
                  [
                    "Punch in",
                    latestAttendance.punchInAt
                      ? new Date(
                          latestAttendance.punchInAt,
                        ).toLocaleTimeString()
                      : "—",
                  ],
                  [
                    "Punch out",
                    latestAttendance.punchOutAt
                      ? new Date(
                          latestAttendance.punchOutAt,
                        ).toLocaleTimeString()
                      : "—",
                  ],
                  [
                    "Break",
                    `${finiteNumber(latestAttendance.breakMinutes)} min`,
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-xs text-slate-400">{label}</p>
                    <b className="text-slate-800">{value}</b>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-400">
                No attendance record available.
              </p>
            )}
          </div>
          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

const Dashboard = () => {
  const [data, setData] = useState<FactoryDashboard>();
  useEffect(() => {
    void factoryApi.dashboard().then(setData);
  }, []);
  if (!data)
    return (
      <div className="grid h-72 place-items-center">
        <Loader2 className="animate-spin text-indigo-500" />
      </div>
    );
  const cards = [
    [
      "Today’s Production",
      data.kpis.todayProduction,
      Factory,
      "text-indigo-600 bg-indigo-50",
    ],
    [
      "Pending Orders",
      data.kpis.pendingOrders,
      ClipboardList,
      "text-amber-600 bg-amber-50",
    ],
    [
      "In Production",
      data.kpis.inProduction,
      Gauge,
      "text-blue-600 bg-blue-50",
    ],
    [
      "Ready to Dispatch",
      data.kpis.readyToDispatch,
      Truck,
      "text-emerald-600 bg-emerald-50",
    ],
    [
      "Low Stock Items",
      data.kpis.lowStockItems,
      AlertTriangle,
      "text-rose-600 bg-rose-50",
    ],
    [
      "Delayed Orders",
      data.kpis.delayedOrders,
      AlertTriangle,
      "text-orange-600 bg-orange-50",
    ],
    [
      "Active Salespersons",
      data.kpis.activeSalespersons,
      Users,
      "text-cyan-600 bg-cyan-50",
    ],
    [
      "Active Factory Members",
      data.kpis.activeFactoryMembers,
      Users,
      "text-violet-600 bg-violet-50",
    ],
  ] as const;
  const completedPercent = Math.min(
    100,
    Math.round(
      (finiteNumber(data.production.completed) /
        Math.max(finiteNumber(data.production.target), 1)) *
        100,
    ),
  );
  return (
    <>
      <Heading
        icon={Factory}
        title="Factory Dashboard"
        subtitle="A live view of production, inventory and fulfilment"
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([label, value, Icon, tone]) => (
          <Card key={label} className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                <p className="mt-2 text-2xl font-black text-slate-950">
                  {Number(value).toLocaleString()}
                </p>
              </div>
              <span className={`rounded-xl p-2.5 ${tone}`}>
                <Icon className="h-5 w-5" />
              </span>
            </div>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-2">
          <h3 className="font-extrabold text-slate-900">Production Overview</h3>
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                ["Daily", data.production.daily],
                ["Weekly", data.production.weekly],
                ["Monthly", data.production.monthly],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    {label}
                  </p>
                  <p className="mt-1 text-lg font-black">
                    {Number(value).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
            <div>
              <div className="mb-2 flex justify-between text-xs font-bold">
                <span>Target completion</span>
                <span>{completedPercent}%</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{ width: `${completedPercent}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-rose-50 p-3 text-rose-700">
                <p className="text-xs">Rejected</p>
                <b>{data.production.rejected.toLocaleString()}</b>
              </div>
              <div className="rounded-xl bg-amber-50 p-3 text-amber-700">
                <p className="text-xs">Damaged</p>
                <b>{data.production.damaged.toLocaleString()}</b>
              </div>
            </div>
          </div>
        </Card>
        <Card className="lg:col-span-3">
          <div className="border-b p-5">
            <h3 className="font-extrabold">Recent Orders</h3>
          </div>
          <Table
            rows={data.recentOrders}
            columns={[
              [
                "Order",
                (r) => (
                  <b className="text-slate-900">
                    #{r.id.slice(-8).toUpperCase()}
                  </b>
                ),
              ],
              ["Customer", (r) => r.shopName],
              ["Salesperson", (r) => r.agent?.name],
              ["Product", (r) => r.items?.[0]?.product?.name ?? "—"],
              [
                "Quantity",
                (r) =>
                  r.items?.reduce(
                    (sum: number, item: AnyRow) => sum + item.casesQuantity,
                    0,
                  ),
              ],
              ["Status", (r) => <Status value={r.status} />],
            ]}
          />
        </Card>
      </div>
    </>
  );
};

const Orders = () => <OrdersContent />;

const Products = () => <ProductsContent />;

const Production = () => <ProductionContent />;

const Inventory = () => <InventoryContent />;

const Members = () => <MembersContent />;

const Dispatch = () => <DispatchContent />;

const SalesTracking = () => <SalesTrackingContent />;

const Retailers = () => <RetailersContent />;

const Reports = () => <ReportsContent />;

const Notifications = () => <NotificationsContent />;

const Settings = () => <SettingsContent />;

export const FactoryPortalPage = ({ section }: { section: string }) => {
  const pages: Record<Section, React.ReactNode> = {
    dashboard: <FactoryDashboardContent />,
    orders: <Orders />,
    production: <Production />,
    products: <Products />,
    inventory: <Inventory />,
    members: <Members />,
    dispatch: <Dispatch />,
    "sales-tracking": <SalesTracking />,
    retailers: <Retailers />,
    contacts: <ContactsContent />,
    invoices: <InvoiceManagementContent />,
    reports: <Reports />,
    notifications: <Notifications />,
    settings: <Settings />,
  };
  const exports: Partial<Record<Section, { dataset: string; pdf?: boolean }>> =
    {
      orders: { dataset: "factory_orders" },
      products: { dataset: "products" },
      inventory: { dataset: "stock_report", pdf: true },
      reports: { dataset: "factory_performance", pdf: true },
    };
  const exportConfig = exports[section as Section];
  return (
    <FactoryLayout>
      {exportConfig && section !== "orders" && (
        <div className="mb-4 flex justify-end">
          <ExportButton dataset={exportConfig.dataset} pdf={exportConfig.pdf} />
        </div>
      )}
      <Suspense
        fallback={
          <div className="flex min-h-[50vh] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          </div>
        }
      >
        {pages[section as Section] ?? <Dashboard />}
      </Suspense>
    </FactoryLayout>
  );
};
