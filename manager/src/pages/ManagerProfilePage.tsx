import React, { useState } from "react";
import { ManagerLayout } from "../components/layout/ManagerLayout";
import { GlassCard } from "../components/common/GlassCard";
import { ProfileAvatar } from "../components/common/ProfileAvatar";
import { PasskeySettings } from "../components/auth/PasskeySettings";
import { AppVersion } from "../components/common/AppVersion";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../services/apiClient";
import {
  UserRound,
  Mail,
  Lock,
  Save,
  Loader2,
  Shield,
  Building,
  KeyRound,
  LogOut,
  Camera,
} from "lucide-react";

export const ManagerProfilePage: React.FC = () => {
  const { user, updateUser, logout } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: user?.name ?? "",
    email: user?.email ?? "",
    avatarUrl: user?.avatar ?? "",
    password: "",
    confirmPassword: "",
  });

  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (form.password && form.password.length < 8) {
      showToast(
        "Invalid Password",
        "New password must be at least 8 characters long.",
        "error"
      );
      return;
    }

    if (form.password && form.password !== form.confirmPassword) {
      showToast(
        "Password Mismatch",
        "The entered passwords do not match.",
        "error"
      );
      return;
    }

    setSaving(true);
    try {
      const payload: {
        name?: string;
        email?: string;
        avatarUrl?: string;
        password?: string;
      } = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        avatarUrl: form.avatarUrl.trim() || "",
      };

      if (form.password) {
        payload.password = form.password;
      }

      const response = await apiRequest<{
        user?: {
          id: string;
          email: string;
          name: string;
          role: string;
          avatarUrl?: string;
        };
      }>("/api/v1/auth/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });

      if (response?.user) {
        updateUser({
          name: response.user.name,
          email: response.user.email,
          avatar: response.user.avatarUrl ?? form.avatarUrl,
        });
      } else {
        updateUser({
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          avatar: form.avatarUrl.trim(),
        });
      }

      showToast(
        "Profile Updated",
        "Your manager profile details have been successfully saved.",
        "success"
      );

      setForm((prev) => ({
        ...prev,
        password: "",
        confirmPassword: "",
      }));
    } catch (err) {
      showToast(
        "Update Failed",
        err instanceof Error ? err.message : "Unable to save profile changes.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full px-4 py-2.5 text-xs rounded-xl glass-input border border-slate-200 bg-white/80 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";

  return (
    <ManagerLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Profile Hero Header */}
        <GlassCard className="p-6 md:p-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <div className="relative group">
              <ProfileAvatar
                src={form.avatarUrl || user?.avatar}
                name={user?.name ?? "Manager"}
                className="w-24 h-24 rounded-2xl object-cover border-4 border-white shadow-xl text-lg"
              />
              <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white shadow-sm" />
            </div>

            <div className="flex-1 text-center sm:text-left space-y-1.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
                  {user?.name ?? "Manager"}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {user?.role === "admin" ? "Administrator" : "Manager"}
                </span>
              </div>
              <p className="text-xs text-slate-500 flex items-center justify-center sm:justify-start gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {user?.email}
              </p>
              <p className="text-[11px] text-slate-400 flex items-center justify-center sm:justify-start gap-1.5">
                <Building className="w-3.5 h-3.5 text-slate-400" />
                Reproutes Enterprise Field Management
              </p>
            </div>
          </div>
        </GlassCard>

        {/* Profile Edit Form & Security Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Main Form (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <GlassCard className="p-6 md:p-8 space-y-6">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <UserRound className="w-4 h-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Manager Information
                </h2>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className={inputClass}
                    placeholder="Enter full name"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    className={inputClass}
                    placeholder="name@company.com"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Profile Image URL
                  </label>
                  <input
                    type="url"
                    value={form.avatarUrl}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, avatarUrl: e.target.value }))
                    }
                    className={inputClass}
                    placeholder="https://example.com/avatar.jpg"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Optional URL pointing to your custom profile picture.
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                    Change Password (Optional)
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        New Password
                      </label>
                      <input
                        type="password"
                        minLength={8}
                        value={form.password}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            password: e.target.value,
                          }))
                        }
                        className={inputClass}
                        placeholder="Min 8 characters"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Confirm Password
                      </label>
                      <input
                        type="password"
                        minLength={8}
                        value={form.confirmPassword}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            confirmPassword: e.target.value,
                          }))
                        }
                        className={inputClass}
                        placeholder="Re-type password"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{saving ? "Saving…" : "Save Changes"}</span>
                  </button>
                </div>
              </form>
            </GlassCard>
          </div>

          {/* Side Info & Passkey (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            {/* Session & Telemetry Card */}
            <GlassCard className="p-6 space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Shield className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Session & Access
                </h2>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500 font-medium">Portal</span>
                  <span className="font-bold text-slate-800">Manager Portal</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500 font-medium">Role</span>
                  <span className="font-bold text-slate-800 uppercase">
                    {user?.role ?? "MANAGER"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-500 font-medium">Status</span>
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Authenticated
                  </span>
                </div>
              </div>
            </GlassCard>

            {/* Passkey / Biometrics Card */}
            <GlassCard className="p-6">
              <PasskeySettings />
            </GlassCard>

            {/* Logout button */}
            <button
              type="button"
              onClick={logout}
              className="w-full py-3 px-4 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100/70 text-rose-600 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out of Manager Portal</span>
            </button>

            {/* App Version Display */}
            <div className="text-center pt-1">
              <AppVersion portal="manager" className="text-xs font-semibold text-slate-400" />
            </div>
          </div>
        </div>
      </div>
    </ManagerLayout>
  );
};
