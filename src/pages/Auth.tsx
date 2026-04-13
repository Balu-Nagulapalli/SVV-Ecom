// src/pages/Auth.tsx
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Mail, ShieldCheck, Sparkles, Smartphone } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/contexts/LanguageContext";
import { auth } from "@/firebase";
import { RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";

type MainMode = "login" | "register";
type Method = "phone" | "email";

// ─── Friendly error messages for Firebase Phone Auth codes ───────────────────
const FIREBASE_ERROR_MESSAGES: Record<string, string> = {
  "auth/too-many-requests":
    "Too many attempts. Please wait a few minutes before trying again.",
  "auth/invalid-phone-number":
    "Invalid phone number. Please check and try again.",
  "auth/invalid-verification-code":
    "Incorrect OTP. Please check the code and try again.",
  "auth/code-expired":
    "OTP has expired. Please request a new one.",
  "auth/invalid-app-credential":
    "Verification failed. Please refresh the page and try again.",
  "auth/quota-exceeded":
    "SMS quota exceeded. Please try again later.",
  "auth/missing-phone-number":
    "Please enter a phone number.",
};

function getFriendlyError(err: any): string {
  return (
    FIREBASE_ERROR_MESSAGES[err?.code] ??
    err?.message ??
    "Something went wrong. Please try again."
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function Auth() {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const valuePoints = [
    t("auth.value_1"),
    t("auth.value_2"),
    t("auth.value_3"),
  ];

  const [mainMode, setMainMode] = useState<MainMode>("login");
  const [method, setMethod] = useState<Method>("phone");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [askEmailLater, setAskEmailLater] = useState(false);
  const [notificationEmail, setNotificationEmail] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Firebase Phone OTP state
  const [otp, setOtp] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [confirmationResult, setConfirmationResult] = useState<any>(null);
  const [countdown, setCountdown] = useState(0); // resend cooldown in seconds

  // ── Refs ────────────────────────────────────────────────────────────────────
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaWidgetIdRef  = useRef<number | null>(null);
  const countdownTimerRef     = useRef<ReturnType<typeof setInterval> | null>(null);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([
    null, null, null, null, null, null,
  ]);

  const resetMessages = () => {
    setError("");
    setMessage("");
  };

  // ── OTP Digit Handlers ──────────────────────────────────────────────────────

  const handleOtpDigitChange = (index: number, value: string) => {
    // Only allow single digit
    const digit = value.replace(/\D/g, "").slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = digit;
    setOtpDigits(newDigits);

    // Auto-advance to next box on digit entry
    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    const { key } = e;

    // Backspace — clear current and move to previous
    if (key === "Backspace") {
      e.preventDefault();
      const newDigits = [...otpDigits];
      if (otpDigits[index]) {
        // Clear current box
        newDigits[index] = "";
      } else if (index > 0) {
        // Move to previous box and clear it
        newDigits[index - 1] = "";
        otpInputRefs.current[index - 1]?.focus();
      }
      setOtpDigits(newDigits);
      return;
    }

    // Arrow keys for navigation
    if (key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
      return;
    }
    if (key === "ArrowRight" && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
      return;
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData("text").replace(/\D/g, "");
    if (pastedText.length === 6) {
      setOtpDigits(pastedText.split(""));
      // Auto-focus to last box
      otpInputRefs.current[5]?.focus();
    }
  };

  // ── Get combined OTP for submission ─────────────────────────────────────────

  const getCombinedOtp = () => otpDigits.join("");
  const isOtpComplete = otpDigits.every((d) => d !== "");

  // ── Clear OTP on back ───────────────────────────────────────────────────────

  const resetOtp = () => {
    setOtpDigits(["", "", "", "", "", ""]);
    otpInputRefs.current[0]?.focus();
  };

  // ── reCAPTCHA helpers ───────────────────────────────────────────────────────

  /**
   * Creates the RecaptchaVerifier singleton and renders it once.
   * Safe to call multiple times — is a no-op after first render.
   */
  const initRecaptcha = async () => {
    try {
      if (!recaptchaVerifierRef.current) {
        recaptchaVerifierRef.current = new RecaptchaVerifier(
          "recaptcha-container",
          {
            size: "invisible",
            "expired-callback": () => {
              softResetRecaptcha();
            },
            "error-callback": (err: any) => {
              console.warn("[reCAPTCHA] challenge error:", err);
            },
          },
          auth
        );
      }

      if (recaptchaWidgetIdRef.current === null) {
        recaptchaWidgetIdRef.current = await recaptchaVerifierRef.current.render();
      }
    } catch (err: any) {
      if (!err?.message?.includes("already been rendered")) {
        // Only log truly unexpected errors
        console.warn("[reCAPTCHA] init warning:", err.code ?? err.message);
      }
    }
  };

  /**
   * Soft reset — resets the visual challenge without destroying the verifier.
   * Use this after a successful OTP send so the token is consumed cleanly.
   */
  const softResetRecaptcha = () => {
    try {
      const grecaptcha = (window as any).grecaptcha;
      if (grecaptcha && recaptchaWidgetIdRef.current !== null) {
        grecaptcha.reset(recaptchaWidgetIdRef.current);
      }
    } catch (err) {
      console.warn("[reCAPTCHA] soft reset failed, destroying:", err);
      destroyRecaptcha();
    }
  };

  /**
   * Full teardown — destroys verifier and clears all cached state.
   * Call this before creating a fresh verifier on retry.
   */
  const destroyRecaptcha = () => {
    try {
      recaptchaVerifierRef.current?.clear();
    } catch (_) {
      // .clear() throws if never rendered — safe to ignore
    } finally {
      recaptchaVerifierRef.current = null;
      recaptchaWidgetIdRef.current = null;
    }
  };

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  // Init reCAPTCHA once on mount; destroy on unmount
  useEffect(() => {
    initRecaptcha();
    return () => {
      destroyRecaptcha();
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Countdown timer ─────────────────────────────────────────────────────────

  const startCountdown = (seconds: number) => {
    setCountdown(seconds);
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    countdownTimerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownTimerRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // ── Phone normalisation ─────────────────────────────────────────────────────

  const normalizePhone = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (digits.length !== 10) {
      throw new Error("Enter a valid 10-digit mobile number");
    }
    return `+91${digits}`;
  };

  // ── Send OTP (with one automatic retry on retryable errors) ─────────────────

  const RETRYABLE_CODES = new Set([
    "auth/too-many-requests",
    "auth/internal-error",
    "auth/network-request-failed",
  ]);

  const sendFirebaseOtp = async () => {
    resetMessages();
    setLoading(true);

    let phoneNumber: string;
    try {
      phoneNumber = normalizePhone(phone);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
      return;
    }

    const MAX_RETRIES = 1;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      if (attempt > 0) {
        // Before retry: destroy stale verifier and create a fresh one
        destroyRecaptcha();
        await sleep(2000);
        await initRecaptcha();
      }

      try {
        const verifier = recaptchaVerifierRef.current;
        if (!verifier) throw new Error("reCAPTCHA not ready. Please refresh.");

        const result = await signInWithPhoneNumber(auth, phoneNumber, verifier);

        // Success — soft-reset so the token is cleanly consumed
        softResetRecaptcha();
        setConfirmationResult(result);
        setMessage("OTP sent successfully!");
        startCountdown(60); // 60-second resend cooldown
        break; // exit retry loop

      } catch (err: any) {
        console.error(`[OTP] attempt ${attempt + 1} failed:`, err.code, err.message);

        const isRetryable = RETRYABLE_CODES.has(err.code);
        const isLastAttempt = attempt === MAX_RETRIES;

        if (!isRetryable || isLastAttempt) {
          setError(getFriendlyError(err));

          // For rate-limit errors, show a longer cooldown on the button
          if (err.code === "auth/too-many-requests") {
            startCountdown(120);
          }

          destroyRecaptcha();
          // Re-init so the verifier is ready for the user's next manual attempt
          await initRecaptcha();
          break;
        }
        // else: loop continues → retry with fresh verifier
      }
    }

    setLoading(false);
  };

  const verifyFirebaseOtp = async () => {
    resetMessages();
    setLoading(true);

    try {
      if (!confirmationResult) {
        throw new Error("OTP not sent. Please send OTP first.");
      }
      const otpCode = getCombinedOtp();
      if (!otpCode || otpCode.length !== 6) {
        throw new Error("Enter the complete 6-digit OTP.");
      }

      await confirmationResult.confirm(otpCode);
      navigate("/");
    } catch (err: any) {
      setError(getFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  // ── "Back to Phone" — clear OTP step and reset verifier ────────────────────

  const handleBackToPhone = async () => {
    setConfirmationResult(null);
    resetOtp();
    resetMessages();
    // Destroy + re-init so the next sendFirebaseOtp gets a clean verifier
    destroyRecaptcha();
    await initRecaptcha();
  };

  // ── Email auth ──────────────────────────────────────────────────────────────

  const handleEmailRegister = async () => {
    setLoading(true);
    resetMessages();

    try {
      if (!name.trim()) throw new Error("Enter your name");
      if (!email.trim()) throw new Error("Enter your email");
      if (password.length < 6) throw new Error("Password must be at least 6 characters");
      if (password !== confirmPassword) throw new Error("Password and Confirm Password do not match");

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: "https://www.svvfancystores.app" },
      });

      if (error) throw error;
      if (!data.user) throw new Error("Unable to create account");

      const { error: profileError } = await supabase
        .from("profiles")
        .update({ email, auth_method: "email", role: "customer" })
        .eq("id", data.user.id);

      if (profileError) throw profileError;

      setMessage("Check your email for a confirmation link.");
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async () => {
    setLoading(true);
    resetMessages();

    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  // ── Google sign-in ──────────────────────────────────────────────────────────

  const currentProjectRef = (import.meta.env.VITE_SUPABASE_URL as string | undefined)
    ?.replace(/^https:\/\//, "")
    ?.split(".")?.[0];
  const currentRedirect = `${window.location.origin}/auth/callback`;

  const mapGoogleAuthError = (err: any) => {
    const text = String(err?.message ?? err?.msg ?? err ?? "").toLowerCase();
    if (text.includes("unsupported provider") || text.includes("provider is not enabled")) {
      return `Google sign-in is not enabled in Supabase project ${currentProjectRef || "unknown"}. Enable Google provider in that project and add callback URL: ${currentRedirect}`;
    }
    if (text.includes("invalid redirect") || text.includes("redirect_to")) {
      return `Google sign-in redirect URL is not configured correctly. Add this callback URL in Supabase Auth settings: ${currentRedirect}`;
    }
    return err?.message || "Google sign-in failed";
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    resetMessages();

    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          skipBrowserRedirect: true,
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) throw error;
      if (!data?.url) throw new Error("Google sign-in URL was not generated.");

      window.location.assign(data.url);
    } catch (err: any) {
      setError(mapGoogleAuthError(err));
      setLoading(false);
    }
  };

  // ── Email-later flow ────────────────────────────────────────────────────────

  const saveNotificationEmail = async () => {
    setLoading(true);
    resetMessages();

    try {
      if (!notificationEmail.trim()) throw new Error("Enter your email");

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not found");

      const { error } = await supabase
        .from("profiles")
        .update({ notification_email: notificationEmail.trim() })
        .eq("id", user.id);

      if (error) throw error;

      setMessage("Email saved successfully.");
      setAskEmailLater(false);
      setNotificationEmail("");
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Could not save email");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (method === "phone") {
      if (!confirmationResult) await sendFirebaseOtp();
      else await verifyFirebaseOtp();
    } else {
      if (mainMode === "register") await handleEmailRegister();
      else await handleEmailLogin();
    }
  };

  // ── Class helpers (unchanged from your original) ────────────────────────────

  const inputClassName =
    "w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-primary/10";

  const passwordInputClassName = `${inputClassName} pr-11`;

  const toggleClassName = (isActive: boolean) =>
    `flex-1 rounded-2xl px-4 py-3 text-sm font-medium transition-all ${
      isActive
        ? "bg-white text-slate-900 shadow-[0_12px_32px_-18px_rgba(15,23,42,0.55)]"
        : "text-slate-500 hover:text-slate-700"
    }`;

  // ── JSX (UI completely unchanged — only wiring updated) ─────────────────────

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.96),_rgba(239,246,255,0.9)_34%,_rgba(224,231,255,0.88)_58%,_rgba(248,250,252,1)_100%)] px-3 py-4 sm:px-4 lg:px-6">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-6rem] top-[-6rem] h-48 w-48 rounded-full bg-primary/10 blur-3xl sm:h-64 sm:w-64" />
        <div className="absolute bottom-[-5rem] right-[-2rem] h-56 w-56 rounded-full bg-sky-200/40 blur-3xl sm:h-72 sm:w-72" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-2rem)] max-w-6xl items-center justify-center">
        <div className="grid w-full overflow-hidden rounded-[32px] border border-white/70 bg-white/80 shadow-[0_30px_100px_-35px_rgba(15,23,42,0.45)] backdrop-blur xl:grid-cols-[1fr_1.05fr]">
          <section className="relative hidden overflow-hidden bg-slate-950 px-8 py-10 text-white xl:flex xl:flex-col xl:justify-between">
            <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(15,23,42,0.95),rgba(29,78,216,0.78))]" />
            <div className="absolute inset-0 opacity-40">
              <div className="absolute left-10 top-10 h-24 w-24 rounded-full border border-white/20" />
              <div className="absolute bottom-14 right-10 h-40 w-40 rounded-full border border-white/10" />
              <div className="absolute right-20 top-24 h-2 w-24 rounded-full bg-white/20" />
            </div>

            <div className="relative space-y-5">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-medium uppercase tracking-[0.24em] text-slate-100/85">
                <Sparkles className="h-3.5 w-3.5" />
                {t("auth.brand_title")}
              </div>

              <div className="space-y-4">
                <p className="text-sm font-medium uppercase tracking-[0.28em] text-sky-200/80">
                  {t("auth.access_title")}
                </p>
                <h1 className="max-w-sm text-3xl font-semibold leading-tight">
                  {t("auth.experience")}
                </h1>
                <p className="max-w-md text-sm leading-7 text-slate-200/78">
                  {t("auth.experience_desc")}
                </p>
              </div>
            </div>

            <div className="relative space-y-3 rounded-[24px] border border-white/10 bg-white/10 p-5 backdrop-blur-sm">
              {valuePoints.map((point) => (
                <div key={point} className="flex items-start gap-3 text-sm text-slate-100/85">
                  <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-sky-200" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            {/* ── reCAPTCHA mount point ──────────────────────────────────
                Visible challenge box. Must always be rendered so the
                verifier always has a DOM node to attach to.              */}
            <div id="recaptcha-container" className="mb-2" />

            <div className="mx-auto w-full max-w-xl">
              <div className="mb-6 space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary/10 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-primary xl:hidden">
                  <Sparkles className="h-3.5 w-3.5" />
                  SVV Fancy Stores
                </div>

                <div className="space-y-1">
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
                    {askEmailLater
                      ? t("auth.add_email")
                      : mainMode === "login"
                      ? t("auth.welcome_back")
                      : t("auth.create_account")}
                  </h2>
                  <p className="max-w-lg text-sm leading-6 text-slate-500">
                    {askEmailLater
                      ? t("auth.email_desc")
                      : mainMode === "login"
                      ? t("auth.login_desc")
                      : t("auth.register_desc")}
                  </p>
                </div>
              </div>

              {!askEmailLater && (
                <div className="mb-6 rounded-[24px] border border-slate-200 bg-white p-1.5 shadow-sm">
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => { setMethod("phone"); resetMessages(); }}
                      className={toggleClassName(method === "phone")}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Smartphone className="h-4 w-4" />
                        {t("auth.phone_tab")}
                      </span>
                    </button>
                    <button
                      onClick={() => { setMethod("email"); resetMessages(); }}
                      className={toggleClassName(method === "email")}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        {t("auth.email_tab")}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              {message && (
                <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                  {message}
                </div>
              )}

              {!askEmailLater ? (
                <div className="space-y-5">
                  <div className="rounded-[28px] border border-slate-200/80 bg-slate-50/60 p-4 sm:p-5">
                    <div className="mb-5 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {method === "phone" ? t("auth.phone_label") : t("auth.email_label")}
                        </p>
                        <p className="text-xs text-slate-500">
                          {method === "phone" ? t("auth.phone_desc") : t("auth.email_desc_form")}
                        </p>
                      </div>
                      <div className="hidden rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500 sm:block">
                        {mainMode === "login" ? t("auth.returning") : t("auth.new")}
                      </div>
                    </div>

                    <div className="space-y-4">
                      {method === "phone" ? (
                        <>
                          {/* ── Phone input with +91 prefix ────────────────── */}
                          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
                            <span className="text-sm font-medium text-slate-900">+91</span>
                            <input
                              type="tel"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              placeholder={t("auth.mobile_number")}
                              value={phone}
                              onChange={(e) =>
                                setPhone(
                                  e.target.value.replace(/\D/g, "").slice(0, 10)
                                )
                              }
                              maxLength={10}
                              className="flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
                            />
                          </div>

                          {!confirmationResult ? (
                            // ── Send OTP button ──────────────────────────────
                            <button
                              type="button"
                              onClick={sendFirebaseOtp}
                              disabled={loading || phone.length !== 10 || countdown > 0}
                              className="w-full rounded-2xl bg-primary px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-slate-300"
                            >
                              {loading
                                ? t("auth.please_wait")
                                : countdown > 0
                                ? `Wait ${countdown}s before retrying`
                                : "Send OTP"}
                            </button>
                          ) : (
                            <>
                              {/* ── 6 OTP digit boxes ──────────────────────── */}
                              <div className="space-y-2">
                                <label className="text-xs font-medium text-slate-600">
                                  Enter 6-digit OTP
                                </label>
                                <div className="flex gap-2">
                                  {otpDigits.map((digit, index) => (
                                    <input
                                      key={index}
                                      ref={(ref) => (otpInputRefs.current[index] = ref)}
                                      type="text"
                                      inputMode="numeric"
                                      pattern="[0-9]"
                                      value={digit}
                                      onChange={(e) =>
                                        handleOtpDigitChange(index, e.target.value)
                                      }
                                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                                      onPaste={handleOtpPaste}
                                      maxLength={1}
                                      className="h-12 w-12 rounded-xl border border-slate-200 bg-white text-center text-lg font-semibold text-slate-900 caret-transparent outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                                    />
                                  ))}
                                </div>
                              </div>

                              {/* ── Verify button ────────────────────────────── */}
                              <button
                                type="button"
                                onClick={verifyFirebaseOtp}
                                disabled={loading || !isOtpComplete}
                                className="w-full rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                              >
                                {loading ? t("auth.please_wait") : "Verify OTP"}
                              </button>

                              {/* ── Resend / Back ────────────────────────────── */}
                              <div className="flex items-center justify-between gap-3 pt-2">
                                <button
                                  type="button"
                                  onClick={handleBackToPhone}
                                  className="text-sm text-slate-500 transition hover:text-slate-700"
                                >
                                  ← Back to Phone
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setConfirmationResult(null);
                                    resetOtp();
                                    await handleBackToPhone();
                                    await sendFirebaseOtp();
                                  }}
                                  disabled={countdown > 0 || loading}
                                  className="text-sm font-medium text-primary transition hover:text-primary/80 disabled:cursor-not-allowed disabled:text-slate-400"
                                >
                                  {countdown > 0
                                    ? `Resend in ${countdown}s`
                                    : "Resend OTP"}
                                </button>
                              </div>
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          {mainMode === "register" && (
                            <input
                              type="text"
                              placeholder={t("auth.full_name")}
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              className={inputClassName}
                            />
                          )}

                          <input
                            type="email"
                            placeholder={t("auth.email_address")}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className={inputClassName}
                          />

                          <div className="relative">
                            <input
                              type={showPassword ? "text" : "password"}
                              placeholder={mainMode === "register" ? t("auth.create_password") : t("auth.password")}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              className={passwordInputClassName}
                            />
                            <button
                              type="button"
                              aria-label={showPassword ? "Hide Password" : "Show Password"}
                              onClick={() => setShowPassword((prev) => !prev)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-700"
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>

                          {mainMode === "register" && (
                            <div className="relative">
                              <input
                                type={showConfirmPassword ? "text" : "password"}
                                placeholder={t("auth.confirm_password")}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className={passwordInputClassName}
                              />
                              <button
                                type="button"
                                aria-label={showConfirmPassword ? "Hide Confirm Password" : "Show Confirm Password"}
                                onClick={() => setShowConfirmPassword((prev) => !prev)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-700"
                              >
                                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {method !== "phone" && (
                    <button
                      onClick={handleSubmit}
                      disabled={loading}
                      className="w-full rounded-2xl bg-slate-950 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      {loading
                        ? t("auth.please_wait")
                        : mainMode === "login"
                        ? t("auth.login_btn")
                        : t("auth.register_btn")}
                    </button>
                  )}

                  <div className="relative py-1">
                    <div className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
                    <span className="relative mx-auto block w-fit rounded-full bg-white px-3 text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
                      {t("auth.or")}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={loading}
                    className="group relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-800 shadow-[0_14px_30px_-20px_rgba(15,23,42,0.45)] transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_18px_34px_-18px_rgba(15,23,42,0.35)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.72)_48%,rgba(255,255,255,0)_100%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                    <span className="relative flex items-center justify-center gap-3">
                      <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M21.35 12.24c0-.78-.07-1.53-.2-2.24H12v4.24h5.23a4.46 4.46 0 0 1-1.94 2.93v2.43h3.13c1.83-1.69 2.93-4.18 2.93-7.36Z" fill="#4285F4" />
                        <path d="M12 21.72c2.62 0 4.82-.87 6.42-2.35l-3.13-2.43c-.87.58-1.99.92-3.29.92-2.53 0-4.67-1.71-5.43-4.01H3.34v2.51A9.7 9.7 0 0 0 12 21.72Z" fill="#34A853" />
                        <path d="M6.57 13.85A5.83 5.83 0 0 1 6.26 12c0-.64.11-1.26.31-1.85V7.64H3.34A9.72 9.72 0 0 0 2.28 12c0 1.57.38 3.05 1.06 4.36l3.23-2.51Z" fill="#FBBC05" />
                        <path d="M12 6.14c1.43 0 2.72.49 3.73 1.46l2.8-2.8C16.82 3.2 14.62 2.28 12 2.28a9.7 9.7 0 0 0-8.66 5.36l3.23 2.51C7.33 7.85 9.47 6.14 12 6.14Z" fill="#EA4335" />
                      </svg>
                      <span>{t("auth.google_signin")}</span>
                    </span>
                  </button>

                  <p className="text-center text-sm text-slate-500">
                    {mainMode === "login" ? t("auth.no_account") : t("auth.have_account")}
                    <button
                      type="button"
                      onClick={() => { setMainMode(mainMode === "login" ? "register" : "login"); resetMessages(); }}
                      className="font-semibold text-primary transition hover:text-primary/80"
                    >
                      {mainMode === "login" ? t("auth.switch_register") : t("auth.switch_login")}
                    </button>
                  </p>
                </div>
              ) : (
                <div className="space-y-5 rounded-[28px] border border-slate-200/80 bg-slate-50/60 p-4 sm:p-5">
                  <div className="rounded-2xl border border-primary/15 bg-primary/5 px-4 py-3 text-sm text-slate-700">
                    {t("auth.email_desc")}
                  </div>

                  <input
                    type="email"
                    placeholder={t("auth.email_address")}
                    value={notificationEmail}
                    onChange={(e) => setNotificationEmail(e.target.value)}
                    className={inputClassName}
                  />

                  <button
                    onClick={saveNotificationEmail}
                    disabled={loading || !notificationEmail.trim()}
                    className="w-full rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {loading ? t("auth.please_wait") : t("auth.save_email_btn")}
                  </button>

                  <button
                    onClick={() => navigate("/")}
                    className="w-full text-sm text-slate-500 transition hover:text-slate-700"
                  >
                    {t("auth.skip_link")}
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}