import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Clock,
  Download,
  Layers,
  Loader2,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  Warehouse,
  X,
} from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { factoryApi } from "../services/factoryApi";
import { useToast } from "../context/ToastContext";
import { ExportButton } from "../components/common/ExportButton";
import {
  AnyRow,
  Empty,
  Status,
  date,
  finiteNumber,
  titleCase,
} from "../components/factory/portalShared";

export const InventoryContent = () => {
  const [data, setData] = useState<AnyRow>();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all" | "finished" | "raw">("all");
  const [fgSearch, setFgSearch] = useState("");
  const [rmSearch, setRmSearch] = useState("");
  const [fgStatusFilter, setFgStatusFilter] = useState<"ALL" | "LOW_CRITICAL" | "AVAILABLE">("ALL");
  const [rmStatusFilter, setRmStatusFilter] = useState<"ALL" | "REORDER">("ALL");
  const { showToast } = useToast();

  const refresh = () => {
    setLoading(true);
    return factoryApi
      .inventory()
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    void refresh();
  }, []);

  // Stock adjustment modal state
  const [adjustItem, setAdjustItem] = useState<AnyRow | null>(null);
  const [adjustType, setAdjustType] = useState<"STOCK_IN" | "STOCK_OUT">("STOCK_IN");
  const [adjustQuantity, setAdjustQuantity] = useState<number>(10);
  const [adjustNotes, setAdjustNotes] = useState<string>("");
  const [submittingAdjust, setSubmittingAdjust] = useState<boolean>(false);

  const openAdjust = (item: AnyRow, type: "STOCK_IN" | "STOCK_OUT") => {
    setAdjustItem(item);
    setAdjustType(type);
    setAdjustQuantity(10);
    setAdjustNotes("");
  };

  const closeAdjust = () => {
    if (submittingAdjust) return;
    setAdjustItem(null);
  };

  const handleConfirmAdjust = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!adjustItem) return;
    const qty = Math.floor(Number(adjustQuantity));
    if (!Number.isFinite(qty) || qty <= 0) {
      showToast("Invalid quantity", "Please enter a positive whole number of cases.", "error");
      return;
    }
    const available = finiteNumber(adjustItem.availableQuantity);
    if (adjustType === "STOCK_OUT" && qty > available) {
      showToast(
        "Insufficient available stock",
        `You cannot remove ${qty} cases. Only ${available} cases are currently available.`,
        "error",
      );
      return;
    }
    setSubmittingAdjust(true);
    try {
      await factoryApi.adjustInventory({
        productId: adjustItem.id,
        type: adjustType,
        quantity: qty,
        notes: adjustNotes.trim() || undefined,
      });
      showToast(
        "Inventory adjusted",
        `${adjustItem.name} stock was successfully ${
          adjustType === "STOCK_IN" ? "increased" : "reduced"
        } by ${qty} cases.`,
        "success",
      );
      setAdjustItem(null);
      void refresh();
    } catch (err) {
      showToast(
        "Adjustment failed",
        err instanceof Error ? err.message : "Could not complete stock adjustment.",
        "error",
      );
    } finally {
      setSubmittingAdjust(false);
    }
  };

  // Filtered Finished Goods
  const finishedGoods = useMemo(() => {
    let list: AnyRow[] = data?.finishedGoods ?? [];
    if (fgSearch.trim()) {
      const q = fgSearch.toLowerCase();
      list = list.filter(
        (x) =>
          x.name?.toLowerCase().includes(q) || x.sku?.toLowerCase().includes(q),
      );
    }
    if (fgStatusFilter === "LOW_CRITICAL") {
      list = list.filter(
        (x) => x.stockStatus === "LOW" || x.stockStatus === "CRITICAL",
      );
    } else if (fgStatusFilter === "AVAILABLE") {
      list = list.filter((x) => finiteNumber(x.availableQuantity) > 0);
    }
    return list;
  }, [data?.finishedGoods, fgSearch, fgStatusFilter]);

  // Filtered Raw Materials
  const rawMaterials = useMemo(() => {
    let list: AnyRow[] = data?.rawMaterials ?? [];
    if (rmSearch.trim()) {
      const q = rmSearch.toLowerCase();
      list = list.filter(
        (x) =>
          x.name?.toLowerCase().includes(q) ||
          x.sku?.toLowerCase().includes(q) ||
          x.supplier?.toLowerCase().includes(q),
      );
    }
    if (rmStatusFilter === "REORDER") {
      list = list.filter(
        (x) =>
          x.reorderStatus === "LOW" ||
          x.reorderStatus === "CRITICAL" ||
          finiteNumber(x.currentQuantity) <= finiteNumber(x.minimumStock),
      );
    }
    return list;
  }, [data?.rawMaterials, rmSearch, rmStatusFilter]);

  // Aggregate KPI stats
  const totalFgCases = useMemo(() => {
    return (data?.finishedGoods ?? []).reduce(
      (acc: number, item: AnyRow) => acc + finiteNumber(item.stockCases),
      0,
    );
  }, [data?.finishedGoods]);

  const totalFgAvailable = useMemo(() => {
    return (data?.finishedGoods ?? []).reduce(
      (acc: number, item: AnyRow) => acc + finiteNumber(item.availableQuantity),
      0,
    );
  }, [data?.finishedGoods]);

  const totalFgReserved = useMemo(() => {
    return (data?.finishedGoods ?? []).reduce(
      (acc: number, item: AnyRow) => acc + finiteNumber(item.reservedStock),
      0,
    );
  }, [data?.finishedGoods]);

  const lowStockFgCount = (data?.finishedGoods ?? []).filter(
    (x: AnyRow) => x.stockStatus === "LOW" || x.stockStatus === "CRITICAL",
  ).length;

  const reorderRmCount = (data?.rawMaterials ?? []).filter(
    (x: AnyRow) =>
      x.reorderStatus === "LOW" ||
      x.reorderStatus === "CRITICAL" ||
      finiteNumber(x.currentQuantity) <= finiteNumber(x.minimumStock),
  ).length;

  const availablePercentage = totalFgCases > 0
    ? Math.round((totalFgAvailable / totalFgCases) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Redesigned Header with Icon & Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white shadow-md shadow-indigo-500/20">
            <Warehouse className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-950">
              Inventory Management
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm font-medium text-slate-500">
              Real-time finished goods stock, dispatch reserves & raw material levels
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <ExportButton
            dataset="stock_report"
            pdf
            formats={["csv", "xlsx", "pdf"]}
            disabled={loading}
            busyLabel="Exporting..."
            successMessage="Stock report downloaded successfully."
          />
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={loading}
            aria-label="Refresh inventory data"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-indigo-600" : "text-slate-500"}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Hero Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Finished Goods SKUs */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Finished Goods
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Package className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-black text-slate-950">
              {totalFgCases.toLocaleString()}
            </span>
            <span className="text-xs font-bold text-slate-500">cases</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-2">
            <span>{(data?.finishedGoods ?? []).length} active SKUs</span>
            <span className="font-mono font-semibold text-slate-700">{totalFgReserved.toLocaleString()} reserved</span>
          </div>
        </div>

        {/* Available to Dispatch */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Available to Ship
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-black text-emerald-700">
              {totalFgAvailable.toLocaleString()}
            </span>
            <span className="text-xs font-bold text-slate-500">cases</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-2">
            <span>Ready for orders</span>
            <span className="inline-flex items-center rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-emerald-700">
              {availablePercentage}% available
            </span>
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div
          className={`relative overflow-hidden rounded-2xl border p-4 sm:p-5 shadow-xs transition hover:shadow-md ${
            lowStockFgCount > 0
              ? "border-rose-200 bg-rose-50/40"
              : "border-slate-200/90 bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                lowStockFgCount > 0 ? "text-rose-700" : "text-slate-400"
              }`}
            >
              FG Low / Critical
            </span>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                lowStockFgCount > 0
                  ? "bg-rose-100 text-rose-600"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span
              className={`font-mono text-2xl sm:text-3xl font-black ${
                lowStockFgCount > 0 ? "text-rose-700" : "text-slate-950"
              }`}
            >
              {lowStockFgCount}
            </span>
            <span className="text-xs font-bold text-slate-500">items</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-200/60 pt-2">
            <span>
              {lowStockFgCount > 0
                ? "Immediate restock needed"
                : "Healthy inventory levels"}
            </span>
            {lowStockFgCount > 0 && (
              <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[11px] font-extrabold text-rose-800">
                Action Required
              </span>
            )}
          </div>
        </div>

        {/* Raw Materials Overview */}
        <div
          className={`relative overflow-hidden rounded-2xl border p-4 sm:p-5 shadow-xs transition hover:shadow-md ${
            reorderRmCount > 0
              ? "border-amber-200 bg-amber-50/40"
              : "border-slate-200/90 bg-white"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                reorderRmCount > 0 ? "text-amber-800" : "text-slate-400"
              }`}
            >
              Raw Materials
            </span>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                reorderRmCount > 0
                  ? "bg-amber-100 text-amber-700"
                  : "bg-indigo-50 text-indigo-600"
              }`}
            >
              <Layers className="h-4.5 w-4.5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-black text-slate-900">
              {(data?.rawMaterials ?? []).length}
            </span>
            <span className="text-xs font-bold text-slate-500">materials</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-200/60 pt-2">
            <span>Procurement pipeline</span>
            <span
              className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-extrabold ${
                reorderRmCount > 0
                  ? "bg-amber-100 text-amber-800"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {reorderRmCount} to reorder
            </span>
          </div>
        </div>
      </div>

      {/* Segmented Category Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200/80 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("all")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-extrabold transition-all ${
            activeTab === "all"
              ? "bg-slate-900 text-white shadow-sm"
              : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
          }`}
        >
          <Boxes className="h-4 w-4" />
          <span>All Inventory</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("finished")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-extrabold transition-all ${
            activeTab === "finished"
              ? "bg-indigo-600 text-white shadow-sm"
              : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
          }`}
        >
          <Package className="h-4 w-4" />
          <span>Finished Goods</span>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-extrabold ${
              activeTab === "finished"
                ? "bg-white/20 text-white"
                : "bg-white text-slate-700 shadow-2xs"
            }`}
          >
            {(data?.finishedGoods ?? []).length}
          </span>
          {lowStockFgCount > 0 && (
            <span className="h-2 w-2 rounded-full bg-rose-400" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("raw")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-extrabold transition-all ${
            activeTab === "raw"
              ? "bg-amber-600 text-white shadow-sm"
              : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Raw Materials</span>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-extrabold ${
              activeTab === "raw"
                ? "bg-white/20 text-white"
                : "bg-white text-slate-700 shadow-2xs"
            }`}
          >
            {(data?.rawMaterials ?? []).length}
          </span>
          {reorderRmCount > 0 && (
            <span className="h-2 w-2 rounded-full bg-amber-400" />
          )}
        </button>
      </div>

      {/* Finished Goods Section */}
      {(activeTab === "all" || activeTab === "finished") && (
        <section className="space-y-3.5">
          {/* Section Toolbar: Balanced height & padding */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-xl bg-indigo-50 p-2 text-indigo-600">
                <Package className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold tracking-tight text-slate-900">
                  Finished Goods Inventory
                </h2>
                <p className="text-xs text-slate-500">
                  Showing {finishedGoods.length} of {(data?.finishedGoods ?? []).length} total products
                </p>
              </div>
              {lowStockFgCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-extrabold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {lowStockFgCount} Low / Critical
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Quick filter pills */}
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50/80 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setFgStatusFilter("ALL")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    fgStatusFilter === "ALL"
                      ? "bg-white text-slate-900 shadow-xs font-extrabold"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setFgStatusFilter("AVAILABLE")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    fgStatusFilter === "AVAILABLE"
                      ? "bg-white text-slate-900 shadow-xs font-extrabold"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  In Stock
                </button>
                <button
                  type="button"
                  onClick={() => setFgStatusFilter("LOW_CRITICAL")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    fgStatusFilter === "LOW_CRITICAL"
                      ? "bg-white text-rose-700 shadow-xs font-extrabold"
                      : "text-slate-500 hover:text-rose-700"
                  }`}
                >
                  Low Stock
                </button>
              </div>

              {/* Flush Search Box with clear button */}
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={fgSearch}
                  onChange={(e) => setFgSearch(e.target.value)}
                  placeholder="Search products or SKU…"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-8 text-xs font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                />
                {fgSearch && (
                  <button
                    type="button"
                    onClick={() => setFgSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Finished Goods Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="overflow-x-auto">
              {loading ? (
                <div className="grid min-h-48 place-items-center">
                  <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
                </div>
              ) : !finishedGoods.length ? (
                <div className="p-8">
                  <Empty label="No finished goods match your criteria" />
                </div>
              ) : (
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3">Product</th>
                      <th className="w-32 px-4 py-3 text-right">In Stock</th>
                      <th className="w-28 px-4 py-3 text-right">Reserved</th>
                      <th className="w-32 px-4 py-3 text-right">Available</th>
                      <th className="w-28 px-4 py-3 text-right">Damaged</th>
                      <th className="w-32 px-4 py-3 text-center">Stock Level</th>
                      <th className="w-32 px-4 py-3 text-center">Adjust</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {finishedGoods.map((r, index) => {
                      const available = finiteNumber(r.availableQuantity);
                      const isLowOrCritical =
                        r.stockStatus === "LOW" || r.stockStatus === "CRITICAL";
                      return (
                        <tr
                          key={r.id}
                          className={`group transition-colors duration-150 hover:bg-indigo-50/20 ${
                            isLowOrCritical
                              ? "bg-rose-50/30"
                              : index % 2 === 1
                              ? "bg-slate-50/40"
                              : "bg-white"
                          }`}
                        >
                          <td className="px-4 py-3.5">
                            <div className="min-w-[210px]">
                              <p className="font-bold text-slate-900 leading-snug text-xs sm:text-sm">
                                {r.name}
                              </p>
                              <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                                SKU: {r.sku}
                              </p>
                            </div>
                          </td>
                          <td className="w-32 px-4 py-3.5 text-right whitespace-nowrap">
                            <span className="font-mono text-xs sm:text-sm font-bold text-slate-900">
                              {finiteNumber(r.stockCases).toLocaleString()}
                            </span>
                            <span className="ml-1 text-[11px] font-medium text-slate-400">
                              cases
                            </span>
                          </td>
                          <td className="w-28 px-4 py-3.5 text-right whitespace-nowrap">
                            <span className="font-mono text-xs sm:text-sm font-semibold text-slate-600">
                              {finiteNumber(r.reservedStock).toLocaleString()}
                            </span>
                          </td>
                          <td className="w-32 px-4 py-3.5 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-lg px-2.5 py-0.5 font-mono text-xs font-black ${
                                available <= 0
                                  ? "border border-rose-200 bg-rose-50 text-rose-700"
                                  : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                              }`}
                            >
                              {available.toLocaleString()}
                            </span>
                          </td>
                          <td className="w-28 px-4 py-3.5 text-right whitespace-nowrap">
                            <span
                              className={`font-mono text-xs sm:text-sm ${
                                finiteNumber(r.damagedStock) > 0
                                  ? "font-bold text-rose-600"
                                  : "text-slate-400"
                              }`}
                            >
                              {finiteNumber(r.damagedStock).toLocaleString()}
                            </span>
                          </td>
                          <td className="w-32 px-4 py-3.5 text-center whitespace-nowrap">
                            <Status value={r.stockStatus} />
                          </td>
                          <td className="w-32 px-4 py-3.5 text-center whitespace-nowrap">
                            <div className="inline-flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openAdjust(r, "STOCK_IN")}
                                title="Add stock (Stock In)"
                                aria-label={`Stock In ${r.name}`}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-extrabold text-emerald-800 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-100 hover:text-emerald-900"
                              >
                                <Plus className="h-3 w-3" />
                                <span>In</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openAdjust(r, "STOCK_OUT")}
                                title="Remove stock (Stock Out)"
                                aria-label={`Stock Out ${r.name}`}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-xs font-extrabold text-amber-800 shadow-2xs transition hover:border-amber-300 hover:bg-amber-100 hover:text-amber-900"
                              >
                                <Minus className="h-3 w-3" />
                                <span>Out</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Table Footer with Summary Stats */}
            {!loading && finishedGoods.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-xs text-slate-500 gap-2">
                <span>
                  Showing <b className="font-semibold text-slate-800">{finishedGoods.length}</b> finished goods
                </span>
                <div className="flex items-center gap-4">
                  <span>
                    Total In Stock:{" "}
                    <b className="font-mono font-bold text-slate-800">
                      {finishedGoods.reduce((sum, item) => sum + finiteNumber(item.stockCases), 0).toLocaleString()}
                    </b>{" "}
                    cases
                  </span>
                  <span>
                    Total Available:{" "}
                    <b className="font-mono font-bold text-emerald-700">
                      {finishedGoods.reduce((sum, item) => sum + finiteNumber(item.availableQuantity), 0).toLocaleString()}
                    </b>{" "}
                    cases
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Raw Materials Section */}
      {(activeTab === "all" || activeTab === "raw") && (
        <section className="space-y-3.5">
          {/* Section Toolbar: Balanced height & padding */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-xl bg-amber-50 p-2 text-amber-700">
                <Layers className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="text-sm font-extrabold tracking-tight text-slate-900">
                  Raw Materials Inventory
                </h2>
                <p className="text-xs text-slate-500">
                  Showing {rawMaterials.length} of {(data?.rawMaterials ?? []).length} materials
                </p>
              </div>
              {reorderRmCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {reorderRmCount} Need Reorder
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Quick filter pills */}
              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50/80 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setRmStatusFilter("ALL")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    rmStatusFilter === "ALL"
                      ? "bg-white text-slate-900 shadow-xs font-extrabold"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setRmStatusFilter("REORDER")}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    rmStatusFilter === "REORDER"
                      ? "bg-white text-amber-800 shadow-xs font-extrabold"
                      : "text-slate-500 hover:text-amber-800"
                  }`}
                >
                  Needs Reorder
                </button>
              </div>

              {/* Flush Search Box with clear button */}
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={rmSearch}
                  onChange={(e) => setRmSearch(e.target.value)}
                  placeholder="Search materials or supplier…"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-8 text-xs font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                />
                {rmSearch && (
                  <button
                    type="button"
                    onClick={() => setRmSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Raw Materials Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="overflow-x-auto">
              {loading ? (
                <div className="grid min-h-48 place-items-center">
                  <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
                </div>
              ) : !rawMaterials.length ? (
                <div className="p-8">
                  <Empty label="No raw materials match your criteria" />
                </div>
              ) : (
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3">Material</th>
                      <th className="w-36 px-4 py-3 text-right">Current Stock</th>
                      <th className="w-32 px-4 py-3 text-right">Min. Required</th>
                      <th className="w-44 px-4 py-3 text-left">Supplier</th>
                      <th className="w-32 px-4 py-3 text-left">Last Updated</th>
                      <th className="w-32 px-4 py-3 text-center">Reorder Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rawMaterials.map((r, index) => {
                      const current = finiteNumber(r.currentQuantity);
                      const minStock = finiteNumber(r.minimumStock);
                      const needsReorder =
                        current <= minStock ||
                        r.reorderStatus === "LOW" ||
                        r.reorderStatus === "CRITICAL";
                      return (
                        <tr
                          key={r.id}
                          className={`group transition-colors duration-150 hover:bg-indigo-50/20 ${
                            needsReorder
                              ? "bg-amber-50/30"
                              : index % 2 === 1
                              ? "bg-slate-50/40"
                              : "bg-white"
                          }`}
                        >
                          <td className="px-4 py-3.5">
                            <div className="min-w-[210px]">
                              <p className="font-bold text-slate-900 leading-snug text-xs sm:text-sm">
                                {r.name}
                              </p>
                              <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                                SKU: {r.sku}
                              </p>
                            </div>
                          </td>
                          <td className="w-36 px-4 py-3.5 text-right whitespace-nowrap">
                            <span
                              className={`font-mono text-xs sm:text-sm font-bold ${
                                needsReorder ? "text-amber-800" : "text-slate-900"
                              }`}
                            >
                              {current.toLocaleString()}
                            </span>
                            <span className="ml-1 text-[11px] font-semibold text-slate-500">
                              {r.unitType || ""}
                            </span>
                          </td>
                          <td className="w-32 px-4 py-3.5 text-right whitespace-nowrap">
                            <span className="font-mono text-xs sm:text-sm font-medium text-slate-600">
                              {minStock.toLocaleString()}
                            </span>
                            <span className="ml-1 text-[11px] text-slate-400">
                              {r.unitType || ""}
                            </span>
                          </td>
                          <td className="w-44 px-4 py-3.5 whitespace-nowrap font-medium text-slate-700 text-xs sm:text-sm">
                            {r.supplier || "—"}
                          </td>
                          <td className="w-32 px-4 py-3.5 whitespace-nowrap font-mono text-slate-500 text-xs">
                            {date(r.updatedAt)}
                          </td>
                          <td className="w-32 px-4 py-3.5 text-center whitespace-nowrap">
                            <Status value={r.reorderStatus} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Table Footer with Summary */}
            {!loading && rawMaterials.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-xs text-slate-500 gap-2">
                <span>
                  Showing <b className="font-semibold text-slate-800">{rawMaterials.length}</b> raw materials
                </span>
                {reorderRmCount > 0 && (
                  <span className="font-semibold text-amber-700">
                    {reorderRmCount} material{reorderRmCount > 1 ? "s" : ""} require reordering
                  </span>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Screen-centered Stock In / Stock Out Modal */}
      {adjustItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs transition-opacity duration-200"
          onClick={closeAdjust}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    adjustType === "STOCK_IN"
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-amber-50 text-amber-600"
                  }`}
                >
                  {adjustType === "STOCK_IN" ? (
                    <Plus className="h-5 w-5" />
                  ) : (
                    <Minus className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {adjustType === "STOCK_IN" ? "Stock In (Add Stock)" : "Stock Out (Deduct Stock)"}
                  </h3>
                  <p className="text-xs font-medium text-slate-500">
                    Update inventory level for finished goods
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeAdjust}
                disabled={submittingAdjust}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleConfirmAdjust} className="space-y-4 p-5">
              {/* Product Info Card */}
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {adjustItem.name}
                    </p>
                    <p className="font-mono text-xs text-slate-500">
                      SKU: {adjustItem.sku}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 shadow-2xs">
                    {finiteNumber(adjustItem.stockCases)} cases total
                  </span>
                </div>

                {/* Stock calculation preview */}
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200/60 pt-2.5 text-center text-xs">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-slate-400">
                      Current
                    </span>
                    <span className="font-mono font-bold text-slate-800">
                      {finiteNumber(adjustItem.stockCases)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-slate-400">
                      Adjustment
                    </span>
                    <span
                      className={`font-mono font-black ${
                        adjustType === "STOCK_IN" ? "text-emerald-600" : "text-amber-600"
                      }`}
                    >
                      {adjustType === "STOCK_IN" ? `+${adjustQuantity || 0}` : `-${adjustQuantity || 0}`}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-slate-400">
                      New Total
                    </span>
                    <span
                      className={`font-mono font-extrabold ${
                        (finiteNumber(adjustItem.stockCases) + (adjustType === "STOCK_IN" ? (Number(adjustQuantity) || 0) : -(Number(adjustQuantity) || 0))) < 0
                          ? "text-rose-600"
                          : "text-slate-950"
                      }`}
                    >
                      {Math.max(
                        0,
                        finiteNumber(adjustItem.stockCases) +
                          (adjustType === "STOCK_IN" ? Number(adjustQuantity) || 0 : -(Number(adjustQuantity) || 0)),
                      )}{" "}
                      cases
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Type Toggle */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Adjustment Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustType("STOCK_IN")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold transition ${
                      adjustType === "STOCK_IN"
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-200 shadow-xs"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Stock In (+)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustType("STOCK_OUT")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-extrabold transition ${
                      adjustType === "STOCK_OUT"
                        ? "border-amber-500 bg-amber-50 text-amber-800 ring-2 ring-amber-200 shadow-xs"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                    <span>Stock Out (-)</span>
                  </button>
                </div>
              </div>

              {/* Quantity Stepper & Direct Input */}
              <div>
                <label className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Quantity (Cases)</span>
                  {adjustType === "STOCK_OUT" && (
                    <span className="text-[11px] font-medium text-slate-500">
                      Available: <b className="text-slate-800">{finiteNumber(adjustItem.availableQuantity)}</b>
                    </span>
                  )}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustQuantity((prev) => Math.max(1, prev - 1))}
                    disabled={adjustQuantity <= 1}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    min="1"
                    max={adjustType === "STOCK_OUT" ? finiteNumber(adjustItem.availableQuantity) : 999999}
                    value={adjustQuantity || ""}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setAdjustQuantity(isNaN(val) ? 0 : Math.max(0, val));
                    }}
                    required
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-center font-mono text-base font-black text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                  <button
                    type="button"
                    onClick={() => setAdjustQuantity((prev) => prev + 1)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Quick Add Pills */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-400 mr-1">Quick:</span>
                  {[5, 10, 25, 50, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAdjustQuantity(preset)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-2xs hover:border-slate-300 hover:bg-slate-50"
                    >
                      {preset}
                    </button>
                  ))}
                  {adjustType === "STOCK_OUT" && finiteNumber(adjustItem.availableQuantity) > 0 && (
                    <button
                      type="button"
                      onClick={() => setAdjustQuantity(finiteNumber(adjustItem.availableQuantity))}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                    >
                      Max ({finiteNumber(adjustItem.availableQuantity)})
                    </button>
                  )}
                </div>
              </div>

              {/* Reason / Notes */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Notes / Reason <span className="font-normal text-slate-400">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder={
                    adjustType === "STOCK_IN"
                      ? "e.g., Production batch complete, Supplier restock"
                      : "e.g., Damaged during loading, Sample dispatch"
                  }
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeAdjust}
                  disabled={submittingAdjust}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAdjust || adjustQuantity <= 0}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-black text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    adjustType === "STOCK_IN"
                      ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20"
                      : "bg-amber-600 hover:bg-amber-700 shadow-amber-500/20"
                  }`}
                >
                  {submittingAdjust ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      {adjustType === "STOCK_IN" ? <Plus className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                      <span>Confirm {adjustType === "STOCK_IN" ? "Stock In" : "Stock Out"}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const InventoryPage = () => {
  return (
    <FactoryLayout>
      <InventoryContent />
    </FactoryLayout>
  );
};

export default InventoryPage;
