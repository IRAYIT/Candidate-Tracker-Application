import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Header from "./Header";
import Sidebar from "./Sidebar";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";

// GET /api/v1/dashboard/user/{id}?from=YYYY-MM-DD&to=YYYY-MM-DD
// (no from/to = all time). One call returns the whole user report.
const API = "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net";

const MODES = [
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
  { key: "custom", label: "Custom dates" },
  { key: "overall", label: "Overall" },
];

const STAGES = [
  { key: "APPLIED", label: "Applied", color: "#93c5fd" },
  { key: "SHORTLISTED", label: "Shortlisted", color: "#3b82f6" },
  { key: "INTERVIEW", label: "Interview", color: "#facc15" },
  { key: "SELECTED", label: "Selected", color: "#22c55e" },
  { key: "REJECTED", label: "Rejected", color: "#cbd5e1" },
];

// ---- date helpers (local dates only, so nothing shifts with the time zone) ----
const pad = (n) => String(n).padStart(2, "0");
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

// Weeks run Monday to Sunday.
const rangeFor = (mode, anchor, customFrom, customTo) => {
  if (mode === "overall") return { from: null, to: null };
  if (mode === "custom") return { from: customFrom || null, to: customTo || null };
  const a = parseISO(anchor);
  if (mode === "weekly") {
    const dow = (a.getDay() + 6) % 7;
    const start = new Date(a.getFullYear(), a.getMonth(), a.getDate() - dow);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return { from: toISO(start), to: toISO(end) };
  }
  if (mode === "monthly") {
    return {
      from: toISO(new Date(a.getFullYear(), a.getMonth(), 1)),
      to: toISO(new Date(a.getFullYear(), a.getMonth() + 1, 0)),
    };
  }
  return {
    from: toISO(new Date(a.getFullYear(), 0, 1)),
    to: toISO(new Date(a.getFullYear(), 11, 31)),
  };
};

const shiftAnchor = (mode, anchor, dir) => {
  const a = parseISO(anchor);
  if (mode === "weekly") return toISO(new Date(a.getFullYear(), a.getMonth(), a.getDate() + 7 * dir));
  if (mode === "monthly") return toISO(new Date(a.getFullYear(), a.getMonth() + dir, 1));
  return toISO(new Date(a.getFullYear() + dir, 0, 1));
};

const fmt = (iso, opts) => parseISO(iso).toLocaleDateString(undefined, opts);

const labelFor = (mode, from, to) => {
  if (mode === "overall") return "All time";
  if (!from || !to) return "Pick both dates";
  if (mode === "monthly") return fmt(from, { month: "long", year: "numeric" });
  if (mode === "yearly") return fmt(from, { year: "numeric" });
  const short = { day: "numeric", month: "short" };
  return `${fmt(from, short)} – ${fmt(to, { ...short, year: "numeric" })}`;
};

const initialsOf = (first, last) =>
  `${(first || "")[0] || ""}${(last || "")[0] || ""}`.toUpperCase() || "?";
const dateOnly = (v) => (v ? String(v).split("T")[0] : "");
const plural = (n, one, many) => (n === 1 ? one : many);
const isActive = (s) => !s || String(s).toUpperCase() === "ACTIVE";

function UserOverview() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState(() => localStorage.getItem("overview_user_id"));

  // ---- report period ----
  const [mode, setMode] = useState("monthly");
  const [anchor, setAnchor] = useState(() => toISO(new Date()));
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const { from, to } = useMemo(
    () => rangeFor(mode, anchor, customFrom, customTo),
    [mode, anchor, customFrom, customTo]
  );
  const customInvalid = mode === "custom" && (!from || !to || to < from);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const reqId = useRef(0);

  const load = useCallback(async () => {
    if (!userId) {
      setError("No user selected.");
      setLoading(false);
      return;
    }
    if (customInvalid) return;
    const myReq = ++reqId.current;
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${API}/api/v1/dashboard/user/${userId}`, {
        params: { from: from || undefined, to: to || undefined },
      });
      if (myReq === reqId.current) setData(res.data);
    } catch (e) {
      if (myReq !== reqId.current) return;
      setData(null);
      setError(
        e?.response?.status === 403
          ? "You don’t have access to this user."
          : "Couldn’t load this report. Please try again."
      );
    } finally {
      if (myReq === reqId.current) setLoading(false);
    }
  }, [userId, from, to, customInvalid]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const d = data || {};
    const reports = d.directReports || [];
    const byStage = {};
    STAGES.forEach((s) => (byStage[s.key] = Number(d.applicationStages?.[s.key] || 0)));
    return {
      reports,
      activeReports: reports.filter((r) => isActive(r.status)).length,
      newMembers: Number(d.newTeamMembers || 0),
      openings: d.openings || [],
      received: Number(d.applicationsReceived || 0),
      selected: Number(d.selectedCount || 0),
      byStage,
      skills: d.skill ? d.skill.split(",").map((s) => s.trim()).filter(Boolean) : [],
    };
  }, [data]);

  const periodLabel = labelFor(mode, from, to);
  const inPeriod = mode === "overall" ? "" : " in this period";

  // ---- actions ----
  const openUser = (id) => {
    localStorage.setItem("overview_user_id", id);
    setUserId(String(id)); // same period stays selected
    window.scrollTo({ top: 0 });
  };
  const openOpeningDashboard = (id) => {
    localStorage.setItem("dashboard_opening_id", id);
    navigate("/opening-dashboard");
  };
  const goBack = () =>
    window.history.state?.idx > 0 ? navigate(-1) : navigate("/manageresources");

  const linkProps = (fn) => ({
    role: "button",
    tabIndex: 0,
    onClick: fn,
    onKeyDown: (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fn();
      }
    },
  });

  const tiles = data
    ? [
        { label: "Openings created", value: stats.openings.length, note: "job openings" },
        { label: "Applications received", value: stats.received, note: "on their openings" },
        { label: "Candidates selected", value: stats.selected, note: "from those applications" },
        { label: "New team members", value: stats.newMembers, note: `${stats.reports.length} in team now` },
      ]
    : [];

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
          <div className="uo-wrap">
            {/* Title + actions */}
            <div className="uo-head">
              <div className="uo-who">
                <span className="uo-avatar">{data ? initialsOf(data.firstName, data.lastName) : "…"}</span>
                <div>
                  <h1 className="uo-title">
                    {data ? `${data.firstName || ""} ${data.lastName || ""}`.trim() : loading ? "Loading…" : "User"}
                    {data?.role && <span className="uo-chip uo-chip--role">{data.role}</span>}
                    {data?.status && (
                      <span className={`uo-chip ${isActive(data.status) ? "uo-chip--ok" : "uo-chip--bad"}`}>
                        {data.status}
                      </span>
                    )}
                  </h1>
                  {data && <p className="uo-sub">{[data.email, data.phone].filter(Boolean).join(" · ")}</p>}
                </div>
              </div>
              <div className="uo-actions">
                <button type="button" className="uo-btn uo-btn-ghost" onClick={goBack}>Back</button>
                </div>
            </div>

            {/* Report period */}
            <section className="uo-card uo-controls" aria-label="Report period">
              <div className="uo-modes" role="tablist">
                {MODES.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    role="tab"
                    aria-selected={mode === m.key}
                    className={`uo-mode${mode === m.key ? " is-on" : ""}`}
                    onClick={() => setMode(m.key)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="uo-period">
                {(mode === "weekly" || mode === "monthly" || mode === "yearly") && (
                  <>
                    <button type="button" className="uo-step" aria-label="Previous period"
                      onClick={() => setAnchor(shiftAnchor(mode, anchor, -1))}>‹</button>
                    <label className="uo-field">
                      <span>Pick a date</span>
                      <input type="date" className="rt-bare" value={anchor}
                        onChange={(e) => e.target.value && setAnchor(e.target.value)} />
                    </label>
                    <button type="button" className="uo-step" aria-label="Next period"
                      onClick={() => setAnchor(shiftAnchor(mode, anchor, 1))}>›</button>
                  </>
                )}
                {mode === "custom" && (
                  <>
                    <label className="uo-field">
                      <span>From</span>
                      <input type="date" className="rt-bare" value={customFrom} max={customTo || undefined}
                        onChange={(e) => setCustomFrom(e.target.value)} />
                    </label>
                    <label className="uo-field">
                      <span>To</span>
                      <input type="date" className="rt-bare" value={customTo} min={customFrom || undefined}
                        onChange={(e) => setCustomTo(e.target.value)} />
                    </label>
                  </>
                )}
                <p className="uo-range">
                  Showing: <strong>{periodLabel}</strong>
                  {mode === "weekly" && from && to ? " (Mon–Sun)" : ""}
                </p>
              </div>
              {customInvalid && (
                <p className="uo-hint">
                  {from && to && to < from ? "The end date can’t be before the start date." : "Choose a start and an end date to see the report."}
                </p>
              )}
            </section>

            {error && !loading && (
              <div className="uo-alert" role="alert">
                <ExclamationTriangleIcon className="w-5 h-5" />
                <span>{error}</span>
                <button type="button" onClick={load}>Try again</button>
              </div>
            )}

            {/* Headline numbers */}
            {(loading && !data) && (
              <div className="uo-tiles">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="uo-tile"><span className="uo-skel" aria-hidden="true" /></div>
                ))}
              </div>
            )}

            {data && (
              <div className={loading ? "uo-dim" : ""}>
                <div className="uo-tiles">
                  {tiles.map((t, i) => (
                    <div key={t.label} className="uo-tile" style={{ "--d": `${i * 0.05}s` }}>
                      <p className="uo-tile-label">{t.label}</p>
                      <p className="uo-tile-value">{t.value}</p>
                      <p className="uo-tile-note">{t.note}</p>
                    </div>
                  ))}
                </div>

                {/* Profile */}
                <section className="uo-card">
                  <div className="uo-card-head"><h2>Profile</h2></div>
                  <dl className="uo-facts">
                    <div><dt>Technology</dt><dd>{data.technology || "—"}</dd></div>
                    <div><dt>Experience</dt><dd>{data.experience != null ? `${data.experience} yrs` : "—"}</dd></div>
                    <div><dt>Employment type</dt><dd>{data.employmentType || "—"}</dd></div>
                    <div><dt>Employment role</dt><dd>{data.role || "—"}</dd></div>
                    <div><dt>Start date</dt><dd>{dateOnly(data.startDate) || "—"}</dd></div>
                    </dl>
                  {stats.skills.length > 0 && (
                    <div className="uo-skills">
                      {stats.skills.map((s) => <span key={s} className="uo-skill">{s}</span>)}
                    </div>
                  )}
                </section>

                {/* Applications on this user's openings */}
                <section className="uo-card">
                  <div className="uo-card-head">
                    <h2>Applications received</h2>
                    <span className="uo-card-sub">{periodLabel}</span>
                  </div>
                  {stats.received === 0 ? (
                    <p className="uo-empty">No applications arrived on this user’s openings{inPeriod}.</p>
                  ) : (
                    <>
                      <div className="uo-bar" role="img"
                        aria-label={`Applications by stage: ${STAGES.map((s) => `${s.label} ${stats.byStage[s.key]}`).join(", ")}`}>
                        {STAGES.map((s) =>
                          stats.byStage[s.key] > 0 ? (
                            <span key={s.key} className="uo-seg"
                              style={{ flexGrow: stats.byStage[s.key], background: s.color }}
                              title={`${s.label}: ${stats.byStage[s.key]}`} />
                          ) : null
                        )}
                      </div>
                      <div className="uo-legend">
                        {STAGES.map((s) => (
                          <div key={s.key} className="uo-leg">
                            <span className="uo-dot" style={{ background: s.color }} />
                            <div>
                              <p className="uo-leg-num">{stats.byStage[s.key]}</p>
                              <p className="uo-leg-label">{s.label}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>

                <div className="uo-grid">
                  {/* Openings created */}
                  <section className="uo-card">
                    <div className="uo-card-head">
                      <h2>Openings created</h2>
                      <span className="uo-card-sub">{stats.openings.length} {plural(stats.openings.length, "opening", "openings")}</span>
                    </div>
                    {stats.openings.length === 0 ? (
                      <p className="uo-empty">No openings created{inPeriod}.</p>
                    ) : (
                      <ul className="uo-list">
                        {stats.openings.map((o) => (
                          <li key={o.id} className="uo-person uo-click" {...linkProps(() => openOpeningDashboard(o.id))}>
                            <div className="uo-body">
                              <p className="uo-row-title">{o.name}</p>
                              <p className="uo-row-meta">
                                {[dateOnly(o.createdAt), o.location, o.numberOfPositions ? `${o.numberOfPositions} ${plural(o.numberOfPositions, "position", "positions")}` : ""].filter(Boolean).join(" · ")}
                              </p>
                            </div>
                            <span className="uo-count">{o.candidateCount}<small> applied</small></span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                  </div>
              </div>
            )}
          </div>
        </main>
      </div>

      <style>{`
        .uo-wrap { max-width: 72rem; margin: 0 auto; }
        .uo-head { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 1rem; margin-bottom: 1.25rem; }
        .uo-who { display: flex; align-items: center; gap: 1rem; }
        .uo-title { display: flex; align-items: center; flex-wrap: wrap; gap: 0.6rem; font-size: 1.65rem; font-weight: 700; line-height: 1.2; color: #1e293b; }
        .uo-sub { margin-top: 0.25rem; font-size: 0.9rem; color: #64748b; }
        .uo-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; }
        .uo-btn { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.55rem 1rem; border: 0; border-radius: 0.65rem; font-size: 0.85rem; font-weight: 600; cursor: pointer; transition: transform 0.25s ease, box-shadow 0.25s ease, background-color 0.2s ease; }
        .uo-btn:focus-visible, .uo-link:focus-visible, .uo-click:focus-visible, .uo-mode:focus-visible, .uo-step:focus-visible, .uo-alert button:focus-visible { outline: 3px solid rgba(37,99,235,0.45); outline-offset: 2px; }
        .uo-btn-primary { color: #fff; background-image: linear-gradient(115deg, #2563eb, #3b82f6 45%, #facc15 135%); box-shadow: 0 8px 18px -8px rgba(37,99,235,0.55); }
        .uo-btn-primary:hover { transform: translateY(-2px); }
        .uo-btn-ghost { color: #1e3a8a; background: #fff; box-shadow: inset 0 0 0 1.5px #c9d7f2; }
        .uo-btn-ghost:hover { background: #eef3fd; transform: translateY(-2px); }

        .uo-controls { display: grid; gap: 0.9rem; }
        .uo-modes { display: flex; flex-wrap: wrap; gap: 0.4rem; }
        .uo-mode { padding: 0.45rem 0.95rem; border-radius: 9999px; font-size: 0.82rem; font-weight: 600; cursor: pointer; color: #1e3a8a; background: #fff; border: 1.5px solid #c9d7f2; transition: background-color 0.2s ease, color 0.2s ease; }
        .uo-mode:hover { background: #eef3fd; }
        .uo-mode.is-on { color: #fff; border-color: transparent; background-image: linear-gradient(115deg, #2563eb, #3b82f6 60%, #facc15 160%); }
        .uo-period { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.75rem; }
        .uo-field { display: grid; gap: 0.2rem; font-size: 0.75rem; color: #64748b; }
        .uo-field input { padding: 0.4rem 0.6rem; font-size: 0.88rem; color: #1f2937; background: #fff; border: 1.5px solid #c9d7f2; border-radius: 0.5rem; outline: none; transition: border-color 0.2s ease, box-shadow 0.2s ease; }
        .uo-field input:hover { border-color: #3b82f6; }
        .uo-field input:focus { border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2); }
        .uo-step { width: 2.2rem; height: 2.2rem; font-size: 1.25rem; line-height: 1; cursor: pointer; color: #1e3a8a; background: #fff; border: 1.5px solid #c9d7f2; border-radius: 0.6rem; }
        .uo-step:hover { background: #eef3fd; }
        .uo-range { margin-left: auto; font-size: 0.88rem; color: #475569; }
        .uo-range strong { color: #1e3a8a; }
        .uo-hint { font-size: 0.8rem; color: #b45309; }
        .uo-dim { opacity: 0.55; transition: opacity 0.2s ease; pointer-events: none; }

        .uo-alert { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; margin-bottom: 1rem; padding: 0.7rem 1rem; border-radius: 0.8rem; font-size: 0.85rem; color: #92400e; background: #fffbeb; border: 1px solid #fde68a; }
        .uo-alert button { margin-left: auto; padding: 0.25rem 0.75rem; border-radius: 0.5rem; cursor: pointer; font-size: 0.8rem; font-weight: 600; color: #92400e; background: #fff; border: 1.5px solid #f6d37a; }

        .uo-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(11.5rem, 1fr)); gap: 1rem; margin-bottom: 1.25rem; }
        .uo-tile { padding: 1.05rem 1.2rem; background: rgba(255,255,255,0.93); border: 1px solid rgba(37,99,235,0.1); border-radius: 1rem; box-shadow: 0 18px 40px -28px rgba(30,58,138,0.5); animation: uoIn 0.45s cubic-bezier(0.16,1,0.3,1) backwards; animation-delay: var(--d, 0s); }
        .uo-tile-label { font-size: 0.8rem; color: #64748b; }
        .uo-tile-value { font-size: 1.75rem; font-weight: 700; line-height: 1.2; color: #0f172a; }
        .uo-tile-note { margin-top: 0.1rem; font-size: 0.75rem; color: #64748b; }

        .uo-card { margin-bottom: 1rem; padding: 1.2rem 1.4rem 1.3rem; background: rgba(255,255,255,0.93); border: 1px solid rgba(37,99,235,0.1); border-radius: 1.1rem; box-shadow: 0 24px 50px -34px rgba(30,58,138,0.55); }
        .uo-card-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
        .uo-card-head h2 { font-size: 1rem; font-weight: 700; color: #1e3a8a; }
        .uo-card-sub { font-size: 0.8rem; color: #64748b; }
        .uo-link { cursor: pointer; font-size: 0.92rem; font-weight: 600; color: #2563eb; background: none; border: 0; padding: 0; }
        .uo-link:hover { color: #1e3a8a; text-decoration: underline; }

        .uo-facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.9rem 1.25rem; margin: 0; }
        .uo-facts dt { font-size: 0.75rem; color: #64748b; }
        .uo-facts dd { margin: 0.1rem 0 0; font-size: 0.92rem; font-weight: 600; color: #1f2937; }
        .uo-skills { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 1rem; }
        .uo-skill { padding: 0.15rem 0.7rem; font-size: 0.75rem; font-weight: 600; color: #374151; background: #fff; border: 1px solid #d1d5db; border-radius: 9999px; }

        .uo-bar { display: flex; gap: 3px; height: 1.1rem; overflow: hidden; border-radius: 9999px; background: #eef2fb; }
        .uo-seg { flex-basis: 0; min-width: 4px; height: 100%; }
        .uo-legend { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: 0.9rem 1.25rem; margin-top: 1rem; }
        .uo-leg { display: flex; align-items: flex-start; gap: 0.6rem; }
        .uo-dot { flex: none; width: 0.7rem; height: 0.7rem; margin-top: 0.4rem; border-radius: 9999px; }
        .uo-leg-num { font-size: 1.2rem; font-weight: 700; line-height: 1.2; color: #0f172a; }
        .uo-leg-label { font-size: 0.78rem; color: #64748b; }

        .uo-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; align-items: start; }
        @media (max-width: 1000px) { .uo-grid { grid-template-columns: minmax(0, 1fr); } .uo-range { margin-left: 0; } }

        .uo-list { list-style: none; margin: 0; padding: 0; }
        .uo-person { display: flex; align-items: center; gap: 0.75rem; padding: 0.65rem 0.4rem; border-top: 1px solid #edf1fb; }
        .uo-person:first-child { border-top: 0; }
        .uo-click { cursor: pointer; transition: background 0.2s ease; }
        .uo-click:hover { background: #f1f5fd; border-radius: 0.6rem; }
        .uo-body { flex: 1 1 auto; min-width: 0; }
        .uo-row-title { font-size: 0.9rem; font-weight: 600; color: #1f2937; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .uo-row-meta { font-size: 0.75rem; color: #64748b; }
        .uo-count { flex: none; font-size: 1rem; font-weight: 700; color: #1e3a8a; text-align: right; }
        .uo-count small { font-size: 0.72rem; font-weight: 500; color: #64748b; }

        .uo-avatar { display: flex; align-items: center; justify-content: center; flex: none; width: 3.4rem; height: 3.4rem; border-radius: 9999px; font-size: 1.1rem; font-weight: 700; color: #1e3a8a; background: radial-gradient(circle at 30% 30%, #ffffff, #fef9c3 60%, #facc15); box-shadow: 0 0 0 2px rgba(37,99,235,0.12); }
        .uo-avatar--sm { width: 2.25rem; height: 2.25rem; font-size: 0.75rem; }

        .uo-chip { flex: none; padding: 0.15rem 0.6rem; border-radius: 9999px; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #475569; background: #f1f5f9; }
        .uo-chip--role { color: #1d4ed8; background: #dbeafe; }
        .uo-chip--ok { color: #15803d; background: #dcfce7; }
        .uo-chip--bad { color: #b91c1c; background: #fee2e2; }

        .uo-empty { padding: 0.5rem 0; font-size: 0.85rem; color: #64748b; }
        .uo-skel { display: block; width: 100%; height: 4rem; border-radius: 0.5rem; background: linear-gradient(90deg, #eef2fb 25%, #f8faff 50%, #eef2fb 75%); background-size: 200% 100%; animation: uoShimmer 1.3s linear infinite; }
        @keyframes uoIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes uoShimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        @media (prefers-reduced-motion: reduce) { .uo-tile, .uo-skel { animation: none !important; } .uo-btn, .uo-mode { transition-duration: 0.01ms !important; } }

        @media print {
          .rt-aside, .rt-header, .uo-actions, .uo-modes, .uo-step, .uo-field { display: none !important; }
          .uo-card, .uo-tile { box-shadow: none !important; break-inside: avoid; }
          .uo-dim { opacity: 1; }
        }
      `}</style>
    </div>
  );
}

export default UserOverview;