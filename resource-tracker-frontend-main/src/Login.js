import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { UserIcon, LockClosedIcon, EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";
import iray_icon from "../src/assets/images/iray-logo.jpg";
import { setToken, getToken, clearSession } from "./setupAuth";
import LogoutConfirm from "./components/LogoutConfirm";

const DEFAULT_PASSWORD = "RESour$@!ce9";

function Login() {
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  // asks before signing the user out.
  const [askLogout, setAskLogout] = useState(() => !!getToken());

  const onChange = (e) => {
    const { name, value } = e.target;
    if (loginError) setLoginError("");
    if (name === "userName") setUserName(value);
    if (name === "password") setPassword(value);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      login();
    }
  };

  // Ripple effect is purely visual — appended/removed from the DOM, never touches component state or the login flow.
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

  const login = () => {
    const payload = {
      email: userName,
      password: password,
    };

    setLoading(true);

    axios
      .post("https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/user/login", payload)
      .then((res) => {
        if (res.status === 200) {
          setToken(res.data.token);
          localStorage.setItem("employeeid", res.data.id);
          localStorage.setItem("permissionid", res.data.permission.id);
          localStorage.setItem("firstName", res.data.firstName);
          localStorage.setItem("lastName", res.data.lastName);
          localStorage.setItem("resourceName", res.data.resourceName);
          localStorage.setItem("userEmail", res.data.email || userName.trim());

          // New user: the email address must be verified with a code first
          if (res.data.emailVerificationRequired) {
            localStorage.setItem("resetEmail", userName);
            navigate("/verify-email");
            return;
          }

          // Temporary password (server says so) or the old shared default → force password reset
          if (res.data.passwordChangeRequired || password === DEFAULT_PASSWORD) {
            localStorage.setItem("resetEmail", userName);
            navigate("/setnewpassword");
          } else {
            setLoginSuccess(true);
            navigate("/Dashboard");
          }
        }
      })
      .catch((err) => {
        const msg =
          err?.response?.data?.details?.[0] ||
          "Unable to reach the server. Please try again.";
        setLoginError(msg);
        setLoading(false);
      });
  };

  return (
    <div className="login-scene min-h-screen flex items-center justify-center p-1 sm:p-2 md:p-4 relative overflow-hidden">
      {/* Ambient floating blobs — decorative only */}
      <div className="blob blob-a" />
      <div className="blob blob-b" />
      <div className="blob blob-c" />

      <div className="login-card group relative bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl flex flex-row w-full max-w-4xl overflow-hidden z-10">
        {/* animated gradient border */}
        <div className="gradient-border" aria-hidden="true" />

        <div className="w-1/2 bg-transparent flex flex-col items-center justify-center p-6 border-l border-white/40 relative">
          <h2 className="login-title text-3xl font-extrabold text-center mb-6 cursor-pointer">
            Login
          </h2>

          <div className="space-y-5 w-full">

            <div className="field-wrap fade-in-up" style={{ animationDelay: "0.15s" }}>
              <div className="flex items-center border rounded-md px-3 py-2 field-box">
                <UserIcon className="w-5 h-5 text-gray-500 mr-2 field-icon" />
                <input
                  type="text"
                  name="userName"
                  value={userName}
                  onChange={onChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Email"
                  className="w-full focus:outline-none bg-transparent"
                />
              </div>
            </div>

            <div className="field-wrap fade-in-up" style={{ animationDelay: "0.25s" }}>
              <div className="flex items-center border rounded-md px-3 py-2 field-box">
                <LockClosedIcon className="w-5 h-5 text-gray-500 mr-2 field-icon" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={password}
                  onChange={onChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Password"
                  className="w-full focus:outline-none bg-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="ml-2 text-gray-400 hover:text-gray-600 focus:outline-none eye-toggle"
                >
                  <span
                    className="inline-block eye-flip"
                    style={{ transform: showPassword ? "rotateY(180deg)" : "rotateY(0deg)" }}
                  >
                    {showPassword
                      ? <EyeSlashIcon className="w-5 h-5" />
                      : <EyeIcon className="w-5 h-5" />
                    }
                  </span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:justify-between items-center mt-4 gap-4 fade-in-up" style={{ animationDelay: "0.35s" }}>
              <button
                onClick={(e) => { spawnRipple(e); login(); }}
                disabled={loading}
                className="magnetic-btn relative overflow-hidden text-white font-semibold py-2 px-6 rounded-md w-full sm:w-auto flex items-center justify-center gap-2 disabled:opacity-80 disabled:cursor-not-allowed"
              >
                <span className="btn-shine" aria-hidden="true" />
                {loading ? (
                  <>
                    <svg
                      className="animate-spin h-4 w-4 text-white relative z-10"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8z"
                      />
                    </svg>
                    <span className="relative z-10 animate-pulse">Logging in...</span>
                  </>
                ) : (
                  <span className="relative z-10">Login</span>
                )}
              </button>

              <button
                className="link-underline text-sm font-semibold text-gray-700 cursor-pointer"
                onClick={() => navigate("/forgotpassword")}
              >
                Forgot password?
              </button>
            </div>

            {loginError && (
              <p key={loginError + Date.now()} className="text-red-500 text-sm text-center shake-in">
                {loginError}
              </p>
            )}
          </div>
        </div>

        <div className="md:w-1/2 w-full bg-transparent flex flex-col items-center justify-center p-6 border-t md:border-t-0 md:border-l border-white/40 relative fade-in-up" style={{ animationDelay: "0.1s" }}>
          <img
            src={iray_icon}
            alt="IRay Logo"
            width="544"
            height="208"
            className="logo-float w-24 md:w-auto h-auto mb-4"
          />
          <h3 className="text-xl md:text-2xl font-bold text-yellow-500 mb-2 text-center brand-underline">
            CANDIDATE TRACKER
          </h3>
          <p className="text-gray-900 text-sm md:text-base text-center px-4">
            Track Smarter, Work Better
          </p>
        </div>
      </div>

      {askLogout && (
        <LogoutConfirm
          message="You went back to the login page and are still signed in. Do you want to log out?"
          cancelLabel="Stay signed in"
          onCancel={() => navigate("/dashboard", { replace: true })}
          onConfirm={() => { clearSession(); setAskLogout(false); }}
        />
      )}

      <style>{`
        .login-scene {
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

        .login-card {
          animation: cardIn 0.7s cubic-bezier(0.16, 1, 0.3, 1);
          transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.5s ease;
          transform-style: preserve-3d;
        }
        .login-card:hover {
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

        .login-title {
          background: linear-gradient(90deg, #1e293b, #2563eb 50%, #1e293b);
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          transition: background-position 0.6s ease, transform 0.3s ease;
        }
        .login-title:hover {
          background-position: right center;
          transform: scale(1.04);
        }

        .fade-in-up {
          opacity: 0;
          animation: fadeInUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes fadeInUp {
          0% { opacity: 0; transform: translateY(14px); }
          100% { opacity: 1; transform: translateY(0); }
        }

        .field-box {
          border-color: #e5e7eb;
          background: rgba(255, 255, 255, 0.6);
          transition: border-color 0.35s ease, box-shadow 0.35s ease, transform 0.25s ease, background 0.35s ease;
        }
        .field-box:hover {
          border-color: #93c5fd;
          transform: translateY(-1px);
        }
        .field-box:focus-within {
          border-color: #facc15;
          background: rgba(255, 255, 255, 0.95);
          box-shadow: 0 0 0 4px rgba(250, 204, 21, 0.18), 0 8px 20px -8px rgba(37, 99, 235, 0.35);
          transform: translateY(-2px);
        }
        .field-icon { transition: color 0.3s ease, transform 0.3s ease; }
        .field-box:focus-within .field-icon { color: #2563eb; transform: scale(1.1); }

        .eye-toggle { transition: transform 0.25s ease, color 0.25s ease; perspective: 200px; }
        .eye-toggle:hover { transform: scale(1.15); }
        .eye-toggle:active { transform: scale(0.88); }
        .eye-flip { transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); transform-style: preserve-3d; }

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

        .shake-in {
          animation: shake 0.5s cubic-bezier(0.36, 0.07, 0.19, 0.97);
        }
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

        .brand-underline {
          position: relative;
          display: inline-block;
        }
        .brand-underline::after {
          content: '';
          position: absolute;
          left: 50%; bottom: -4px;
          width: 0; height: 2px;
          background: linear-gradient(90deg, #facc15, #2563eb);
          transition: width 0.5s cubic-bezier(0.16, 1, 0.3, 1), left 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .login-card:hover .brand-underline::after {
          width: 100%; left: 0%;
        }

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

export default Login;