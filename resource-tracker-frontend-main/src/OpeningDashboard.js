import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Header from "./Header";
import Sidebar from "./Sidebar";
import useQuietState from "./useQuietState";  
import { ArrowRightIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";

// One call (GET /api/v1/dashboard/opening/{id}) returns the whole summary
// for a single job opening. Staff only.
const API = "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net";

const STAGES = [
  { key: "APPLIED", label: "Applied", color: "#93c5fd" },
  { key: "SHORTLISTED", label: "Shortlisted", color: "#3b82f6" },
  { key: "INTERVIEW", label: "Interview", color: "#facc15" },
  { key: "SELECTED", label: "Selected", color: "#22c55e" },
  { key: "REJECTED", label: "Rejected", color: "#cbd5e1" },
];

const initialsOf = (first, last) =>
  `${(first || "")[0] || ""}${(last || "")[0] || ""}`.toUpperCase() || "?";

const dateOnly = (v) => (v ? String(v).split("T")[0] : "");

function Stars({ value }) {
  if (!value) return <span className="od-muted">Not rated</span>;
  return (
    <span className="od-stars" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= value ? "on" : ""}>★</span>
      ))}
    </span>
  );
}

function OpeningDashboard() {
  const navigate = useNavigate();
  const openingId = localStorage.getItem("dashboard_opening_id");

  const [data, setData] = useQuietState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!openingId) {
      setFailed(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setFailed(false);
    try {
      const res = await axios.get(`${API}/api/v1/dashboard/opening/${openingId}`);
      setData(res.data);
    } catch (e) {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [openingId]);

  useEffect(() => {
    load();
  }, [load]);

  // Quietly re-check every 20 s while the tab is open so the lists stay up to date.
useEffect(() => {
  if (!openingId) return undefined;
  const refresh = async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const res = await axios.get(`${API}/api/v1/dashboard/opening/${openingId}`);
      setData(res.data);
    } catch (e) {
      /* keep showing the last data; the next tick retries */
    }
  };
  const timer = setInterval(refresh, 20000);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", refresh);
  };
}, [openingId, setData]);

  const stats = useMemo(() => {
    const d = data || {};
    const byStage = {};
    STAGES.forEach((s) => (byStage[s.key] = Number(d.stages?.[s.key] || 0)));

    const sources = Object.entries(d.sources || {});
    const maxSource = Math.max(1, ...sources.map(([, n]) => Number(n)));

    const now = new Date();
    const opened = d.openingDate ? new Date(d.openingDate) : d.createdAt ? new Date(d.createdAt) : null;
    const end = d.endDate ? new Date(d.endDate) : null;
    const daysOpen =
      opened && !isNaN(opened) ? Math.max(0, Math.floor((now - opened) / 86400000)) : null;
    const daysLeft = end && !isNaN(end) ? Math.ceil((end - now) / 86400000) : null;

    return {
      total: Number(d.totalApplications || 0),
      filled: Number(d.positionsFilled || 0),
      positions: d.numberOfPositions ?? null,
      byStage,
      sources,
      maxSource,
      daysOpen,
      daysLeft,
      avgMatch: d.averageMatch,
      avgRating: d.averageRating,
      rated: Number(d.ratedCount || 0),
      top: d.topMatches || [],
      latest: d.latestApplicants || [],
    };
  }, [data]);

  // ---- navigation helpers (same localStorage convention as the rest of the app) ----
  const openApplicants = (stage, source) => {
    localStorage.removeItem("filter_status");
    localStorage.removeItem("filter_source");
    localStorage.setItem("filter_opening_id", data.id);
    localStorage.setItem("filter_opening_name", data.name);
    if (stage) localStorage.setItem("filter_status", stage);
    if (source) localStorage.setItem("filter_source", source);
    navigate("/applied-candidates");
  };

  const openCandidate = (c) => {
    localStorage.setItem("view_candidate_id", c.id);
    localStorage.setItem("view_deleted_candidate", "false");
    navigate("/candidate-view");
  };

  const openOpening = () => {
    localStorage.setItem("opening_id", data.id);
    navigate("/view_opening");
  };

  const goBack = () =>
    window.history.state?.idx > 0 ? navigate(-1) : navigate("/current_openings");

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

  const plural = (n, one, many) => (n === 1 ? one : many);
  const skillList = data?.skill
    ? data.skill.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const tiles = [
    {
      label: "Applications",
      value: stats.total,
      note: `${stats.byStage.APPLIED} awaiting review`,
      go: () => openApplicants(),
    },
    {
      label: "Positions filled",
      value: stats.positions ? `${stats.filled} / ${stats.positions}` : stats.filled,
      note: stats.positions
        ? `${Math.max(0, stats.positions - stats.filled)} still open`
        : "Number of positions not set",
      accent: true,
      go: () => openApplicants("SELECTED"),
    },
    {
      label: "Average resume match",
      value: stats.avgMatch != null ? `${Math.round(stats.avgMatch)}%` : "–",
      note: stats.avgMatch != null ? "across scored candidates" : "no scores yet",
    },
    {
      label: "Average rating",
      value: stats.avgRating != null ? `${Number(stats.avgRating).toFixed(1)} / 5` : "–",
      note: `${stats.rated} ${plural(stats.rated, "candidate", "candidates")} rated`,
    },
  ];

  const pipelineLabel = STAGES.map((s) => `${s.label} ${stats.byStage[s.key]}`).join(", ");
  const statusLabel = data?.status === "ACTIVE" ? "Open" : data?.status === "CLOSED" || data?.status === "TERMINATED" ? "Closed" : data?.status;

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
          <div className="od-wrap">
            {/* Title + actions */}
            <div className="od-head">
              <div>
                <h1 className="od-title">
                  {data?.name || (loading ? "Loading…" : "Opening")}
                  {data && (
                    <span className={`od-chip od-chip--${data.status === "ACTIVE" ? "open" : "closed"}`}>
                      {statusLabel}
                    </span>
                  )}
                </h1>
                <p className="od-sub">
                  {data ? [data.location, data.technology].filter(Boolean).join(" · ") || "\u00A0" : "\u00A0"}
                </p>
              </div>
              <div className="od-actions">
                <button type="button" className="od-btn od-btn-ghost" onClick={goBack}>
                  Back
                </button>
                <button type="button" className="od-btn od-btn-ghost" onClick={openOpening}
                  style={{ visibility: data ? "visible" : "hidden" }}>
                  View opening
                </button>
                <button type="button" className="od-btn od-btn-primary" onClick={() => openApplicants()}
                  style={{ visibility: data ? "visible" : "hidden" }}>
                  View all applicants
                </button>
              </div>
            </div>

            {failed && !loading && (
              <div className="od-alert" role="alert">
                <ExclamationTriangleIcon className="w-5 h-5" />
                <span>Couldn’t load this opening’s dashboard. Please try again.</span>
                <button type="button" onClick={load}>Try again</button>
              </div>
            )}

            {/* Headline numbers */}
            <div className="od-tiles">
              {tiles.map((t, i) => (
                <div
                  key={t.label}
                  className={`od-tile${t.go ? " od-link-box" : ""}`}
                  style={{ "--d": `${i * 0.07}s` }}
                  {...(t.go ? linkProps(t.go) : {})}
                >
                  <p className="od-tile-label">{t.label}</p>
                  {loading ? (
                    <span className="od-skel" aria-hidden="true" />
                  ) : (
                    <p className={`od-tile-value${t.accent ? " od-accent" : ""}`}>{t.value}</p>
                  )}
                  <p className="od-tile-note">{!loading && t.note ? t.note : "\u00A0"}</p>
                </div>
              ))}
            </div>

            {/* Opening details */}
            {data && (
              <section className="od-card">
                <div className="od-card-head">
                  <h2>Opening details</h2>
                  <span className="od-card-sub">
                    {stats.daysLeft != null
                      ? stats.daysLeft >= 0
                        ? `${stats.daysLeft} ${plural(stats.daysLeft, "day", "days")} left`
                        : `Ended ${Math.abs(stats.daysLeft)} ${plural(Math.abs(stats.daysLeft), "day", "days")} ago`
                      : ""}
                  </span>
                </div>
                <dl className="od-facts">
                  <div><dt>Opening date</dt><dd>{dateOnly(data.openingDate) || "—"}</dd></div>
                  <div><dt>Start date</dt><dd>{dateOnly(data.startDate) || "—"}</dd></div>
                  <div><dt>End date</dt><dd>{dateOnly(data.endDate) || "—"}</dd></div>
                  <div><dt>Open for</dt><dd>{stats.daysOpen != null ? `${stats.daysOpen} ${plural(stats.daysOpen, "day", "days")}` : "—"}</dd></div>
                  <div><dt>Positions</dt><dd>{data.numberOfPositions ?? "—"}</dd></div>
                  <div><dt>Experience</dt><dd>{data.experience != null ? `${data.experience} yrs` : "—"}</dd></div>
                  <div><dt>Recruiter</dt><dd>{data.createdByName || "—"}</dd></div>
                  <div><dt>Location</dt><dd>{data.location || "—"}</dd></div>
                </dl>
                {skillList.length > 0 && (
                  <div className="od-skills">
                    {skillList.map((s) => (
                      <span key={s} className="od-skill">{s}</span>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Hiring pipeline */}
            <section className="od-card">
              <div className="od-card-head">
                <h2>Hiring pipeline</h2>
                <span className="od-card-sub">
                  {loading ? "" : `${stats.total} ${plural(stats.total, "candidate", "candidates")}`}
                </span>
              </div>
              <div className="od-bar" role="img" aria-label={`Candidates by stage: ${pipelineLabel}`}>
                {!loading &&
                  STAGES.map((s) =>
                    stats.byStage[s.key] > 0 ? (
                      <span
                        key={s.key}
                        className="od-seg"
                        style={{ flexGrow: stats.byStage[s.key], background: s.color }}
                        title={`${s.label}: ${stats.byStage[s.key]}`}
                      />
                    ) : null
                  )}
              </div>
              <div className="od-legend">
                {STAGES.map((s) => (
                  <div key={s.key} className="od-leg od-link-box" {...linkProps(() => openApplicants(s.key))}>
                    <span className="od-dot" style={{ background: s.color }} />
                    <div>
                      <p className="od-leg-num">{loading ? "–" : stats.byStage[s.key]}</p>
                      <p className="od-leg-label">{s.label}</p>
                    </div>
                  </div>
                ))}
              </div>
              {!loading && stats.total === 0 && (
                <p className="od-empty">No applications yet. They will show up here as soon as candidates apply.</p>
              )}
            </section>

            <div className="od-grid">
              {/* Top matches */}
              <section className="od-card">
                <div className="od-card-head">
                  <h2>Top matches</h2>
                  <span className="od-card-sub">By resume match, rejected excluded</span>
                </div>
                {!loading && stats.top.length === 0 ? (
                  <p className="od-empty">No match scores yet. They appear as candidates apply with a resume.</p>
                ) : (
                  <ul className="od-list">
                    {loading ? [0, 1, 2, 3, 4].map((i) => <li key={i} className="od-skel-row" aria-hidden="true" />) : stats.top.map((c) => (
                      <li key={c.id} className="od-person od-link-box" {...linkProps(() => openCandidate(c))}>
                        <span className="od-avatar">{initialsOf(c.firstName, c.lastName)}</span>
                        <div className="od-person-body">
                          <p className="od-row-title">{c.firstName} {c.lastName}</p>
                          <p className="od-row-meta"><Stars value={c.rating} /></p>
                        </div>
                        <div className="od-match">
                          <span className="od-match-num">{Math.round(c.matchPercentage || 0)}%</span>
                          <span className="od-meter" aria-hidden="true">
                            <i style={{ width: `${Math.min(100, Math.max(0, c.matchPercentage || 0))}%` }} />
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Latest applicants */}
              <section className="od-card">
                <div className="od-card-head">
                  <h2>Latest applicants</h2>
                  <button type="button" className="od-link" onClick={() => openApplicants()}>
                    View all <ArrowRightIcon className="w-4 h-4" />
                  </button>
                </div>
                {!loading && stats.latest.length === 0 ? (
                  <p className="od-empty">No candidates yet.</p>
                ) : (
                  <ul className="od-list">
                    {loading ? [0, 1, 2, 3, 4].map((i) => <li key={i} className="od-skel-row" aria-hidden="true" />) : stats.latest.map((c) => (
                      <li key={c.id} className="od-person od-link-box" {...linkProps(() => openCandidate(c))}>
                        <span className="od-avatar">{initialsOf(c.firstName, c.lastName)}</span>
                        <div className="od-person-body">
                          <p className="od-row-title">{c.firstName} {c.lastName}</p>
                          <p className="od-row-meta">{dateOnly(c.createdAt)}</p>
                        </div>
                        <span className={`od-chip od-chip--${(c.applicationStatus || "").toLowerCase()}`}>
                          {c.applicationStatus}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Where applicants came from */}
            {!loading && stats.sources.length > 0 && (
              <section className="od-card">
                <div className="od-card-head">
                  <h2>Where applicants came from</h2>
                </div>
                <ul className="od-list">
                  {stats.sources.map(([name, n]) => (
                    <li key={name} className="od-row od-link-box" {...linkProps(() => openApplicants(undefined, name))}>
                      <p className="od-row-title">{name}</p>
                      <p className="od-row-count">{n}</p>
                      <span className="od-meter" aria-hidden="true">
                        <i style={{ width: `${(Number(n) / stats.maxSource) * 100}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </main>
      </div>

      <style>{`
        .od-wrap { max-width: 72rem; margin: 0 auto; }
        .od-head { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 1rem; margin-bottom: 1.5rem; }
        .od-title { display: flex; align-items: center; flex-wrap: wrap; gap: 0.75rem; font-size: 1.65rem; font-weight: 700; line-height: 1.2; color: #1e293b; }
        .od-sub { margin-top: 0.25rem; font-size: 0.9rem; color: #64748b; }
        .od-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; }
        .od-btn { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.55rem 1rem; border: 0; border-radius: 0.65rem; font-size: 0.85rem; font-weight: 600; cursor: pointer; transition: transform 0.25s ease, box-shadow 0.25s ease, background-color 0.2s ease; }
        .od-btn:focus-visible, .od-link:focus-visible, .od-alert button:focus-visible, .od-link-box:focus-visible { outline: 3px solid rgba(37, 99, 235, 0.45); outline-offset: 2px; }
        .od-btn-primary { color: #fff; background-image: linear-gradient(115deg, #2563eb, #3b82f6 45%, #facc15 135%); box-shadow: 0 8px 18px -8px rgba(37, 99, 235, 0.55); }
        .od-btn-primary:hover { transform: translateY(-2px); box-shadow: 0 16px 28px -10px rgba(37, 99, 235, 0.6); }
        .od-btn-ghost { color: #1e3a8a; background: #fff; box-shadow: inset 0 0 0 1.5px #c9d7f2; }
        .od-btn-ghost:hover { background: #eef3fd; transform: translateY(-2px); }

        .od-alert { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; margin-bottom: 1rem; padding: 0.7rem 1rem; border-radius: 0.8rem; font-size: 0.85rem; color: #92400e; background: #fffbeb; border: 1px solid #fde68a; }
        .od-alert button { margin-left: auto; padding: 0.25rem 0.75rem; border-radius: 0.5rem; cursor: pointer; font-size: 0.8rem; font-weight: 600; color: #92400e; background: #fff; border: 1.5px solid #f6d37a; }

        .od-tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 1rem; margin-bottom: 1.25rem; }
        .od-tile { padding: 1.05rem 1.2rem; background: rgba(255,255,255,0.93); border: 1px solid rgba(37,99,235,0.1); border-radius: 1rem; box-shadow: 0 18px 40px -28px rgba(30,58,138,0.5); animation: odIn 0.5s cubic-bezier(0.16,1,0.3,1) backwards; animation-delay: var(--d, 0s); }
        .od-tile-label { font-size: 0.8rem; color: #64748b; }
        .od-tile-value { font-size: 1.75rem; font-weight: 700; line-height: 1.2; color: #0f172a; }
        .od-tile-value.od-accent { color: #15803d; }
        .od-tile-note { margin-top: 0.1rem; font-size: 0.75rem; color: #64748b; }
        .od-link-box { cursor: pointer; transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease; }
        .od-tile.od-link-box:hover { transform: translateY(-2px); box-shadow: 0 22px 44px -26px rgba(30,58,138,0.6); }
        .od-leg.od-link-box:hover, .od-person.od-link-box:hover, .od-row.od-link-box:hover { background: #f1f5fd; border-radius: 0.6rem; }

        .od-card { margin-bottom: 1rem; padding: 1.2rem 1.4rem 1.3rem; background: rgba(255,255,255,0.93); border: 1px solid rgba(37,99,235,0.1); border-radius: 1.1rem; box-shadow: 0 24px 50px -34px rgba(30,58,138,0.55); }
        .od-card-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
        .od-card-head h2 { font-size: 1rem; font-weight: 700; color: #1e3a8a; }
        .od-card-sub { font-size: 0.8rem; color: #64748b; }
        .od-link { display: inline-flex; align-items: center; gap: 0.3rem; cursor: pointer; font-size: 0.82rem; font-weight: 600; color: #2563eb; background: none; border: 0; border-radius: 0.4rem; }
        .od-link:hover { color: #1e3a8a; }

        .od-facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.9rem 1.25rem; margin: 0; }
        .od-facts dt { font-size: 0.75rem; color: #64748b; }
        .od-facts dd { margin: 0.1rem 0 0; font-size: 0.92rem; font-weight: 600; color: #1f2937; }
        .od-skills { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 1rem; }
        .od-skill { padding: 0.15rem 0.7rem; font-size: 0.75rem; font-weight: 600; color: #374151; background: #fff; border: 1px solid #d1d5db; border-radius: 9999px; }

        .od-bar { display: flex; gap: 3px; height: 1.1rem; overflow: hidden; border-radius: 9999px; background: #eef2fb; }
        .od-seg { flex-basis: 0; min-width: 4px; height: 100%; }
        .od-legend { display: grid; grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr)); gap: 0.9rem 1.25rem; margin-top: 1.1rem; }
        .od-leg { display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.2rem 0.3rem; }
        .od-dot { flex: none; width: 0.7rem; height: 0.7rem; margin-top: 0.4rem; border-radius: 9999px; }
        .od-leg-num { font-size: 1.2rem; font-weight: 700; line-height: 1.2; color: #0f172a; }
        .od-leg-label { font-size: 0.78rem; color: #64748b; }

        .od-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; align-items: start; }
        @media (max-width: 1000px) { .od-grid { grid-template-columns: minmax(0, 1fr); } }

        .od-list { list-style: none; margin: 0; padding: 0; }
        .od-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.2rem 0.75rem; padding: 0.75rem 0; border-top: 1px solid #edf1fb; }
        .od-row:first-child { border-top: 0; padding-top: 0.2rem; }
        .od-row-title { font-size: 0.9rem; font-weight: 600; color: #1f2937; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .od-row-meta { font-size: 0.75rem; color: #64748b; }
        .od-row-count { font-size: 1rem; font-weight: 700; color: #1e3a8a; text-align: right; }
        .od-meter { grid-column: 1 / -1; display: block; height: 0.4rem; overflow: hidden; border-radius: 9999px; background: #eef2fb; }
        .od-meter i { display: block; height: 100%; border-radius: inherit; min-width: 2px; background: linear-gradient(90deg, #2563eb, #60a5fa); }

        .od-person { display: flex; align-items: center; gap: 0.75rem; padding: 0.65rem 0.4rem; border-top: 1px solid #edf1fb; }
        .od-person:first-child { border-top: 0; }
        .od-person-body { flex: 1 1 auto; min-width: 0; }
        .od-avatar { display: flex; align-items: center; justify-content: center; flex: none; width: 2.25rem; height: 2.25rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 700; color: #1e3a8a; background: radial-gradient(circle at 30% 30%, #ffffff, #fef9c3 60%, #facc15); box-shadow: 0 0 0 2px rgba(37,99,235,0.12); }
        .od-match { flex: none; width: 6.5rem; display: grid; gap: 0.3rem; text-align: right; }
        .od-match-num { font-size: 0.95rem; font-weight: 700; color: #15803d; }

        .od-stars { letter-spacing: 1px; color: #d1d5db; }
        .od-stars .on { color: #facc15; }
        .od-muted { color: #94a3b8; }

        .od-chip { flex: none; padding: 0.15rem 0.6rem; border-radius: 9999px; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #475569; background: #f1f5f9; }
        .od-chip--open, .od-chip--selected { color: #15803d; background: #dcfce7; }
        .od-chip--closed, .od-chip--rejected { color: #b91c1c; background: #fee2e2; }
        .od-chip--applied { color: #1d4ed8; background: #dbeafe; }
        .od-chip--shortlisted { color: #854d0e; background: #fef9c3; }
        .od-chip--interview { color: #6d28d9; background: #ede9fe; }

        .od-empty { padding: 0.5rem 0; font-size: 0.85rem; color: #64748b; }
        .od-skel { display: block; width: 4rem; height: 1.9rem; border-radius: 0.5rem; background: linear-gradient(90deg, #eef2fb 25%, #f8faff 50%, #eef2fb 75%); background-size: 200% 100%; animation: odShimmer 1.3s linear infinite; }
        .od-skel-row { display: block; width: 100%; height: 2.6rem; margin: 0.6rem 0; border-radius: 0.6rem; background: linear-gradient(90deg, #eef2fb 25%, #f8faff 50%, #eef2fb 75%); background-size: 200% 100%; animation: odShimmer 1.3s linear infinite; }
        @keyframes odIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes odShimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        @media (prefers-reduced-motion: reduce) { .od-tile, .od-skel, .od-skel-row { animation: none !important; } .od-btn { transition-duration: 0.01ms !important; } }
      `}</style>
    </div>
  );
}

export default OpeningDashboard;