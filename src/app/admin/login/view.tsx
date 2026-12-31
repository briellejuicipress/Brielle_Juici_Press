"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Leaf,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";

type Step = "credentials" | "mfa_verify" | "mfa_enroll";

export interface AdminLoginViewProps {
  ownerConfigured: boolean;
  redirectTarget: string;
  initialNotice: string | null;
  initialError: string | null;
  brandName?: string;
  returnHref?: string;
}

export function AdminLoginView({
  ownerConfigured,
  redirectTarget,
  initialNotice,
  initialError,
  brandName = "BRIELLE JUICI PRESS",
  returnHref = "/",
}: AdminLoginViewProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [enrollData, setEnrollData] = useState<{
    factorId: string;
    secret: string;
    otpauthUri?: string;
    qrCode?: string;
  } | null>(null);
  const [showSecret, setShowSecret] = useState(false);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);


  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const startEnrollment = async () => {
    setEnrolling(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/auth/mfa/enroll", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        factorId?: string;
        secret?: string;
        otpauthUri?: string;
        qrCode?: string;
        error?: string;
      };
      if (!res.ok || !body.ok || !body.factorId || !body.secret) {
        setError(body.error ?? "Unable to initialize authenticator setup.");
        return;
      }
      setEnrollData({
        factorId: body.factorId,
        secret: body.secret,
        otpauthUri: body.otpauthUri,
        qrCode: body.qrCode,
      });
    } finally {
      setEnrolling(false);
    }
  };

  useEffect(() => {
    if (step !== "mfa_enroll" || enrollData || enrolling) return;
    void startEnrollment();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const handlePrimarySubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ownerConfigured || cooldownSeconds > 0) return;
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        retryAfterSeconds?: number;
      };
      if (typeof body.retryAfterSeconds === "number") {

        setCooldownSeconds(body.retryAfterSeconds);
      }
      if (!res.ok || !body.ok) {
        setPassword("");
        setError(body.error ?? "Invalid credentials or unauthorized access.");
        return;
      }
      setPassword("");
      setTotpCode("");
      setStep("mfa_verify");
      setNotice("Primary credentials verified. Enter your authenticator code to complete sign-in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMfaSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (cooldownSeconds > 0 || totpCode.length !== 6) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: totpCode.trim(), next: redirectTarget }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
        retryAfterSeconds?: number;
      };
      if (typeof body.retryAfterSeconds === "number") {

        setCooldownSeconds(body.retryAfterSeconds);
      }
      if (!res.ok || !body.ok) {
        setTotpCode("");
        const message = body.error ?? "Invalid or expired authenticator code.";
        if (message.includes("Session challenge expired")) {
          await resetToCredentials();
          setNotice("Verification window expired. Enter your password again to start a fresh challenge.");
          return;
        }
        setError(message);
        return;
      }
      router.replace(body.redirectTo ?? redirectTarget);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const resetToCredentials = async () => {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      setEnrollData(null);
      setTotpCode("");
      setStep("credentials");
    } finally {
      setSubmitting(false);
    }
  };

  const copySecret = async () => {
    if (!enrollData?.secret) return;
    try {
      await navigator.clipboard.writeText(enrollData.secret);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#050508] px-4 py-12 pb-[max(3rem,env(safe-area-inset-bottom))] text-white">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-2.5 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold tracking-widest text-white">
            <Leaf className="h-3.5 w-3.5" />
            <span>{brandName}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Owner Administration</h1>
          <p className="text-xs text-neutral-400">
            Protected console access verified by password and multi-factor authentication (AAL2).
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] shadow-2xl">
          <div className="border-b border-white/5 px-6 pb-4 pt-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                {step === "credentials" ? (
                  <>
                    <Lock className="h-4 w-4 text-white" />
                    <span>Administrator Sign In</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4 text-white" />
                    <span>
                      {step === "mfa_verify" ? "MFA Verification (AAL2)" : "Authenticator Setup Required"}
                    </span>
                  </>
                )}
              </h2>
              <span className="shrink-0 whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-300">
                Single Owner
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] font-medium sm:flex-nowrap">
              <span
                className={
                  step === "credentials"
                    ? "whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 font-semibold text-black"
                    : "whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-neutral-300"
                }
              >
                1. Owner Credentials
              </span>
              <span className="hidden h-px min-w-[8px] flex-1 bg-white/10 min-[360px]:block" aria-hidden="true" />
              <span
                className={
                  step !== "credentials"
                    ? "whitespace-nowrap rounded-full bg-white px-2.5 py-0.5 font-semibold text-black"
                    : "whitespace-nowrap rounded-full border border-white/10 bg-transparent px-2.5 py-0.5 text-neutral-500"
                }
              >
                2. AAL2 Verification
              </span>
            </div>
          </div>

          <div className="space-y-4 px-6 pb-6 pt-5">
            {!ownerConfigured && (
              <div className="space-y-1.5 rounded-xl border border-white/15 bg-white/5 p-3.5 text-xs text-neutral-300">
                <p className="font-semibold text-white">Owner Provisioning Required</p>
                <p className="leading-relaxed text-neutral-400">
                  Administrative sign-in is locked until <code>ADMIN_PASSWORD_HASH</code>,{" "}
                  <code>ADMIN_TOTP_SECRET</code>, and <code>ADMIN_SESSION_SECRET</code> are set on the server.
                </p>
              </div>
            )}

            {notice && (
              <div className="rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-xs text-white">
                {notice}
              </div>
            )}

            {cooldownSeconds > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                <Clock className="h-4 w-4 shrink-0" />
                <span>Temporary security cooldown active. Try again in {cooldownSeconds}s.</span>
              </div>
            )}

            {error && (
              <p className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </p>
            )}

            {step === "credentials" && (
              <form onSubmit={handlePrimarySubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="adminEmail" className="text-xs font-medium text-neutral-300">
                    Owner Email
                  </label>
                  <input
                    id="adminEmail"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="username"
                    placeholder="owner@example.com"
                    required
                    disabled={!ownerConfigured || submitting || cooldownSeconds > 0}
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#050508] px-3.5 text-sm text-white placeholder-neutral-500 focus:border-white/35 focus:outline-none disabled:opacity-50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="adminPassword" className="text-xs font-medium text-neutral-300">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="adminPassword"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                      disabled={!ownerConfigured || submitting || cooldownSeconds > 0}
                      className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#050508] px-3.5 pr-11 text-sm text-white placeholder-neutral-500 focus:border-white/35 focus:outline-none disabled:opacity-50"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-neutral-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!ownerConfigured || submitting || cooldownSeconds > 0}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-white px-5 text-sm font-bold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {submitting ? "Verifying credentials..." : "Continue to MFA Verification"}
                </button>
              </form>
            )}

            {step === "mfa_verify" && (
              <form onSubmit={handleMfaSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="adminTotpCode" className="text-xs text-neutral-300">
                    6-Digit Authenticator Code
                  </label>
                  <input
                    id="adminTotpCode"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="000000"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    required
                    disabled={submitting || cooldownSeconds > 0}
                    className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#050508] px-3.5 text-center font-mono text-lg tracking-[0.35em] text-white focus:border-white/35 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || cooldownSeconds > 0 || totpCode.length !== 6}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-white px-5 text-sm font-bold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {submitting ? "Confirming AAL2..." : "Verify & Open Console"}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void resetToCredentials()}
                  className="px-1 text-xs text-neutral-400 underline-offset-4 hover:text-white hover:underline"
                >
                  Sign out and start over
                </button>
              </form>
            )}

            {step === "mfa_enroll" && (
              <div className="space-y-4">
                {enrolling || !enrollData ? (
                  <div className="flex items-center gap-2 py-4 text-xs text-neutral-400">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Preparing authenticator setup...</span>
                  </div>
                ) : (
                  <form onSubmit={handleMfaSubmit} className="space-y-4">
                    <p className="text-xs leading-relaxed text-neutral-300">
                      Scan this setup URI or add the manual secret in your authenticator app (1Password,
                      Google Authenticator, or Authy), then enter the 6-digit code to activate AAL2 protection.
                    </p>

                    {enrollData.qrCode && (
                      <div className="flex justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={enrollData.qrCode} alt="Owner MFA QR code" className="h-40 w-40 rounded-xl bg-white p-3" />
                      </div>
                    )}

                    {enrollData.otpauthUri && (
                      <a
                        href={enrollData.otpauthUri}
                        className="block truncate rounded-lg border border-white/10 bg-[#050508] px-3 py-2 font-mono text-[11px] text-neutral-300 hover:text-white"
                      >
                        {enrollData.otpauthUri}
                      </a>
                    )}

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-neutral-400">
                        <span className="inline-flex items-center gap-1">
                          <KeyRound className="h-3 w-3" />
                          Manual setup secret
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowSecret((prev) => !prev)}
                            className="inline-flex items-center gap-1 hover:text-white"
                          >
                            {showSecret ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            {showSecret ? "Hide" : "Reveal"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void copySecret()}
                            className="inline-flex items-center gap-1 hover:text-white"
                          >
                            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            {copied ? "Copied" : "Copy"}
                          </button>
                        </div>
                      </div>
                      <p className="break-all rounded-lg border border-white/10 bg-[#050508] px-3 py-2 font-mono text-xs tracking-wider text-white">
                        {showSecret ? enrollData.secret : "••••••••••••••••••••••••••••••••"}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="adminEnrollTotp" className="text-xs text-neutral-300">
                        6-Digit Verification Code
                      </label>
                      <input
                        id="adminEnrollTotp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        placeholder="000000"
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        required
                        disabled={submitting}
                        className="min-h-[48px] w-full rounded-xl border border-white/15 bg-[#050508] px-3.5 text-center font-mono text-lg tracking-[0.35em] text-white focus:border-white/35 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || totpCode.length !== 6}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-white px-5 text-sm font-bold text-black transition-colors hover:bg-neutral-200 disabled:opacity-50"
                    >
                      {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {submitting ? "Activating MFA..." : "Activate MFA & Enter Console"}
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void resetToCredentials()}
                  className="px-1 text-xs text-neutral-400 underline-offset-4 hover:text-white hover:underline"
                >
                  Cancel and sign out
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3 text-[11px] text-neutral-500">
              <span>15m idle · 8h max session</span>
              <Link href={returnHref} className="transition hover:text-neutral-300">
                Return to website
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

