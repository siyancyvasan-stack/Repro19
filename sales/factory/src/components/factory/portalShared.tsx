import React, { forwardRef, useState, useEffect, useCallback } from "react";
import { Loader2, Search } from "lucide-react";
import { FactoryPage } from "../../services/factoryApi";

export type AnyRow = Record<string, any>;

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

export const titleCase = (value?: string) =>
  (value ?? "—")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const date = (value?: string) =>
  value ? new Date(value).toLocaleDateString() : "—";

export const finiteNumber = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const safeNode = (value: React.ReactNode) =>
  typeof value === "number" && !Number.isFinite(value) ? "—" : value;

export const statusTone = (status?: string) => {
  const value = status ?? "";
  if (/(READY|COMPLETED|DELIVERED|GOOD|WORKING|ACTIVE|LIVE)/.test(value))
    return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
  if (/(FAILED|REJECTED|CANCELLED|CRITICAL|ABSENT)/.test(value))
    return "bg-rose-50 text-rose-700 ring-rose-600/20";
  if (/(LOW|PAUSED|BREAK|DELAY|QUALITY)/.test(value))
    return "bg-amber-50 text-amber-700 ring-amber-600/20";
  return "bg-blue-50 text-blue-700 ring-blue-600/20";
};

export const Status = ({ value }: { value?: string }) => (
  <span
    className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ring-1 ring-inset ${statusTone(value)}`}
  >
    {titleCase(value)}
  </span>
);

export const Card = forwardRef<HTMLElement, {
  children: React.ReactNode;
  className?: string;
}>(({ children, className = "" }, ref) => (
  <section
    ref={ref}
    className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}
  >
    {children}
  </section>
));
Card.displayName = "Card";

export const Heading = ({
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

export const Empty = ({ label = "No records found" }) => (
  <div className="grid min-h-40 place-items-center text-sm text-slate-400">
    {label}
  </div>
);

export const SearchBox = ({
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

export const PageNav = ({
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

export const usePage = (loader: (query: string) => Promise<FactoryPage<any>>) => {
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

export const Table = ({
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
