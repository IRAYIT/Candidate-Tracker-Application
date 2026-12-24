import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  MagnifyingGlassIcon,
  AdjustmentsHorizontalIcon,
  ChartBarIcon,
  UsersIcon,
  UserPlusIcon,
  BriefcaseIcon,
  PlusIcon,
  DocumentTextIcon,
  IdentificationIcon,
  PencilSquareIcon,
  KeyIcon,
  ClockIcon,
  BuildingOffice2Icon,
  CalendarDaysIcon,
} from "@heroicons/react/24/outline";

// POST /api/v1/search/suggest  ->  { candidates, openings, users }
const API = "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net";
const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;
const LIMIT = 5;
const NO_HITS = { candidates: [], openings: [], users: [], vendorCandidates: [] };

const GROUPS = [
  { key: "pages", label: "Pages and actions" },
  { key: "candidates", label: "Candidates" },
  { key: "openings", label: "Openings" },
  { key: "users", label: "Users" },
  { key: "vendorCandidates", label: "Vendor candidates" },
];

// roles: 1 = Admin, 2 = HR, 3 = Manager, 4 = Employee (same as the Sidebar)
const PAGES = [
  { title: "Dashboard", sub: "Page", path: "/dashboard", icon: ChartBarIcon, roles: "1234", k: "home overview" },
  { title: "Manage users", sub: "Page", path: "/manageresources", icon: UsersIcon, roles: "123", k: "employees team people" },
  { title: "Add user", sub: "Create a user", path: "/addresource", icon: UserPlusIcon, roles: "12", k: "new employee create" },
  { title: "Current job openings", sub: "Page", path: "/current_openings", icon: BriefcaseIcon, roles: "1234", k: "jobs vacancies positions" },
  { title: "Add opening", sub: "Create a job opening", path: "/addopening", icon: PlusIcon, roles: "12", k: "new job vacancy create" },
  { title: "Job applied candidates", sub: "Page", path: "/applied-candidates", icon: DocumentTextIcon, roles: "123", k: "applicants applications resumes cv" },
  { title: "My profile", sub: "Account", path: "/myprofile", icon: IdentificationIcon, roles: "1234", k: "account" },
  { title: "Edit profile", sub: "Account", path: "/editprofile", icon: PencilSquareIcon, roles: "1234", k: "account email name" },
  { title: "Change password", sub: "Account", path: "/change-password", icon: KeyIcon, roles: "1234", k: "account security" },
  { title: "Activity", sub: "Page", path: "/activity", icon: ClockIcon, roles: "1", k: "log history audit notifications" },
  { title: "Employee referrals", sub: "Page", path: "/employee-referrals", icon: UserPlusIcon, roles: "12", k: "referred referral employees" },
  { title: "Vendors", sub: "Page", path: "/vendors", icon: BuildingOffice2Icon, roles: "12", k: "vendor candidates agency submitted" },
  { title: "Calendar", sub: "Page", path: "/calendar", icon: CalendarDaysIcon, roles: "1", k: "events schedule meetings interviews" },
];

const initialsOf = (a, b) => `${(a || "")[0] || ""}${(b || "")[0] || ""}`.toUpperCase() || "?";
const fullName = (a, b) => `${a || ""} ${b || ""}`.trim();

function Chip({ status }) {
  if (!status) return null;
  return <span className={`gs-chip gs-chip--${String(status).toLowerCase()}`}>{status}</span>;
}

// Highlights the first match. Plain React nodes (no HTML injection), because
// candidate names and e-mails come from the public apply form.
function Mark({ text, term }) {
  const s = String(text ?? "");
  const i = term ? s.toLowerCase().indexOf(term.toLowerCase()) : -1;
  if (i < 0) return <>{s}</>;
  return (
    <>
      {s.slice(0, i)}
      <mark>{s.slice(i, i + term.length)}</mark>
      {s.slice(i + term.length)}
    </>
  );
}

// onAdvanced is optional: the Advanced button only shows when it is passed (step 2).
function GlobalSearch({ onAdvanced }) {
  const navigate = useNavigate();
  const permissionid = localStorage.getItem("permissionid") || "";
  const staff = permissionid === "1" || permissionid === "2" || permissionid === "3";

  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [hits, setHits] = useState(NO_HITS);
  const [hitsFor, setHitsFor] = useState("");
  const [failed, setFailed] = useState(false);
  const boxRef = useRef(null);
  const inputRef = useRef(null);
  const keyNav = useRef(false);

  const term = q.trim();

  // Debounced lookup; a newer keystroke cancels the older request.
  // Old results stay on screen until the new ones arrive, so nothing flickers.
  useEffect(() => {
    if (term.length < MIN_CHARS) {
      setHits(NO_HITS);
      setHitsFor("");
      setFailed(false);
      return undefined;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await axios.post(
          `${API}/api/v1/search/suggest`,
          { q: term, limit: LIMIT },
          { signal: ctrl.signal }
        );
        setHits({
          candidates: data?.candidates || [],
          openings: data?.openings || [],
          users: data?.users || [],
          vendorCandidates: data?.vendorCandidates || [],
        });
        setHitsFor(term);
        setFailed(false);
        setActive(0);
      } catch (e) {
        if (!axios.isCancel(e)) setFailed(true);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [term]);

  // Page shortcuts are matched in the browser (instant), limited to the user's role.
  const pages = useMemo(() => {
    if (term.length < MIN_CHARS || !permissionid) return [];
    const s = term.toLowerCase();
    return PAGES.filter(
      (p) => p.roles.includes(permissionid) && `${p.title} ${p.sub} ${p.k}`.toLowerCase().includes(s)
    ).slice(0, 4);
  }, [term, permissionid]);

  const rows = useMemo(() => {
    const out = [];
    pages.forEach((d) => out.push({ type: "pages", id: `p-${d.path}`, data: d }));
    hits.candidates.forEach((d) => out.push({ type: "candidates", id: `c-${d.id}`, data: d }));
    hits.openings.forEach((d) => out.push({ type: "openings", id: `o-${d.id}`, data: d }));
    if (permissionid === "1") {
      hits.users.forEach((d) => out.push({ type: "users", id: `u-${d.id}`, data: d }));
    }
    if (permissionid === "1" || permissionid === "2") {
      hits.vendorCandidates.forEach((d) => out.push({ type: "vendorCandidates", id: `v-${d.id}`, data: d }));
    }
    return out;
  }, [pages, hits, permissionid]);

  const act = rows.length ? Math.min(active, rows.length - 1) : -1;
  const showPop = open && term.length > 0;
  const searching = !failed && hitsFor !== term;

  // Close on outside click; Ctrl/Cmd + K focuses the box.
  useEffect(() => {
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Keep the keyboard-selected row visible (mouse hover never scrolls).
  useEffect(() => {
    if (!showPop || act < 0 || !keyNav.current) return;
    keyNav.current = false;
    document.getElementById(`gs-opt-${act}`)?.scrollIntoView({ block: "nearest" });
  }, [act, showPop]);

    // Same route + new record: React Router keeps the page mounted, so the page
  // never re-reads its stored id. In that case reload; otherwise navigate normally.
  const go = (path) => {
    const here = window.location.pathname.toLowerCase().replace(/\/$/, "");
    if (here === path.toLowerCase()) {
      window.location.assign(path);
    } else {
      navigate(path);
    }
  };

  // Each result opens through the same keys the existing pages already read.
  const openRow = (row) => {
    const d = row.data;
    setOpen(false);
    setQ("");
    if (row.type === "pages") {
      if (d.path === "/applied-candidates") {
        localStorage.removeItem("filter_opening_id");
        localStorage.removeItem("filter_opening_name");
        localStorage.removeItem("filter_status");
      }
      go(d.path);
    } else if (row.type === "candidates") {
      localStorage.setItem("view_candidate_id", d.id);
      localStorage.setItem("view_deleted_candidate", "false");
      go("/candidate-view");
    } else if (row.type === "openings") {
      localStorage.setItem("dashboard_opening_id", d.id);
      go("/opening-dashboard");
    } else if (row.type === "vendorCandidates") {
      localStorage.setItem("view_vendor_candidate_id", d.id);
      localStorage.setItem("view_vendor_deleted", "false");
      go("/vendor-candidate-view");
    } else {
      localStorage.setItem("overview_user_id", d.id);
      go("/user-overview");
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!rows.length) return;
      e.preventDefault();
      keyNav.current = true;
      setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (Math.min(i, rows.length - 1) + step + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      if (showPop && rows[act]) {
        e.preventDefault();
        openRow(rows[act]);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const renderRow = (r, i) => {
    const d = r.data;
    const hq = r.type === "pages" ? term : hitsFor;
    let lead;
    let title;
    let sub;
    let right = null;

    if (r.type === "pages") {
      const Icon = d.icon;
      lead = (
        <span className="gs-ic">
          <Icon />
        </span>
      );
      title = d.title;
      sub = d.sub;
    } else if (r.type === "candidates") {
      lead = <span className="gs-av">{initialsOf(d.firstName, d.lastName)}</span>;
      title = fullName(d.firstName, d.lastName);
      sub = `${d.email || ""}${d.openingName ? ` · ${d.openingName}` : ""}`;
      right = (
        <>
          {Number(d.matchPercentage) > 0 && <span className="gs-match">{Math.round(d.matchPercentage)}%</span>}
          <Chip status={d.status} />
        </>
      );
    } else if (r.type === "openings") {
      lead = (
        <span className="gs-ic">
          <BriefcaseIcon />
        </span>
      );
      title = d.name;
      sub = [d.location, d.applied != null ? `${d.applied} applied` : ""].filter(Boolean).join(" · ");
      right = <Chip status={d.status} />;
    } else if (r.type === "vendorCandidates") {
      lead = <span className="gs-av">{initialsOf(d.firstName, d.lastName)}</span>;
      title = fullName(d.firstName, d.lastName);
      sub = [d.email, d.vendorOrganization, d.openingName].filter(Boolean).join(" · ");
      right = <Chip status={d.status} />;
    } else {
      lead = <span className="gs-av">{initialsOf(d.firstName, d.lastName)}</span>;
      title = fullName(d.firstName, d.lastName);
      sub = [d.skill, d.role].filter(Boolean).join(" · ");
      right = <Chip status={d.status} />;
    }

    return (
      <div
        key={r.id}
        id={`gs-opt-${i}`}
        role="option"
        aria-selected={i === act}
        className={`gs-row${i === act ? " gs-row--on" : ""}`}
        onMouseEnter={() => setActive(i)}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => openRow(r)}
      >
        {lead}
        <div className="gs-body">
          <p className="gs-title">
            <Mark text={title} term={hq} />
          </p>
          {sub && (
            <p className="gs-sub">
              <Mark text={sub} term={hq} />
            </p>
          )}
        </div>
        {right && <div className="gs-right">{right}</div>}
      </div>
    );
  };

  let body;
  if (term.length < MIN_CHARS) {
    body = <p className="gs-note">Type at least 2 characters to see suggestions.</p>;
  } else if (rows.length > 0) {
    body = (
      <>
        <div id="gs-list" role="listbox">
          {GROUPS.map((g) => {
            const items = rows.filter((r) => r.type === g.key);
            if (items.length === 0) return null;
            const label = g.key === "users" && permissionid === "3" ? "Users (your team)" : g.label;
            return (
              <div key={g.key} role="group" aria-label={label}>
                <p className="gs-gh">{label}</p>
                {items.map((r) => renderRow(r, rows.indexOf(r)))}
              </div>
            );
          })}
        </div>
        <div className="gs-foot">
          <span>↑ ↓ to move · Enter to open · Esc to close</span>
          <span>{failed ? "Some results couldn’t load" : searching ? "Searching…" : ""}</span>
        </div>
      </>
    );
  } else if (failed) {
    body = <p className="gs-note">Couldn’t search right now. Try again.</p>;
  } else if (!searching) {
    body = <p className="gs-note">No matches for “{term}”. Try a skill, name, or email.</p>;
  } else {
    body = <p className="gs-note">Searching…</p>;
  }

  return (
    <div className="gs" ref={boxRef}>
      <div className="gs-bar">
        <div className="gs-field">
          <MagnifyingGlassIcon className="gs-ico" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="gs-input rt-bare"
            value={q}
            maxLength={80}
            autoComplete="off"
            spellCheck={false}
            placeholder={staff ? "Search candidates, job openings, users and pages" : "Search job openings and pages"}
            aria-label="Search"
            role="combobox"
            aria-expanded={showPop}
            aria-controls="gs-list"
            aria-autocomplete="list"
            aria-activedescendant={showPop && act >= 0 ? `gs-opt-${act}` : undefined}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              setActive(0);
            }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onKeyDown={onKeyDown}
          />
        </div>
        {onAdvanced && (
          <button type="button" className="gs-adv" onClick={onAdvanced}>
            <AdjustmentsHorizontalIcon className="gs-adv-ico" />
            Advanced
          </button>
        )}
      </div>

      {showPop && <div className="gs-pop">{body}</div>}

      <style>{`
        .gs { position: relative; z-index: 30; }
        .gs-bar { display: flex; align-items: center; gap: 0.6rem; }
        .gs-field { position: relative; flex: 1 1 auto; min-width: 0; }
        .gs-ico { position: absolute; left: 0.85rem; top: 50%; width: 1.15rem; height: 1.15rem; transform: translateY(-50%); color: #64748b; pointer-events: none; }
        .gs-input {
          width: 100%; box-sizing: border-box; padding: 0.7rem 1rem 0.7rem 2.6rem;
          font-size: 0.92rem; color: #1e293b; background: #fff;
          border: 1.5px solid #c9d7f2; border-radius: 0.8rem; outline: none;
          box-shadow: 0 14px 30px -24px rgba(30, 58, 138, 0.55);
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .gs-input::placeholder { color: #94a3b8; }
        .gs-input:hover { border-color: #3b82f6; }
        .gs-input:focus { border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2); }
        .gs-kbd {
          position: absolute; right: 0.8rem; top: 50%; transform: translateY(-50%);
          padding: 0.1rem 0.45rem; font-size: 0.7rem; font-weight: 600; color: #64748b;
          background: #f1f5fd; border: 1px solid #dbe5f8; border-radius: 0.4rem; pointer-events: none;
        }
        .gs-adv {
          display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.62rem 1rem;
          font-size: 0.85rem; font-weight: 600; color: #1e3a8a; background: #fff; border: 0;
          border-radius: 0.7rem; box-shadow: inset 0 0 0 1.5px #c9d7f2; cursor: pointer;
          transition: background-color 0.2s ease, box-shadow 0.2s ease;
        }
        .gs-adv:hover { background: #eef3fd; box-shadow: inset 0 0 0 1.5px #6b9bf0; }
        .gs-adv:focus-visible { outline: 3px solid rgba(37, 99, 235, 0.45); outline-offset: 2px; }
        .gs-adv-ico { width: 1.05rem; height: 1.05rem; }

        .gs-pop {
          position: absolute; left: 0; right: 0; top: calc(100% + 0.4rem);
          max-height: min(26rem, 70vh); overflow-y: auto; background: #fff;
          border: 1px solid rgba(37, 99, 235, 0.14); border-radius: 1rem;
          box-shadow: 0 28px 56px -28px rgba(30, 58, 138, 0.55);
        }
        .gs-gh { margin: 0; padding: 0.7rem 1rem 0.25rem; font-size: 0.75rem; font-weight: 600; color: #64748b; }
        .gs-row { display: flex; align-items: center; gap: 0.75rem; padding: 0.55rem 1rem; cursor: pointer; }
        .gs-row--on { background: #f1f5fd; }
        .gs-ic, .gs-av { display: flex; align-items: center; justify-content: center; flex: none; width: 2rem; height: 2rem; }
        .gs-ic { border-radius: 0.6rem; color: #1e3a8a; background: linear-gradient(145deg, #e0ebff, #c7dbff); }
        .gs-ic svg { width: 1rem; height: 1rem; }
        .gs-av {
          border-radius: 9999px; font-size: 0.7rem; font-weight: 700; color: #1e3a8a;
          background: radial-gradient(circle at 30% 30%, #ffffff, #fef9c3 60%, #facc15);
          box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.12);
        }
        .gs-body { flex: 1 1 auto; min-width: 0; }
        .gs-title, .gs-sub { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .gs-title { font-size: 0.88rem; font-weight: 600; color: #1f2937; }
        .gs-sub { font-size: 0.75rem; color: #64748b; }
        .gs mark { color: inherit; background: #fef08a; border-radius: 0.2rem; }
        .gs-right { display: flex; align-items: center; gap: 0.6rem; flex: none; }
        .gs-match { font-size: 0.8rem; font-weight: 700; color: #15803d; }
        .gs-chip {
          padding: 0.15rem 0.6rem; border-radius: 9999px; font-size: 0.66rem; font-weight: 700;
          letter-spacing: 0.04em; text-transform: uppercase; color: #475569; background: #f1f5f9;
        }
        .gs-chip--applied { color: #1d4ed8; background: #dbeafe; }
        .gs-chip--shortlisted { color: #854d0e; background: #fef9c3; }
        .gs-chip--interview { color: #6d28d9; background: #ede9fe; }
        .gs-chip--selected, .gs-chip--active { color: #15803d; background: #dcfce7; }
        .gs-chip--rejected, .gs-chip--terminated { color: #b91c1c; background: #fee2e2; }
        .gs-note { margin: 0; padding: 0.9rem 1rem; font-size: 0.85rem; color: #64748b; }
        .gs-foot {
          display: flex; justify-content: space-between; gap: 1rem; padding: 0.55rem 1rem;
          border-top: 1px solid #edf1fb; font-size: 0.72rem; color: #64748b;
        }
        @media (max-width: 640px) {
          .gs-foot span:first-child { display: none; }
        }
      `}</style>
    </div>
  );
}

export default GlobalSearch;