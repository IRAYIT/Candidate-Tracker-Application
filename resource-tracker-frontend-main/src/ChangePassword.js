import { useState } from "react";
import axios from "axios";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { apiError } from "./setupAuth";

function ChangePassword() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!oldPassword) return setError("Enter your current password.");
    if (newPassword.length < 8 || newPassword.length > 72)
      return setError("New password must be between 8 and 72 characters.");
    if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword))
      return setError("New password must contain at least one letter and one number.");
    if (newPassword !== confirmPassword) return setError("The new passwords do not match.");
    if (newPassword === oldPassword) return setError("The new password must be different from the current one.");

    setLoading(true);
    axios
      .put("https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/user/changePassword", { oldPassword, newPassword })
      .then((res) => {
        if (res.data === "Password Changed Successfully") {
          setSuccess("Your password was changed.");
          setOldPassword("");
          setNewPassword("");
          setConfirmPassword("");
        } else {
          setError(typeof res.data === "string" ? res.data : "Could not change the password.");
        }
      })
      .catch((err) => setError(apiError(err, "Could not change the password. Please try again.")))
      .finally(() => setLoading(false));
  };

  const inputClass = "border-2 border-yellow-400 p-2 rounded w-full";

  return (
    <div className="rt-shell rt-ui">
      <aside className="rt-aside">
        <Sidebar />
      </aside>
      <div className="flex-1 flex flex-col">
        <header className="rt-header">
          <Header />
        </header>
        <main className="rt-main">
          <div className="rt-card max-w-lg">
            <h2 className="rt-card-title">Change Password</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="font-semibold mb-1 block">Current password *</label>
                <input type="password" value={oldPassword} autoComplete="current-password"
                  onChange={(e) => setOldPassword(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="font-semibold mb-1 block">New password *</label>
                <input type="password" value={newPassword} autoComplete="new-password"
                  onChange={(e) => setNewPassword(e.target.value)} className={inputClass} />
                <p className="text-xs text-gray-600 mt-1">8–72 characters, with at least one letter and one number.</p>
              </div>
              <div>
                <label className="font-semibold mb-1 block">Confirm new password *</label>
                <input type="password" value={confirmPassword} autoComplete="new-password"
                  onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} />
              </div>

              {error && <p className="text-red-600 text-sm">{error}</p>}
              {success && <p className="text-green-700 text-sm">{success}</p>}

              <button type="submit" disabled={loading}
                className="px-6 py-2 rounded-md bg-yellow-400 text-black font-semibold cursor-pointer disabled:opacity-60">
                {loading ? "Saving…" : "Change password"}
              </button>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}

export default ChangePassword;