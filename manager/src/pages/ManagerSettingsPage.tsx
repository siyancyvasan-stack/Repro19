import React, { FormEvent, useEffect, useMemo, useState } from "react";
import { ManagerLayout } from "../components/layout/ManagerLayout";
import { GlassCard } from "../components/common/GlassCard";
import { useToast } from "../context/ToastContext";
import {
  Bell,
  Building2,
  CheckCircle2,
  Clock3,
  DollarSign,
  KeyRound,
  Landmark,
  Link2,
  Loader2,
  LocateFixed,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Save,
  Settings,
  Shield,
  Sliders,
  Smartphone,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { PasskeySettings } from "../components/auth/PasskeySettings";
import {
  BankDetails,
  CompanySettings,
  DirectoryContact,
  loadBankDetails,
  loadCompanySettings,
  loadDirectoryContacts,
  loadTenantSettings,
  saveBankDetails,
  saveCompanySettings,
  saveDirectoryContacts,
  saveTenantSettings,
  TenantSettings,
  WorkingDay,
} from "../services/settingsApi";

const defaults: TenantSettings = {
  gpsTrackingEnabled: true,
  gpsUpdateIntervalSeconds: 30,
  gpsAccuracyThresholdMeters: 100,
  attendanceRequireGps: true,
  attendanceLateGraceMinutes: 15,
  attendanceAllowManualEdits: false,
  workingStart: "08:00",
  workingEnd: "17:00",
  timezone: "Asia/Colombo",
  workingDays: ["MON", "TUE", "WED", "THU", "FRI"],
  geofenceEnabled: true,
  geofenceRadiusMeters: 100,
  geofenceBlockOutside: true,
  commissionEnabled: true,
  commissionRatePercent: 2.5,
  commissionMinimumRevenueLkr: 0,
  sessionTimeoutMinutes: 480,
  requirePasskeyForManagers: false,
  notifyLateArrival: true,
  notifyGeofenceViolation: true,
  notifyDailySummary: true,
  emailNotificationsEnabled: true,
  mapProvider: "OPENSTREETMAP",
  routingProvider: "OSRM",
  webhookEnabled: false,
  webhookUrl: "",
  mobileAppEnabled: true,
  androidApkUrl: "https://reproutes.com/downloads/reproutes-sales.apk",
  playStoreUrl: "https://play.google.com/store/apps/details?id=com.reproutes.salesapp",
  appStoreUrl: "https://apps.apple.com/app/reproutes-sales/id6470000000",
  appGalleryUrl: "https://appgallery.huawei.com/app/C109000000",
};

const defaultCompany: CompanySettings = {
  companyName: "RepRoutes (Pvt) Ltd",
  companyAddress: "No. 45, Galle Road, Colombo 03, Sri Lanka",
  companyPhone: "+94 11 234 5678",
  companyWhatsapp: "+94 77 123 4567",
  companyEmail: "billing@reproutes.com",
};

const defaultBank: BankDetails = {
  bankName: "Commercial Bank of Ceylon",
  accountName: "RepRoutes (Pvt) Ltd",
  accountNumber: "1000 2489 3920",
  branch: "Colombo Fort Branch",
  branchCode: "COMBCLKX",
};

const days: Array<{ value: WorkingDay; label: string }> = [
  { value: "MON", label: "Mon" },
  { value: "TUE", label: "Tue" },
  { value: "WED", label: "Wed" },
  { value: "THU", label: "Thu" },
  { value: "FRI", label: "Fri" },
  { value: "SAT", label: "Sat" },
  { value: "SUN", label: "Sun" },
];

const inputClass =
  "w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-slate-700/80 bg-slate-900/90 text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400";

export const ManagerSettingsPage: React.FC = () => {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<"general" | "company" | "bank" | "directory" | "passkeys">("general");

  // General settings state
  const [settings, setSettings] = useState<TenantSettings>(defaults);
  const [savedSettings, setSavedSettings] = useState<TenantSettings>(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Company settings state
  const [company, setCompany] = useState<CompanySettings>(defaultCompany);
  const [savedCompany, setSavedCompany] = useState<CompanySettings>(defaultCompany);
  const [savingCompany, setSavingCompany] = useState(false);

  // Bank details state
  const [bank, setBank] = useState<BankDetails>(defaultBank);
  const [savedBank, setSavedBank] = useState<BankDetails>(defaultBank);
  const [savingBank, setSavingBank] = useState(false);

  // Directory contacts state
  const [directoryContacts, setDirectoryContacts] = useState<DirectoryContact[]>([]);
  const [savedDirectoryContacts, setSavedDirectoryContacts] = useState<DirectoryContact[]>([]);
  const [savingDirectory, setSavingDirectory] = useState(false);
  const [editingContact, setEditingContact] = useState<DirectoryContact | null>(null);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [contactForm, setContactForm] = useState<Omit<DirectoryContact, "id">>({
    name: "",
    email: "",
    role: "",
    title: "",
    phone: "",
    whatsapp: "",
  });

  const dirtyGeneral = useMemo(
    () => JSON.stringify(settings) !== JSON.stringify(savedSettings),
    [settings, savedSettings],
  );

  const dirtyCompany = useMemo(
    () => JSON.stringify(company) !== JSON.stringify(savedCompany),
    [company, savedCompany],
  );

  const dirtyBank = useMemo(
    () => JSON.stringify(bank) !== JSON.stringify(savedBank),
    [bank, savedBank],
  );

  const dirtyDirectory = useMemo(
    () => JSON.stringify(directoryContacts) !== JSON.stringify(savedDirectoryContacts),
    [directoryContacts, savedDirectoryContacts],
  );

  useEffect(() => {
    Promise.allSettled([
      loadTenantSettings(),
      loadCompanySettings(),
      loadBankDetails(),
      loadDirectoryContacts(),
    ]).then(([tenRes, compRes, bankRes, dirRes]) => {
      if (tenRes.status === "fulfilled") {
        setSettings(tenRes.value);
        setSavedSettings(tenRes.value);
      } else {
        setError(tenRes.reason instanceof Error ? tenRes.reason.message : "Failed to load settings");
      }
      if (compRes.status === "fulfilled") {
        setCompany(compRes.value);
        setSavedCompany(compRes.value);
      }
      if (bankRes.status === "fulfilled") {
        setBank(bankRes.value);
        setSavedBank(bankRes.value);
      }
      if (dirRes.status === "fulfilled") {
        const list = Array.isArray(dirRes.value)
          ? dirRes.value
          : Array.isArray((dirRes.value as any)?.contacts)
          ? (dirRes.value as any).contacts
          : [];
        setDirectoryContacts(list);
        setSavedDirectoryContacts(list);
      }
      setLoading(false);
    });
  }, []);

  const update = <K extends keyof TenantSettings>(
    key: K,
    value: TenantSettings[K],
  ) => setSettings((current) => ({ ...current, [key]: value }));

  const updateCompany = <K extends keyof CompanySettings>(
    key: K,
    value: CompanySettings[K],
  ) => setCompany((current) => ({ ...current, [key]: value }));

  const updateBank = <K extends keyof BankDetails>(
    key: K,
    value: BankDetails[K],
  ) => setBank((current) => ({ ...current, [key]: value }));

  const handleSaveGeneral = async (event: FormEvent) => {
    event.preventDefault();
    if (settings.workingStart === settings.workingEnd) {
      setError("Shift start and end times must be different.");
      return;
    }
    if (
      settings.webhookEnabled &&
      !settings.webhookUrl.startsWith("https://")
    ) {
      setError("An HTTPS webhook URL is required when webhooks are enabled.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await saveTenantSettings(settings);
      setSettings(saved);
      setSavedSettings(saved);
      showToast(
        "Settings Saved",
        "Enterprise operating policies were updated successfully.",
        "success",
      );
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to save system settings.";
      setError(message);
      showToast("Settings Not Saved", message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCompany = async (event: FormEvent) => {
    event.preventDefault();
    setSavingCompany(true);
    try {
      const saved = await saveCompanySettings(company);
      setCompany(saved);
      setSavedCompany(saved);
      showToast(
        "Company Profile Saved",
        "Official company details have been updated and synced to all invoices.",
        "success",
      );
    } catch (err) {
      showToast(
        "Save Failed",
        err instanceof Error ? err.message : "Failed to update company profile.",
        "error",
      );
    } finally {
      setSavingCompany(false);
    }
  };

  const handleSaveBank = async (event: FormEvent) => {
    event.preventDefault();
    setSavingBank(true);
    try {
      const saved = await saveBankDetails(bank);
      setBank(saved);
      setSavedBank(saved);
      showToast(
        "Bank Details Saved",
        "Official bank transfer details have been updated and synced to all customer invoices.",
        "success",
      );
    } catch (err) {
      showToast(
        "Save Failed",
        err instanceof Error ? err.message : "Failed to update bank details.",
        "error",
      );
    } finally {
      setSavingBank(false);
    }
  };

  const handleSaveDirectory = async () => {
    setSavingDirectory(true);
    try {
      const saved = await saveDirectoryContacts(directoryContacts);
      const list = Array.isArray(saved)
        ? saved
        : Array.isArray((saved as any)?.contacts)
        ? (saved as any).contacts
        : directoryContacts;
      setDirectoryContacts(list);
      setSavedDirectoryContacts(list);
      showToast(
        "Directory Saved",
        "Field team directory contacts and roles updated successfully.",
        "success",
      );
    } catch (err) {
      showToast(
        "Save Failed",
        err instanceof Error ? err.message : "Failed to update directory.",
        "error",
      );
    } finally {
      setSavingDirectory(false);
    }
  };

  const handleOpenAddContact = () => {
    setEditingContact(null);
    setContactForm({
      name: "",
      email: "",
      role: "",
      title: "",
      phone: "",
      whatsapp: "",
    });
    setIsContactModalOpen(true);
  };

  const handleOpenEditContact = (c: DirectoryContact) => {
    setEditingContact(c);
    setContactForm({
      name: c.name,
      email: c.email || "",
      role: c.role || "",
      title: c.title || "",
      phone: c.phone || "",
      whatsapp: c.whatsapp || "",
    });
    setIsContactModalOpen(true);
  };

  const handleDeleteContact = (id: string) => {
    setDirectoryContacts((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSaveModalContact = (e: FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim()) {
      showToast("Validation Error", "Contact name is required.", "error");
      return;
    }
    if (editingContact) {
      setDirectoryContacts((prev) =>
        prev.map((item) =>
          item.id === editingContact.id ? { ...editingContact, ...contactForm } : item,
        ),
      );
    } else {
      const newContact: DirectoryContact = {
        id: `dir-${Date.now()}`,
        ...contactForm,
      };
      setDirectoryContacts((prev) => [...prev, newContact]);
    }
    setIsContactModalOpen(false);
  };

  return (
    <ManagerLayout>
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
              <Settings className="w-5 h-5 text-cyan-400" />
              <span>Workspace & System Settings</span>
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Configure company profile, invoice headers, geo-fencing, commissions, and fleet rules
            </p>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab("general")}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
              activeTab === "general"
                ? "border-cyan-400 text-cyan-400"
                : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <Sliders className="h-4 w-4" />
            <span>General & Fleet</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("company")}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
              activeTab === "company"
                ? "border-cyan-400 text-cyan-400"
                : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span>Company Profile</span>
            {dirtyCompany && (
              <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bank")}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
              activeTab === "bank"
                ? "border-cyan-400 text-cyan-400"
                : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <Landmark className="h-4 w-4" />
            <span>Bank Details</span>
            {dirtyBank && (
              <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("directory")}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
              activeTab === "directory"
                ? "border-cyan-400 text-cyan-400"
                : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Field Directory</span>
            {dirtyDirectory && (
              <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("passkeys")}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
              activeTab === "passkeys"
                ? "border-cyan-400 text-cyan-400"
                : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <KeyRound className="h-4 w-4" />
            <span>Passkeys</span>
          </button>
        </div>

        {loading ? (
          <GlassCard className="p-12 text-center">
            <div className="flex flex-col items-center justify-center gap-3 text-xs text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
              <span>Loading workspace settings…</span>
            </div>
          </GlassCard>
        ) : (
          <>
            {/* Tab 1: General & Fleet Settings */}
            {activeTab === "general" && (
              <GlassCard className="p-5 sm:p-8">
                <form onSubmit={handleSaveGeneral} className="space-y-6">
                  <Section title="GPS Tracking" icon={<LocateFixed className="w-4 h-4" />}>
                    <Toggle
                      label="Enable live GPS tracking"
                      hint="Allows authenticated field agents to publish location telemetry"
                      checked={settings.gpsTrackingEnabled}
                      onChange={(value) => update("gpsTrackingEnabled", value)}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <NumberField
                        label="Update Interval (Seconds)"
                        hint="5–300 seconds"
                        value={settings.gpsUpdateIntervalSeconds}
                        min={5}
                        max={300}
                        onChange={(value) => update("gpsUpdateIntervalSeconds", value)}
                        disabled={!settings.gpsTrackingEnabled}
                      />
                      <NumberField
                        label="Required Accuracy (Meters)"
                        hint="Reject GPS fixes less accurate than this threshold"
                        value={settings.gpsAccuracyThresholdMeters}
                        min={5}
                        max={500}
                        onChange={(value) => update("gpsAccuracyThresholdMeters", value)}
                        disabled={!settings.gpsTrackingEnabled}
                      />
                    </div>
                  </Section>

                  <Section title="Attendance" icon={<Clock3 className="w-4 h-4" />}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Toggle
                        label="Require GPS for attendance"
                        hint="Check-in and checkout must include a valid location"
                        checked={settings.attendanceRequireGps}
                        onChange={(value) => update("attendanceRequireGps", value)}
                      />
                      <Toggle
                        label="Allow manager corrections"
                        hint="Permits audited manual attendance corrections"
                        checked={settings.attendanceAllowManualEdits}
                        onChange={(value) => update("attendanceAllowManualEdits", value)}
                      />
                    </div>
                    <NumberField
                      label="Late Arrival Grace Period (Minutes)"
                      hint="0–120 minutes after shift start"
                      value={settings.attendanceLateGraceMinutes}
                      min={0}
                      max={120}
                      onChange={(value) => update("attendanceLateGraceMinutes", value)}
                    />
                  </Section>

                  <Section title="Working Hours" icon={<Clock3 className="w-4 h-4" />}>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Field label="Shift Start">
                        <input
                          type="time"
                          required
                          value={settings.workingStart}
                          onChange={(event) => update("workingStart", event.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Shift End">
                        <input
                          type="time"
                          required
                          value={settings.workingEnd}
                          onChange={(event) => update("workingEnd", event.target.value)}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Timezone">
                        <select
                          value={settings.timezone}
                          onChange={(event) =>
                            update("timezone", event.target.value as TenantSettings["timezone"])
                          }
                          className={inputClass}
                        >
                          <option value="Asia/Colombo">Asia/Colombo</option>
                          <option value="UTC">UTC</option>
                        </select>
                      </Field>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-300 uppercase mb-2">
                        Working Days
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {days.map((day) => {
                          const selected = settings.workingDays.includes(day.value);
                          return (
                            <button
                              key={day.value}
                              type="button"
                              onClick={() => {
                                const next = selected
                                  ? settings.workingDays.filter((value) => value !== day.value)
                                  : [...settings.workingDays, day.value];
                                if (next.length) update("workingDays", next);
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                                selected
                                  ? "bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/20"
                                  : "text-slate-400 hover:text-white bg-slate-900/60"
                              }`}
                            >
                              {day.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </Section>

                  <Section title="Geo-Fencing" icon={<MapPin className="w-4 h-4" />}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Toggle
                        label="Enable shop geo-fences"
                        hint="Verify shop visits against configured coordinates"
                        checked={settings.geofenceEnabled}
                        onChange={(value) => update("geofenceEnabled", value)}
                      />
                      <Toggle
                        label="Block outside-radius check-ins"
                        hint="Prevent check-ins beyond the permitted radius"
                        checked={settings.geofenceBlockOutside}
                        onChange={(value) => update("geofenceBlockOutside", value)}
                        disabled={!settings.geofenceEnabled}
                      />
                    </div>
                    <NumberField
                      label="Shop Check-In Radius (Meters)"
                      hint="25–5,000 meters"
                      value={settings.geofenceRadiusMeters}
                      min={25}
                      max={5000}
                      onChange={(value) => update("geofenceRadiusMeters", value)}
                      disabled={!settings.geofenceEnabled}
                    />
                  </Section>

                  <Section title="Commission" icon={<DollarSign className="w-4 h-4" />}>
                    <Toggle
                      label="Enable sales commission"
                      hint="Apply the configured rate to eligible booked revenue"
                      checked={settings.commissionEnabled}
                      onChange={(value) => update("commissionEnabled", value)}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <NumberField
                        label="Commission Rate (%)"
                        hint="0–100%"
                        value={settings.commissionRatePercent}
                        min={0}
                        max={100}
                        step={0.1}
                        onChange={(value) => update("commissionRatePercent", value)}
                        disabled={!settings.commissionEnabled}
                      />
                      <NumberField
                        label="Minimum Revenue (LKR)"
                        hint="Revenue required before commission applies"
                        value={settings.commissionMinimumRevenueLkr}
                        min={0}
                        max={1_000_000_000}
                        onChange={(value) => update("commissionMinimumRevenueLkr", value)}
                        disabled={!settings.commissionEnabled}
                      />
                    </div>
                  </Section>

                  <Section title="Security" icon={<Shield className="w-4 h-4" />}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <NumberField
                        label="Session Timeout (Minutes)"
                        hint="15 minutes–7 days"
                        value={settings.sessionTimeoutMinutes}
                        min={15}
                        max={10080}
                        onChange={(value) => update("sessionTimeoutMinutes", value)}
                      />
                      <Toggle
                        label="Require passkeys for managers"
                        hint="Enforce phishing-resistant authentication policy"
                        checked={settings.requirePasskeyForManagers}
                        onChange={(value) => update("requirePasskeyForManagers", value)}
                      />
                    </div>
                  </Section>

                  <Section title="Notifications" icon={<Bell className="w-4 h-4" />}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Toggle
                        label="Email notifications"
                        hint="Enable operational emails for this workspace"
                        checked={settings.emailNotificationsEnabled}
                        onChange={(value) => update("emailNotificationsEnabled", value)}
                      />
                      <Toggle
                        label="Late arrival alerts"
                        hint="Notify managers when grace time is exceeded"
                        checked={settings.notifyLateArrival}
                        onChange={(value) => update("notifyLateArrival", value)}
                      />
                      <Toggle
                        label="Geo-fence violation alerts"
                        hint="Notify managers of blocked or invalid visits"
                        checked={settings.notifyGeofenceViolation}
                        onChange={(value) => update("notifyGeofenceViolation", value)}
                      />
                      <Toggle
                        label="Daily operations summary"
                        hint="Send attendance and field activity summary"
                        checked={settings.notifyDailySummary}
                        onChange={(value) => update("notifyDailySummary", value)}
                      />
                    </div>
                  </Section>

                  <Section title="Integrations" icon={<Link2 className="w-4 h-4" />}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="Map Provider">
                        <select
                          value={settings.mapProvider}
                          onChange={(event) =>
                            update("mapProvider", event.target.value as TenantSettings["mapProvider"])
                          }
                          className={inputClass}
                        >
                          <option value="OPENSTREETMAP">OpenStreetMap</option>
                          <option value="GOOGLE_MAPS">Google Maps</option>
                        </select>
                      </Field>
                      <Field label="Routing Provider">
                        <select
                          value={settings.routingProvider}
                          onChange={(event) =>
                            update("routingProvider", event.target.value as TenantSettings["routingProvider"])
                          }
                          className={inputClass}
                        >
                          <option value="OSRM">OSRM</option>
                          <option value="GOOGLE_DIRECTIONS">Google Directions</option>
                        </select>
                      </Field>
                    </div>
                    <Toggle
                      label="Outbound event webhook"
                      hint="Send operational events to an approved HTTPS endpoint"
                      checked={settings.webhookEnabled}
                      onChange={(value) => update("webhookEnabled", value)}
                    />
                    {settings.webhookEnabled && (
                      <Field label="Webhook URL">
                        <input
                          type="url"
                          required
                          placeholder="https://example.com/reproutes/events"
                          value={settings.webhookUrl}
                          onChange={(event) => update("webhookUrl", event.target.value)}
                          className={inputClass}
                        />
                      </Field>
                    )}
                  </Section>

                  <Section title="Mobile App & Download Links" icon={<Smartphone className="w-4 h-4" />}>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-slate-900/60 p-4">
                        <div>
                          <p className="text-sm font-bold text-white">
                            Show App Download Button in Sales Header
                          </p>
                          <p className="text-xs text-slate-400">
                            When enabled, field agents see a direct "Download App" button in the Sales desktop header.
                          </p>
                        </div>
                        <label className="relative inline-flex cursor-pointer items-center">
                          <input
                            type="checkbox"
                            checked={settings.mobileAppEnabled ?? true}
                            onChange={(e) => update("mobileAppEnabled", e.target.checked)}
                            className="peer sr-only"
                          />
                          <div className="peer h-6 w-11 rounded-full bg-slate-700 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:bg-cyan-500 peer-checked:after:translate-x-full peer-focus:outline-none" />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field label="Android APK Download URL">
                          <input
                            type="url"
                            placeholder="https://reproutes.com/downloads/reproutes-sales.apk"
                            value={settings.androidApkUrl ?? ""}
                            onChange={(event) => update("androidApkUrl", event.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <Field label="Google Play Store URL">
                          <input
                            type="url"
                            placeholder="https://play.google.com/store/apps/details?id=com.reproutes.salesapp"
                            value={settings.playStoreUrl ?? ""}
                            onChange={(event) => update("playStoreUrl", event.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <Field label="Apple App Store URL">
                          <input
                            type="url"
                            placeholder="https://apps.apple.com/app/reproutes-sales/id6470000000"
                            value={settings.appStoreUrl ?? ""}
                            onChange={(event) => update("appStoreUrl", event.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <Field label="Huawei AppGallery URL">
                          <input
                            type="url"
                            placeholder="https://appgallery.huawei.com/app/C109000000"
                            value={settings.appGalleryUrl ?? ""}
                            onChange={(event) => update("appGalleryUrl", event.target.value)}
                            className={inputClass}
                          />
                        </Field>
                      </div>
                    </div>
                  </Section>

                  {error && (
                    <p role="alert" className="text-xs font-semibold text-rose-400">
                      {error}
                    </p>
                  )}

                  <div className="pt-4 border-t border-slate-800 flex justify-end">
                    <button
                      type="submit"
                      disabled={!dirtyGeneral || saving}
                      className="px-6 py-2.5 rounded-xl text-xs font-bold text-white glass-button-primary flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {saving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      <span>
                        {saving
                          ? "Saving Settings…"
                          : dirtyGeneral
                          ? "Save System Settings"
                          : "Settings Up to Date"}
                      </span>
                    </button>
                  </div>
                </form>
              </GlassCard>
            )}

            {/* Tab 2: Company Profile (Invoice Header Configuration) */}
            {activeTab === "company" && (
              <GlassCard className="p-5 sm:p-8">
                <form onSubmit={handleSaveCompany} className="space-y-6">
                  <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                      <Building2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Official Company Details
                      </h3>
                      <p className="text-xs text-slate-400">
                        These details are rendered at the top-left of all customer invoices, PDF documents, and receipts.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <Field label="Company Name">
                        <div className="relative">
                          <input
                            type="text"
                            required
                            value={company.companyName}
                            onChange={(e) => updateCompany("companyName", e.target.value)}
                            placeholder="e.g. RepRoutes (Pvt) Ltd"
                            className={inputClass}
                          />
                        </div>
                      </Field>
                    </div>

                    <div className="sm:col-span-2">
                      <Field label="Company Address">
                        <textarea
                          rows={2}
                          required
                          value={company.companyAddress}
                          onChange={(e) => updateCompany("companyAddress", e.target.value)}
                          placeholder="No. 45, Galle Road, Colombo 03, Sri Lanka"
                          className="w-full p-3 text-xs sm:text-sm rounded-xl border border-slate-700/80 bg-slate-900/90 text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 resize-none"
                        />
                      </Field>
                    </div>

                    <div>
                      <Field label="Company Telephone">
                        <div className="relative">
                          <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                          <input
                            type="text"
                            required
                            value={company.companyPhone}
                            onChange={(e) => updateCompany("companyPhone", e.target.value)}
                            placeholder="+94 11 234 5678"
                            className={`${inputClass} pl-10`}
                          />
                        </div>
                      </Field>
                    </div>

                    <div>
                      <Field label="Company WhatsApp Number">
                        <div className="relative">
                          <MessageSquare className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                          <input
                            type="text"
                            required
                            value={company.companyWhatsapp}
                            onChange={(e) => updateCompany("companyWhatsapp", e.target.value)}
                            placeholder="+94 77 123 4567"
                            className={`${inputClass} pl-10`}
                          />
                        </div>
                      </Field>
                    </div>

                    <div className="sm:col-span-2">
                      <Field label="Official Billing Email">
                        <div className="relative">
                          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                          <input
                            type="email"
                            required
                            value={company.companyEmail}
                            onChange={(e) => updateCompany("companyEmail", e.target.value)}
                            placeholder="billing@reproutes.com"
                            className={`${inputClass} pl-10`}
                          />
                        </div>
                      </Field>
                    </div>
                  </div>

                  {/* Information Box */}
                  <div className="rounded-xl border border-cyan-500/20 bg-cyan-950/20 p-4">
                    <div className="flex gap-3">
                      <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
                      <div className="text-xs text-slate-300 space-y-1">
                        <p className="font-bold text-cyan-300">
                          Automated Invoice Synchronization
                        </p>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          Whenever a customer opens an invoice at <code className="text-cyan-400">/invoice/(invoiceid)</code>, the system automatically pulls these branding details to ensure consistent company representation.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 flex justify-end">
                    <button
                      type="submit"
                      disabled={!dirtyCompany || savingCompany}
                      className="px-6 py-2.5 rounded-xl text-xs font-bold text-white glass-button-primary flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {savingCompany ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      <span>
                        {savingCompany
                          ? "Saving Company Details…"
                          : dirtyCompany
                          ? "Save Company Profile"
                          : "Company Details Saved"}
                      </span>
                    </button>
                  </div>
                </form>
              </GlassCard>
            )}

            {/* Tab 3: Bank Transfer Details */}
            {activeTab === "bank" && (
              <GlassCard className="p-5 sm:p-8">
                <form onSubmit={handleSaveBank} className="space-y-6">
                  <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                      <Landmark className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">
                        Bank Transfer Details
                      </h3>
                      <p className="text-xs text-slate-400">
                        Official company settlement account details printed on customer invoices for direct wire & bank transfers.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Field label="Bank Name">
                        <input
                          type="text"
                          required
                          value={bank.bankName}
                          onChange={(e) => updateBank("bankName", e.target.value)}
                          placeholder="e.g. Commercial Bank of Ceylon"
                          className={inputClass}
                        />
                      </Field>
                    </div>

                    <div>
                      <Field label="Beneficiary Account Name">
                        <input
                          type="text"
                          required
                          value={bank.accountName}
                          onChange={(e) => updateBank("accountName", e.target.value)}
                          placeholder="e.g. RepRoutes (Pvt) Ltd"
                          className={inputClass}
                        />
                      </Field>
                    </div>

                    <div>
                      <Field label="Account Number">
                        <input
                          type="text"
                          required
                          value={bank.accountNumber}
                          onChange={(e) => updateBank("accountNumber", e.target.value)}
                          placeholder="e.g. 1000 2489 3920"
                          className={`${inputClass} font-mono font-bold tracking-wider`}
                        />
                      </Field>
                    </div>

                    <div>
                      <Field label="Branch Name">
                        <input
                          type="text"
                          required
                          value={bank.branch}
                          onChange={(e) => updateBank("branch", e.target.value)}
                          placeholder="e.g. Colombo Fort Branch"
                          className={inputClass}
                        />
                      </Field>
                    </div>

                    <div className="sm:col-span-2">
                      <Field label="Branch Code / SWIFT (Optional)">
                        <input
                          type="text"
                          value={bank.branchCode ?? ""}
                          onChange={(e) => updateBank("branchCode", e.target.value)}
                          placeholder="e.g. COMBCLKX / 043"
                          className={`${inputClass} font-mono`}
                        />
                      </Field>
                    </div>
                  </div>

                  {/* Information Box */}
                  <div className="rounded-xl border border-cyan-500/20 bg-cyan-950/20 p-4">
                    <div className="flex gap-3">
                      <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
                      <div className="text-xs text-slate-300 space-y-1">
                        <p className="font-bold text-cyan-300">
                          Automated Invoice Wire Instructions
                        </p>
                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          These banking details are displayed directly on the A4 invoice document under &ldquo;Bank Transfer Details&rdquo; so retailers can execute direct electronic fund transfers accurately.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 flex justify-end">
                    <button
                      type="submit"
                      disabled={!dirtyBank || savingBank}
                      className="px-6 py-2.5 rounded-xl text-xs font-bold text-white glass-button-primary flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {savingBank ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      <span>
                        {savingBank
                          ? "Saving Bank Details…"
                          : dirtyBank
                          ? "Save Bank Details"
                          : "Bank Details Saved"}
                      </span>
                    </button>
                  </div>
                </form>
              </GlassCard>
            )}

            {/* Tab: Directory & Roles */}
            {activeTab === "directory" && (
              <GlassCard className="p-5 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Users className="w-4 h-4 text-cyan-400" />
                      <span>Field Directory & Team Roles</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Manage names, email addresses, designations, and phone/WhatsApp contacts displayed in the mobile application directory.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleOpenAddContact}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 hover:bg-cyan-500/20 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Contact</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDirectory}
                      disabled={savingDirectory || !dirtyDirectory}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white glass-button-primary flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {savingDirectory ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      <span>
                        {savingDirectory
                          ? "Saving..."
                          : dirtyDirectory
                          ? "Save Changes"
                          : "Saved"}
                      </span>
                    </button>
                  </div>
                </div>

                {(Array.isArray(directoryContacts) ? directoryContacts : []).length === 0 ? (
                  <div className="text-center py-12 border border-dashed border-slate-800 rounded-2xl p-6">
                    <Users className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-sm font-semibold text-slate-300">No contacts configured</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                      Add team members and supervisors so mobile field sales agents can reach them directly.
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenAddContact}
                      className="mt-4 px-4 py-2 rounded-xl text-xs font-bold text-cyan-300 bg-cyan-500/10 border border-cyan-500/30 hover:bg-cyan-500/20 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add First Contact</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(Array.isArray(directoryContacts) ? directoryContacts : []).map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 relative hover:border-slate-700 transition flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                              {c.title || "Team Member"}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                title="Edit Contact"
                                onClick={() => handleOpenEditContact(c)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-cyan-500/10 transition cursor-pointer"
                              >
                                <Settings className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Delete Contact"
                                onClick={() => handleDeleteContact(c.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <h4 className="text-sm font-bold text-white mt-2.5">{c.name}</h4>
                          {c.role ? (
                            <p className="text-xs text-slate-400 mt-0.5">{c.role}</p>
                          ) : null}

                          <div className="mt-3.5 space-y-1.5 pt-3 border-t border-slate-800/80 text-xs text-slate-300">
                            {c.email ? (
                              <div className="flex items-center gap-2 text-slate-300 truncate">
                                <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                <span className="truncate">{c.email}</span>
                              </div>
                            ) : null}
                            {c.phone ? (
                              <div className="flex items-center gap-2 text-slate-300">
                                <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                <span>{c.phone}</span>
                              </div>
                            ) : null}
                            {c.whatsapp ? (
                              <div className="flex items-center gap-2 text-slate-300">
                                <MessageSquare className="w-3.5 h-3.5 text-emerald-400/80 shrink-0" />
                                <span>WA: {c.whatsapp}</span>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Modal for Add / Edit Contact */}
                {isContactModalOpen && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
                    <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-6 shadow-2xl relative space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                        <h4 className="text-sm font-bold text-white flex items-center gap-2">
                          <Users className="w-4 h-4 text-cyan-400" />
                          <span>{editingContact ? "Edit Directory Contact" : "Add Directory Contact"}</span>
                        </h4>
                        <button
                          type="button"
                          onClick={() => setIsContactModalOpen(false)}
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <form onSubmit={handleSaveModalContact} className="space-y-3.5">
                        <Field label="Full Name">
                          <input
                            type="text"
                            required
                            placeholder="e.g. Ruwan Jayasinghe"
                            value={contactForm.name}
                            onChange={(e) => setContactForm((prev) => ({ ...prev, name: e.target.value }))}
                            className={inputClass}
                          />
                        </Field>

                        <Field label="Designation / Title">
                          <input
                            type="text"
                            placeholder="e.g. Field Sales Manager"
                            value={contactForm.title}
                            onChange={(e) => setContactForm((prev) => ({ ...prev, title: e.target.value }))}
                            className={inputClass}
                          />
                        </Field>

                        <Field label="Role / Responsibilities">
                          <input
                            type="text"
                            placeholder="e.g. Territory Supervisor & Key Accounts"
                            value={contactForm.role}
                            onChange={(e) => setContactForm((prev) => ({ ...prev, role: e.target.value }))}
                            className={inputClass}
                          />
                        </Field>

                        <Field label="Email Address">
                          <input
                            type="email"
                            placeholder="e.g. ruwan.sales@reproutes.com"
                            value={contactForm.email}
                            onChange={(e) => setContactForm((prev) => ({ ...prev, email: e.target.value }))}
                            className={inputClass}
                          />
                        </Field>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <Field label="Phone Number">
                            <input
                              type="tel"
                              placeholder="+94 77 123 4567"
                              value={contactForm.phone}
                              onChange={(e) => setContactForm((prev) => ({ ...prev, phone: e.target.value }))}
                              className={inputClass}
                            />
                          </Field>
                          <Field label="WhatsApp Number">
                            <input
                              type="tel"
                              placeholder="+94 77 123 4567"
                              value={contactForm.whatsapp}
                              onChange={(e) => setContactForm((prev) => ({ ...prev, whatsapp: e.target.value }))}
                              className={inputClass}
                            />
                          </Field>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                          <button
                            type="button"
                            onClick={() => setIsContactModalOpen(false)}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-2 rounded-xl text-xs font-bold text-white glass-button-primary cursor-pointer"
                          >
                            {editingContact ? "Save Changes" : "Add Contact"}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
              </GlassCard>
            )}

            {/* Tab 4: Passkey Security Settings */}
            {activeTab === "passkeys" && (
              <GlassCard className="p-5 sm:p-8">
                <PasskeySettings />
              </GlassCard>
            )}
          </>
        )}
      </div>
    </ManagerLayout>
  );
};

const Section: React.FC<{
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, icon, children }) => (
  <section className="space-y-4">
    <h3 className="text-xs sm:text-sm font-bold text-cyan-400 uppercase tracking-wider border-b border-slate-800 pb-2 flex items-center gap-2">
      {icon}
      {title}
    </h3>
    {children}
  </section>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <label className="block">
    <span className="block text-xs font-bold text-slate-300 uppercase mb-1">
      {label}
    </span>
    {children}
  </label>
);

const NumberField: React.FC<{
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}> = ({ label, hint, value, min, max, step = 1, disabled, onChange }) => (
  <Field label={label}>
    <input
      type="number"
      required
      value={value}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value))}
      className={`${inputClass} disabled:opacity-50`}
    />
    <span className="text-[10px] text-slate-500 mt-1 block">{hint}</span>
  </Field>
);

const Toggle: React.FC<{
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}> = ({ label, hint, checked, disabled, onChange }) => (
  <label
    className={`flex items-start justify-between gap-4 p-3 rounded-xl bg-slate-900/60 border border-slate-800 ${
      disabled ? "opacity-50" : "cursor-pointer"
    }`}
  >
    <span>
      <span className="text-xs font-bold text-white block">{label}</span>
      <span className="text-[10px] text-slate-500 block mt-0.5">{hint}</span>
    </span>
    <input
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
      className="mt-1 h-4 w-4 accent-cyan-500 shrink-0"
    />
  </label>
);

export default ManagerSettingsPage;
