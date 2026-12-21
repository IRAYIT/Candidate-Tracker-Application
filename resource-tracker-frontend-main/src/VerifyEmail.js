import { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { setToken, clearSession, apiError } from "./setupAuth";

const API = "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/user";

function VerifyEmail() {
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const email = localStorage.getItem("resetEmail") || "your email address";

  const sendCode = () => {
    setError("");
    setMessage("");
    setLoading(true);
    axios
      .post(`${API}/email/send`)
      .then(() => {
        setSent(true);
        setMessage(`We sent a 6-digit code to ${email}. It is valid for 10 minutes.`);
      })
      .catch((err) => setError(apiError(err, "Could not send the code. Please try again.")))
      .finally(() => setLoading(false));
  };

  const verify = () => {
    setError("");
    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit code.");
      return;
    }
    setLoading(true);
    axios
      .post(`${API}/email/verify`, { otp })
      .then((res) => {
        setToken(res.data.token);
        navigate(res.data.passwordChangeRequired ? "/setnewpassword" : "/dashboard");
      })
      .catch((err) => {
        setError(apiError(err, "Invalid or expired code."));
        setLoading(false);
      });
  };

  const cancel = () => {
    clearSession();
    navigate("/");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8">
        <h2 className="text-2xl font-bold text-center mb-2">Verify your email</h2>
        <p className="text-sm text-gray-600 text-center mb-6">
          For your security, please confirm {email} before you continue.
        </p>

        {!sent ? (
          <button
            type="button"
            onClick={sendCode}
            disabled={loading}
            className="w-full py-2 rounded-md bg-blue-600 text-white font-semibold cursor-pointer disabled:opacity-60"
          >
            {loading ? "Sending…" : "Send verification code"}
          </button>
        ) : (
          <div className="space-y-4">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && verify()}
              placeholder="6-digit code"
              className="w-full border rounded-md px-3 py-2 text-center tracking-widest focus:outline-none"
            />
            <button
              type="button"
              onClick={verify}
              disabled={loading}
              className="w-full py-2 rounded-md bg-blue-600 text-white font-semibold cursor-pointer disabled:opacity-60"
            >
              {loading ? "Checking…" : "Verify"}
            </button>
            <button
              type="button"
              onClick={sendCode}
              disabled={loading}
              className="w-full text-sm text-blue-600 cursor-pointer"
            >
              Resend code
            </button>
          </div>
        )}

        {message && <p className="mt-4 text-sm text-gray-600 text-center">{message}</p>}
        {error && <p className="mt-4 text-sm text-red-600 text-center">{error}</p>}

        <button type="button" onClick={cancel} className="mt-6 w-full text-sm text-gray-500 cursor-pointer">
          Back to login
        </button>
      </div>
    </div>
  );
}

export default VerifyEmail;