import { useState } from "react";

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/;
const TYPOS = { "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gamil.com": "gmail.com", "gmail.co": "gmail.com", "gnail.com": "gmail.com" };
const hostEmail = () => (localStorage.getItem("userEmail") || "").toLowerCase();

const Avatar = ({ email }) => (
  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-500 text-sm font-semibold uppercase text-white">
    {email[0]}
  </span>
);

export default function GuestInput({ guests, onChange }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const host = hostEmail();
  const typed = text.trim().toLowerCase();
  const suggestion = EMAIL.test(typed) && typed !== host && !guests.includes(typed) ? typed : "";
  const fixed = TYPOS[typed.split("@")[1]];

  const add = (value) => {
    const parts = value.toLowerCase().split(/[\s,;]+/).filter(Boolean);
    if (!parts.length) return;
    const bad = parts.filter((p) => !EMAIL.test(p));
    onChange([...new Set([...guests, ...parts.filter((p) => EMAIL.test(p) && p !== host)])]);
    setText(bad.join(" "));
    setError(bad.length ? "Enter a valid email address." : parts.includes(host) ? "You are already added as organizer." : "");
  };

  return (
    <div>
      <input className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        placeholder="Add guests" value={text} autoComplete="off"
        onChange={(e) => { setText(e.target.value); setError(""); }}
        onBlur={() => add(text)}
        onKeyDown={(e) => {
          if (["Enter", ",", " "].includes(e.key)) { e.preventDefault(); add(text); }
        }} />

      {suggestion && (
        <div role="option" aria-selected="true"
          onMouseDown={(e) => { e.preventDefault(); add(suggestion); }}
          className="mt-1 flex cursor-pointer items-center gap-3 rounded-md border border-blue-600 bg-white px-3 py-2 shadow-md hover:bg-gray-100">
          <Avatar email={suggestion} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-gray-900">{suggestion}</span>
            <span className="block truncate text-xs text-gray-500">Click or press Enter to add</span>
          </span>
        </div>
      )}
      {suggestion && fixed && (
        <p className="mt-1 text-xs text-amber-700">Did you mean {typed.split("@")[0]}@{fixed}?</p>
      )}
      {error && <p className="mt-1 text-xs text-red-600" role="alert">{error}</p>}

      {guests.length > 0 && (
        <ul className="mt-2 space-y-2">
          {[...(host ? [host] : []), ...guests.filter((g) => g !== host)].map((g) => (
            <li key={g} className="flex items-center gap-3">
              <Avatar email={g} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-gray-800">{g}</span>
                {g === host && <span className="block text-xs text-gray-500">Organizer</span>}
              </span>
              {g !== host && (
                <span role="button" tabIndex={0} aria-label={`Remove ${g}`}
                  onClick={() => onChange(guests.filter((x) => x !== g))}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onChange(guests.filter((x) => x !== g)); } }}
                  className="cursor-pointer px-2 text-lg text-gray-400 hover:text-gray-700">×</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
