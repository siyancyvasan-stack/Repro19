import React, { useState } from "react";
import {
  Bell,
  CheckCircle2,
  Clock,
  Database,
  Globe,
  HardDrive,
  Layers,
  Package,
  RefreshCw,
  Save,
  Server,
  Settings,
  Shield,
  Sliders,
  Warehouse,
} from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { Heading } from "../components/factory/portalShared";
import { useToast } from "../context/ToastContext";

export const SettingsContent = () => {
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  // Form states
  const [productionUnit, setProductionUnit] = useState("Cases");
  const [lowStockThreshold, setLowStockThreshold] = useState("20");
  const [batchBufferDays, setBatchBufferDays] = useState("7");
  const [dispatchBufferHours, setDispatchBufferHours] = useState("4");
  const [autoReserveStock, setAutoReserveStock] = useState(true);
  const [requireDispatchSignoff, setRequireDispatchSignoff] = useState(true);
  const [emailLowStockAlerts, setEmailLowStockAlerts] = useState(true);
  const [productionLineAlerts, setProductionLineAlerts] = useState(true);
  const [dailyReportTime, setDailyReportTime] = useState("08:00");

  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      showToast(
        "Settings saved",
        "Factory preferences and operational defaults were updated.",
        "success",
      );
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          icon={Settings}
          title="Factory Settings"
          subtitle="Configure operational defaults, low-stock thresholds, and system integration preferences"
        />
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-indigo-700 active:scale-95 disabled:opacity-50"
          >
            {saving ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>{saving ? "Saving…" : "Save Preferences"}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: 2 Columns on large screens */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left Column (2 spans): Operational Settings */}
        <div className="space-y-5 lg:col-span-2">
          {/* Production & Inventory Defaults */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Sliders className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Production & Inventory Defaults
                </h3>
                <p className="text-xs text-slate-500">
                  Unit definitions, buffer limits, and inventory replenishment rules
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Default Production Unit
                </label>
                <select
                  value={productionUnit}
                  onChange={(e) => setProductionUnit(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs sm:text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="Cases">Cases (Standard 24-pack)</option>
                  <option value="Boxes">Boxes (Individual cartons)</option>
                  <option value="Units">Individual Units</option>
                  <option value="Kilograms">Kilograms (Kg)</option>
                </select>
                <p className="mt-1 text-[11px] text-slate-400">
                  Used for default line scheduling and order batch calculations
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Low-Stock Alert Threshold
                </label>
                <div className="relative mt-1.5">
                  <input
                    type="number"
                    min="1"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-3 pr-16 text-xs sm:text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    cases
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Products with available stock below this trigger alert status
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Batch Expiry Buffer
                </label>
                <div className="relative mt-1.5">
                  <input
                    type="number"
                    min="1"
                    value={batchBufferDays}
                    onChange={(e) => setBatchBufferDays(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-3 pr-16 text-xs sm:text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    days
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Flag finished batches nearing minimum shelf-life cutoff
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Dispatch Preparation Buffer
                </label>
                <div className="relative mt-1.5">
                  <input
                    type="number"
                    min="1"
                    value={dispatchBufferHours}
                    onChange={(e) => setDispatchBufferHours(e.target.value)}
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-3 pr-16 text-xs sm:text-sm font-medium text-slate-900 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    hours
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Time allocated between order ready status and vehicle departure
                </p>
              </div>
            </div>

            {/* Toggle options */}
            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              <label className="flex items-center justify-between cursor-pointer rounded-xl p-2 transition hover:bg-slate-50">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Auto-reserve stock for approved orders
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Instantly allocates finished goods cases upon sales approval
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={autoReserveStock}
                  onChange={(e) => setAutoReserveStock(e.target.checked)}
                  className="h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer rounded-xl p-2 transition hover:bg-slate-50">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Require factory manager sign-off for dispatch
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Vehicles cannot mark loads as In Transit without verification
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={requireDispatchSignoff}
                  onChange={(e) => setRequireDispatchSignoff(e.target.checked)}
                  className="h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
              </label>
            </div>
          </div>

          {/* Notifications & Alert Channels */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Alerts & Notification Channels
                </h3>
                <p className="text-xs text-slate-500">
                  Critical stock alerts, production bottlenecks, and scheduled digests
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <label className="flex items-center justify-between cursor-pointer rounded-xl p-2 transition hover:bg-slate-50">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Instant critical low-stock notifications
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Sends push & email notifications when available stock drops to 0
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={emailLowStockAlerts}
                  onChange={(e) => setEmailLowStockAlerts(e.target.checked)}
                  className="h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer rounded-xl p-2 transition hover:bg-slate-50">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Production line delay alerts
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Alerts when active lines fall behind target throughput by over 15%
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={productionLineAlerts}
                  onChange={(e) => setProductionLineAlerts(e.target.checked)}
                  className="h-4 w-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
              </label>

              <div className="flex items-center justify-between rounded-xl p-2 border border-slate-100 bg-slate-50/50">
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Daily Morning Inventory Summary
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Automated report sent to factory operations email
                  </p>
                </div>
                <input
                  type="time"
                  value={dailyReportTime}
                  onChange={(e) => setDailyReportTime(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-800"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1 span): System Information & Integration */}
        <div className="space-y-5">
          {/* Integration Status Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Integration Status
                </h3>
                <p className="text-xs text-slate-500">Platform connectivity</p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5">
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-indigo-500" />
                  <span className="text-xs font-bold text-slate-700">API Gateway</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Connected
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-cyan-500" />
                  <span className="text-xs font-bold text-slate-700">Database Sync</span>
                </div>
                <span className="text-xs font-semibold text-slate-600">Real-time</span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5">
                <div className="flex items-center gap-2">
                  <HardDrive className="h-4 w-4 text-slate-500" />
                  <span className="text-xs font-bold text-slate-700">Warehouse Node</span>
                </div>
                <span className="font-mono text-xs font-bold text-slate-800">factory-01</span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-violet-500" />
                  <span className="text-xs font-bold text-slate-700">RepRoutes Cloud</span>
                </div>
                <span className="text-xs font-bold text-emerald-700">v18.4 (Active)</span>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
              <div className="flex gap-2">
                <Shield className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <p className="text-[11px] leading-relaxed text-emerald-950">
                  End-to-end encryption is active for all telemetry, orders, and payment records.
                </p>
              </div>
            </div>
          </div>

          {/* Actions & Danger Zone */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">
              System Cache
            </h4>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              Clear client-side temporary state and cached inventory lookups.
            </p>
            <button
              type="button"
              onClick={() => {
                showToast("Cache cleared", "Temporary portal cache was flushed.", "info");
              }}
              className="mt-3.5 inline-flex h-8 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Flush Client Cache</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SettingsPage = () => {
  return (
    <FactoryLayout>
      <SettingsContent />
    </FactoryLayout>
  );
};

export default SettingsPage;
