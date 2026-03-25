// src/pages/Auth.tsx
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Mail, ShieldCheck, Sparkles, Smartphone } from "lucide-react";
import { supabase } from "@/lib/supabase";

type MainMode = "login" | "register";
type Method = "phone" | "email";

const valuePoints = [
  "Fast sign in with mobile PIN or email",
  "Secure checkout history and saved profile",
  "Optional email alerts for orders and delivery",
];

export default function Auth() {
  const navigate = useNavigate();

  const [mainMode, setMainMode] = useState<MainMode>("login");
  const [method, setMethod] = useState<Method>("phone");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [askEmailLater, setAskEmailLater] = useState(false);
  const [notificationEmail, setNotificationEmail] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [showPin, setShowPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const normalizePhone = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (digits.length !== 10) {
      throw new Error("Enter a valid 10-digit mobile number");
    }
    return digits;
  };

  const phoneToAuthEmail = (phone: string) => {
    const digits = normalizePhone(phone);
    return `${digits}@phone.svv`;
  };

  const resetMessages = () => {
    setError("");
    setMessage("");
  };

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

  const handlePhoneRegister = async () => {
    setLoading(true);
    resetMessages();

    try {
      const normalizedPhone = normalizePhone(phone);

      if (pin.length !== 4) {
        throw new Error("PIN must be exactly 4 digits");
      }

      if (confirmPin.length !== 4) {
        throw new Error("Confirm PIN must be exactly 4 digits");
      }

      if (pin !== confirmPin) {
        throw new Error("PIN and Confirm PIN do not match");
      }

      const authEmail = phoneToAuthEmail(normalizedPhone);
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      if (!supabaseUrl || !anonKey) {
        throw new Error("Missing Supabase environment variables");
      }

      const res = await fetch(`${supabaseUrl}/functions/v1/phone-register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        body: JSON.stringify({
          phone: normalizedPhone,
          pin,
        }),
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(json?.error || "Phone registration failed");
      }

      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: authEmail,
        password: pin,
      });

      if (loginError) throw loginError;

      setMessage("Registration successful.");
      setAskEmailLater(true);
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneLogin = async () => {
    setLoading(true);
    resetMessages();

    try {
      const normalizedPhone = normalizePhone(phone);

      if (pin.length !== 4) {
        throw new Error("PIN must be exactly 4 digits");
      }

      const authEmail = phoneToAuthEmail(normalizedPhone);

      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail,
        password: pin,
      });

      if (error) throw error;

      navigate("/");
    } catch (err: any) {
      setError(err.message || "Invalid phone number or PIN");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailRegister = async () => {
    setLoading(true);
    resetMessages();

    try {
      if (!name.trim()) {
        throw new Error("Enter your name");
      }

      if (!email.trim()) {
        throw new Error("Enter your email");
      }

      if (password.length < 6) {
        throw new Error("Password must be at least 6 characters");
      }

      if (password !== confirmPassword) {
        throw new Error("Password and Confirm Password do not match");
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: "https://www.svvfancystores.app",
        },
      });

      if (error) throw error;
      if (!data.user) throw new Error("Unable to create account");

      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          email,
          auth_method: "email",
          role: "customer",
        })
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
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      navigate("/");
    } catch (err: any) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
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

      if (!data?.url) {
        throw new Error("Google sign-in URL was not generated. Check Supabase Google provider settings.");
      }

      window.location.assign(data.url);
    } catch (err: any) {
      setError(mapGoogleAuthError(err));
      setLoading(false);
    }
  };

  const saveNotificationEmail = async () => {
    setLoading(true);
    resetMessages();

    try {
      if (!notificationEmail.trim()) {
        throw new Error("Enter your email");
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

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
      if (mainMode === "register") {
        await handlePhoneRegister();
      } else {
        await handlePhoneLogin();
      }
    } else {
      if (mainMode === "register") {
        await handleEmailRegister();
      } else {
        await handleEmailLogin();
      }
    }
  };

  const inputClassName =
    "w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-primary/10";

  const passwordInputClassName = `${inputClassName} pr-11`;

  const toggleClassName = (isActive: boolean) =>
    `flex-1 rounded-2xl px-4 py-3 text-sm font-medium transition-all ${
      isActive
        ? "bg-white text-slate-900 shadow-[0_12px_32px_-18px_rgba(15,23,42,0.55)]"
        : "text-slate-500 hover:text-slate-700"
    }`;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.96),_rgba(239,246,255,0.9)_34%,_rgba(224,231,255,0.88)_58%,_rgba(248,250,252,1)_100%)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-6rem] top-[-6rem] h-48 w-48 rounded-full bg-primary/10 blur-3xl sm:h-64 sm:w-64" />
        <div className="absolute bottom-[-5rem] right-[-2rem] h-56 w-56 rounded-full bg-sky-200/40 blur-3xl sm:h-72 sm:w-72" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center justify-center">
        <div className="grid w-full overflow-hidden rounded-[32px] border border-white/70 bg-white/80 shadow-[0_30px_100px_-35px_rgba(15,23,42,0.45)] backdrop-blur xl:grid-cols-[1fr_1.05fr]">
          <section className="relative hidden overflow-hidden bg-slate-950 px-10 py-12 text-white xl:flex xl:flex-col xl:justify-between">
            <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(15,23,42,0.95),rgba(29,78,216,0.78))]" />
            <div className="absolute inset-0 opacity-40">
              <div className="absolute left-10 top-10 h-24 w-24 rounded-full border border-white/20" />
              <div className="absolute bottom-14 right-10 h-40 w-40 rounded-full border border-white/10" />
              <div className="absolute right-20 top-24 h-2 w-24 rounded-full bg-white/20" />
            </div>

            <div className="relative space-y-6">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-medium uppercase tracking-[0.24em] text-slate-100/85">
                <Sparkles className="h-3.5 w-3.5" />
                Sri Veera Venkateswara
              </div>

              <div className="space-y-4">
                <p className="text-sm font-medium uppercase tracking-[0.28em] text-sky-200/80">
                  Customer Access
                </p>
                <h1 className="max-w-sm text-4xl font-semibold leading-tight">
                  A simpler sign in experience for every order.
                </h1>
                <p className="max-w-md text-sm leading-7 text-slate-200/78">
                  Access your profile, order history, and future updates from one clean account flow.
                </p>
              </div>
            </div>

            <div className="relative space-y-4 rounded-[28px] border border-white/10 bg-white/10 p-6 backdrop-blur-sm">
              {valuePoints.map((point) => (
                <div key={point} className="flex items-start gap-3 text-sm text-slate-100/85">
                  <ShieldCheck className="mt-0.5 h-4 w-4 flex-none text-sky-200" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="px-5 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
            <div className="mx-auto w-full max-w-xl">
              <div className="mb-8 space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary/10 bg-primary/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-primary xl:hidden">
                  <Sparkles className="h-3.5 w-3.5" />
                  SVV Fancy Stores
                </div>

                <div className="space-y-2">
                  <h2 className="text-3xl font-semibold tracking-tight text-slate-950">
                    {askEmailLater
                      ? "Add email for updates"
                      : mainMode === "login"
                      ? "Welcome back"
                      : "Create your account"}
                  </h2>
                  <p className="max-w-lg text-sm leading-6 text-slate-500">
                    {askEmailLater
                      ? "You can add an email now to receive order, shipping, and delivery notifications."
                      : mainMode === "login"
                      ? "Continue with your preferred sign in method."
                      : "Set up a secure account in a few quick steps."}
                  </p>
                </div>
              </div>

              {!askEmailLater && (
                <>
                  <div className="mb-8 rounded-[26px] border border-slate-200 bg-white p-1.5 shadow-sm">
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => {
                          setMethod("phone");
                          resetMessages();
                        }}
                        className={toggleClassName(method === "phone")}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Smartphone className="h-4 w-4" />
                          Phone
                        </span>
                      </button>
                      <button
                        onClick={() => {
                          setMethod("email");
                          resetMessages();
                        }}
                        className={toggleClassName(method === "email")}
                      >
                        <span className="inline-flex items-center gap-2">
                          <Mail className="h-4 w-4" />
                          Email
                        </span>
                      </button>
                    </div>
                  </div>
                </>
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
                          {method === "phone" ? "Phone access" : "Email access"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {method === "phone"
                            ? "Use your 10-digit mobile number and secure PIN."
                            : "Use your email and password for account access."}
                        </p>
                      </div>
                      <div className="hidden rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-500 sm:block">
                        {mainMode === "login" ? "Returning customer" : "New customer"}
                      </div>
                    </div>

                    <div className="space-y-4">
                      {method === "phone" ? (
                        <>
                          <input
                            type="tel"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            placeholder="Mobile Number"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                            maxLength={10}
                            className={inputClassName}
                          />

                          <div className="relative">
                            <input
                              type={showPin ? "text" : "password"}
                              inputMode="numeric"
                              pattern="[0-9]*"
                              placeholder={mainMode === "register" ? "Set 4-digit PIN" : "Enter 4-digit PIN"}
                              value={pin}
                              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                              maxLength={4}
                              className={passwordInputClassName}
                            />
                            <button
                              type="button"
                              aria-label={showPin ? "Hide PIN" : "Show PIN"}
                              onClick={() => setShowPin((prev) => !prev)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-700"
                            >
                              {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>

                          {mainMode === "register" && (
                            <div className="relative">
                              <input
                                type={showConfirmPin ? "text" : "password"}
                                inputMode="numeric"
                                pattern="[0-9]*"
                                placeholder="Confirm 4-digit PIN"
                                value={confirmPin}
                                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                                maxLength={4}
                                className={passwordInputClassName}
                              />
                              <button
                                type="button"
                                aria-label={showConfirmPin ? "Hide Confirm PIN" : "Show Confirm PIN"}
                                onClick={() => setShowConfirmPin((prev) => !prev)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-700"
                              >
                                {showConfirmPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          {mainMode === "register" && (
                            <input
                              type="text"
                              placeholder="Full Name"
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              className={inputClassName}
                            />
                          )}

                          <input
                            type="email"
                            placeholder="Email Address"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className={inputClassName}
                          />

                          <div className="relative">
                            <input
                              type={showPassword ? "text" : "password"}
                              placeholder={mainMode === "register" ? "Create Password" : "Password"}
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
                                placeholder="Confirm Password"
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

                  <button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="w-full rounded-2xl bg-slate-950 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {loading
                      ? "Please wait..."
                      : mainMode === "login"
                      ? "Login"
                      : "Register"}
                  </button>

                  <div className="relative py-1">
                    <div className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
                    <span className="relative mx-auto block w-fit rounded-full bg-white px-3 text-xs font-medium uppercase tracking-[0.18em] text-slate-400">
                      Or continue with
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
                        <path
                          d="M21.35 12.24c0-.78-.07-1.53-.2-2.24H12v4.24h5.23a4.46 4.46 0 0 1-1.94 2.93v2.43h3.13c1.83-1.69 2.93-4.18 2.93-7.36Z"
                          fill="#4285F4"
                        />
                        <path
                          d="M12 21.72c2.62 0 4.82-.87 6.42-2.35l-3.13-2.43c-.87.58-1.99.92-3.29.92-2.53 0-4.67-1.71-5.43-4.01H3.34v2.51A9.7 9.7 0 0 0 12 21.72Z"
                          fill="#34A853"
                        />
                        <path
                          d="M6.57 13.85A5.83 5.83 0 0 1 6.26 12c0-.64.11-1.26.31-1.85V7.64H3.34A9.72 9.72 0 0 0 2.28 12c0 1.57.38 3.05 1.06 4.36l3.23-2.51Z"
                          fill="#FBBC05"
                        />
                        <path
                          d="M12 6.14c1.43 0 2.72.49 3.73 1.46l2.8-2.8C16.82 3.2 14.62 2.28 12 2.28a9.7 9.7 0 0 0-8.66 5.36l3.23 2.51C7.33 7.85 9.47 6.14 12 6.14Z"
                          fill="#EA4335"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </span>
                  </button>

                  <p className="text-center text-sm text-slate-500">
                    {mainMode === "login" ? "Don't have an account? " : "Already have an account? "}
                    <button
                      type="button"
                      onClick={() => {
                        setMainMode(mainMode === "login" ? "register" : "login");
                        resetMessages();
                      }}
                      className="font-semibold text-primary transition hover:text-primary/80"
                    >
                      {mainMode === "login" ? "Sign up" : "Login"}
                    </button>
                  </p>
                </div>
              ) : (
                <div className="space-y-5 rounded-[28px] border border-slate-200/80 bg-slate-50/60 p-4 sm:p-5">
                  <div className="rounded-2xl border border-primary/15 bg-primary/5 px-4 py-3 text-sm text-slate-700">
                    Add your email to receive order updates, shipping updates, and delivery notifications.
                  </div>

                  <input
                    type="email"
                    placeholder="Enter email address"
                    value={notificationEmail}
                    onChange={(e) => setNotificationEmail(e.target.value)}
                    className={inputClassName}
                  />

                  <button
                    onClick={saveNotificationEmail}
                    disabled={loading || !notificationEmail.trim()}
                    className="w-full rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {loading ? "Please wait..." : "Save Email"}
                  </button>

                  <button
                    onClick={() => navigate("/")}
                    className="w-full text-sm text-slate-500 transition hover:text-slate-700"
                  >
                    Skip for now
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