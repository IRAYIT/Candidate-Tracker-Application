import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { EnvelopeIcon, LockClosedIcon, CheckCircleIcon, ArrowLeftIcon } from "@heroicons/react/24/outline";
import iray_icon from "../src/assets/images/iray-logo.jpg";
import { apiError } from "./setupAuth";

function Forgotpassword() {
  const [step, setStep] = useState(1);         // 1=email, 2=otp, 3=password
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [otpTimer, setOtpTimer] = useState(0); // 15-min OTP validity countdown
  const [resetToken, setResetToken] = useState("");

  const navigate = useNavigate();

  // Countdown timer for resend OTP (30s)
  useEffect(() => {
    if (resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Countdown timer for OTP validity (15 min)
  useEffect(() => {
    if (otpTimer <= 0) return;
    const interval = setInterval(() => {
      setOtpTimer((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [otpTimer]);

  const getPasswordStrength = (pwd) => {
    if (!pwd) return { label: "", color: "", width: "0%" };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    if (score <= 1) return { label: "Weak", color: "bg-red-400", width: "25%" };
    if (score === 2) return { label: "Fair", color: "bg-yellow-400", width: "50%" };
    if (score === 3) return { label: "Good", color: "bg-blue-400", width: "75%" };
    return { label: "Strong", color: "bg-green-500", width: "100%" };
  };

  const strength = getPasswordStrength(newPassword);

  // ── Step 1: Send OTP ──────────────────────────────────────────
  const handleSendOtp = () => {
    setError("");
    if (!email.trim()) { setError("Email is required."); return; }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) { setError("Please enter a valid email address."); return; }

    setLoading(true);
    axios
    .post("https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/user/sendOtp", { email })
    .then((res) => {
      if (res.data === "OTP sent to your email") {
          setStep(2);
          setResendTimer(30);
          setOtpTimer(15 * 60); // 15 minutes in seconds
        } else {
          setError(res.data);
        }
        setLoading(false);
      })
      .catch((err) => {
        setError(apiError(err, "Could not send the code. Please try again."));
        setLoading(false);
      });
  };

  // ── Step 2: Verify OTP ────────────────────────────────────────
  const handleVerifyOtp = () => {
    setError("");
    if (otp.length < 6) { setError("Please enter the complete 6-digit OTP."); return; }

    setLoading(true);
    axios
    .post("https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/user/verifyOtp", { email, otp })
    .then((res) => {
      if (res.data && res.data.resetToken) {
        setResetToken(res.data.resetToken);
        setStep(3);
      } else {
        setError("Invalid OTP. Please try again.");
      }
      setLoading(false);
    })
      .catch(() => {
        setError("Invalid OTP. Please try again.");
        setLoading(false);
      });
  };

  // ── Step 3: Reset Password ────────────────────────────────────
  const handleReset = () => {
    setError("");
    if (!newPassword) { setError("New password is required."); return; }
    if (newPassword.length < 8) { setError("Password must be at least 8 characters."); return; }
    if (newPassword !== confirmPassword) { setError("Passwords do not match."); return; }

    setLoading(true);
    axios
    .post("https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/user/forgotPassword", {
      email,
      password: newPassword,
      resetToken,
    })
      .then((res) => {
        if (res.data === "Password Changed Successfully") {
          setSuccess(true);
        } else {
          setError(res.data);
        }
        setLoading(false);
      })
      .catch((err) => {
        setError(apiError(err, "Something went wrong. Please try again."));
        setLoading(false);
      });
  };

  // ── Resend OTP ────────────────────────────────────────────────
  const handleResend = () => {
    setOtp("");
    setOtpTimer(15 * 60);
    setError("");
    setLoading(true);
    axios
    .post("https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/user/sendOtp", { email })
    .then(() => { setResendTimer(60); setLoading(false); })
    .catch((err) => { setError(apiError(err, "Failed to resend OTP.")); setLoading(false); });
  };

  // Ripple effect is purely visual — appended/removed from the DOM, never touches component state or handlers.
  const spawnRipple = (e) => {
    const btn = e.currentTarget;
    const circle = document.createElement("span");
    const diameter = Math.max(btn.clientWidth, btn.clientHeight);
    const rect = btn.getBoundingClientRect();
    circle.style.width = circle.style.height = `${diameter}px`;
    circle.style.left = `${e.clientX - rect.left - diameter / 2}px`;
    circle.style.top = `${e.clientY - rect.top - diameter / 2}px`;
    circle.className = "ripple-effect";
    const existing = btn.getElementsByClassName("ripple-effect")[0];
    if (existing) existing.remove();
    btn.appendChild(circle);
    circle.addEventListener("animationend", () => circle.remove());
  };

  // ── Helpers ───────────────────────────────────────────────────
  const Spinner = () => (
    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
    </svg>
  );

  const StepBar = () => (
    <div className="flex items-center justify-center gap-2 mb-6">
      {[1, 2, 3].map((s, i) => (
        <div key={s} className="flex items-center gap-2">
          <div className={`step-dot w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold
            ${step > s ? "bg-green-500 text-white step-dot-done" : step === s ? "bg-blue-600 text-white step-dot-active" : "bg-gray-200 text-gray-400"}`}>
            {step > s ? "✓" : s}
          </div>
          {i < 2 && <div className={`step-line h-1 w-8 rounded ${step > s ? "bg-green-500" : "bg-gray-200"}`} />}
        </div>
      ))}
    </div>
  );

  // ── Render ────────────────────────────────────────────────────
  return (
    <div className="fp-scene min-h-screen flex items-center justify-center p-1 sm:p-2 md:p-4 relative overflow-hidden">
      {/* Ambient floating blobs — decorative only */}
      <div className="blob blob-a" />
      <div className="blob blob-b" />
      <div className="blob blob-c" />

      <div className="fp-card group relative bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl flex flex-col md:flex-row w-full max-w-4xl overflow-hidden z-10">
        <div className="gradient-border" aria-hidden="true" />

        {/* Left: Form */}
        <div className="md:w-1/2 w-full p-8 md:p-12 relative">
          <StepBar />
          <h2 className="fp-title text-3xl font-extrabold text-center mb-2">Forgot Password</h2>

          {/* ── Success ── */}
          {success ? (
            <div className="flex flex-col items-center justify-center gap-3 py-8 success-in">
              <CheckCircleIcon className="w-16 h-16 text-green-500 success-pop" />
              <p className="text-green-600 font-semibold text-lg text-center">Password reset successfully!</p>
              <p className="text-gray-500 text-sm text-center">You can now login with your new password.</p>
              <button
                onClick={(e) => { spawnRipple(e); navigate("/"); }}
                className="magnetic-btn relative overflow-hidden mt-4 text-white font-semibold py-2 px-6 rounded-md cursor-pointer"
              >
                <span className="btn-shine" aria-hidden="true" />
                <span className="relative z-10">Back to Login</span>
              </button>
            </div>

          /* ── Step 1: Email ── */
          ) : step === 1 ? (
            <div className="space-y-4 step-panel" key="step1">
              <p className="text-gray-500 text-sm text-center mb-4">Enter your registered email to receive an OTP.</p>

              <div className="fade-in-up" style={{ animationDelay: "0.1s" }}>
                <div className="flex items-center border rounded-md px-3 py-2 field-box">
                  <EnvelopeIcon className="w-5 h-5 text-gray-500 mr-2 flex-shrink-0 field-icon" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSendOtp()}
                    placeholder="Enter your email"
                    className="w-full focus:outline-none bg-transparent"
                  />
                </div>
              </div>

              {error && <p className="text-red-500 text-sm text-center shake-in">{error}</p>}

              <div className="flex flex-col sm:flex-row sm:justify-between items-center mt-4 gap-4 fade-in-up" style={{ animationDelay: "0.2s" }}>
                <button
                  onClick={(e) => { spawnRipple(e); handleSendOtp(); }}
                  disabled={loading}
                  className="magnetic-btn relative overflow-hidden text-white font-semibold py-2 px-6 rounded-md w-full sm:w-auto flex items-center justify-center gap-2 disabled:opacity-80 disabled:cursor-not-allowed"
                >
                  <span className="btn-shine" aria-hidden="true" />
                  <span className="relative z-10 flex items-center gap-2">
                    {loading ? <><Spinner /> Sending OTP...</> : "Send OTP →"}
                  </span>
                </button>
                <button className="link-underline text-sm font-semibold text-gray-700 cursor-pointer" onClick={() => navigate("/")}>
                  Back to Login
                </button>
              </div>
            </div>

          /* ── Step 2: OTP ── */
          ) : step === 2 ? (
            <div className="space-y-4 step-panel" key="step2">
              <p className="text-gray-500 text-sm text-center mb-1">
                OTP sent to <span className="font-semibold text-blue-600">{email}</span>
              </p>
              <p className="text-gray-400 text-xs text-center mb-4">Enter the 6-digit code below.</p>

              {/* Single OTP Input */}
              <div className="fade-in-up" style={{ animationDelay: "0.1s" }}>
                <div className="flex items-center border-2 rounded-lg px-4 py-3 field-box-otp">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setOtp(val);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && handleVerifyOtp()}
                    placeholder="Enter 6-digit OTP"
                    className="w-full text-center text-2xl font-bold tracking-[0.5em] focus:outline-none placeholder:text-sm placeholder:tracking-normal placeholder:font-normal bg-transparent"
                  />
                </div>
              </div>

              {/* OTP Validity Timer */}
              {otpTimer > 0 && (
                <div className="flex items-center justify-center gap-1 text-sm fade-in-up" style={{ animationDelay: "0.15s" }}>
                  <span className="text-gray-500">OTP expires in:</span>
                  <span className={`font-bold tabular-nums ${otpTimer <= 60 ? "text-red-500 timer-urgent" : "text-green-600"}`}>
                    {String(Math.floor(otpTimer / 60)).padStart(2, "0")}:{String(otpTimer % 60).padStart(2, "0")}
                  </span>
                </div>
              )}
              {otpTimer === 0 && (
                <p className="text-red-500 text-sm text-center font-medium shake-in">OTP expired. Please request a new one.</p>
              )}

              {/* Resend */}
              <div className="text-center text-sm text-gray-500">
                {resendTimer > 0 ? (
                  <span>Resend OTP in <span className="font-semibold text-blue-600 tabular-nums">{resendTimer}s</span></span>
                ) : (
                  <button
                    onClick={handleResend}
                    disabled={loading}
                    className="link-underline text-blue-600 font-semibold cursor-pointer"
                  >
                    Resend OTP
                  </button>
                )}
              </div>

              {error && <p className="text-red-500 text-sm text-center shake-in">{error}</p>}

              <div className="flex flex-col sm:flex-row sm:justify-between items-center mt-4 gap-4 fade-in-up" style={{ animationDelay: "0.2s" }}>
                <button
                  onClick={(e) => { spawnRipple(e); handleVerifyOtp(); }}
                  disabled={loading}
                  className="magnetic-btn relative overflow-hidden text-white font-semibold py-2 px-6 rounded-md w-full sm:w-auto flex items-center justify-center gap-2 disabled:opacity-80 disabled:cursor-not-allowed"
                >
                  <span className="btn-shine" aria-hidden="true" />
                  <span className="relative z-10 flex items-center gap-2">
                    {loading ? <><Spinner /> Verifying...</> : "Verify OTP →"}
                  </span>
                </button>
                <button
                  className="link-underline text-sm font-semibold text-gray-700 cursor-pointer flex items-center gap-1"
                  onClick={() => { setStep(1); setError(""); setOtp(""); }}
                >
                  <ArrowLeftIcon className="w-3 h-3" /> Back
                </button>
              </div>
            </div>

          /* ── Step 3: New Password ── */
          ) : (
            <div className="space-y-4 step-panel" key="step3">
              <p className="text-gray-500 text-sm text-center mb-4">
                Set a new password for <span className="font-semibold text-blue-600">{email}</span>
              </p>

              <div className="fade-in-up" style={{ animationDelay: "0.1s" }}>
                <div className="flex items-center border rounded-md px-3 py-2 field-box">
                  <LockClosedIcon className="w-5 h-5 text-gray-500 mr-2 flex-shrink-0 field-icon" />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleReset()}
                    placeholder="New Password"
                    className="w-full focus:outline-none bg-transparent"
                  />
                </div>
              </div>

              {/* Strength Bar */}
              {newPassword && (
                <div className="space-y-1 strength-in">
                  <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div className={`h-2 rounded-full strength-fill ${strength.color}`} style={{ width: strength.width }} />
                  </div>
                  <p className="text-xs text-gray-500">
                    Strength:{" "}
                    <span className={`font-semibold ${strength.label === "Weak" ? "text-red-500" : strength.label === "Fair" ? "text-yellow-500" : strength.label === "Good" ? "text-blue-500" : "text-green-600"}`}>
                      {strength.label}
                    </span>
                    <span className="ml-2 text-gray-400">(Use uppercase, numbers &amp; symbols)</span>
                  </p>
                </div>
              )}

              <div className="fade-in-up" style={{ animationDelay: "0.15s" }}>
                <div className="flex items-center border rounded-md px-3 py-2 field-box">
                  <LockClosedIcon className="w-5 h-5 text-gray-500 mr-2 flex-shrink-0 field-icon" />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleReset()}
                    placeholder="Confirm New Password"
                    className="w-full focus:outline-none bg-transparent"
                  />
                </div>
              </div>

              {confirmPassword && (
                <p className={`text-xs font-medium match-in ${newPassword === confirmPassword ? "text-green-600" : "text-red-500"}`}>
                  {newPassword === confirmPassword ? "✓ Passwords match" : "✗ Passwords do not match"}
                </p>
              )}

              {error && <p className="text-red-500 text-sm text-center shake-in">{error}</p>}

              <div className="flex flex-col sm:flex-row sm:justify-between items-center mt-4 gap-4 fade-in-up" style={{ animationDelay: "0.25s" }}>
                <button
                  onClick={(e) => { spawnRipple(e); handleReset(); }}
                  disabled={loading}
                  className="magnetic-btn relative overflow-hidden text-white font-semibold py-2 px-6 rounded-md w-full sm:w-auto flex items-center justify-center gap-2 disabled:opacity-80 disabled:cursor-not-allowed"
                >
                  <span className="btn-shine" aria-hidden="true" />
                  <span className="relative z-10 flex items-center gap-2">
                    {loading ? <><Spinner /> Resetting...</> : "Reset Password"}
                  </span>
                </button>
                <button
                  className="link-underline text-sm font-semibold text-gray-700 cursor-pointer flex items-center gap-1"
                  onClick={() => { setStep(2); setError(""); setNewPassword(""); setConfirmPassword(""); }}
                >
                  <ArrowLeftIcon className="w-3 h-3" /> Back
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Branding */}
        <div className="md:w-1/2 w-full bg-transparent flex flex-col items-center justify-center p-6 border-t md:border-t-0 md:border-l border-white/40 relative fade-in-up" style={{ animationDelay: "0.1s" }}>
          <img src={iray_icon} alt="IRay Logo" className="logo-float w-24 md:w-auto h-auto mb-4" />
          <h3 className="text-xl md:text-2xl font-bold text-yellow-500 mb-2 text-center brand-underline">CANDIDATE TRACKER</h3>
          <p className="text-gray-900 text-sm md:text-base text-center px-4">Track Smarter, Work Better</p>
        </div>

      </div>

      <style>{`
        .fp-scene {
          background: linear-gradient(135deg, #2563eb 0%, #60a5fa 45%, #facc15 100%);
          background-size: 220% 220%;
          animation: bgPan 14s ease-in-out infinite;
        }

        .blob {
          position: absolute;
          border-radius: 9999px;
          filter: blur(60px);
          opacity: 0.45;
          pointer-events: none;
        }
        .blob-a { width: 320px; height: 320px; background: #facc15; top: -80px; left: -60px; animation: floatBlob 9s ease-in-out infinite; }
        .blob-b { width: 260px; height: 260px; background: #2563eb; bottom: -70px; right: -40px; animation: floatBlob 11s ease-in-out infinite reverse; }
        .blob-c { width: 200px; height: 200px; background: #ffffff; top: 40%; right: 10%; animation: floatBlob 7s ease-in-out infinite; opacity: 0.25; }

        @keyframes floatBlob {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(20px, -30px) scale(1.08); }
        }
        @keyframes bgPan {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }

        .fp-card {
          animation: cardIn 0.7s cubic-bezier(0.16, 1, 0.3, 1);
          transition: box-shadow 0.5s ease;
        }
        .fp-card:hover {
          box-shadow: 0 30px 70px -20px rgba(37, 99, 235, 0.45);
        }
        @keyframes cardIn {
          0% { opacity: 0; transform: translateY(28px) scale(0.96); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }

        .gradient-border {
          position: absolute;
          inset: 0;
          border-radius: inherit;
          padding: 1.5px;
          background: linear-gradient(120deg, #2563eb, #facc15, #2563eb);
          background-size: 200% 200%;
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          animation: borderFlow 6s linear infinite;
          pointer-events: none;
        }
        @keyframes borderFlow {
          0% { background-position: 0% 50%; }
          100% { background-position: 200% 50%; }
        }

        .fp-title {
          background: linear-gradient(90deg, #1e293b, #2563eb 50%, #1e293b);
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          transition: background-position 0.6s ease, transform 0.3s ease;
        }
        .fp-title:hover {
          background-position: right center;
          transform: scale(1.03);
        }

        /* Step indicator */
        .step-dot {
          transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.4s ease, color 0.4s ease, box-shadow 0.4s ease;
        }
        .step-dot-active {
          transform: scale(1.15);
          box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.2);
        }
        .step-dot-done {
          animation: popCheck 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes popCheck {
          0% { transform: scale(0.6); }
          60% { transform: scale(1.2); }
          100% { transform: scale(1); }
        }
        .step-line {
          transition: background-color 0.5s ease;
          position: relative;
          overflow: hidden;
        }

        /* Step panel transition */
        .step-panel {
          animation: stepSlide 0.45s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes stepSlide {
          0% { opacity: 0; transform: translateX(16px); }
          100% { opacity: 1; transform: translateX(0); }
        }

        .success-in {
          animation: successIn 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes successIn {
          0% { opacity: 0; transform: scale(0.9); }
          100% { opacity: 1; transform: scale(1); }
        }
        .success-pop {
          animation: successPop 0.6s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @keyframes successPop {
          0% { transform: scale(0); opacity: 0; }
          70% { transform: scale(1.15); opacity: 1; }
          100% { transform: scale(1); }
        }

        .fade-in-up {
          opacity: 0;
          animation: fadeInUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes fadeInUp {
          0% { opacity: 0; transform: translateY(12px); }
          100% { opacity: 1; transform: translateY(0); }
        }

        .field-box {
          border-color: #e5e7eb;
          background: rgba(255, 255, 255, 0.6);
          transition: border-color 0.35s ease, box-shadow 0.35s ease, transform 0.25s ease, background 0.35s ease;
        }
        .field-box:hover { border-color: #93c5fd; transform: translateY(-1px); }
        .field-box:focus-within {
          border-color: #facc15;
          background: rgba(255, 255, 255, 0.95);
          box-shadow: 0 0 0 4px rgba(250, 204, 21, 0.18), 0 8px 20px -8px rgba(37, 99, 235, 0.35);
          transform: translateY(-2px);
        }
        .field-icon { transition: color 0.3s ease, transform 0.3s ease; }
        .field-box:focus-within .field-icon { color: #2563eb; transform: scale(1.1); }

        .field-box-otp {
          border-color: #e5e7eb;
          background: rgba(255, 255, 255, 0.6);
          transition: border-color 0.35s ease, box-shadow 0.35s ease, transform 0.25s ease, background 0.35s ease;
        }
        .field-box-otp:focus-within {
          border-color: #2563eb;
          background: rgba(255, 255, 255, 0.95);
          box-shadow: 0 0 0 4px rgba(250, 204, 21, 0.18), 0 10px 24px -10px rgba(37, 99, 235, 0.4);
          transform: translateY(-2px) scale(1.01);
        }

        .timer-urgent { animation: pulseUrgent 1s ease-in-out infinite; }
        @keyframes pulseUrgent {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }

        .strength-in { animation: fadeInUp 0.4s ease forwards; }
        .strength-fill { transition: width 0.5s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.4s ease; }

        .match-in { animation: fadeInUp 0.35s ease forwards; }

        .magnetic-btn {
          background: linear-gradient(115deg, #2563eb, #3b82f6 40%, #facc15);
          background-size: 220% auto;
          background-position: 0% 0%;
          transition: background-position 0.6s ease, transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.35s ease;
          box-shadow: 0 6px 16px -6px rgba(37, 99, 235, 0.5);
        }
        .magnetic-btn:hover:not(:disabled) {
          background-position: 100% 0%;
          transform: translateY(-3px) scale(1.045);
          box-shadow: 0 16px 30px -10px rgba(37, 99, 235, 0.55);
        }
        .magnetic-btn:active:not(:disabled) {
          transform: translateY(-1px) scale(0.97);
        }
        .btn-shine {
          position: absolute;
          top: 0; left: -75%;
          width: 50%; height: 100%;
          background: linear-gradient(120deg, transparent, rgba(255,255,255,0.5), transparent);
          transform: skewX(-20deg);
          animation: shine 3.2s ease-in-out infinite;
        }
        @keyframes shine {
          0% { left: -75%; }
          40%, 100% { left: 130%; }
        }
        .ripple-effect {
          position: absolute;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.55);
          transform: scale(0);
          animation: rippleAnim 0.6s ease-out;
          pointer-events: none;
        }
        @keyframes rippleAnim {
          to { transform: scale(2.6); opacity: 0; }
        }

        .link-underline {
          position: relative;
          transition: color 0.3s ease, transform 0.3s ease;
        }
        .link-underline::after {
          content: '';
          position: absolute;
          left: 0; bottom: -2px;
          width: 100%; height: 1.5px;
          background: linear-gradient(90deg, #2563eb, #facc15);
          transform: scaleX(0);
          transform-origin: right;
          transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .link-underline:hover { color: #2563eb; transform: translateY(-1px); }
        .link-underline:hover::after { transform: scaleX(1); transform-origin: left; }

        .shake-in { animation: shake 0.5s cubic-bezier(0.36, 0.07, 0.19, 0.97); }
        @keyframes shake {
          10%, 90% { transform: translateX(-1px); }
          20%, 80% { transform: translateX(2px); }
          30%, 50%, 70% { transform: translateX(-4px); }
          40%, 60% { transform: translateX(4px); }
        }

        .logo-float {
          animation: logoFloat 4.5s ease-in-out infinite;
          transition: transform 0.4s ease, filter 0.4s ease;
        }
        .logo-float:hover {
          transform: scale(1.12) rotate(-4deg);
          filter: drop-shadow(0 10px 16px rgba(37, 99, 235, 0.35));
        }
        @keyframes logoFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }

        .brand-underline { position: relative; display: inline-block; }
        .brand-underline::after {
          content: '';
          position: absolute;
          left: 50%; bottom: -4px;
          width: 0; height: 2px;
          background: linear-gradient(90deg, #facc15, #2563eb);
          transition: width 0.5s cubic-bezier(0.16, 1, 0.3, 1), left 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .fp-card:hover .brand-underline::after { width: 100%; left: 0%; }

        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </div>
  );
}

export default Forgotpassword;