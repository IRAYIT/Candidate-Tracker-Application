import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Header from "./Header";
import Sidebar from "./Sidebar";
import useQuietState from "./useQuietState";
import {
  BriefcaseIcon,
  DocumentTextIcon,
  BuildingOfficeIcon,
  UsersIcon,
  PlusIcon,
  UserPlusIcon,
  ArrowRightIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";

// One role-aware call (GET /api/v1/dashboard/summary) returns only the
// numbers this page shows, instead of downloading every candidate, user
// and opening and counting them in the browser.
const API = "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net";

// Pipeline stages, in the order a candidate moves through them.
const STAGES = [
  { key: "APPLIED", label: "Applied", color: "#93c5fd" },
  { key: "SHORTLISTED", label: "Shortlisted", color: "#3b82f6" },
  { key: "INTERVIEW", label: "Interview", color: "#facc15" },
  { key: "SELECTED", label: "Selected", color: "#22c55e" },
  { key: "REJECTED", label: "Rejected", color: "#cbd5e1" },
];

const initialsOf = (first, last) =>
  `${(first || "")[0] || ""}${(last || "")[0] || ""}`.toUpperCase() || "?";

// ===== extra cards, candidate channels and the list behind a number (merged in from the former DashboardInsights.js) =====
const MAX_BAR = 96; // px

const ago = (iso) => {
  if (!iso) return "";
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
};

function useDashboardInsights(enabled) {
  const [data, setData] = useState(null);
  const [events, setEvents] = useState(null);
  const [insDone, setInsDone] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let stale = false;
    (async () => {
      try {
        const { data: d } = await axios.get(`${API}/api/v1/dashboard/insights`);
        if (!stale) setData(d);
      } catch {
        /* the rest of the dashboard keeps working without these cards */
      } finally {
        if (!stale) setInsDone(true);
      }
    })();
    (async () => {
      try {
        const from = new Date(); from.setHours(0, 0, 0, 0);
        const to = new Date(from); to.setDate(to.getDate() + 2);
        const { data: list } = await axios.get(`${API}/api/v1/calendar/events`, {
          params: { from: from.toISOString(), to: to.toISOString() },
        });
        if (!stale) {
          setEvents(
            list
              .map((e) => ({ ...e, start: new Date(e.startAt) }))
              .filter((e) => e.start >= from)
              .sort((a, b) => a.start - b.start)
              .slice(0, 5)
          );
        }
      } catch {
        if (!stale) setEvents([]);
      }
    })();
    return () => { stale = true; };
  }, [enabled]);

  // loaded = the insights request has finished (success or failure)
  return { data, events, loaded: insDone };
}

function Card({ id, title, sub, onMore, moreLabel = "View all", children }) {
  return (
    <section className="db-card" aria-labelledby={id}>
      <div className="db-card-head">
        <h2 id={id}>{title}</h2>
        {sub && <span className="db-card-sub">{sub}</span>}
        {onMore && (
          <button type="button" className="db-link" onClick={onMore}>
            {moreLabel}
            <ArrowRightIcon className="w-4 h-4" />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

const Row = ({ title, meta, right, onClick, wrap }) => (
  <li className="di-row">
    {onClick ? (
      <button type="button" className="di-rowbtn" onClick={onClick}>
        <span className={wrap ? "di-rowmain di-rowmain--wrap" : "di-rowmain"}><b>{title}</b>{meta && <small>{meta}</small>}</span>
        {right && <span className="di-right">{right}</span>}
      </button>
    ) : (
      <div className="di-rowbtn">
        <span className={wrap ? "di-rowmain di-rowmain--wrap" : "di-rowmain"}><b>{title}</b>{meta && <small>{meta}</small>}</span>
        {right && <span className="di-right">{right}</span>}
      </div>
    )}
  </li>
);

// ---------------------------------------------------------------- cards

function TodayCard({ events, onOpen }) {
  const label = (e) => {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const diff = Math.round((new Date(e.start).setHours(0, 0, 0, 0) - t.getTime()) / 86400000);
    const when = e.allDay ? "All day" : e.start.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return diff === 0 ? when : `Tomorrow ${when}`;
  };
  return (
    <Card id="di-today" title="Today" onMore={onOpen} moreLabel="Calendar">
      {events === null ? <span className="db-skel" style={{ width: "100%", height: "4rem" }} aria-hidden="true" /> : events.length === 0 ? (
        <p className="db-empty">Nothing scheduled today or tomorrow.</p>
      ) : (
        <ul className="di-list">
          {events.map((e) => (
            <Row key={e.id} title={e.title} meta={e.location || undefined} right={label(e)} onClick={onOpen} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function TrendCard({ days }) {
  if (!days) return null;
  const max = Math.max(1, ...days.map((d) => d.count));
  const last = days.slice(15).reduce((a, d) => a + d.count, 0);
  const prev = days.slice(0, 15).reduce((a, d) => a + d.count, 0);
  const total = last + prev;
  let trend = "";
  if (total === 0) trend = "No applications in the last 30 days.";
  else if (prev === 0) trend = `${last} in the last 15 days, none in the 15 before.`;
  else if (last > prev) trend = `Up ${Math.round(((last - prev) / prev) * 100)}% on the previous 15 days.`;
  else if (last < prev) trend = `Down ${Math.round(((prev - last) / prev) * 100)}% on the previous 15 days.`;
  else trend = "Same as the previous 15 days.";
  return (
    <Card id="di-trend" title="Job applications, last 30 days" sub={`${total} received`}>
      <div className="di-bars" role="img" aria-label={`Applications per day for the last 30 days, ${total} in total. ${trend}`}>
        {days.map((d, i) => (
          <i key={d.date} title={`${d.date}: ${d.count}`} className={i >= 15 ? "di-bar di-bar--new" : "di-bar"}
             style={{ height: `${Math.max(3, Math.round((d.count / max) * MAX_BAR))}px` }} />
        ))}
      </div>
      <div className="di-axis"><span>30 days ago</span><span>Today</span></div>
      <p className="di-note">{trend} Employee referrals and vendor candidates are not included.</p>
    </Card>
  );
}

function SourcesCard({ sources }) {
  if (!sources) return null;
  return (
    <Card id="di-src" title="Where job applicants come from">
      {sources.length === 0 ? <p className="db-empty">No candidates yet.</p> : (
        <ul className="di-list">
          {sources.map((s) => (
            <Row key={s.source} title={s.source} right={s.count} />
          ))}
        </ul>
      )}
      <p className="di-note">Employee referrals and vendor candidates are counted separately.</p>
    </Card>
  );
}

function ReferralsCard({ referrals, onOpen }) {
  if (!referrals) return null;
  return (
    <Card id="di-ref" title="Employee referrals" sub="This month" onMore={onOpen} moreLabel="Referrals">
      <p className="di-big"><strong>{referrals.referredThisMonth}</strong><span>referred</span></p>
      <p className="di-note">
        {referrals.inInterview} referred candidate{referrals.inInterview === 1 ? "" : "s"} in interview.
        {referrals.topReferrers.length > 0 &&
          ` Top referrer: employee ID ${referrals.topReferrers[0].source} (${referrals.topReferrers[0].count} referred).`}
      </p>
    </Card>
  );
}

function ActivityCard({ items, onOpen }) {
  if (!items) return null;
  return (
    <Card id="di-act" title="Recent activity" onMore={onOpen} moreLabel="Activity log">
      {items.length === 0 ? <p className="db-empty">No activity yet.</p> : (
        <ul className="di-list">
          {items.map((a, i) => <Row key={i} wrap title={a.description || "Activity"} meta={ago(a.createdAt)} />)}
        </ul>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- candidate channels
// One API per channel (job applications, employee referrals, vendor candidates). Every number on
// the dashboard comes from here, and the list behind a number comes from the same API.
const sig = (d) => JSON.stringify(d, (k, v) => (k === "generatedAt" ? undefined : v));

function useChannels(enabled) {
  const [channels, setChannels] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/api/v1/dashboard/channels`);
      // keep the old object when nothing changed (generatedAt changes on every call), so the page does not re-render
      setChannels((prev) => (prev && sig(prev) === sig(data) ? prev : data));
    } catch {
      /* the dashboard falls back to its own numbers */
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    load();
    const timer = setInterval(() => { if (document.visibilityState === "visible") load(); }, 20000);
    const onVisible = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [enabled, load]);

  return { channels, loaded };
}

const STAGE_LABEL = { APPLIED: "Applied", SHORTLISTED: "Shortlisted", INTERVIEW: "Interview", SELECTED: "Selected", REJECTED: "Rejected" };

/** The exact people behind a number: same API, same rule as the count. */
function ChannelListModal({ view, onClose, onOpenFull, onPerson }) {
  const [page, setPage] = useState(null);
  const [error, setError] = useState(false);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!view) return undefined;
    let stale = false;
    setPage(null); setError(false);
    (async () => {
      try {
        const { data } = await axios.get(`${API}/api/v1/dashboard/channels/${view.channel}/candidates`, {
          params: { status: view.status || undefined, size: 50 },
        });
        if (!stale) setPage(data);
      } catch {
        if (!stale) setError(true);
      }
    })();
    return () => { stale = true; };
  }, [view]);

  useEffect(() => {
    if (!view) return undefined;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [view, onClose]);

  if (!view) return null;
  const stage = view.status ? STAGE_LABEL[view.status] : "All";
  const shown = page ? page.items.length : 0;

  return (
    <div className="cm-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="cm-box" role="dialog" aria-modal="true" aria-labelledby="cm-title">
        <div className="cm-head">
          <h2 id="cm-title">{view.title}: {stage}{page ? ` (${page.total})` : ""}</h2>
          <button type="button" ref={closeRef} className="cm-x" onClick={onClose} aria-label="Close">×</button>
        </div>
        {error ? <p className="db-empty">Could not load this list. Please try again.</p> : page === null ? (
          <span className="db-skel" aria-hidden="true" />
        ) : page.items.length === 0 ? (
          <p className="db-empty">No candidates in this stage.</p>
        ) : (
          <ul className="cm-list">
            {page.items.map((p) => (
              <li key={p.id}>
                <button type="button" className="cm-row" onClick={() => onPerson(p)}>
                  <span className="cm-main">
                    <b>{`${p.firstName || ""} ${p.lastName || ""}`.trim() || "Unnamed"}</b>
                    <small>{[p.email, p.openingName, p.via].filter(Boolean).join(" · ")}</small>
                  </span>
                  <span className={`db-chip db-chip--${(p.status || "").toLowerCase()}`}>{p.status}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="cm-foot">
          <span>{page ? `Showing ${shown} of ${page.total}` : ""}</span>
          <button type="button" className="db-link" onClick={onOpenFull}>Open full list</button>
        </div>
      </div>
    </div>
  );
}

const SkeletonCard = ({ h = "9rem" }) => (
  <section className="db-card" aria-hidden="true"><span className="db-skel" style={{ height: h, width: "100%" }} /></section>
);

function ChannelCard({ id, title, hint, loading, total, byStage, onStage, onViewAll, viewLabel, note, people, empty, linkProps }) {
  return (
    <section className="db-card ch-card" aria-labelledby={id}>
      <div className="db-card-head">
        <h2 id={id}>{title}</h2>
        <button type="button" className="db-link" onClick={onViewAll}>
          {viewLabel}
          <ArrowRightIcon className="w-4 h-4" />
        </button>
      </div>
      <p className="ch-total">
        {loading ? <span className="db-skel" aria-hidden="true" /> : (<><strong>{total}</strong><span>{hint}</span></>)}
      </p>
      {loading ? (
        <ul className="ch-stages" aria-hidden="true">
          {STAGES.map((st) => (<li key={st.key}><span className="db-skel" style={{ height: "3rem", width: "100%" }} /></li>))}
        </ul>
      ) : (
      <ul className="ch-stages" aria-label={`${title} by stage`}>
        {STAGES.map((st) => (
          <li key={st.key}>
            <button type="button" className="ch-stage" onClick={() => onStage(st.key)}>
              <b>{byStage?.[st.key] ?? 0}</b>
              <span>{st.label}</span>
            </button>
          </li>
        ))}
      </ul>
      )}
      {note && !loading && <p className="ch-note">{note}</p>}
      {people.length === 0 ? (
        !loading && <p className="db-empty">{empty}</p>
      ) : (
        <ul className="db-list">
          {people.map((p) => (
            <li key={p.key} className="db-person db-row--link" {...linkProps(p.go)}>
              <span className="db-avatar">{initialsOf(p.first, p.last)}</span>
              <div className="db-person-body">
                <p className="db-row-title">{p.first} {p.last}</p>
                <p className="db-row-meta">{p.meta}</p>
              </div>
              <span className={`db-chip db-chip--${(p.status || "").toLowerCase()}`}>{p.status || "—"}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Dashboard() {
  const navigate = useNavigate();

  const [permissionid, setPermissionid] = useState(() => localStorage.getItem("permissionid") || "");
  const [firstName, setFirstName] = useState(() => localStorage.getItem("firstName") || "");
  const [summaryLoading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [summary, setSummary] = useQuietState(null);

  const load = useCallback(async () => {
    setPermissionid(localStorage.getItem("permissionid") || "");
    setFirstName(localStorage.getItem("firstName") || "");
    setLoading(true);
    setFailed(false);
    try {
      const { data } = await axios.get(`${API}/api/v1/dashboard/summary`);
      setSummary(data);
    } catch (e) {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();

    // Quietly re-check every 20 s while the tab is open (no spinner, no error banner).
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const { data } = await axios.get(`${API}/api/v1/dashboard/summary`);
        setSummary(data);
        setFailed(false);
      } catch (e) {
        /* keep showing the last numbers; the next tick retries */
      }
    };
    const timer = setInterval(refresh, 20000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  const staff = permissionid === "1" || permissionid === "2" || permissionid === "3";
  const { data: ins, events, loaded: insLoaded } = useDashboardInsights(staff);
  const { channels, loaded: chLoaded } = useChannels(staff);
  // The main numbers appear together once the summary and channel data are in; the slower insight cards
  // fill their own placeholders (no layout shift, no zeros).
  const loading = summaryLoading || (staff && !chLoaded);   // tiles, candidate channels, pipeline
  const attnLoading = loading || (staff && !insLoaded);       // Needs attention + the slower side cards
  const canSeeVendors = permissionid === "1" || permissionid === "2";
  const [listView, setListView] = useState(null);

  const stats = useMemo(() => {
    const d = summary || {};
    const byStage = {};
    STAGES.forEach((st) => (byStage[st.key] = Number(d.stages?.[st.key] || 0)));
    const refByStage = {};
    STAGES.forEach((st) => (refByStage[st.key] = Number(d.referralStages?.[st.key] || 0)));
    const topOpenings = d.topOpenings || [];
    const maxCount = Math.max(1, ...topOpenings.map((o) => Number(o.candidateCount || 0)));
    // Candidate numbers come from the dedicated channel APIs (one per channel); /summary is the fallback.
    const jobs = channels?.jobApplications;
    const refs = channels?.employeeReferrals;
    if (jobs) STAGES.forEach((st) => (byStage[st.key] = Number(jobs.byStage?.[st.key] || 0)));
    if (refs) STAGES.forEach((st) => (refByStage[st.key] = Number(refs.byStage?.[st.key] || 0)));
    const asRow = (p) => ({ ...p, applicationStatus: p.status });
    return {
      openCount: Number(d.openPositions || 0),
      closedCount: Number(d.closedPositions || 0),
      received: jobs ? Number(jobs.total) : Number(d.applicationsReceived || 0),
      team: Number(d.teamMembers || 0),
      byStage,
      refReceived: refs ? Number(refs.total) : Number(d.referralsReceived || 0),
      refByStage,
      latestRefs: refs ? refs.latest.map(asRow) : d.latestReferrals || [],
      topOpenings,
      maxCount,
      latest: jobs ? jobs.latest.map(asRow) : d.latestApplicants || [],
      best: d.bestMatches || [],
    };
  }, [summary, channels]);
  const vend = channels?.vendorCandidates;

  // ---- quick access: every number / row on the dashboard is a shortcut ----
  const clearListFilters = () => {
    localStorage.removeItem("filter_opening_id");
    localStorage.removeItem("filter_opening_name");
    localStorage.removeItem("filter_status");
  };

  const openCandidates = () => {
    clearListFilters();
    navigate("/applied-candidates");
  };

  const openReferrals = () => {
    clearListFilters();
    navigate("/employee-referrals");
  };

  // view = "applications" (Job Applied Candidates page) or "referrals" (Employee Referrals page)
  const openStage = (key, view = "applications") => {
    clearListFilters();
    localStorage.setItem("filter_status", key);
    navigate(view === "referrals" ? "/employee-referrals" : "/applied-candidates");
  };

  // Staff land on that opening's applicants; employees just see the opening.
  const openOpening = (o) => {
    if (staff) {
      clearListFilters();
      localStorage.setItem("filter_opening_id", o.id);
      localStorage.setItem("filter_opening_name", o.name);
      navigate("/applied-candidates");
    } else {
      localStorage.setItem("opening_id", o.id);
      navigate("/view_opening");
    }
  };

  const openCandidate = (c) => {
    localStorage.setItem("view_candidate_id", c.id);
    localStorage.setItem("view_deleted_candidate", "false");
    navigate("/candidate-view");
  };

  const openVendorCandidate = (v) => {
    localStorage.setItem("view_vendor_candidate_id", v.id);
    localStorage.setItem("view_vendor_deleted", "false");
    navigate("/vendor-candidate-view");
  };

  const modalFull = () => {
    const v = listView;
    setListView(null);
    if (!v) return;
    if (v.channel === "vendor-candidates") navigate("/vendors");
    else openStage(v.status, v.channel === "employee-referrals" ? "referrals" : "applications");
  };

  const modalPerson = (p) => {
    const v = listView;
    setListView(null);
    if (v?.channel === "vendor-candidates") openVendorCandidate(p);
    else openCandidate(p);
  };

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

  // "Needs attention": what a recruiter should act on first (staff only), most urgent first.
  const plural = (n, one, many) => (n === 1 ? one : many);
  const LEVEL = { High: 0, Medium: 1, Low: 2 };
  const attention = [];
  (summary?.endingSoon || []).forEach((o) => {
    const when =
      o.daysLeft === 0 ? "ends today" : o.daysLeft === 1 ? "ends tomorrow" : `ends in ${o.daysLeft} days`;
    attention.push({
      key: `ending-${o.id}`, level: "High",
      title: `${o.name} opening ${when}`, sub: `End date ${o.endDate}`,
      action: "Open",
      go: () => {
        localStorage.setItem("dashboard_opening_id", o.id);
        navigate("/opening-dashboard");
      },
    });
  });
  (ins?.openingsNeedingAction || [])
    .filter((o) => o.reason === "No applicants yet")
    .forEach((o) => {
      attention.push({
        key: `empty-${o.id}`, level: "High",
        title: `${o.name} has no applicants`, sub: "Active opening, nobody has applied yet",
        action: "Open",
        go: () => {
          localStorage.setItem("dashboard_opening_id", o.id);
          navigate("/opening-dashboard");
        },
      });
    });
  if (stats.byStage.APPLIED > 0) {
    attention.push({
      key: "applied", level: "Medium",
      title: `${stats.byStage.APPLIED} job ${plural(stats.byStage.APPLIED, "application", "applications")} awaiting review`,
      sub: "Review and shortlist",
      action: "Review",
      go: () => openStage("APPLIED"),
    });
  }
  if (stats.refByStage.APPLIED > 0) {
    attention.push({
      key: "referrals", level: "Medium",
      title: `${stats.refByStage.APPLIED} employee ${plural(stats.refByStage.APPLIED, "referral", "referrals")} awaiting review`,
      sub: "Referred by your team",
      action: "Review",
      go: () => openStage("APPLIED", "referrals"),
    });
  }
  if (vend && vend.awaitingReview > 0) {
    attention.push({
      key: "vendors", level: "Medium",
      title: `${vend.awaitingReview} vendor ${plural(vend.awaitingReview, "candidate", "candidates")} waiting for review`,
      sub: vend.latest?.[0]?.openingName ? `Latest: ${vend.latest[0].openingName}` : "From the Vendors page",
      action: "Review",
      go: () => navigate("/vendors"),
    });
  }
  if (stats.byStage.SHORTLISTED > 0) {
    attention.push({
      key: "shortlisted", level: "Low",
      title: `${stats.byStage.SHORTLISTED} shortlisted, not yet interviewed`,
      sub: "Schedule their interviews",
      action: "View",
      go: () => openStage("SHORTLISTED"),
    });
  }
  attention.sort((a, b) => LEVEL[a.level] - LEVEL[b.level]);

  // // Share of candidates that moved on (from each candidate's current stage).
  // const conv = (() => {
  //   const { APPLIED: A, SHORTLISTED: S, INTERVIEW: I, SELECTED: W, REJECTED: R } = stats.byStage;
  //   const p = (x, y) => (y > 0 ? Math.round((x / y) * 100) : null);
  //   return [
  //     { label: "of applicants shortlisted", v: p(S + I + W, A + S + I + W + R) },
  //     { label: "of shortlisted reached interview", v: p(I + W, S + I + W) },
  //     { label: "of interviewed selected", v: p(W, I + W) },
  //   ];
  // })();

  const selectionRate = (() => {
    if (!stats.received) return "";
    const pct = (stats.byStage.SELECTED / stats.received) * 100;
    const shown = pct > 0 && pct < 1 ? "<1" : Math.round(pct);
    return `${shown}% of ${stats.received} applications`;
  })();

  const tiles = [
    {
      icon: BriefcaseIcon,
      label: "Open positions",
      value: stats.openCount,
      note: staff ? `${stats.closedCount} closed` : "",
      go: () => navigate("/current_openings"),
    },
    {
      icon: DocumentTextIcon,
      label: "Job applications",
      value: stats.received,
      note: staff ? `${stats.byStage.APPLIED} awaiting review` : "",
      go: staff ? openCandidates : () => navigate("/current_openings"),
    },
  ];
  if (staff) {
    tiles.push(
      {
        icon: UsersIcon,
        label: "Employee referrals",
        value: stats.refReceived,
        note: `${stats.refByStage.APPLIED} awaiting review`,
        go: openReferrals,
      },
      {
        icon: UsersIcon,
        label: permissionid === "3" ? "Your team" : "Team members",
        value: stats.team,
        note: "",
        go: () => navigate("/manageresources"),
      }
    );
    // Vendor candidates are their own number: never added to job applications or referrals.
    // While loading, Admin/HR already get this tile (as a placeholder) so all 5 tiles appear together.
    if (vend || (loading && canSeeVendors)) {
      tiles.splice(3, 0, {
        icon: BuildingOfficeIcon,
        label: "Vendor candidates",
        value: vend?.total ?? 0,
        note: `${vend?.awaitingReview ?? 0} awaiting review`,
        go: () => navigate("/vendors"),
      });
    }
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const today = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const totalCandidates = stats.received;
  const pipelineLabel = STAGES.map((s) => `${s.label} ${stats.byStage[s.key]}`).join(", ");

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
          <div className="db-wrap">
            {/* Greeting + quick actions */}
            <div className="db-head">
              <div>
                <h1 className="db-hello">
                  {greeting}
                  {firstName && firstName !== "null" ? `, ${firstName}` : ""}
                </h1>
                <p className="db-date">{today}</p>
              </div>
              <div className="db-actions">
              {(permissionid === "1" || permissionid === "2") && (
                  <button type="button" className="db-btn db-btn-primary" onClick={() => navigate("/addopening")}>
                    <PlusIcon className="w-4 h-4" />
                    New opening
                  </button>
                )}
                {staff && (
                  <button type="button" className="db-btn db-btn-ghost" onClick={() => navigate("/addresource")}>
                    <UserPlusIcon className="w-4 h-4" />
                    Add user
                  </button>
                )}
                {staff && (
                  <button type="button" className="db-btn db-btn-ghost" onClick={openCandidates}>
                    Review candidates
                  </button>
                )}
                {!staff && (
                  <button type="button" className="db-btn db-btn-primary" onClick={() => navigate("/current_openings")}>
                    Browse openings
                  </button>
                )}
              </div>
            </div>

            {failed && !loading && (
              <div className="db-alert" role="alert">
                <ExclamationTriangleIcon className="w-5 h-5" />
                <span>
                  Couldn’t load the dashboard numbers. Please try again.
                </span>
                <button type="button" onClick={load}>
                  Try again
                </button>
              </div>
            )}

            {/* Headline numbers */}
            <div className="db-tiles">
              {tiles.map((t, i) => {
                const Icon = t.icon;
                return (
                  <div
                    key={t.label}
                    className={`db-tile${t.go ? " db-tile--link" : ""}`}
                    {...(t.go ? linkProps(t.go) : {})}
                  >
                    <span className={`db-tile-icon${t.accent ? " db-tile-icon--accent" : ""}`}>
                      <Icon className="w-5 h-5" />
                    </span>
                    <div className="db-tile-body">
                      <p className="db-tile-label">{t.label}</p>
                      {loading ? (
                        <span className="db-skel" aria-hidden="true" />
                      ) : (
                        <p className="db-tile-value">{t.value}</p>
                      )}
                      <p className="db-tile-note">{!loading && t.note ? t.note : "\u00A0"}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Candidates by channel: three separate numbers, never added together */}
            {staff && !failed && (
              <section className="ch-sec" aria-labelledby="ch-title">
                <div className="ch-head">
                  <h2 id="ch-title">Candidates by channel</h2>
                  <span>Job applications, employee referrals and vendor candidates are counted separately.</span>
                </div>
                <div className="ch-grid">
                  <ChannelCard
                    id="ch-jobs" title="Job applications" hint="applied to openings" loading={loading}
                    total={stats.received} byStage={stats.byStage} linkProps={linkProps}
                    onStage={(k) => setListView({ channel: "job-applications", status: k, title: "Job applications" })} onViewAll={openCandidates} viewLabel="All applicants"
                    note={selectionRate ? `Selected: ${selectionRate}` : ""}
                    empty="No job applications yet."
                    people={stats.latest.slice(0, 3).map((c) => ({
                      key: c.id, first: c.firstName, last: c.lastName,
                      meta: c.openingName || "", status: c.applicationStatus, go: () => openCandidate(c),
                    }))}
                  />
                  <ChannelCard
                    id="ch-refs" title="Employee referrals" hint="referred by employees" loading={loading}
                    total={stats.refReceived} byStage={stats.refByStage} linkProps={linkProps}
                    onStage={(k) => setListView({ channel: "employee-referrals", status: k, title: "Employee referrals" })} onViewAll={openReferrals} viewLabel="All referrals"
                    empty="No employee referrals yet."
                    people={stats.latestRefs.slice(0, 3).map((c) => ({
                      key: c.id, first: c.firstName, last: c.lastName,
                      meta: c.openingName || "", status: c.applicationStatus, go: () => openCandidate(c),
                    }))}
                  />
                  {(vend || (loading && canSeeVendors)) && (
                    <ChannelCard
                      id="ch-vendors" title="Vendor candidates" hint="submitted by vendors" loading={loading || !vend}
                      total={vend?.total} byStage={vend?.byStage} linkProps={linkProps}
                      onStage={(k) => setListView({ channel: "vendor-candidates", status: k, title: "Vendor candidates" })}
                      onViewAll={() => navigate("/vendors")} viewLabel="All vendor candidates"
                      note={`${vend?.newThisWeek ?? 0} new this week`}
                      empty="No vendor candidates yet."
                      people={(vend?.latest || []).slice(0, 3).map((v) => ({
                        key: v.id, first: v.firstName, last: v.lastName,
                        meta: [v.openingName, v.via ? `via ${v.via}` : ""].filter(Boolean).join(" · "),
                        status: v.status, go: () => openVendorCandidate(v),
                      }))}
                    />
                  )}
                </div>
              </section>
            )}

            {staff ? (
              <div className="di-cols">
                <div className="di-stack">
            {/* Needs attention */}
            {staff && !failed && (
              <section className="db-card" aria-labelledby="db-attn-title">
                <div className="db-card-head">
                  <h2 id="db-attn-title">Needs attention{!attnLoading && attention.length > 0 ? <span className="di-count">{attention.length}</span> : null}</h2>
                  
                </div>

                {attnLoading ? (
                  <div className="db-skel-list" aria-hidden="true">
                    <span className="db-skel" />
                    <span className="db-skel" />
                  </div>
                ) : attention.length === 0 ? (
                  <p className="db-empty">You’re all caught up. Nothing is waiting for action right now.</p>
                ) : (
                  <ul className="db-attn-list">
                    {attention.map((a) => (
                      <li key={a.key} className="db-attn-row">
                        <span className={`di-pill di-pill--${a.level.toLowerCase()}`}>{a.level}</span>
                        <p className="db-attn-text">
                          <b>{a.title}</b>
                          <small className="di-sub">{a.sub}</small>
                        </p>
                        <button type="button" className="db-link" onClick={a.go}>
                          {a.action}
                          <ArrowRightIcon className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Hiring pipeline — the one thing worth looking at first */}
            {staff && (
              <section className="db-card db-pipeline" aria-labelledby="db-pipe-title">
                <div className="db-card-head">
                  <h2 id="db-pipe-title">Job applications pipeline</h2>
                  <span className="db-card-sub">
                    {loading ? "" : `${totalCandidates} job application${totalCandidates === 1 ? "" : "s"}`}
                  </span>
                </div>

                <div className="db-bar" role="img" aria-label={`Job applications by stage: ${pipelineLabel}`}>
                  {!loading &&
                    STAGES.map((s) =>
                      stats.byStage[s.key] > 0 ? (
                        <span
                          key={s.key}
                          className="db-seg"
                          style={{ flexGrow: stats.byStage[s.key], background: s.color }}
                          title={`${s.label}: ${stats.byStage[s.key]}`}
                        />
                      ) : null
                    )}
                </div>

                <div className="db-legend">
                  {STAGES.map((s) => {
                    const n = stats.byStage[s.key];
                    const pct = totalCandidates ? Math.round((n / totalCandidates) * 100) : 0;
                    return (
                      <div key={s.key} className="db-leg db-leg--link" {...linkProps(() => openStage(s.key))}>
                        <span className="db-dot" style={{ background: s.color }} />
                        <div>
                          <p className="db-leg-num">{loading ? "–" : n}</p>
                          <p className="db-leg-label">
                            {s.label}
                            {!loading && totalCandidates > 0 ? ` · ${pct}%` : ""}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* {!loading && totalCandidates > 0 && (
                  <ul className="di-chips" aria-label="How many candidates move on">
                    {conv.map((c) => (
                      <li key={c.label}><b>{c.v === null ? "n/a" : `${c.v}%`}</b> {c.label}</li>
                    ))}
                  </ul>
                )} */}

                {!loading && totalCandidates === 0 && (
                  <p className="db-empty">No applications yet. They will show up here as soon as candidates apply.</p>
                )}
              </section>
            )}

                  {attnLoading ? <SkeletonCard h="11rem" /> : !failed && <TrendCard days={ins?.applicationsByDay} />}
              {/* Openings ranked by applications */}
              <section className="db-card" aria-labelledby="db-open-title">
                <div className="db-card-head">
                  <h2 id="db-open-title">{staff ? "Openings by applications" : "Open positions"}</h2>
                  <button type="button" className="db-link" onClick={() => navigate("/current_openings")}>
                    View all
                    <ArrowRightIcon className="w-4 h-4" />
                  </button>
                </div>

                {loading ? (
                  <div className="db-skel-list" style={{ minHeight: "22rem" }} aria-hidden="true">
                    <span className="db-skel" />
                    <span className="db-skel" />
                    <span className="db-skel" />
                  </div>
                ) : stats.topOpenings.length === 0 ? (
                  <p className="db-empty">
                    No open positions right now.
                    {(permissionid === "1" || permissionid === "2") && " Create an opening to start receiving applications."}
                  </p>
                ) : (
                  <ul className="db-list">
                    {stats.topOpenings.map((o) => {
                      const n = Number(o.candidateCount || 0);
                      return (
                        <li key={o.id} className="db-row db-row--link" {...linkProps(() => openOpening(o))}>
                          <div>
                            <p className="db-row-title">{o.name}</p>
                            {o.location && <p className="db-row-meta">{o.location}</p>}
                          </div>
                          <p className="db-row-count">
                            {n}
                            <span> applied</span>
                          </p>
                          <span className="db-meter" aria-hidden="true">
                            <i style={{ width: `${(n / stats.maxCount) * 100}%` }} />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

            {/* Best match for each opening */}
            {staff && (
              <section className="db-card" aria-labelledby="db-best-title">
                <div className="db-card-head">
                  <h2 id="db-best-title">Best matches</h2>
                  <span className="db-card-sub">Top candidate(s) per opening, by resume match</span>
                </div>

                {loading ? (
                  <div className="db-skel-list" aria-hidden="true">
                    <span className="db-skel" />
                    <span className="db-skel" />
                  </div>
                ) : stats.best.length === 0 ? (
                  <p className="db-empty">No match scores yet. They appear as candidates apply with a resume.</p>
                ) : (
                  <ul className="db-list">
                    {stats.best.map((c) => {
                      const pct = Math.max(0, Math.min(100, Number(c.matchPercentage || 0)));
                      return (
                        <li key={`${c.openingId}-${c.id}`} className="db-person db-row--link" {...linkProps(() => openCandidate(c))}>
                          <span className="db-avatar">{initialsOf(c.firstName, c.lastName)}</span>
                          <div className="db-person-body">
                            <p className="db-row-title">
                              {c.firstName} {c.lastName}
                            </p>
                            <p className="db-row-meta">{c.openingName}</p>
                          </div>
                          <div className="db-match" title={`${pct}% match`}>
                            <span className="db-match-num">{Math.round(pct)}%</span>
                            <span className="db-meter" aria-hidden="true">
                              <i style={{ width: `${pct}%` }} />
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}
                </div>
                <div className="di-stack">
                  {!failed && <TodayCard events={events} onOpen={() => navigate("/calendar")} />}
                  {attnLoading ? <SkeletonCard h="9rem" /> : !failed && <SourcesCard sources={ins?.sources} />}
                  {attnLoading ? <SkeletonCard h="8rem" /> : !failed && <ReferralsCard referrals={ins?.referrals} onOpen={() => navigate("/employee-referrals")} />}
                  {attnLoading ? (permissionid === "1" ? <SkeletonCard h="10rem" /> : null) : !failed && <ActivityCard items={ins?.recentActivity} onOpen={() => navigate("/activity")} />}
                </div>
              </div>
            ) : (
              <div>
              {/* Openings ranked by applications */}
              <section className="db-card" aria-labelledby="db-open-title">
                <div className="db-card-head">
                  <h2 id="db-open-title">{staff ? "Openings by applications" : "Open positions"}</h2>
                  <button type="button" className="db-link" onClick={() => navigate("/current_openings")}>
                    View all
                    <ArrowRightIcon className="w-4 h-4" />
                  </button>
                </div>

                {loading ? (
                  <div className="db-skel-list" style={{ minHeight: "22rem" }} aria-hidden="true">
                    <span className="db-skel" />
                    <span className="db-skel" />
                    <span className="db-skel" />
                  </div>
                ) : stats.topOpenings.length === 0 ? (
                  <p className="db-empty">
                    No open positions right now.
                    {(permissionid === "1" || permissionid === "2") && " Create an opening to start receiving applications."}
                  </p>
                ) : (
                  <ul className="db-list">
                    {stats.topOpenings.map((o) => {
                      const n = Number(o.candidateCount || 0);
                      return (
                        <li key={o.id} className="db-row db-row--link" {...linkProps(() => openOpening(o))}>
                          <div>
                            <p className="db-row-title">{o.name}</p>
                            {o.location && <p className="db-row-meta">{o.location}</p>}
                          </div>
                          <p className="db-row-count">
                            {n}
                            <span> applied</span>
                          </p>
                          <span className="db-meter" aria-hidden="true">
                            <i style={{ width: `${(n / stats.maxCount) * 100}%` }} />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              </div>
            )}
            {staff && <ChannelListModal view={listView} onClose={() => setListView(null)} onOpenFull={modalFull} onPerson={modalPerson} />}
          </div>
        </main>
      </div>

      <style>{`
        .db-wrap { max-width: 82rem; margin: 0 auto; }

        /* clickable shortcuts */
        .db-tile--link, .db-row--link, .db-leg--link { cursor: pointer; }
        .db-tile--link { transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .db-tile--link:hover { transform: translateY(-2px); box-shadow: 0 22px 44px -26px rgba(30, 58, 138, 0.6); }
        .db-row--link:hover, .db-leg--link:hover { background: #f1f5fd; border-radius: 0.6rem; }
        .db-tile--link:focus-visible, .db-row--link:focus-visible, .db-leg--link:focus-visible {
          outline: 3px solid rgba(37, 99, 235, 0.45); outline-offset: 2px;
        }

        .db-head {
          display: flex; align-items: flex-end; justify-content: space-between;
          flex-wrap: wrap; gap: 1rem; margin-bottom: 1.5rem;
        }
        .db-hello { font-size: 1.65rem; font-weight: 700; line-height: 1.2; color: #1e293b; }
        .db-date { margin-top: 0.25rem; font-size: 0.9rem; color: #64748b; }
        .db-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; }

        .db-btn {
          display: inline-flex; align-items: center; gap: 0.45rem;
          padding: 0.55rem 1rem; border: 0; border-radius: 0.65rem;
          font-size: 0.85rem; font-weight: 600; cursor: pointer;
          transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s ease, background-position 0.5s ease, background-color 0.2s ease;
        }
        .db-btn:focus-visible, .db-link:focus-visible, .db-alert button:focus-visible {
          outline: 3px solid rgba(37, 99, 235, 0.45); outline-offset: 2px;
        }
        .db-btn-primary {
          color: #fff;
          background-image: linear-gradient(115deg, #2563eb, #3b82f6 45%, #facc15 135%);
          background-size: 220% auto; background-position: 0% 0%;
          box-shadow: 0 8px 18px -8px rgba(37, 99, 235, 0.55);
        }
        .db-btn-primary:hover { background-position: 100% 0%; transform: translateY(-2px); box-shadow: 0 16px 28px -10px rgba(37, 99, 235, 0.6); }
        .db-btn-ghost { color: #1e3a8a; background: #fff; box-shadow: inset 0 0 0 1.5px #c9d7f2; }
        .db-btn-ghost:hover { background: #eef3fd; transform: translateY(-2px); box-shadow: inset 0 0 0 1.5px #6b9bf0; }

        .db-alert {
          display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap;
          margin-bottom: 1rem; padding: 0.7rem 1rem; border-radius: 0.8rem;
          font-size: 0.85rem; color: #92400e; background: #fffbeb; border: 1px solid #fde68a;
        }
        .db-alert button {
          margin-left: auto; padding: 0.25rem 0.75rem; border-radius: 0.5rem; cursor: pointer;
          font-size: 0.8rem; font-weight: 600; color: #92400e; background: #fff; border: 1.5px solid #f6d37a;
        }

        .db-tiles {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
          gap: 1rem; margin-bottom: 1.25rem;
        }
        .db-tile {
          display: flex; align-items: center; gap: 0.9rem; padding: 1.05rem 1.2rem;
          background: rgba(255, 255, 255, 0.93); border: 1px solid rgba(37, 99, 235, 0.1);
          border-radius: 1rem; box-shadow: 0 18px 40px -28px rgba(30, 58, 138, 0.5);
        }
        .db-tile-icon {
          display: flex; align-items: center; justify-content: center; flex: none;
          width: 2.6rem; height: 2.6rem; border-radius: 0.8rem; color: #1e3a8a;
          background: linear-gradient(145deg, #e0ebff, #c7dbff);
        }
        .db-tile-icon--accent { background: linear-gradient(145deg, #fef9c3, #fde047); }
        .db-tile-label { font-size: 0.8rem; color: #64748b; }
        .db-tile-value { font-size: 1.75rem; font-weight: 700; line-height: 1.15; color: #0f172a; }
        .db-tile-note { margin-top: 0.1rem; font-size: 0.75rem; color: #64748b; }
        .db-tile-body .db-skel { height: 2rem; }

        .db-card {
          margin-bottom: 1rem; padding: 1.2rem 1.4rem 1.3rem;
          background: rgba(255, 255, 255, 0.93); border: 1px solid rgba(37, 99, 235, 0.1);
          border-radius: 1.1rem; box-shadow: 0 24px 50px -34px rgba(30, 58, 138, 0.55);
        }
        .db-card-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
        .db-card-head h2 { font-size: 1rem; font-weight: 700; color: #1e3a8a; }
        .db-card-sub { font-size: 0.8rem; color: #64748b; }
        .db-link {
          display: inline-flex; align-items: center; gap: 0.3rem; cursor: pointer;
          font-size: 0.82rem; font-weight: 600; color: #2563eb; background: none; border: 0;
          border-radius: 0.4rem; transition: color 0.2s ease, gap 0.25s ease;
        }
        .db-link:hover { color: #1e3a8a; gap: 0.5rem; }

        .db-attn-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
        .db-attn-row {
          display: flex; align-items: center; gap: 0.9rem; padding: 0.7rem 0.9rem;
          background: #fffbea; border: 1px solid #f4e3a1; border-radius: 0.8rem;
        }
        .db-attn-num {
          flex: none; min-width: 2.2rem; padding: 0.15rem 0.5rem; text-align: center;
          font-size: 1rem; font-weight: 700; color: #1e293b; background: #facc15; border-radius: 9999px;
        }
        .db-attn-text { flex: 1 1 auto; font-size: 0.9rem; color: #1f2937; }

        .db-bar {
          display: flex; gap: 3px; height: 1.1rem; overflow: hidden; border-radius: 9999px;
          background: #eef2fb;
        }
        .db-seg { flex-basis: 0; min-width: 4px; height: 100%; }
        .db-legend {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr));
          gap: 0.9rem 1.25rem; margin-top: 1.1rem;
        }
        .db-leg { display: flex; align-items: flex-start; gap: 0.6rem; }
        .db-dot { flex: none; width: 0.7rem; height: 0.7rem; margin-top: 0.4rem; border-radius: 9999px; }
        .db-leg-num { font-size: 1.2rem; font-weight: 700; line-height: 1.2; color: #0f172a; }
        .db-leg-label { font-size: 0.78rem; color: #64748b; }


        /* list behind a number */
        .cm-backdrop { position: fixed; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(15, 23, 42, 0.45); }
        .cm-box { width: 100%; max-width: 38rem; max-height: 85vh; overflow-y: auto; background: #fff; border-radius: 1.1rem; padding: 1.25rem 1.4rem; box-shadow: 0 30px 70px -30px rgba(15, 23, 42, 0.6); }
        .cm-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 0.8rem; }
        .cm-head h2 { font-size: 1.05rem; font-weight: 700; color: #1e3a8a; }
        .cm-x { width: 2.25rem; height: 2.25rem; border: 0; border-radius: 0.6rem; background: #f1f5f9; font-size: 1.4rem; line-height: 1; cursor: pointer; }
        .cm-x:focus-visible, .cm-row:focus-visible { outline: 3px solid rgba(37, 99, 235, 0.45); outline-offset: 2px; }
        .cm-list { list-style: none; margin: 0; padding: 0; }
        .cm-row { display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.65rem 0.4rem; border: 0; border-top: 1px solid #e2e8f0; background: none; text-align: left; font: inherit; cursor: pointer; }
        .cm-row:hover { background: #f1f5fd; }
        .cm-main { min-width: 0; display: flex; flex-direction: column; }
        .cm-main b { font-size: 0.9rem; color: #0f172a; }
        .cm-main small { font-size: 0.76rem; color: #475569; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .cm-foot { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-top: 0.9rem; font-size: 0.8rem; color: #475569; }
        /* No staggered entrance on the dashboard: sidebar items, header and cards show instantly. */
        .fade-in-left, .fade-in-down { animation: none !important; opacity: 1 !important; }

        /* candidates by channel */
        .ch-sec { margin-bottom: 1.25rem; }
        .ch-head { display: flex; align-items: baseline; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.7rem; }
        .ch-head h2 { font-size: 1.1rem; font-weight: 700; color: #1e293b; }
        .ch-head span { font-size: 0.8rem; color: #475569; }
        .ch-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr)); gap: 1rem; }
        .ch-total { display: flex; align-items: baseline; gap: 0.5rem; margin: 0 0 0.6rem; min-height: 2.4rem; }
        .ch-total strong { font-size: 2.1rem; line-height: 1.1; font-weight: 700; color: #0f172a; }
        .ch-total span { font-size: 0.84rem; color: #475569; }
        .ch-stages { list-style: none; margin: 0 0 0.5rem; padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.35rem; }
        .ch-stage { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 0.1rem; padding: 0.4rem 0.2rem; border: 1px solid #e2e8f0; border-radius: 0.6rem; background: #f8fafc; cursor: pointer; font: inherit; }
        .ch-stage:hover { background: #eff6ff; border-color: #bfdbfe; }
        .ch-stage:focus-visible { outline: 3px solid rgba(37, 99, 235, 0.45); outline-offset: 2px; }
        .ch-stage b { font-size: 1.05rem; color: #0f172a; }
        .ch-stage span { font-size: 0.66rem; color: #475569; }
        .ch-note { margin: 0 0 0.5rem; font-size: 0.78rem; color: #475569; }
        /* two-column layout + the extra cards */
        .di-cols { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
        .di-stack { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
        @media (max-width: 1100px) { .di-cols { grid-template-columns: minmax(0, 1fr); } }
        .di-pill { flex: none; width: 4.4rem; text-align: center; border-radius: 99px; padding: 0.22rem 0; font-size: 0.7rem; font-weight: 700; }
        .di-pill--high { background: #fee2e2; color: #991b1b; }
        .di-pill--medium { background: #fef3c7; color: #92400e; }
        .di-pill--low { background: #dbeafe; color: #1e40af; }
        .di-sub { display: block; margin-top: 0.1rem; font-size: 0.76rem; color: #475569; }
        .di-count { margin-left: 0.5rem; padding: 0.05rem 0.5rem; border-radius: 99px; background: #e2e8f0; font-size: 0.75rem; font-weight: 700; color: #1e293b; }
        .di-chips { list-style: none; margin: 1rem 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
        .di-chips li { padding: 0.3rem 0.7rem; border-radius: 99px; background: #eff6ff; font-size: 0.78rem; color: #334155; }
        .di-chips b { color: #1e3a8a; }
        .di-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.1rem; }
        .di-row { min-width: 0; }
        .di-rowbtn { display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.5rem 0.4rem; background: none; border: 0; text-align: left; font: inherit; color: #1e293b; }
        button.di-rowbtn { cursor: pointer; border-radius: 0.6rem; }
        button.di-rowbtn:hover { background: #f1f5fd; }
        button.di-rowbtn:focus-visible { outline: 3px solid rgba(37, 99, 235, 0.45); outline-offset: 2px; }
        .di-rowmain { min-width: 0; display: flex; flex-direction: column; }
        .di-rowmain b { font-size: 0.88rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .di-rowmain small { font-size: 0.76rem; color: #475569; }
        .di-rowmain--wrap b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; white-space: normal; overflow: hidden; overflow-wrap: anywhere; line-height: 1.35; }
        .di-right { flex: none; font-size: 0.8rem; font-weight: 600; color: #1e3a8a; }
        .di-bars { display: flex; align-items: flex-end; gap: 3px; height: 6.2rem; }
        .di-bar { flex: 1; border-radius: 3px 3px 0 0; background: #bfdbfe; }
        .di-bar--new { background: #2563eb; }
        .di-axis { display: flex; justify-content: space-between; margin-top: 0.4rem; font-size: 0.72rem; color: #475569; }
        .di-note { margin-top: 0.6rem; font-size: 0.78rem; color: #475569; }
        .di-meter { padding: 0.3rem 0.4rem; }
        .di-meter p { display: flex; justify-content: space-between; gap: 0.75rem; margin: 0 0 0.3rem; font-size: 0.86rem; color: #1e293b; }
        .di-meter b { font-size: 0.8rem; font-weight: 600; color: #334155; }
        .di-meter i { display: block; height: 0.5rem; border-radius: 99px; background: #e2e8f0; overflow: hidden; }
        .di-meter u { display: block; height: 100%; border-radius: 99px; background: #2563eb; }
        .di-big { display: flex; align-items: baseline; gap: 0.5rem; margin: 0; }
        .di-big strong { font-size: 2rem; line-height: 1.1; font-weight: 700; color: #0f172a; }
        .di-big span { font-size: 0.86rem; color: #475569; }
        .db-grid { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 1rem; align-items: start; }
        @media (max-width: 1100px) { .db-grid { grid-template-columns: minmax(0, 1fr); } }

        .db-list { list-style: none; margin: 0; padding: 0; }
        .db-row {
          display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.2rem 0.75rem;
          padding: 0.75rem 0; border-top: 1px solid #edf1fb;
        }
        .db-row:first-child { border-top: 0; padding-top: 0.2rem; }
        .db-row-title { font-size: 0.9rem; font-weight: 600; color: #1f2937; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .db-row-meta { font-size: 0.75rem; color: #64748b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .db-row-count { font-size: 1rem; font-weight: 700; color: #1e3a8a; text-align: right; }
        .db-row-count span { font-size: 0.72rem; font-weight: 500; color: #64748b; }
        .db-meter { grid-column: 1 / -1; display: block; height: 0.4rem; overflow: hidden; border-radius: 9999px; background: #eef2fb; }
        .db-meter i {
          display: block; height: 100%; border-radius: inherit; min-width: 2px;
          background: linear-gradient(90deg, #2563eb, #60a5fa);
        }

        .db-person { display: flex; align-items: center; gap: 0.75rem; padding: 0.65rem 0; border-top: 1px solid #edf1fb; }
        .db-person:first-child { border-top: 0; padding-top: 0.2rem; }
        .db-person-body { flex: 1 1 auto; min-width: 0; }
        .db-avatar {
          display: flex; align-items: center; justify-content: center; flex: none;
          width: 2.25rem; height: 2.25rem; border-radius: 9999px;
          font-size: 0.75rem; font-weight: 700; color: #1e3a8a;
          background: radial-gradient(circle at 30% 30%, #ffffff, #fef9c3 60%, #facc15);
          box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12);
        }

        .db-match { flex: none; width: 6.5rem; display: grid; gap: 0.3rem; text-align: right; }
        .db-match-num { font-size: 0.95rem; font-weight: 700; color: #15803d; }

        .db-chip {
          flex: none; padding: 0.15rem 0.6rem; border-radius: 9999px;
          font-size: 0.68rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;
          color: #475569; background: #f1f5f9;
        }
        .db-chip--applied { color: #1d4ed8; background: #dbeafe; }
        .db-chip--shortlisted { color: #854d0e; background: #fef9c3; }
        .db-chip--interview { color: #6d28d9; background: #ede9fe; }
        .db-chip--selected { color: #15803d; background: #dcfce7; }
        .db-chip--rejected { color: #b91c1c; background: #fee2e2; }

        .db-empty { padding: 0.5rem 0; font-size: 0.85rem; color: #64748b; max-width: 36rem; }

        .db-skel {
          display: block; width: 4rem; height: 1.6rem; border-radius: 0.5rem;
          background: linear-gradient(90deg, #eef2fb 25%, #f8faff 50%, #eef2fb 75%);
          background-size: 200% 100%; animation: dbShimmer 1.3s linear infinite;
        }
        .db-skel-list { display: grid; gap: 0.75rem; }
        .db-skel-list .db-skel { width: 100%; height: 2.4rem; }

        @keyframes dbIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes dbReveal { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
        @keyframes dbShimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

        @media (prefers-reduced-motion: reduce) {
          .db-tile, .db-bar, .db-skel { animation: none !important; }
          .db-btn, .db-link { transition-duration: 0.01ms !important; }
        }
      `}</style>
    </div>
  );
}

export default Dashboard;
