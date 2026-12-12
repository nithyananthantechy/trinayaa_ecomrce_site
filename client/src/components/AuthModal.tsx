import React, { useState, useEffect, FormEvent } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { COOKIE_NAME } from "@shared/const";
import {
  X,
  ArrowRight,
  Lock,
  User,
  KeyRound,
  Mail,
  Eye,
  EyeOff,
} from "lucide-react";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  guestToken?: string;
  initialTab?: "signin" | "register" | "otp";
}

export default function AuthModal({
  open,
  onClose,
  onSuccess,
  guestToken,
  initialTab = "signin",
}: AuthModalProps) {
  // Main Tab: "signin" or "register"
  const [tab, setTab] = useState<"signin" | "register">(
    initialTab === "register" ? "register" : "signin"
  );

  // In Sign-in tab: "password" (default) or "otp" (optional Email OTP)
  const [signinMethod, setSigninMethod] = useState<"password" | "otp">(
    initialTab === "otp" ? "otp" : "password"
  );

  // Form fields
  const [identifier, setIdentifier] = useState(""); // Email or Phone for password login
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [name, setName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPhone, setRegisterPhone] = useState("");

  // Optional Email OTP Login fields
  const [loginEmailOtp, setLoginEmailOtp] = useState("");
  const [loginOtpCode, setLoginOtpCode] = useState("");
  const [loginOtpSent, setLoginOtpSent] = useState(false);

  // Helpers
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  // Reset modal state on open
  useEffect(() => {
    if (open) {
      setTab(initialTab === "register" ? "register" : "signin");
      setSigninMethod(initialTab === "otp" ? "otp" : "password");
      setLoginOtpSent(false);
      setLoginOtpCode("");
      setDevOtpHint(null);
      setShowPassword(false);
      setShowRegisterPassword(false);
      setShowConfirmPassword(false);
    }
  }, [open, initialTab]);

  // 1. Password login mutation
  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: (data) => {
      toast.success(`Welcome back, ${data.user.name}`);
      try {
        sessionStorage.setItem("manus-cookie", `${COOKIE_NAME}=${data.token}`);
        localStorage.setItem("trinayaa_session_token", data.token);
      } catch (e) {}
      setLoading(false);
      onSuccess();
      onClose();
      if (data.user.role === "ADMIN" || data.user.role === "SUPER_ADMIN") {
        window.location.href = "/admin";
      }
    },
    onError: (err) => {
      toast.error(err.message || "Sign in failed");
      setLoading(false);
    },
  });

  // 2. Simple direct registration mutation (no OTP required)
  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: (data) => {
      toast.success(`Account created! Welcome, ${data.user.name}`);
      try {
        sessionStorage.setItem("manus-cookie", `${COOKIE_NAME}=${data.token}`);
        localStorage.setItem("trinayaa_session_token", data.token);
      } catch (e) {}
      setLoading(false);
      onSuccess();
      onClose();
    },
    onError: (err) => {
      toast.error(err.message || "Registration failed");
      setLoading(false);
    },
  });

  // 3. Optional Email OTP Request mutation (for Login only)
  const requestEmailOtpMutation = trpc.auth.requestEmailOtp.useMutation({
    onSuccess: (data) => {
      setCountdown(data.resendCooldownSeconds || 60);
      setLoginOtpSent(true);
      setLoading(false);
      if (data.devOtp) {
        setDevOtpHint(data.devOtp);
        toast.info(`Email OTP: ${data.devOtp}`, {
          description: "Use this code to sign in.",
        });
      } else {
        toast.success(data.message || "Verification code sent to your email.");
      }
    },
    onError: (err) => {
      toast.error(err.message || "Failed to send Email OTP");
      setLoading(false);
    },
  });

  // 4. Optional Email OTP Verify mutation (for Login only)
  const verifyEmailOtpMutation = trpc.auth.verifyEmailOtp.useMutation({
    onSuccess: (data) => {
      toast.success(`Welcome back, ${data.user.name}!`);
      try {
        sessionStorage.setItem("manus-cookie", `${COOKIE_NAME}=${data.token}`);
        localStorage.setItem("trinayaa_session_token", data.token);
      } catch (e) {}
      setLoading(false);
      onSuccess();
      onClose();
      if (data.user.role === "ADMIN" || data.user.role === "SUPER_ADMIN") {
        window.location.href = "/admin";
      }
    },
    onError: (err) => {
      toast.error(err.message || "Verification failed");
      setLoading(false);
    },
  });

  if (!open) return null;

  // ----------------------------------------------------
  // HANDLERS
  // ----------------------------------------------------

  // Sign In with Password submit
  const handlePasswordLogin = (e: FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      toast.error("Please enter your email address or mobile number");
      return;
    }
    if (!password) {
      toast.error("Please enter your password");
      return;
    }
    setLoading(true);
    loginMutation.mutate({
      email: identifier.trim(),
      password,
      guestToken,
    });
  };

  // Optional Sign In with Email OTP: Request code
  const handleSendEmailOtp = (e?: FormEvent) => {
    if (e) e.preventDefault();
    const cleanEmail = loginEmailOtp.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }
    setLoading(true);
    requestEmailOtpMutation.mutate({ email: cleanEmail });
  };

  // Optional Sign In with Email OTP: Verify code & login
  const handleVerifyEmailOtp = (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = loginEmailOtp.trim().toLowerCase();
    if (!loginOtpCode.trim()) {
      toast.error("Please enter the 6-digit verification code");
      return;
    }
    setLoading(true);
    verifyEmailOtpMutation.mutate({
      email: cleanEmail,
      otp: loginOtpCode.trim(),
      guestToken,
    });
  };

  // Simple Registration (no OTP)
  const handleSimpleRegister = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error("Please enter your full name (at least 2 characters)");
      return;
    }
    if (!registerEmail.trim() || !registerEmail.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }
    const cleanPhone = registerPhone.replace(/[\s\-\(\)\+]/g, "").slice(-10);
    if (cleanPhone && !/^[6-9]\d{9}$/.test(cleanPhone)) {
      toast.error("Please enter a valid 10-digit Indian mobile number");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);
    registerMutation.mutate({
      name: name.trim(),
      email: registerEmail.trim(),
      phone: cleanPhone || undefined,
      password,
      confirmPassword,
      guestToken,
    });
  };

  return (
    <div className="modal-shell z-50">
      <button className="drawer-overlay" onClick={onClose} aria-label="Close authentication" />
      <section
        className="checkout-modal max-w-md w-full p-6 bg-[#FFFDF8] rounded-3xl border border-[#DEDFD5] shadow-2xl relative"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="modal-head pb-3 border-b border-[#DEDFD5] flex items-center justify-between">
          <div>
            <span className="eyebrow text-xs font-bold uppercase tracking-widest text-[#AE6A2B] block">
              TRINAYAA Account
            </span>
            <h2 className="font-serif text-2xl font-bold text-[#123D28]">
              {tab === "signin"
                ? signinMethod === "password"
                  ? "Customer Sign In"
                  : "Sign In with Email OTP"
                : "Create Customer Account"}
            </h2>
          </div>
          <button
            className="p-1 rounded-full text-[#6C7167] hover:text-[#123D28] hover:bg-slate-100 transition-colors"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Primary Tab Switcher: Sign In vs Register */}
        <div className="flex border-b border-[#DEDFD5] my-4 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setTab("signin");
              setDevOtpHint(null);
            }}
            className={`pb-2.5 px-4 transition-all flex items-center gap-1.5 ${
              tab === "signin"
                ? "border-b-2 border-[#123D28] text-[#123D28]"
                : "text-[#6C7167] hover:text-[#123D28]"
            }`}
          >
            <Lock size={13} />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setDevOtpHint(null);
            }}
            className={`pb-2.5 px-4 transition-all flex items-center gap-1.5 ${
              tab === "register"
                ? "border-b-2 border-[#123D28] text-[#123D28]"
                : "text-[#6C7167] hover:text-[#123D28]"
            }`}
          >
            <User size={13} />
            <span>Register</span>
          </button>
        </div>

        {/* ======================================================== */}
        {/* TAB 1: SIGN IN (PASSWORD DEFAULT OR OPTIONAL EMAIL OTP)  */}
        {/* ======================================================== */}
        {tab === "signin" && (
          <div>
            {signinMethod === "password" ? (
              /* PASSWORD SIGN IN FORM */
              <form onSubmit={handlePasswordLogin} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold mb-1 text-[#2B3527]">
                    Email Address or Mobile Number *
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="you@example.com or 9876543210"
                      className="w-full px-3 py-2 border border-[#DEDFD5] rounded-lg bg-[#FAF8F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#123D28] text-xs font-medium"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-[#2B3527]">Password *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setSigninMethod("otp");
                        setLoginOtpSent(false);
                        setDevOtpHint(null);
                      }}
                      className="text-[#AE6A2B] hover:text-[#8E531D] font-bold text-[11px] flex items-center gap-1 hover:underline"
                    >
                      <Mail size={12} />
                      <span>Use Email OTP (Optional)</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3 py-2 pr-10 border border-[#DEDFD5] rounded-lg bg-[#FAF8F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#123D28] text-xs font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#6C7167] hover:text-[#123D28] transition-colors cursor-pointer"
                      title={showPassword ? "Hide password" : "Show password"}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || loginMutation.isPending}
                  className="w-full py-2.5 px-4 bg-[#123D28] hover:bg-[#1A4D33] text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-xs mt-3 disabled:opacity-50"
                >
                  <span>{loading || loginMutation.isPending ? "Signing in..." : "Sign In"}</span>
                  <ArrowRight size={15} />
                </button>

                <div className="pt-2 text-center border-t border-[#EFECE6] mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSigninMethod("otp");
                      setLoginOtpSent(false);
                      setDevOtpHint(null);
                    }}
                    className="w-full py-2 px-3 border border-[#DEDFD5] bg-[#F7F4EC] hover:bg-[#EFEAE0] text-[#123D28] font-bold rounded-xl transition-all flex items-center justify-center gap-2 text-xs"
                  >
                    <Mail size={14} className="text-[#AE6A2B]" />
                    <span>Sign In with Email OTP (Optional)</span>
                  </button>
                </div>
              </form>
            ) : (
              /* OPTIONAL EMAIL OTP SIGN IN FORM */
              <div className="space-y-4 text-xs">
                {!loginOtpSent ? (
                  <form onSubmit={handleSendEmailOtp} className="space-y-3.5">
                    <p className="text-xs text-[#525B4E] leading-relaxed">
                      Enter your registered email address to receive an optional 6-digit login code.
                    </p>

                    <div>
                      <label className="block font-semibold mb-1 text-[#2B3527]">Email Address *</label>
                      <input
                        type="email"
                        required
                        value={loginEmailOtp}
                        onChange={(e) => setLoginEmailOtp(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3 py-2 border border-[#DEDFD5] rounded-lg bg-[#FAF8F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#123D28] text-xs font-medium"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading || requestEmailOtpMutation.isPending || !loginEmailOtp.includes("@")}
                      className="w-full py-2.5 px-4 bg-[#123D28] hover:bg-[#1A4D33] disabled:opacity-50 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-xs"
                    >
                      <Mail size={14} />
                      <span>{loading ? "Sending Email OTP..." : "Send Email OTP"}</span>
                    </button>

                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        onClick={() => setSigninMethod("password")}
                        className="text-[#123D28] hover:underline font-bold text-xs inline-flex items-center gap-1"
                      >
                        <Lock size={12} />
                        <span>Sign in with Password instead</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyEmailOtp} className="space-y-3.5">
                    <div className="p-3 bg-[#EAF2ED] border border-[#C5DCCB] rounded-xl flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[#6C7167] block text-[11px]">Email OTP sent to</span>
                        <strong className="text-[#123D28]">{loginEmailOtp}</strong>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setLoginOtpSent(false);
                          setLoginOtpCode("");
                          setDevOtpHint(null);
                        }}
                        className="text-[#AE6A2B] font-bold text-xs hover:underline"
                      >
                        Change Email
                      </button>
                    </div>

                    {devOtpHint && (
                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between">
                        <span>
                          Test Code: <strong>{devOtpHint}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => setLoginOtpCode(devOtpHint)}
                          className="px-2.5 py-1 bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold rounded-lg text-[11px] transition-colors"
                        >
                          Auto-fill
                        </button>
                      </div>
                    )}

                    <div>
                      <label className="block font-semibold mb-1 text-[#2B3527]">
                        6-Digit Email Verification Code *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={loginOtpCode}
                        onChange={(e) => setLoginOtpCode(e.target.value.replace(/\D/g, ""))}
                        placeholder="123456"
                        className="w-full text-center tracking-widest text-lg font-bold py-2 px-3 border border-[#DEDFD5] rounded-lg bg-[#FAF8F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#123D28]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading || loginOtpCode.length < 4}
                      className="w-full py-2.5 px-4 bg-[#123D28] hover:bg-[#1A4D33] disabled:opacity-50 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-xs"
                    >
                      <KeyRound size={15} />
                      <span>{loading ? "Verifying..." : "Verify & Sign In"}</span>
                    </button>

                    <div className="flex items-center justify-between pt-1 text-[11px] text-[#6C7167]">
                      {countdown > 0 ? (
                        <span>Resend OTP in {countdown}s</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSendEmailOtp()}
                          disabled={loading}
                          className="text-[#123D28] font-bold hover:underline"
                        >
                          Resend Email OTP
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSigninMethod("password")}
                        className="text-[#AE6A2B] font-bold hover:underline"
                      >
                        Use Password
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* TAB 2: SIMPLE REGISTRATION (NO OTP REQUIRED)             */}
        {/* ======================================================== */}
        {tab === "register" && (
          <form onSubmit={handleSimpleRegister} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1 text-[#2B3527]">Full Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Anand Kumar"
                className="w-full px-3 py-2 border border-[#DEDFD5] rounded-lg bg-[#FAF8F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#123D28]"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-[#2B3527]">Email Address *</label>
              <input
                type="email"
                required
                value={registerEmail}
                onChange={(e) => setRegisterEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 border border-[#DEDFD5] rounded-lg bg-[#FAF8F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#123D28]"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1 text-[#2B3527]">
                Mobile Number
              </label>
              <div className="flex items-center">
                <span className="px-3 py-2 bg-[#ECE5D4] border border-r-0 border-[#DEDFD5] rounded-l-lg font-bold text-[#123D28]">
                  +91
                </span>
                <input
                  type="tel"
                  maxLength={10}
                  value={registerPhone}
                  onChange={(e) => setRegisterPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 border border-[#DEDFD5] rounded-r-lg bg-[#FAF8F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#123D28] text-sm font-medium tracking-wider"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1 text-[#2B3527]">Password *</label>
              <div className="relative">
                <input
                  type={showRegisterPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3 py-2 pr-10 border border-[#DEDFD5] rounded-lg bg-[#FAF8F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#123D28] text-xs font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#6C7167] hover:text-[#123D28] transition-colors cursor-pointer"
                  title={showRegisterPassword ? "Hide password" : "Show password"}
                  aria-label={showRegisterPassword ? "Hide password" : "Show password"}
                >
                  {showRegisterPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1 text-[#2B3527]">Confirm Password *</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3 py-2 pr-10 border border-[#DEDFD5] rounded-lg bg-[#FAF8F2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#123D28] text-xs font-medium"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#6C7167] hover:text-[#123D28] transition-colors cursor-pointer"
                  title={showConfirmPassword ? "Hide password" : "Show password"}
                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || registerMutation.isPending}
              className="w-full py-2.5 px-4 bg-[#123D28] hover:bg-[#1A4D33] disabled:opacity-50 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-xs mt-4"
            >
              <span>
                {loading || registerMutation.isPending ? "Creating Account..." : "Create Account"}
              </span>
              <ArrowRight size={15} />
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
