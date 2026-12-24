import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BellIcon, XMarkIcon } from "@heroicons/react/24/outline";
import axios from "axios";
import useTick from "./useTick";
import { activityTarget, openActivity } from "./activityLink";

const API = process.env.REACT_APP_API_URL || "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net";
const FETCH_SIZE = 30; // latest events looked at
const SHOW_MAX = 15;   // rows shown in the popup
const MAX_DISMISSED = 300;

// [label, dot colour] - same colours as the Activity page
const STYLE = {
  LOGIN: ["Signed in", "bg-green-500"],
  LOGIN_FAILED: ["Failed sign-in", "bg-red-500"],
  PASSWORD_CHANGED: ["Password changed", "bg-amber-500"],
  CREATED: ["Added", "bg-blue-500"],
  UPDATED: ["Edited", "bg-indigo-500"],
  DELETED: ["Deleted", "bg-red-500"],
  RESTORED: ["Restored", "bg-green-500"],
  STATUS_CHANGED: ["Stage changed", "bg-purple-500"],
  REVIEWED: ["Reviewed", "bg-yellow-500"],
  APPLIED: ["Applied", "bg-teal-500"],
  CLEARED: ["History cleared", "bg-gray-500"],
};
const FALLBACK = ["Activity", "bg-gray-400"];

const readNum = (key) => Number(localStorage.getItem(key)) || 0;
const readIds = (key) => {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

function timeAgo(ts) {
  const secs = Math.round((Date.now() - ts) / 1000);
  if (secs < 45) return "just now";
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

// Notification centre in the header (Admins only). It only HIDES rows for this
// admin ("Clear all" / the cross); every event stays saved in the Activity page.
export default function NotificationBell() {
  const navigate = useNavigate();
  const me = localStorage.getItem("employeeid") || "me";
  const kCleared = `notif_cleared_${me}`;
  const kDismissed = `notif_dismissed_${me}`;
  const kSeen = `notif_seen_${me}`;

  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [clearedAt, setClearedAt] = useState(() => readNum(kCleared));
  const [dismissed, setDismissed] = useState(() => readIds(kDismissed));
  const [seenAt, setSeenAt] = useState(() => readNum(kSeen));
  const [freshSince, setFreshSince] = useState(0);
  const boxRef = useRef(null);
  const tick = useTick(5000);

  // latest events: every 30 s, and again each time the popup opens or closes
  useEffect(() => {
    let cancelled = false;
    axios
      .get(`${API}/api/v1/activity`, { params: { page: 0, size: FETCH_SIZE } })
      .then((res) => { if (!cancelled) setItems(res.data?.items || []); })
      .catch(() => { /* a failed refresh must never bother the user */ });
    return () => { cancelled = true; };
  }, [tick, open]);

  // newest first; cleared and dismissed rows are left out
  const visible = useMemo(() => {
    const gone = new Set(dismissed);
    return items
      .filter((it) => it.category !== "AUTH") // hide Sign-ins & security from the bell
      .map((it) => ({ ...it, ts: new Date(it.createdAt).getTime() }))
      .filter((it) => it.ts > clearedAt && !gone.has(String(it.id)))
      .sort((a, b) => b.ts - a.ts);
  }, [items, clearedAt, dismissed]);

  const rows = visible.slice(0, SHOW_MAX);
  const unseen = visible.filter((r) => r.ts > seenAt).length;
  const newestTs = visible.length ? visible[0].ts : 0;

  // looking at the popup counts as seeing everything in it
  useEffect(() => {
    if (open && newestTs > seenAt) {
      setSeenAt(newestTs);
      localStorage.setItem(kSeen, String(newestTs));
    }
  }, [open, newestTs]); // eslint-disable-line react-hooks/exhaustive-deps

  // close on outside click or Esc
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open) setFreshSince(seenAt); // rows newer than this get the yellow "new" tint
    setOpen(!open);
  };

  const dismissOne = (id) => {
    const next = [...dismissed, String(id)].slice(-MAX_DISMISSED);
    setDismissed(next);
    localStorage.setItem(kDismissed, JSON.stringify(next));
  };

  // hides everything loaded so far; anything newer than the latest row still arrives
  const clearAll = () => {
    const newest = Math.max(clearedAt, ...items.map((it) => new Date(it.createdAt).getTime() || 0));
    setClearedAt(newest);
    localStorage.setItem(kCleared, String(newest));
    setDismissed([]);
    localStorage.setItem(kDismissed, "[]");
  };

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        onClick={toggle}
        className="relative p-2 rounded-full cursor-pointer hover:bg-white/50 transition mr-2"
        aria-label={unseen > 0 ? `Notifications, ${unseen} new` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Notifications"
      >
        <BellIcon className="h-6 w-6 text-gray-700" />
        {unseen > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-red-500 text-white text-[0.65rem] font-bold flex items-center justify-center leading-none">
            {unseen > 99 ? "99+" : unseen}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-full mt-3 w-[24rem] max-w-[calc(100vw-1.5rem)] rounded-xl bg-white text-left shadow-2xl border border-gray-200 overflow-hidden z-50"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <p className="text-sm font-bold text-gray-800">Notifications</p>
            <button
              type="button"
              onClick={clearAll}
              disabled={rows.length === 0}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer disabled:text-gray-300 disabled:cursor-default"
            >
              Clear all
            </button>
          </div>

          {rows.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-gray-700">You’re all caught up</p>
              <p className="text-xs text-gray-400 mt-1">Cleared notifications stay saved in Activity.</p>
            </div>
          ) : (
            <ul className="max-h-[24rem] overflow-y-auto divide-y divide-gray-100">
              {rows.map((r) => {
                const [label, dot] = STYLE[r.action] || FALLBACK;
                const name = r.actorName || r.actorEmail || "Unknown user";
                const clickable = !!activityTarget(r);
                return (
                  <li
                    key={r.id}
                    onClick={clickable ? () => { setOpen(false); openActivity(r, navigate); } : undefined}
                    className={`flex gap-3 px-4 py-3 ${r.ts > freshSince ? "bg-yellow-50" : ""} ${clickable ? "cursor-pointer hover:bg-gray-50" : ""}`}
                  >
                    <span className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${dot}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-gray-800">
                        <span className="font-semibold">{name}</span>
                        <span className="text-gray-500"> · {label}</span>
                      </p>
                      <p className="text-sm text-gray-600 mt-0.5 break-words line-clamp-2">{r.description || label}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{timeAgo(r.ts)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); dismissOne(r.id); }}
                      aria-label="Dismiss notification"
                      title="Dismiss"
                      className="self-start p-1 -mr-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <button
            type="button"
            onClick={() => { setOpen(false); navigate("/activity"); }}
            className="w-full px-4 py-2.5 text-sm font-semibold text-blue-600 hover:bg-blue-50 border-t border-gray-100 cursor-pointer"
          >
            View all activity
          </button>
        </div>
      )}
    </div>
  );
}