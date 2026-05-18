// src/pages/Auth.tsx
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Mail, ShieldCheck, Sparkles, Smartphone } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from "firebase/auth";
import { initializeApp, getApps } from "firebase/app";

// ── Firebase init (safe for Vite) ──────────────────────────────────────────
const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId:     import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};
const firebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const firebaseAuth = getAuth(firebaseApp);

type MainMode = "login" | "register";
type Method = "phone" | "email";
const PHONE_OTP_ENABLED = false;

// OTP step: "idle" → "sending" → "sent" → "verifying" → "done"
type OtpStep = "idle" | "sending" | "sent" | "verifying";

export default function Auth() {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const valuePoints = [
    t("auth.value_1"),
    t("auth.value_2"),
    t("auth.value_3"),
  ];

  const [mainMode, setMainMode] = useState<MainMode>("login");
  const [method, setMethod] = useState<Method>("email");

  // ── Phone OTP state (replaces phone+pin) ──
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpStep, setOtpStep] = useState<OtpStep>("idle");
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Email state (untouched) ────────────────
  const [name, setName] = useState("");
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

  // ── Resend countdown ──────────────────────
  useEffect(() => {
    if (resendTimer <= 0) return;
    timerRef.current = setInterval(() => {
      setResendTimer((prev) => {
        if (prev <= 1) { clearInterval(timerRef.current!); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current!);
  }, [resendTimer]);

  const normalizePhone = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (digits.length !== 10) throw new Error("Enter a valid 10-digit mobile number");
    return `+91${digits}`;
  };

  const resetMessages = () => { setError(""); setMessage(""); };

  const resetPhoneFlow = () => {
    setOtpStep("idle");
    setOtp("");
    setConfirmationResult(null);
    setResendTimer(0);
    clearInterval(timerRef.current!);
  };

  // ── reCAPTCHA setup ───────────────────────
  const setupRecaptcha = () => {
    if (window.recaptchaVerifier) {
      window.recaptchaVerifier.clear();
    }
    window.recaptchaVerifier = new RecaptchaVerifier(
      firebaseAuth,
      "recaptcha-container",
      { size: "invisible" }
    );
  };

  // ── Send OTP ──────────────────────────────
  const handleSendOTP = async () => {
    if (!PHONE_OTP_ENABLED) {
      resetMessages();
      setMessage("Phone OTP login is coming soon. Please use Email or Google sign-in.");
      return;
    }

    setLoading(true);
    resetMessages();
    try {
      const fullPhone = normalizePhone(phone);
      setupRecaptcha();
      const result = await signInWithPhoneNumber(
        firebaseAuth,
        fullPhone,
        window.recaptchaVerifier
      );
      setConfirmationResult(result);
      setOtpStep("sent");
      setResendTimer(30);
      setMessage("OTP sent to +91" + phone.replace(/\D/g, ""));
    } catch (err: any) {
      setError(err.message || "Failed to send OTP");
      resetPhoneFlow();
    } finally {
      setLoading(false);
    }
  };

  // ── Verify OTP → sync Supabase ────────────
  const handleVerifyOTP = async () => {
    if (!PHONE_OTP_ENABLED) {
      resetMessages();
      setMessage("Phone OTP login is coming soon. Please use Email or Google sign-in.");
      return;
    }

    if (!confirmationResult) return;
    setLoading(true);
    resetMessages();
    setOtpStep("verifying");
    try {
      if (otp.length !== 6) throw new Error("Enter the 6-digit OTP");

      const result = await confirmationResult.confirm(otp);
      const firebaseUser = result.user;

      // Sync phone number into Supabase profiles
      const { data: { user: supabaseUser } } = await supabase.auth.getUser();
      if (supabaseUser) {
        await supabase
          .from("profiles")
          .update({
            phone: firebaseUser.phoneNumber,
            phone_verified: true,
            firebase_uid: firebaseUser.uid,
          })
          .eq("id", supabaseUser.id);
      }

      resetPhoneFlow();
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Invalid OTP. Please try again.");
      setOtpStep("sent"); // let user retry
    } finally {
      setLoading(false);
    }
  };

  // ── Email handlers (completely untouched) ─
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

  // ── Google (completely untouched) ─────────
  const currentProjectRef = (import.meta.env.VITE_SUPABASE_URL as string | undefined)
    ?.replace(/^https:\/\//, "")?.split(".")?.[0];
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

  const getRedirectURL = () => {
    if (window.location.hostname === "localhost") {
      return "http://localhost:8080/auth/callback";
    }
    return "https://www.svvfancystores.app/auth/callback";
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    resetMessages();
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          skipBrowserRedirect: true,
          redirectTo: getRedirectURL(),
        },
      });
      if (error) throw error;
      if (!data?.url) throw new Error("Google sign-in URL was not generated. Check Supabase Google provider settings.");
      window.location.assign(data.url);
    } catch (err: any) {
      setError(mapGoogleAuthError(err));
      setLoading(false);
    }
  };

  // ── Notification email (completely untouched) ─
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

  // ── CSS helpers (completely untouched) ────
  const inputClassName =
    "w-full rounded-lg sm:rounded-2xl border border-slate-200 bg-white px-3 sm:px-4 py-2 sm:py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-primary/10";
  const passwordInputClassName = `${inputClassName} pr-9 sm:pr-11`;
  const toggleClassName = (isActive: boolean) =>
    `flex-1 rounded-lg sm:rounded-2xl px-2 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium transition-all ${
      isActive
        ? "bg-white text-slate-900 shadow-[0_12px_32px_-18px_rgba(15,23,42,0.55)]"
        : "text-slate-500 hover:text-slate-700"
    }`;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.96),_rgba(239,246,255,0.9)_34%,_rgba(224,231,255,0.88)_58%,_rgba(248,250,252,1)_100%)] px-2 py-2 sm:px-4 lg:px-6">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-6rem] top-[-6rem] h-48 w-48 rounded-full bg-primary/10 blur-3xl sm:h-64 sm:w-64" />
        <div className="absolute bottom-[-5rem] right-[-2rem] h-56 w-56 rounded-full bg-sky-200/40 blur-3xl sm:h-72 sm:w-72" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-1rem)] max-w-6xl items-center justify-center">
        <div className="grid w-full overflow-hidden rounded-xl sm:rounded-[32px] border border-white/70 bg-white/80 shadow-[0_30px_100px_-35px_rgba(15,23,42,0.45)] backdrop-blur xl:grid-cols-[1fr_1.05fr]">

          {/* ── Left panel (completely untouched) ── */}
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
                <p className="text-sm font-medium uppercase tracking-[0.28em] text-sky-200/80">{t("auth.access_title")}</p>
                <h1 className="max-w-sm text-3xl font-semibold leading-tight">{t("auth.experience")}</h1>
                <p className="max-w-md text-sm leading-7 text-slate-200/78">{t("auth.experience_desc")}</p>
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

          {/* ── Right panel ── */}
          <section className="px-3 py-3 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            <div className="mx-auto w-full max-w-xl">
              <div className="mb-3 sm:mb-6 space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary/10 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-primary xl:hidden">
                  <Sparkles className="h-3.5 w-3.5" />
                  SVV Fancy Stores
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg sm:text-2xl font-semibold tracking-tight text-slate-950">
                    {askEmailLater ? t("auth.add_email") : mainMode === "login" ? t("auth.welcome_back") : t("auth.create_account")}
                  </h2>
                  <p className="max-w-lg text-xs sm:text-sm leading-5 text-slate-500">
                    {askEmailLater ? t("auth.email_desc") : mainMode === "login" ? t("auth.login_desc") : t("auth.register_desc")}
                  </p>
                </div>
              </div>

              {!askEmailLater && (
                <div className="mb-3 sm:mb-6 rounded-xl sm:rounded-[24px] border border-slate-200 bg-white p-1 shadow-sm">
                  <div className="flex gap-1">
                    <button
                      onClick={() => {
                        resetMessages();
                        setMessage("Phone OTP login is coming soon. Please use Email or Google sign-in.");
                      }}
                      disabled={!PHONE_OTP_ENABLED}
                      className={`${toggleClassName(method === "phone")} ${!PHONE_OTP_ENABLED ? "cursor-not-allowed opacity-60" : ""}`}
                    >
                      <span className="inline-flex items-center gap-1 sm:gap-2 text-xs sm:text-sm">
                        <Smartphone className="h-3.5 sm:h-4 w-3.5 sm:w-4" />
                        {t("auth.phone_tab")}
                        {!PHONE_OTP_ENABLED ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">Coming soon</span> : null}
                      </span>
                    </button>
                    <button onClick={() => { setMethod("email"); resetMessages(); resetPhoneFlow(); }} className={toggleClassName(method === "email")}>
                      <span className="inline-flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        {t("auth.email_tab")}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="mb-2 rounded-lg sm:rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-xs sm:text-sm text-red-700">{error}</div>
              )}
              {message && (
                <div className="mb-2 rounded-lg sm:rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs sm:text-sm text-emerald-700">{message}</div>
              )}

              {!askEmailLater ? (
                <div className="space-y-3">
                  <div className="rounded-lg sm:rounded-[28px] border border-slate-200/80 bg-slate-50/60 p-3 sm:p-5">
                    <div className="mb-3 sm:mb-5 flex flex-col gap-2">
                      <div>
                        <p className="text-xs sm:text-sm font-semibold text-slate-900">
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

                    <div className="space-y-2.5">
                      {method === "phone" ? (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">
                          Phone OTP login is coming soon. Please continue with Email or Google sign-in.
                        </div>
                      ) : (
                        <>
                          {/* ── Email fields (completely untouched) ── */}
                          {mainMode === "register" && (
                            <input type="text" placeholder={t("auth.full_name")} value={name} onChange={(e) => setName(e.target.value)} className={inputClassName} />
                          )}
                          <input type="email" placeholder={t("auth.email_address")} value={email} onChange={(e) => setEmail(e.target.value)} className={inputClassName} />
                          <div className="relative">
                            <input
                              type={showPassword ? "text" : "password"}
                              placeholder={mainMode === "register" ? t("auth.create_password") : t("auth.password")}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              className={passwordInputClassName}
                            />
                            <button type="button" aria-label={showPassword ? "Hide Password" : "Show Password"} onClick={() => setShowPassword((p) => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-700">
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
                              <button type="button" aria-label={showConfirmPassword ? "Hide Confirm Password" : "Show Confirm Password"} onClick={() => setShowConfirmPassword((p) => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-700">
                                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* ── Submit button ── */}
                  <button
                    onClick={
                      method === "phone"
                        ? otpStep === "idle" ? handleSendOTP : handleVerifyOTP
                        : mainMode === "register" ? handleEmailRegister : handleEmailLogin
                    }
                    disabled={loading}
                    className="w-full rounded-lg sm:rounded-2xl bg-slate-950 px-4 py-2.5 sm:py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {loading
                      ? t("auth.please_wait")
                      : method === "phone"
                        ? otpStep === "idle" ? "Send OTP" : "Verify OTP"
                        : mainMode === "login" ? t("auth.login_btn") : t("auth.register_btn")}
                  </button>

                  {/* ── Divider + Google (completely untouched) ── */}
                  <div className="relative py-0.5 sm:py-1">
                    <div className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
                    <span className="relative mx-auto block w-fit rounded-full bg-white px-3 text-xs font-medium uppercase tracking-[0.18em] text-slate-400">{t("auth.or")}</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={loading}
                    className="group relative w-full overflow-hidden rounded-lg sm:rounded-2xl border border-slate-200 bg-white px-4 py-2.5 sm:py-3.5 text-sm font-semibold text-slate-800 shadow-[0_14px_30px_-20px_rgba(15,23,42,0.45)] transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_18px_34px_-18px_rgba(15,23,42,0.35)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.72)_48%,rgba(255,255,255,0)_100%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                    <span className="relative flex items-center justify-center gap-2 sm:gap-3">
                      <svg className="h-4 sm:h-5 w-4 sm:w-5" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M21.35 12.24c0-.78-.07-1.53-.2-2.24H12v4.24h5.23a4.46 4.46 0 0 1-1.94 2.93v2.43h3.13c1.83-1.69 2.93-4.18 2.93-7.36Z" fill="#4285F4" />
                        <path d="M12 21.72c2.62 0 4.82-.87 6.42-2.35l-3.13-2.43c-.87.58-1.99.92-3.29.92-2.53 0-4.67-1.71-5.43-4.01H3.34v2.51A9.7 9.7 0 0 0 12 21.72Z" fill="#34A853" />
                        <path d="M6.57 13.85A5.83 5.83 0 0 1 6.26 12c0-.64.11-1.26.31-1.85V7.64H3.34A9.72 9.72 0 0 0 2.28 12c0 1.57.38 3.05 1.06 4.36l3.23-2.51Z" fill="#FBBC05" />
                        <path d="M12 6.14c1.43 0 2.72.49 3.73 1.46l2.8-2.8C16.82 3.2 14.62 2.28 12 2.28a9.7 9.7 0 0 0-8.66 5.36l3.23 2.51C7.33 7.85 9.47 6.14 12 6.14Z" fill="#EA4335" />
                      </svg>
                      <span>{t("auth.google_signin")}</span>
                    </span>
                  </button>

                  <p className="text-center text-xs sm:text-sm text-slate-500">
                    {mainMode === "login" ? t("auth.no_account") : t("auth.have_account")}{" "}
                    <button type="button" onClick={() => { setMainMode(mainMode === "login" ? "register" : "login"); resetMessages(); resetPhoneFlow(); }} className="font-semibold text-primary transition hover:text-primary/80">
                      {mainMode === "login" ? t("auth.switch_register") : t("auth.switch_login")}
                    </button>
                  </p>
                </div>
              ) : (
                /* ── askEmailLater (completely untouched) ── */
                <div className="space-y-3 rounded-lg sm:rounded-[28px] border border-slate-200/80 bg-slate-50/60 p-3 sm:p-5">
                  <div className="rounded-lg sm:rounded-2xl border border-primary/15 bg-primary/5 px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm text-slate-700">{t("auth.email_desc")}</div>
                  <input type="email" placeholder={t("auth.email_address")} value={notificationEmail} onChange={(e) => setNotificationEmail(e.target.value)} className={inputClassName} />
                  <button onClick={saveNotificationEmail} disabled={loading || !notificationEmail.trim()} className="w-full rounded-lg sm:rounded-2xl bg-emerald-600 px-4 py-2.5 sm:py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300">
                    {loading ? t("auth.please_wait") : t("auth.save_email_btn")}
                  </button>
                  <button onClick={() => navigate("/")} className="w-full text-xs sm:text-sm text-slate-500 transition hover:text-slate-700">{t("auth.skip_link")}</button>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}