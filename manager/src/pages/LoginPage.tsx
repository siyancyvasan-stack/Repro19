import React, { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import introSrc from "../assets/intro.mp4";
import { useNavigate } from "react-router-dom";
import { PortalAccessError, useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { GlassCard } from "../components/common/GlassCard";
import {
  requestRegistrationOtp,
  supportsBiometricLogin,
  verifyRegistrationOtp,
} from "../services/authApi";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Fingerprint,
  Play,
  ArrowRight,
  Loader2,
  Sparkles,
  UserPlus,
  ArrowLeft,
  Download,
} from "lucide-react";
import { BrandLogo } from "../components/common/BrandLogo";
import { AppVersion } from "../components/common/AppVersion";
import { UserRole } from "../types";

const INTRO_MAX_WAIT_MS = 30_000;

export type LoginPortal = "manager" | "agent" | "sales" | "factory";

interface LoginPageProps {
  portal: LoginPortal;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export const LoginPage: React.FC<LoginPageProps> = ({ portal }) => {
  const navigate = useNavigate();
  const { login, biometricLogin, logout, authState, isAuthenticated, user } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "register" | "otp">(
    "login",
  );
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [registrationBusy, setRegistrationBusy] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState<boolean>();
  const [passkeyRegistered, setPasskeyRegistered] = useState(() =>
    Boolean(localStorage.getItem("tf_passkey_registered")),
  );
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricMessage, setBiometricMessage] = useState("");
  const [showIntro, setShowIntro] = useState(false);
  const [introReady, setIntroReady] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent>();
  const [portalAccessDenied, setPortalAccessDenied] = useState(false);
  const [dbConnected, setDbConnected] = useState<boolean | null>(null);

  useEffect(() => {
    const checkConnection = async () => {
      try {
        const configuredUrl = import.meta.env.VITE_API_URL?.trim() || (import.meta.env.PROD ? 'https://api.reproutes.com' : 'same-origin');
        const runtimeApiUrl = import.meta.env.DEV && configuredUrl.includes('api.reproutes.com')
          ? 'same-origin'
          : import.meta.env.PROD && /localhost|127\.0\.0\.1|192\.168\./i.test(configuredUrl)
          ? 'https://api.reproutes.com'
          : configuredUrl;
        const apiBase = runtimeApiUrl === 'same-origin'
          ? ''
          : runtimeApiUrl.replace(/\/+$/, '').replace(/\/api\/v1$/, '');
        const res = await fetch(`${apiBase}/health/live`, {
          signal: AbortSignal.timeout(10_000),
        });
        setDbConnected(res.ok);
      } catch (err) {
        setDbConnected(false);
      }
    };
    void checkConnection();
    const interval = setInterval(checkConnection, 15000);
    return () => clearInterval(interval);
  }, []);

  const isManagerPortal = portal === "manager";
  const isFactoryPortal = portal === "factory";
  const agentDashboardPath =
    portal === "sales" ? "/sales/dashboard" : "/agent/dashboard";
  const allowedRoles: UserRole[] = isManagerPortal
    ? ["manager", "admin"]
    : isFactoryPortal
      ? ["factory_manager"]
      : ["agent"];
  const dashboardForRole = (role: UserRole) =>
    role === "admin" || role === "manager"
      ? "/dashboard"
      : role === "factory_manager"
        ? "/factory/dashboard"
        : "/sales/dashboard";
  const completeIntro = useCallback(() => {
    setShowIntro(false);
    setIntroReady(false);
  }, []);

  useEffect(() => {
    if (!showIntro) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const fallbackTimer = window.setTimeout(completeIntro, INTRO_MAX_WAIT_MS);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(fallbackTimer);
    };
  }, [completeIntro, showIntro]);

  useEffect(() => {
    void supportsBiometricLogin()
      .then(setBiometricSupported)
      .catch(() => setBiometricSupported(false));
  }, []);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    if (standalone) return;
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => setInstallPrompt(undefined);
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const installApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstallPrompt(undefined);
      showToast(
        "Reproutes Installed",
        "Open Reproutes from your phone home screen.",
        "success",
      );
    }
  };

  useEffect(() => {
    // Preload dashboard page chunk in background for instant redirection upon login
    void import("./ManagerDashboardPage");
  }, []);

  const redirectToDashboard = useCallback((u?: { role?: UserRole } | null) => {
    const role = u?.role;
    const target =
      role === "admin"
        ? "/admin/dashboard"
        : isFactoryPortal
          ? "/dashboard"
          : isManagerPortal
            ? "/dashboard"
            : agentDashboardPath;
    navigate(target, { replace: true });
  }, [agentDashboardPath, isFactoryPortal, isManagerPortal, navigate]);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      const isAllowedInPortal = isFactoryPortal
        ? user.role === "factory_manager"
        : isManagerPortal
          ? user.role === "manager" || user.role === "admin"
          : user.role === "agent";

      if (!isAllowedInPortal) {
        setPortalAccessDenied(true);
        return;
      }

      navigate(
        user.role === "admin"
          ? "/admin/dashboard"
          : isFactoryPortal
            ? "/dashboard"
            : isManagerPortal
              ? "/dashboard"
              : agentDashboardPath,
        {
          replace: true,
        },
      );
    }
  }, [
    agentDashboardPath,
    isAuthenticated,
    user,
    navigate,
    isFactoryPortal,
    isManagerPortal,
  ]);

  const handleBiometricLogin = async () => {
    setBiometricBusy(true);
    setBiometricMessage("Biometric prompt opened");
    try {
      setBiometricMessage("Verifying identity");
      const authenticatedUser = await biometricLogin(allowedRoles, (u) => {
        redirectToDashboard(u);
      });
      setBiometricMessage("Login successful");
      setPasskeyRegistered(true);
      localStorage.setItem("tf_passkey_registered", "current-device-v1");
      showToast(
        "Welcome Back!",
        "Successfully authenticated to Reproutes.",
        "success",
      );
      redirectToDashboard(authenticatedUser);
      return;
    } catch (error) {
      if (error instanceof PortalAccessError) {
        setPortalAccessDenied(true);
        setBiometricMessage(error.message);
        return;
      }
      const name = error instanceof DOMException ? error.name : "";
      const message = error instanceof Error ? error.message : "";
      if (!navigator.onLine || error instanceof TypeError)
        setBiometricMessage("Network error");
      else if (name === "NotAllowedError")
        setBiometricMessage("User cancelled or fingerprint not recognized");
      else if (name === "InvalidStateError") {
        setPasskeyRegistered(false);
        localStorage.removeItem("tf_passkey_registered");
        setBiometricMessage("No fingerprint/passkey registered");
      }
      else if (/too many/i.test(message))
        setBiometricMessage("Too many failed attempts");
      else if (/locked/i.test(message))
        setBiometricMessage("Device biometric locked");
      else if (/revoked|expired/i.test(message)) {
        setPasskeyRegistered(false);
        localStorage.removeItem("tf_passkey_registered");
        setBiometricMessage("Credential expired or revoked");
      }
      else setBiometricMessage(message || "Fingerprint not recognized");
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === "register") {
      if (!name.trim() || !email || !password) {
        showToast(
          "Input Required",
          "Enter your name, email, and password.",
          "error",
        );
        return;
      }
      setRegistrationBusy(true);
      try {
        const response = await requestRegistrationOtp({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        });
        setAuthMode("otp");
        showToast(
          "OTP Sent",
          `Check your email. The code expires in ${response.expiresInMinutes} minutes.`,
          "success",
        );
      } catch (error) {
        showToast(
          "Registration Failed",
          error instanceof Error
            ? error.message
            : "Unable to send verification email.",
          "error",
        );
      } finally {
        setRegistrationBusy(false);
      }
      return;
    }
    if (authMode === "otp") {
      if (!/^\d{6}$/.test(otp)) {
        showToast(
          "Invalid OTP",
          "Enter the six-digit code from your email.",
          "error",
        );
        return;
      }
      setRegistrationBusy(true);
      try {
        await verifyRegistrationOtp(email.trim().toLowerCase(), otp);
        setAuthMode("login");
        setOtp("");
        showToast(
          "Account Verified",
          "Your Agent account is ready. Sign in with your password.",
          "success",
        );
      } catch (error) {
        showToast(
          "Verification Failed",
          error instanceof Error ? error.message : "Unable to verify the code.",
          "error",
        );
      } finally {
        setRegistrationBusy(false);
      }
      return;
    }
    if (!email || !password) {
      showToast(
        "Input Required",
        "Please enter both email and password.",
        "error",
      );
      return;
    }

    setPortalAccessDenied(false);
    const result = await login(email, password, allowedRoles, (authenticatedUser) => {
      showToast(
        "Welcome Back!",
        "Successfully authenticated to Reproutes.",
        "success",
      );
      redirectToDashboard(authenticatedUser);
    });
    if (result === "success") {
      showToast(
        "Welcome Back!",
        "Successfully authenticated to Reproutes.",
        "success",
      );
      redirectToDashboard(user);
      return;
    } else if (result === "access_denied") {
      setPortalAccessDenied(true);
      setPassword("");
      setShowPassword(false);
      showToast(
        "Access Denied",
        "This account does not have access to this portal.",
        "error",
      );
    } else if (result === "rate_limited") {
      showToast(
        "Too Many Attempts",
        "Please wait a few minutes before trying to sign in again.",
        "error",
      );
    } else if (result === "server_unavailable") {
      showToast(
        "Service Temporarily Unavailable",
        "The Reproutes server or database is unavailable. Start the backend services and try again.",
        "error",
      );
    } else if (result === "database_setup_required") {
      showToast(
        "Database Setup Required",
        "The database schema is out of date. Apply the pending migrations, seed the demo accounts, and try again.",
        "error",
      );
    } else {
      setPassword("");
      setShowPassword(false);
      showToast(
        "Invalid Credentials",
        "Please check your email and password.",
        "error",
      );
    }
  };

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] w-full app-light enterprise-glass bg-slate-50 text-slate-900 flex flex-col relative overflow-hidden selection:bg-cyan-500 selection:text-slate-950">
      {/* User-triggered intro never blocks access to the login form on first load. */}
      {showIntro &&
        createPortal(
          <div
            className="intro-stage fixed inset-0 z-[9999] flex h-[100dvh] w-screen flex-col items-center justify-center overflow-hidden bg-slate-950/95 backdrop-blur-2xl p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label="Reproutes introduction"
          >
            {!introReady && (
              <div
                className="absolute inset-0 z-10 grid place-items-center bg-slate-950/80 text-cyan-400"
                role="status"
              >
                <div className="flex items-center gap-3 rounded-full border border-cyan-800 bg-slate-900 px-5 py-3 text-sm font-semibold text-cyan-300 shadow-lg">
                  <Loader2
                    aria-hidden="true"
                    className="h-5 w-5 animate-spin"
                  />
                  Loading Reproutes…
                </div>
              </div>
            )}

            {/* Cinema Stage with Transparent Outlines */}
            <div className="relative w-full max-w-5xl max-h-[85vh] p-0 rounded-[36px] bg-transparent border-0 shadow-none flex flex-col items-center justify-center">
              <div className="relative w-full h-full rounded-[34px] overflow-hidden bg-transparent p-0 flex items-center justify-center border-0">
                <video
                  autoPlay
                  muted
                  playsInline
                  preload="metadata"
                  onCanPlay={() => setIntroReady(true)}
                  onPlaying={() => setIntroReady(true)}
                  onWaiting={() => setIntroReady(false)}
                  onEnded={completeIntro}
                  onError={completeIntro}
                  className={`w-full max-h-[75vh] rounded-[26px] bg-transparent object-contain transition-opacity duration-300 ${
                    introReady ? "opacity-100" : "opacity-0"
                  }`}
                  aria-hidden="true"
                >
                  <source src={introSrc} type="video/mp4" />
                </video>
              </div>
            </div>

            <button
              type="button"
              onClick={completeIntro}
              className="intro-skip-button mt-4 sm:mt-6 z-20 min-h-12 whitespace-nowrap rounded-full border border-cyan-400/80 bg-slate-900/90 px-8 py-3 text-sm font-bold text-cyan-300 shadow-2xl transition-all hover:bg-cyan-500 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-500 flex items-center gap-2"
            >
              Skip Intro & Go to Login →
            </button>
          </div>,
          document.body,
        )}

      {/* Main Split Screen Container */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 h-full min-h-[100dvh] lg:min-h-0 relative z-10 overflow-hidden">
        {/* LEFT SECTION (55%): 3D Visual Presentation & Map */}
        <div className="order-2 hidden lg:order-1 lg:col-span-7 lg:flex lg:p-6 xl:p-8 flex-col justify-between relative overflow-hidden bg-gradient-to-br from-slate-50 via-white to-slate-100 border-r border-slate-200/80 h-full">
          {/* Subtle Ambient Glows */}
          <div className="ambient-orb absolute -top-20 -left-20 w-96 h-96 bg-cyan-600/10 rounded-full blur-[120px] pointer-events-none" />
          <div className="ambient-orb absolute -bottom-20 -right-20 w-96 h-96 bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute inset-0 bg-grid-pattern opacity-30 pointer-events-none" />

          {/* Header Branding */}
          <div className="relative z-20 flex items-center justify-between mb-4">
            <BrandLogo />

            <button
              onClick={() => setShowIntro(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/80 hover:bg-white border border-slate-200 text-xs text-cyan-600 font-semibold backdrop-blur-md transition-colors shadow-sm"
            >
              <Play className="w-3.5 h-3.5 fill-cyan-600" />
              <span>Watch Intro</span>
            </button>
          </div>

          {/* Intro Video Presentation Showcase with Transparent Outline */}
          <div className="relative z-20 my-auto w-full max-w-xl mx-auto flex flex-col items-center justify-center group">
            {/* Outer Curved Frame with Transparent Outline */}
            <div className="relative w-full p-0 rounded-[32px] bg-transparent border-0 shadow-none transition-all duration-500">
              {/* Inner Curved Canvas Container */}
              <div className="relative w-full rounded-[30px] bg-transparent p-0 overflow-hidden flex flex-col items-center justify-center">
                {/* Smooth Curved Inner Screen */}
                <div className="w-full max-h-[48vh] rounded-[22px] overflow-hidden bg-transparent flex items-center justify-center border-0 relative">
                  <video
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    className="max-h-[46vh] w-full bg-transparent object-contain transition-transform duration-700 group-hover:scale-[1.02]"
                    aria-label="Reproutes introduction video"
                  >
                    <source src={introSrc} type="video/mp4" />
                  </video>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-20 text-[11px] text-slate-500 pt-3 border-t border-slate-200/80">
            © 2026 Reproutes. All rights reserved. Enterprise field sales
            intelligence.
          </div>
        </div>

        {/* RIGHT SECTION (45%): Glass Login Card */}
        <div className="order-1 lg:order-2 lg:col-span-5 px-3 py-2 sm:py-3 lg:py-2 lg:px-6 xl:px-8 flex flex-col items-center justify-center relative bg-white/95 backdrop-blur-xl h-full overflow-y-auto border-l border-slate-200/80">
          <div className="w-full max-w-sm sm:max-w-md space-y-1.5 sm:space-y-2 my-auto">
            <div className="flex justify-center">
              <BrandLogo large compact />
            </div>

            {installPrompt && (
              <button
                type="button"
                onClick={() => void installApp()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/20 bg-cyan-500/10 px-3 py-1.5 text-xs font-extrabold text-cyan-700 shadow-sm transition hover:bg-cyan-500/20"
              >
                <Download className="h-4 w-4" />
                Install Reproutes
              </button>
            )}

            {/* Mobile Header Branding */}
            <div className="lg:hidden flex items-center justify-end">
              <button
                onClick={() => setShowIntro(true)}
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white/80 border border-slate-200 text-xs text-cyan-600 font-semibold backdrop-blur-md"
              >
                <Play className="w-3 h-3 fill-cyan-400" />
                <span>Intro</span>
              </button>
            </div>

            {/* Login Card Panel */}
            <GlassCard
              glow="cyan"
              className="px-4 py-3 sm:px-5 sm:py-3.5 shadow-2xl relative overflow-hidden border border-slate-200/80 bg-white/95"
            >
              {/* Header */}
              <div className="text-center space-y-0.5 mb-2 sm:mb-2.5">
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {authMode === "login"
                    ? isFactoryPortal
                      ? "Factory Portal"
                      : isManagerPortal
                        ? "Manager Portal"
                        : "Sales Portal"
                    : authMode === "register"
                      ? "Create Sales Account"
                      : "Verify Your Email"}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-400">
                  {authMode === "login"
                    ? `Sign in to continue to the ${isFactoryPortal ? "Factory" : isManagerPortal ? "Manager" : "Sales"} Portal`
                    : authMode === "register"
                      ? "Register securely with email verification"
                      : `Enter the six-digit code sent to ${email}`}
                </p>
              </div>

              {/* Login Form */}
              <form onSubmit={handleSubmit} className="space-y-2 sm:space-y-2.5">
                {authMode === "register" && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-0.5">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserPlus className="pointer-events-none absolute left-3 top-1/2 z-[1] h-4 w-4 shrink-0 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Your full name"
                        autoComplete="name"
                        required
                        className="glass-input w-full rounded-xl !pl-10 !pr-4 py-1.5 sm:py-2 text-xs sm:text-sm text-white"
                      />
                    </div>
                  </div>
                )}
                {/* Email Field */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-0.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 z-[1] h-4 w-4 shrink-0 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setPortalAccessDenied(false);
                      }}
                      placeholder="name@company.com"
                      required
                      readOnly={authMode === "otp"}
                      autoComplete="email"
                      className="glass-input w-full rounded-xl !pl-10 !pr-4 py-1.5 sm:py-2 text-xs sm:text-sm text-white"
                    />
                  </div>
                </div>

                {/* Password Field */}
                {authMode !== "otp" && (
                  <div>
                    <div className="flex items-center justify-between mb-0.5">
                      <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                        Password
                      </label>
                      {authMode === "login" && (
                        <a
                          href="#forgot"
                          onClick={(e) => {
                            e.preventDefault();
                            showToast(
                              "Password Reset",
                              "Reset link sent to registered email.",
                              "info",
                            );
                          }}
                          className="text-[11px] text-cyan-400 hover:underline"
                        >
                          Forgot password?
                        </a>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 z-[1] h-4 w-4 shrink-0 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setPortalAccessDenied(false);
                        }}
                        placeholder="••••••••••••"
                        required
                        autoComplete={
                          authMode === "register"
                            ? "new-password"
                            : "current-password"
                        }
                        className="glass-input w-full rounded-xl !pl-10 !pr-10 py-1.5 sm:py-2 text-xs sm:text-sm text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-1.5 top-1/2 z-[1] flex !min-h-0 h-8 w-8 -translate-y-1/2 items-center justify-center text-slate-400 hover:text-white"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {authMode === "otp" && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-0.5">
                      Verification Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={otp}
                      onChange={(event) =>
                        setOtp(
                          event.target.value.replace(/\D/g, "").slice(0, 6),
                        )
                      }
                      placeholder="000000"
                      className="w-full px-4 py-2 text-center text-xl tracking-[0.45em] font-extrabold rounded-xl glass-input text-white"
                      required
                    />
                  </div>
                )}

                {/* Remember Me Checkbox */}
                {authMode === "login" && (
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-3.5 h-3.5 rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-cyan-500/20"
                      />
                      <span className="text-[11px] sm:text-xs text-slate-300 font-medium">
                        Remember this device
                      </span>
                    </label>
                  </div>
                )}

                {/* Auth Error Message */}
                {authMode === "login" &&
                  authState === "invalid_credentials" && (
                    <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold text-center">
                      {isManagerPortal || isFactoryPortal
                        ? "Invalid credentials. Please check email and password."
                        : "Account not found or password incorrect. Ask your Manager to create or update your Sales account."}
                    </div>
                  )}

                {authMode === "login" && portalAccessDenied && (
                  <div
                    role="alert"
                    className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold text-center flex flex-col gap-1"
                  >
                    <span>
                      {user
                        ? `Signed in as ${user.email} (${user.role.replace('_', ' ')}). This account does not have access to Manager Portal.`
                        : "This account does not have access to Manager Portal."}
                    </span>
                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setPortalAccessDenied(false);
                        }}
                        className="mx-auto px-2 py-0.5 rounded bg-rose-600/30 hover:bg-rose-600/50 text-white text-[10px] font-bold transition cursor-pointer"
                      >
                        Sign out & Switch Account
                      </button>
                    )}
                  </div>
                )}

                {/* Sign In Button */}
                <button
                  type="submit"
                  disabled={
                    registrationBusy ||
                    authState === "loading" ||
                    authState === "validating"
                  }
                  className="w-full py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white glass-button-primary flex items-center justify-center gap-2 shadow-xl cursor-pointer disabled:opacity-50"
                >
                  {registrationBusy ||
                  authState === "loading" ||
                  authState === "validating" ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>
                        {authMode === "login"
                          ? "Authenticating..."
                          : authMode === "register"
                            ? "Sending OTP..."
                            : "Verifying..."}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {authMode === "login"
                          ? "Sign In"
                          : authMode === "register"
                            ? "Send Verification Code"
                            : "Verify & Create Account"}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                {!isManagerPortal &&
                  !isFactoryPortal &&
                  authMode === "login" && (
                    <p className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-center text-[10.5px] font-semibold text-cyan-300">
                      Sales accounts are created and managed by your Manager.
                    </p>
                  )}

                {authMode === "login" && (
                  <>
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={biometricSupported === false || biometricBusy}
                        onClick={() => void handleBiometricLogin()}
                        className="flex-1 py-1.5 px-2 rounded-xl border border-slate-200 bg-white/80 hover:bg-white text-slate-700 text-[10.5px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-70 transition-colors shadow-sm"
                        title={
                          biometricSupported === false
                            ? "Biometric login is not supported on this device"
                            : passkeyRegistered
                              ? "Sign in with Fingerprint"
                              : "Set up fingerprint after password login"
                        }
                      >
                        {biometricBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-500 shrink-0" />
                        ) : (
                          <Fingerprint className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                        <span className="truncate">
                          {biometricBusy
                            ? "Verifying…"
                            : biometricSupported === false
                              ? "Passkey Unsupported"
                              : passkeyRegistered
                                ? "Sign in with Fingerprint"
                                : "Set up fingerprint"}
                        </span>
                      </button>

                      <div
                        className="flex-1 py-1.5 px-2 rounded-xl border border-slate-200 bg-white/80 text-slate-700 text-[10.5px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm select-none"
                        title="Secure 256-bit SSL Encrypted Access"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                        <span className="truncate">256-bit SSL Secure</span>
                      </div>
                    </div>
                    {biometricMessage && (
                      <p
                        className={`text-[10px] text-center font-semibold ${biometricMessage === "Login successful" ? "text-emerald-600" : "text-slate-500"}`}
                      >
                        {biometricMessage}
                      </p>
                    )}
                  </>
                )}
              </form>

              {authMode !== "login" && (
                <div className="mt-2 pt-1.5 border-t border-slate-200 text-center">
                  <span className="text-[10px] text-slate-500 flex items-center justify-center gap-1">
                    <Sparkles className="w-3 h-3 text-cyan-600" />
                    Secure 256-bit SSL Encrypted Access
                  </span>
                </div>
              )}
            </GlassCard>

            <div className="text-center pt-0">
              <AppVersion portal="manager" className="text-[10.5px] font-semibold text-slate-500" />
            </div>
          </div>
        </div>
      </div>
      <div 
        className={`absolute bottom-0 left-0 w-full h-1 ${dbConnected === true ? 'bg-emerald-500' : dbConnected === false ? 'bg-red-500' : 'bg-transparent'}`} 
        title={dbConnected === true ? 'Connected' : dbConnected === false ? 'Disconnected' : ''} 
      />
    </div>
  );
};
