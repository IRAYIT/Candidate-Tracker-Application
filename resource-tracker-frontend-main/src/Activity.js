import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { activityTarget, openActivity } from "./activityLink";
import axios from "axios";
import { ClipLoader } from "react-spinners";
import Header from "./Header";
import Sidebar from "./Sidebar";
import Pagination from "./components/Pagination";
import useTick from "./useTick";
import { apiError } from "./setupAuth";

const API = process.env.REACT_APP_API_URL || "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net";
const PAGE_SIZE = 25;

// Plain-language names so nobody has to decode technical terms.
const CATEGORIES = [
  { value: "", label: "Everything" },
  { value: "AUTH", label: "Sign-ins & security" },
  { value: "USER", label: "Users" },
  { value: "OPENING", label: "Job openings" },
  { value: "CANDIDATE", label: "Candidates" },
  { value: "VENDOR", label: "Vendors" },
];

const ACTIONS = [
  { value: "", label: "Any action" },
  { value: "LOGIN", label: "Signed in" },
  { value: "LOGIN_FAILED", label: "Failed sign-in" },
  { value: "PASSWORD_CHANGED", label: "Password changed" },
  { value: "CREATED", label: "Added" },
  { value: "UPDATED", label: "Edited" },
  { value: "DELETED", label: "Deleted" },
  { value: "RESTORED", label: "Restored" },
  { value: "STATUS_CHANGED", label: "Stage changed" },
  { value: "REVIEWED", label: "Reviewed" },
  { value: "APPLIED", label: "Applied" },
  { value: "CLEARED", label: "History cleared" },
];

const ACTION_STYLE = {
  LOGIN: { label: "Signed in", dot: "bg-green-500", pill: "bg-green-100 text-green-700" },
  LOGIN_FAILED: { label: "Failed sign-in", dot: "bg-red-500", pill: "bg-red-100 text-red-700" },
  PASSWORD_CHANGED: { label: "Password changed", dot: "bg-amber-500", pill: "bg-amber-100 text-amber-700" },
  CREATED: { label: "Added", dot: "bg-blue-500", pill: "bg-blue-100 text-blue-700" },
  UPDATED: { label: "Edited", dot: "bg-indigo-500", pill: "bg-indigo-100 text-indigo-700" },
  DELETED: { label: "Deleted", dot: "bg-red-500", pill: "bg-red-100 text-red-700" },
  RESTORED: { label: "Restored", dot: "bg-green-500", pill: "bg-green-100 text-green-700" },
  STATUS_CHANGED: { label: "Stage changed", dot: "bg-purple-500", pill: "bg-purple-100 text-purple-700" },
  REVIEWED: { label: "Reviewed", dot: "bg-yellow-500", pill: "bg-yellow-100 text-yellow-700" },
  APPLIED: { label: "Applied", dot: "bg-teal-500", pill: "bg-teal-100 text-teal-700" },
  CLEARED: { label: "History cleared", dot: "bg-gray-500", pill: "bg-gray-200 text-gray-700" },
};
const FALLBACK_STYLE = { label: "Activity", dot: "bg-gray-400", pill: "bg-gray-100 text-gray-600" };

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.filter((c) => c.value).map((c) => [c.value, c.label]));

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

// "2026-11-05" (local) -> ISO instant for the start of that local day
const dayStartIso = (yyyyMmDd) => new Date(`${yyyyMmDd}T00:00:00`).toISOString();
// end of a local day = start of the next one (the API treats "to" as exclusive)
const dayEndIso = (yyyyMmDd) => {
  const d = new Date(`${yyyyMmDd}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return d.toISOString();
};

function timeAgo(date) {
  const secs = Math.round((Date.now() - date.getTime()) / 1000);
  if (secs < 45) return "just now";
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function dayHeading(date) {
  const today = startOfToday();
  const day = new Date(date); day.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today - day) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

const dayKey = (date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

function DetailRow({ label, children }) {
  if (!children) return null;
  return (
    <div className="grid grid-cols-3 gap-3 py-2.5 border-b border-gray-100 last:border-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className="col-span-2 text-sm text-gray-800 break-words">{children}</dd>
    </div>
  );
}

function DetailModal({ row, onClose, onShowPerson }) {
  const navigate = useNavigate();
  const target = activityTarget(row);
  const st = ACTION_STYLE[row.action] || FALLBACK_STYLE;
  const who = row.actorName || row.actorEmail || "Unknown user";

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Activity details"
      onClick={onClose}
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 px-6 pt-5">
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${st.pill}`}>{st.label}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-gray-400 hover:text-gray-700 text-xl leading-none cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="px-6 pb-2">
          <p className="mt-3 text-base font-semibold text-gray-800 break-words">{row.description || st.label}</p>
          <dl className="mt-4">
            <DetailRow label="Done by">{who}{row.actorRole ? ` (${row.actorRole})` : ""}</DetailRow>
            <DetailRow label="Email">{row.actorEmail}</DetailRow>
            <DetailRow label="Updated in">{CATEGORY_LABEL[row.category] || row.category}</DetailRow>
            <DetailRow label="When">
              {row.when.toLocaleString(undefined, { dateStyle: "full", timeStyle: "medium" })} ({timeAgo(row.when)})
            </DetailRow>
          </dl>
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 bg-gray-50 rounded-b-xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md text-sm bg-gray-100 text-gray-700 hover:bg-gray-200 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => onShowPerson(row)}
            className="px-4 py-2 rounded-md text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
          >
            See all activity by this person
          </button>
          {target && (
            <button
              type="button"
              onClick={() => openActivity(row, navigate)}
              className="px-4 py-2 rounded-md text-sm font-medium bg-blue-600 text-white hover:bg-green-700 cursor-pointer"
            >
              {target.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Activity() {
  const isAdmin = localStorage.getItem("permissionid") === "1";

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [pageIndex, setPageIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastSeenAt, setLastSeenAt] = useState(null);
  const [showClear, setShowClear] = useState(false);
  const [clearDays, setClearDays] = useState("30");
  const [clearing, setClearing] = useState(false);
  const [clearMsg, setClearMsg] = useState("");
  const [selected, setSelected] = useState(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("");
  const [action, setAction] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const tick = useTick(5000);
  const requestId = useRef(0);
  const lastSeenLoaded = useRef(false);

  // wait for the admin to stop typing before asking the server
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  // any filter change goes back to page 1
  useEffect(() => { setPageIndex(0); }, [debouncedSearch, category, action, fromDate, toDate]);

  const load = useCallback(async (silent) => {
    const myRequest = ++requestId.current;
    if (!silent) setLoading(true);
    try {
      const params = { page: pageIndex, size: PAGE_SIZE };
      if (debouncedSearch) params.q = debouncedSearch;
      if (category) params.category = category;
      if (action) params.action = action;
      if (fromDate) params.from = dayStartIso(fromDate);
      if (toDate) params.to = dayEndIso(toDate);

      const list = await axios.get(`${API}/api/v1/activity`, { params });
      if (myRequest !== requestId.current) return; // a newer request already answered

      setItems(list.data.items || []);
      setTotal(list.data.totalElements || 0);
      setError("");
    } catch (err) {
      if (myRequest !== requestId.current) return;
      if (!silent) setError(apiError(err, "Could not load activity. Please try again."));
    } finally {
      if (myRequest === requestId.current) setLoading(false);
    }
  }, [pageIndex, debouncedSearch, category, action, fromDate, toDate]);

  useEffect(() => { if (isAdmin) load(false); }, [load, isAdmin]);

  // quiet auto-refresh, only while looking at the newest page
  useEffect(() => {
    if (isAdmin && tick > 0 && pageIndex === 0) load(true);
  }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // remember what was "new" when the page opened, then mark everything as read (clears the bell)
  useEffect(() => {
    if (!isAdmin || lastSeenLoaded.current) return;
    lastSeenLoaded.current = true;
    axios.get(`${API}/api/v1/activity/unread-count`)
      .then((res) => setLastSeenAt(res.data?.lastSeenAt ? new Date(res.data.lastSeenAt) : null))
      .catch(() => {})
      .finally(() => { axios.post(`${API}/api/v1/activity/mark-read`).catch(() => {}); });
  }, [isAdmin]);

  // keep the bell clear while the admin is looking at this page
  useEffect(() => {
    if (isAdmin && tick > 0) axios.post(`${API}/api/v1/activity/mark-read`).catch(() => {});
  }, [tick, isAdmin]);

  const groups = useMemo(() => {
    const out = [];
    items.forEach((it) => {
      const when = new Date(it.createdAt);
      const key = dayKey(when);
      let group = out[out.length - 1];
      if (!group || group.key !== key) {
        group = { key, heading: dayHeading(when), rows: [] };
        out.push(group);
      }
      group.rows.push({ ...it, when });
    });
    return out;
  }, [items]);

  const hasFilters = !!(search || category || action || fromDate || toDate);
  const clearFilters = () => {
    setSearch(""); setDebouncedSearch(""); setCategory(""); setAction(""); setFromDate(""); setToDate("");
  };
    // filters the feed down to everything this person did
    const showPerson = (row) => {
      const who = row.actorEmail || row.actorName || "";
      setCategory(""); setAction(""); setFromDate(""); setToDate("");
      setSearch(who); setDebouncedSearch(who);
      setSelected(null);
    };
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const clearHistory = async () => {
    setClearing(true);
    try {
      const res = await axios.delete(`${API}/api/v1/activity`, { params: { olderThanDays: clearDays } });
      setShowClear(false);
      setClearMsg(`Removed ${res.data?.deleted ?? 0} entries.`);
      setTimeout(() => setClearMsg(""), 5000);
      setPageIndex(0);
      load(false);
    } catch (err) {
      setShowClear(false);
      setError(apiError(err, "Could not clear history. Please try again."));
    } finally {
      setClearing(false);
    }
  };

  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  const fieldCls = "border border-gray-300 rounded-md px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-300";

  return (
    <div className="rt-shell rt-ui">
      <aside className="rt-aside"><Sidebar /></aside>

      <div className="flex-1 flex flex-col">
        <header className="rt-header"><Header /></header>

        <main className="rt-main">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Activity</h1>
              <p className="text-sm text-gray-500 mt-1">
                See what everyone is doing in the portal.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {clearMsg && <span className="text-sm text-green-600">{clearMsg}</span>}
              <button
                type="button"
                onClick={() => setShowClear(true)}
                className="px-4 py-2 rounded-md text-sm font-medium text-red-600 border border-red-300 hover:bg-red-50 cursor-pointer"
              >
                Clear history
              </button>
            </div>
          </div>

          {/* filters */}
          <div className="rounded-xl bg-white border border-gray-200 shadow-sm p-4 mb-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex-grow min-w-[14rem]">
                <label className="block text-xs font-semibold text-gray-500 mb-1">Search</label>
                <input
                  className={`${fieldCls} w-full`}
                  placeholder="Person, email, candidate, opening…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Updated in</label>
                <select className={fieldCls} value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">What happened</label>
                <select className={fieldCls} value={action} onChange={(e) => setAction(e.target.value)}>
                  {ACTIONS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">From</label>
                <input type="date" className={fieldCls} value={fromDate} max={toDate || undefined}
                  onChange={(e) => setFromDate(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">To</label>
                <input type="date" className={fieldCls} value={toDate} min={fromDate || undefined}
                  onChange={(e) => setToDate(e.target.value)} />
              </div>
              {hasFilters && (
                <button type="button" onClick={clearFilters}
                  className="px-3 py-2 rounded-md text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 cursor-pointer">
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {/* feed */}
          {loading ? (
            <div className="flex justify-center items-center h-[300px]">
              <ClipLoader size={50} color="#FACC15" />
            </div>
          ) : error ? (
            <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-5 py-4 text-sm">
              {error}{" "}
              <button className="underline cursor-pointer" onClick={() => load(false)}>Try again</button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl bg-white border border-gray-200 text-center text-gray-400 text-sm px-6 py-14">
              {hasFilters ? "Nothing matches these filters." : "No activity yet. Actions will appear here as people use the portal."}
            </div>
          ) : (
            <div className="rounded-xl bg-white border border-gray-200 shadow-sm overflow-hidden">
              {groups.map((g) => (
                <section key={g.key}>
                  <h2 className="px-5 py-2 text-xs font-bold uppercase tracking-wide text-gray-500 bg-gray-50 border-y border-gray-100 first:border-t-0">
                    {g.heading}
                  </h2>
                  <ul className="divide-y divide-gray-100">
                    {g.rows.map((r) => {
                      const st = ACTION_STYLE[r.action] || FALLBACK_STYLE;
                      const isNew = lastSeenAt && r.when > lastSeenAt;
                      const who = r.actorName || r.actorEmail || "Unknown user";
                      return (
                        <li
                        key={r.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelected(r)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(r); } }}
                        className={`px-5 py-3 flex gap-3 cursor-pointer hover:bg-gray-50 focus:outline-none focus:bg-gray-50 ${isNew ? "bg-yellow-50" : ""}`}
                      >
                          <span className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${st.dot}`} aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="font-semibold text-gray-800 text-sm">{who}</span>
                              {r.actorRole && (
                                <span className="text-[0.65rem] font-semibold uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">
                                  {r.actorRole}
                                </span>
                              )}
                              <span className={`text-[0.65rem] font-semibold px-2 py-0.5 rounded-full ${st.pill}`}>{st.label}</span>
                              {isNew && <span className="text-[0.65rem] font-bold text-yellow-700">NEW</span>}
                            </div>
                            <p className="text-sm text-gray-700 mt-0.5 break-words">{r.description || st.label}</p>
                            <p className="text-xs text-gray-400 mt-0.5">
                              {CATEGORY_LABEL[r.category] || r.category}
                              {r.actorEmail && r.actorName ? ` · ${r.actorEmail}` : ""}
                            </p>
                          </div>
                          <time
                            className="text-xs text-gray-500 whitespace-nowrap shrink-0 text-right"
                            dateTime={r.createdAt}
                            title={r.when.toLocaleString()}
                          >
                            {timeAgo(r.when)}
                            <span className="block text-gray-400">
                              {r.when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </time>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
              <Pagination
                pageIndex={pageIndex}
                pageCount={pageCount}
                pageSize={PAGE_SIZE}
                totalItems={total}
                onPageChange={setPageIndex}
                itemLabel="event"
              />
            </div>
          )}
        </main>
      </div>

      {selected && (
        <DetailModal row={selected} onClose={() => setSelected(null)} onShowPerson={showPerson} />
      )}

      {showClear && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-bold text-gray-800">Clear history</h3>
            <p className="text-sm text-gray-600 mt-2">
              Choose what to delete. This cannot be undone. A note that you cleared the history will be kept.
            </p>
            <select className={`${fieldCls} w-full mt-4`} value={clearDays} onChange={(e) => setClearDays(e.target.value)}>
              <option value="30">Older than 30 days</option>
              <option value="90">Older than 90 days</option>
              <option value="0">Everything</option>
            </select>
            <div className="flex justify-end gap-2 mt-6">
              <button type="button" disabled={clearing} onClick={() => setShowClear(false)}
                className="px-4 py-2 rounded-md text-sm bg-gray-100 text-gray-700 hover:bg-gray-200 cursor-pointer">
                Cancel
              </button>
              <button type="button" disabled={clearing} onClick={clearHistory}
                className="px-4 py-2 rounded-md text-sm font-medium bg-red-600 text-white hover:bg-red-700 cursor-pointer disabled:opacity-60">
                {clearing ? "Clearing…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}