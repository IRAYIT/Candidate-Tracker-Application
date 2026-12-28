import { useEffect, useState } from "react";

const CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;
const SCOPE = "https://www.googleapis.com/auth/meetings.space.created";
const SCRIPT = "https://accounts.google.com/gsi/client";

// Google's access token (about 1 hour), kept for this browser tab and tied to the logged-in user
let cached = JSON.parse(sessionStorage.getItem("meetToken") || "null");
const me = () => localStorage.getItem("userEmail") || "";

export default function MeetButton({ onLink }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // load Google's sign-in script early so the consent popup is not blocked on click
  useEffect(() => {
    if (!CLIENT_ID || document.querySelector(`script[src="${SCRIPT}"]`)) return;
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    document.body.appendChild(s);
  }, []);

  const fail = (msg) => { setBusy(false); setError(msg); };
  
  const create = () => {
    setError("");
    if (!CLIENT_ID) return fail("Google Client ID is not configured yet.");
    if (!window.google?.accounts?.oauth2) return fail("Google is still loading. Please try again.");
    setBusy(true);
    if (cached && cached.user === me() && Date.now() < cached.expires) return makeLink(cached.token);

    window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      prompt: "", // ask only when Google really needs it
      login_hint: me() || undefined, // pre-select the organizer
      callback: (res) => {
        if (!res.access_token) return fail("Google permission was not given.");
        // expire a minute early so a token never runs out mid-request
        cached = { token: res.access_token, user: me(), expires: Date.now() + (Number(res.expires_in || 3600) - 60) * 1000 };
        sessionStorage.setItem("meetToken", JSON.stringify(cached));
        makeLink(res.access_token);
      },
      error_callback: () => fail("Google sign-in was closed or blocked."),
    }).requestAccessToken();
  };

  const makeLink = async (token) => {
    try {
      const res = await fetch("https://meet.googleapis.com/v2/spaces", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: "{}",
      });
      const data = await res.json();
      if (res.status === 401) {
        cached = null;
        sessionStorage.removeItem("meetToken");
        return fail("Google session expired. Click the button again.");
      }
      if (!res.ok || !data.meetingUri) return fail(data.error?.message || "Could not create the meeting.");
      onLink(data.meetingUri);
      setBusy(false);
    } catch {
      fail("Could not reach Google Meet.");
    }
  };

  return (
    <div>
      <button type="button" onClick={create} disabled={busy}
        className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-blue-700 hover:bg-gray-50 cursor-pointer disabled:opacity-60">
        {busy ? "Creating…" : "Add Google Meet"}
      </button>
      {error && <p className="text-sm text-red-600 mt-1" role="alert">{error}</p>}
    </div>
  );
}
