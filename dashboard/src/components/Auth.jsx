
import { useState } from "react";
import { supabase } from "../lib/supabase";
import {
  ShieldCheck,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react";

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");

  function showFeedback(text, type = "info") {
    setMessage(text);
    setMessageType(type);
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
        });

        if (error) throw error;

        if (!data.session) {
          showFeedback(
            "Registration successful! Please check your email to confirm your account.",
            "success"
          );
        } else {
          showFeedback("Your account has been created successfully.", "success");
        }
      }
    } catch (error) {
      showFeedback(error.message || "Authentication failed. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      showFeedback("Please enter your email address first.", "error");
      return;
    }

    setResetLoading(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail
      );

      if (error) throw error;

      showFeedback(
        "If an account exists for this email, password reset instructions will be sent.",
        "success"
      );
    } catch (error) {
      showFeedback(error.message || "Unable to send reset instructions.", "error");
    } finally {
      setResetLoading(false);
    }
  }

  function switchMode() {
    setIsLogin((current) => !current);
    setMessage("");
    setPassword("");
    setShowPassword(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eeeae7] p-4 sm:p-6">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] bg-white shadow-[0_15px_55px_rgba(35,25,45,0.10)] md:min-h-[580px] md:grid-cols-2">

        {/* Illustration panel */}
        <section className="relative min-h-[230px] p-3 sm:min-h-[300px] md:min-h-[580px]">
          <div className="relative h-full min-h-[210px] overflow-hidden rounded-[20px] bg-[#eee8f2] sm:min-h-[280px] md:min-h-[554px]">
            <img
              src="/safeher-auth-illustration.webp"
              alt="Illustration representing women supporting each other"
              className="absolute inset-0 h-full w-full object-cover object-center"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />

            <div className="absolute inset-0 bg-gradient-to-t from-[#24192f]/65 via-transparent to-transparent" />

            <div className="absolute bottom-6 left-6 right-6 text-white sm:bottom-9 sm:left-8">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl border border-white/30 bg-white/15 backdrop-blur-sm">
                <ShieldCheck size={20} />
              </div>

              <h2 className="max-w-sm text-2xl font-bold leading-tight sm:text-3xl">
                Your voice.
                <br />
                Your space.
                <br />
                Your safety.
              </h2>

              <p className="mt-3 max-w-xs text-xs leading-5 text-white/80 sm:text-sm">
                A safer digital world starts with awareness, protection, and
                having control over your online experience.
              </p>
            </div>
          </div>
        </section>

        {/* Authentication panel */}
        <section className="flex items-center justify-center px-6 py-9 sm:px-12 md:px-14 md:py-12">
          <div className="w-full max-w-sm">

            {/* Brand */}
            <div className="mb-8 flex justify-center">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#7852a5] to-[#392b49] text-white shadow-md shadow-purple-900/10">
                  <ShieldCheck size={22} />
                </div>

                <span className="text-2xl font-bold tracking-tight text-[#211c26]">
                  safeher<span className="text-[#9473b4]">.</span>
                </span>
              </div>
            </div>

            {/* Heading */}
            <div className="mb-8 text-center">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.24em] text-[#9473b4]">
                Your digital safe space
              </p>

              <h1 className="text-3xl font-bold tracking-tight text-[#211c26] sm:text-[34px]">
                {isLogin ? "Welcome back." : "Join SafeHer."}
              </h1>

              <p className="mt-2 text-sm leading-6 text-[#89838d]">
                {isLogin
                  ? "Sign in to access your personal safety workspace."
                  : "Create your account and take control of your online safety."}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="safeher-email"
                  className="mb-2 block text-xs font-semibold text-[#514a56]"
                >
                  Email address
                </label>

                <input
                  id="safeher-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#e9e5ed] bg-[#f8f7fa] px-4 py-3.5 text-sm text-[#302b35] outline-none transition placeholder:text-[#b5aeb9] focus:border-[#9473b4] focus:ring-4 focus:ring-[#9473b4]/10"
                />
              </div>

              <div>
                <label
                  htmlFor="safeher-password"
                  className="mb-2 block text-xs font-semibold text-[#514a56]"
                >
                  Password
                </label>

                <div className="relative">
                  <input
                    id="safeher-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete={
                      isLogin ? "current-password" : "new-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-[#e9e5ed] bg-[#f8f7fa] px-4 py-3.5 pr-12 text-sm text-[#302b35] outline-none transition placeholder:text-[#b5aeb9] focus:border-[#9473b4] focus:ring-4 focus:ring-[#9473b4]/10"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#9b94a1] transition hover:text-[#604777]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {isLogin && (
                <div className="-mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    disabled={resetLoading}
                    className="text-xs font-semibold text-[#8b70a9] transition hover:text-[#62447f] disabled:opacity-50"
                  >
                    {resetLoading ? "Sending..." : "Forgot password?"}
                  </button>
                </div>
              )}

              {message && (
                <div
                  role="alert"
                  aria-live="polite"
                  className={`rounded-xl p-3 text-xs leading-5 ${
                    messageType === "success"
                      ? "border border-green-100 bg-green-50 text-green-700"
                      : messageType === "error"
                        ? "border border-red-100 bg-red-50 text-red-700"
                        : "border border-[#e9e0f1] bg-[#f7f3fa] text-[#604777]"
                  }`}
                >
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || resetLoading}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#29212f] to-[#654477] py-3.5 text-sm font-semibold text-white shadow-md shadow-purple-950/10 transition hover:-translate-y-0.5 hover:brightness-110 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Please wait..."
                  : isLogin
                    ? "Sign in"
                    : "Create account"}

                {!loading && <ArrowRight size={17} />}
              </button>
            </form>

            {/* Switch mode */}
            <p className="mt-7 text-center text-xs text-[#96909a]">
              {isLogin
                ? "New to SafeHer?"
                : "Already have an account?"}

              <button
                type="button"
                onClick={switchMode}
                className="ml-1 font-bold text-[#654477] transition hover:text-[#392b49]"
              >
                {isLogin ? "Create an account" : "Sign in"}
              </button>
            </p>

            {/* Privacy footer */}
            <div className="mt-10 flex items-center justify-center gap-2 text-center text-[10px] text-[#aaa4ae]">
              <ShieldCheck size={14} />
              Designed around your privacy and choice.
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
