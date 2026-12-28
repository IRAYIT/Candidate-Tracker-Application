import { useEffect, useState } from "react"
import { useNavigate, useLocation } from "react-router-dom";
import { useIntro, phase } from "./chromeMotion";
import { UsersIcon, BriefcaseIcon, DocumentTextIcon, IdentificationIcon, Squares2X2Icon, ChartBarIcon, ArrowRightOnRectangleIcon, ClockIcon, CalendarDaysIcon,UserPlusIcon, BuildingOffice2Icon } from "@heroicons/react/24/outline";
import { clearSession } from "./setupAuth";
import LogoutConfirm from "./components/LogoutConfirm";

// Permission IDs: 1 = Admin, 2 = HR, 3 = Manager, 4 = Employee
//
// `matchPaths` lists every route that belongs to this module — the list
// page itself plus its add/edit/view sub-pages — so the parent nav item
// stays highlighted while the user is anywhere inside that module.
// If you add new sub-pages (e.g. a new "Add User" route), add its path
// here too.

const PERMISSIONS = {
  "1": [ // Admin — view, edit, delete
    {
      title: 'DASHBOARD',
      path: '/dashboard',
      matchPaths: ['/dashboard'],
    },
    {
      title: 'MANAGE USERS',
      path: '/manageresources',
      matchPaths: ['/manageresources', '/addresource', '/edit_resource', '/view_resource', '/adduser', '/edit_user', '/view_user'],
    },
    {
      title: 'CURRENT JOB OPENINGS',
      path: '/current_openings',
      matchPaths: ['/current_openings', '/addopening', '/edit_opening', '/view_opening'],
    },
    // { title: 'MANAGE PROJECTS', path: '/manageprojects' },
    {
      title: 'JOB APPLIED CANDIDATES',
      path: '/applied-candidates',
      matchPaths: ['/applied-candidates'],
    },
    {
      title: 'EMPLOYEE REFERRALS',
      path: '/employee-referrals',
      matchPaths: ['/employee-referrals'],
    },
    {
      title: 'VENDORS',
      path: '/vendors',
      matchPaths: ['/vendors'],
    },
    { title: 'INTERNS', path: '/interns', matchPaths: ['/interns'] },
    {
      title: 'ACTIVITY',
      path: '/activity',
      matchPaths: ['/activity'],
    },
  ],
  "2": [ // HR — view, edit
    {
      title: 'DASHBOARD',
      path: '/dashboard',
      matchPaths: ['/dashboard'],
    },
    {
      title: 'MANAGE USERS',
      path: '/manageresources',
      matchPaths: ['/manageresources', '/addresource', '/edit_resource', '/view_resource', '/adduser', '/edit_user', '/view_user'],
    },
    {
      title: 'CURRENT JOB OPENINGS',
      path: '/current_openings',
      matchPaths: ['/current_openings', '/addopening', '/edit_opening', '/view_opening'],
    },
    // { title: 'MANAGE PROJECTS', path: '/manageprojects' },
    {
      title: 'JOB APPLIED CANDIDATES',
      path: '/applied-candidates',
      matchPaths: ['/applied-candidates'],
    },
    {
      title: 'EMPLOYEE REFERRALS',
      path: '/employee-referrals',
      matchPaths: ['/employee-referrals'],
    },
    { title: 'INTERNS', path: '/interns', matchPaths: ['/interns'] },
    {
      title: 'VENDORS',
      path: '/vendors',
      matchPaths: ['/vendors'],
    },
  ],
  "3": [ // Manager — view, edit
    {
      title: 'DASHBOARD',
      path: '/dashboard',
      matchPaths: ['/dashboard'],
    },
    {
      title: 'MANAGE USERS',
      path: '/manageresources',
      matchPaths: ['/manageresources', '/addresource', '/edit_resource', '/view_resource', '/adduser', '/edit_user', '/view_user'],
    },
    {
      title: 'CURRENT JOB OPENINGS',
      path: '/current_openings',
      matchPaths: ['/current_openings', '/addopening', '/edit_opening', '/view_opening'],
    },
    // { title: 'MANAGE PROJECTS', path: '/manageprojects' },
    {
      title: 'JOB APPLIED CANDIDATES',
      path: '/applied-candidates',
      matchPaths: ['/applied-candidates'],
    },
    {
      title: 'EMPLOYEE REFERRALS',
      path: '/employee-referrals',
      matchPaths: ['/employee-referrals'],
    },
    {
      title: 'VENDORS',
      path: '/vendors',
      matchPaths: ['/vendors'],
    },
  ],
  "4": [ // Employee — view only (own profile + openings + projects + applied)
    {
      title: 'DASHBOARD',
      path: '/dashboard',
      matchPaths: ['/dashboard'],
    },
    {
      title: 'MY PROFILE',
      path: '/manageresources',
      matchPaths: ['/manageresources', '/view_resource', '/view_user'],
    },
    {
      title: 'CURRENT JOB OPENINGS',
      path: '/current_openings',
      matchPaths: ['/current_openings', '/view_opening'],
    },
    // { title: 'MY PROJECTS', path: '/manageprojects' },
  ],
};

// Purely presentational — maps each nav title to an icon for the sidebar.
// Doesn't touch PERMISSIONS or any routing/matching logic.
const ICON_MAP = {
  'DASHBOARD': ChartBarIcon,
  'MANAGE USERS': UsersIcon,
  'MY PROFILE': IdentificationIcon,
  'CURRENT JOB OPENINGS': BriefcaseIcon,
  'JOB APPLIED CANDIDATES': DocumentTextIcon,
  'EMPLOYEE REFERRALS': UserPlusIcon,
  'VENDORS': BuildingOffice2Icon,
  'ACTIVITY': ClockIcon,
};

function Sidebar() {
  const [sidebarItems, setSidebarItems] = useState(
    () => PERMISSIONS[localStorage.getItem("permissionid")] ?? []
  );
  const navigate = useNavigate();
  const location = useLocation();
  const intro = useIntro("sidebar");
  const userEmail = localStorage.getItem("userEmail") || "";
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    const permissionId = localStorage.getItem("permissionid");
    setSidebarItems(PERMISSIONS[permissionId] ?? []);
  }, []);

  return (
    <div className="sb-scene p-4 flex flex-col h-full min-h-screen relative overflow-hidden">
      {/* Ambient floating blobs — decorative only */}
      <div className="sb-blob sb-blob-a" style={phase(8)} />
      <div className="sb-blob sb-blob-b" style={phase(10)} />
      <div className="sb-blob sb-blob-c" style={phase(11)} />

      <div
        className={`sb-brand-wrap relative z-10 mb-6 ${intro ? "fade-in-left" : ""}`}
        role="link"
        tabIndex={0}
        aria-label="Go to dashboard"
        onClick={() => navigate("/dashboard")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            navigate("/dashboard");
          }
        }}
      >
        <div className="sb-brand-icon" style={phase(3.5)}>
          <Squares2X2Icon className="w-5 h-5" />
        </div>
        <p className="sb-brand text-lg font-bold" style={phase(4)}>CANDIDATE TRACKER</p>
      </div>

      <div className="relative z-10 flex flex-col gap-1">
        {sidebarItems.map((item, ind) => {
          // Stay highlighted for the module's own page and any of its
          // registered sub-pages (add/edit/view), not just an exact match.
          const matchPaths = item.matchPaths ?? [item.path];
          const isActive = matchPaths.includes(location.pathname);
          const ItemIcon = ICON_MAP[item.title] ?? Squares2X2Icon;

          const handleClick = () => {
            // The "Applied" count link on Current Job Openings stashes an
            // opening filter in localStorage so Applied Candidates opens
            // pre-filtered. That filter should only apply for that one
            // entry point — navigating here from the sidebar means the
            // user wants to see every candidate, so clear any leftover
            // filter first.
            if (item.path === '/applied-candidates' || item.path === '/employee-referrals') {
              localStorage.removeItem("filter_opening_id");
              localStorage.removeItem("filter_opening_name");
              localStorage.removeItem("filter_status");
            }
            navigate(item.path);
          };

          return (
            <div
              key={ind}
              onClick={handleClick}
              style={intro ? { animationDelay: `${0.1 + ind * 0.07}s` } : undefined}
              className={`sb-item ${intro ? "fade-in-left" : ""} flex items-center gap-3 cursor-pointer font-bold py-3 px-3 rounded-xl ${isActive ? "sb-item-active" : ""}`}
            >
              <span className="sb-item-icon">
                <ItemIcon className="w-5 h-5" />
              </span>
              <p
                style={{ color: isActive ? '#1e3a8a' : '#111827' }}
                onMouseEnter={e => e.target.style.color = '#1e3a8a'}
                onMouseLeave={e => e.target.style.color = isActive ? '#1e3a8a' : '#111827'}
                className="transition-colors text-sm leading-snug"
              >
                {item.title}
              </p>
            </div>
          );
        })}
      </div>

      <div className="sb-me relative z-10 mt-auto">
      <div className="sb-me-line" />
      <div className="sb-me-head">
          <p className="sb-me-label">SIGNED IN AS</p>
          <button
            type="button"
            className="sb-me-logout"
            aria-label="Log out"
            title="Log out"
            onClick={() => setConfirmLogout(true)}
          >
            <ArrowRightOnRectangleIcon className="w-5 h-5" />
          </button>
        </div>
        <p className="sb-me-email" title={userEmail}>{userEmail || "Signed in"}</p>
      </div>

      {confirmLogout && (
        <LogoutConfirm
          onCancel={() => setConfirmLogout(false)}
          onConfirm={() => { clearSession(); navigate("/"); }}
        />
      )}

      <style>{`
                .sb-scene {
          background: linear-gradient(180deg, #3b82f6 0%, #4f93f7 50%, #60a5fa 100%);
          box-shadow: 4px 0 24px -12px rgba(30, 58, 138, 0.35);
        }
        /* thin yellow accent on the right edge, fading at top and bottom */
        .sb-scene::after {
          content: '';
          position: absolute;
          top: 0; right: 0; bottom: 0;
          width: 2px;
          background: linear-gradient(180deg, rgba(250, 204, 21, 0), rgba(250, 204, 21, 0.9) 50%, rgba(250, 204, 21, 0));
          pointer-events: none;
        }
        @keyframes sbPan {
          0%, 100% { background-position: 0% 0%; }
          50% { background-position: 100% 100%; }
        }

                .sb-blob {
          position: absolute;
          border-radius: 9999px;
          filter: blur(55px);
          opacity: 0.22;
          pointer-events: none;
        }
        .sb-blob-a { width: 200px; height: 200px; background: #ffffff; top: -60px; left: -60px; animation: sbFloat 8s ease-in-out infinite; }
        .sb-blob-b { width: 160px; height: 160px; background: #bfdbfe; bottom: 15%; right: -50px; animation: sbFloat 10s ease-in-out infinite reverse; }
        .sb-blob-c { width: 140px; height: 140px; background: #dbeafe; bottom: -40px; left: 20%; animation: sbFloat 11s ease-in-out infinite; opacity: 0.2; }
        @keyframes sbFloat {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(12px, -20px) scale(1.08); }
        }

        .sb-brand-wrap {
          display: flex;
          align-items: center;
          gap: 10px;
          cursor: pointer;
        }
        .sb-brand-wrap:focus-visible { outline: 3px solid #facc15; outline-offset: 4px; border-radius: 0.75rem; }
        .sb-brand-icon {
          width: 32px; height: 32px;
          border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
          background: rgba(255, 255, 255, 0.25);
          color: #fff7d6;
          box-shadow: 0 0 0 1px rgba(255,255,255,0.3) inset;
          animation: brandIconGlow 3.5s ease-in-out infinite;
          transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .sb-brand-icon:hover {
          transform: scale(1.1) rotate(-8deg);
        }
        @keyframes brandIconGlow {
          0%, 100% { box-shadow: 0 0 0 1px rgba(255,255,255,0.3) inset, 0 0 0px rgba(250, 204, 21, 0); }
          50% { box-shadow: 0 0 0 1px rgba(255,255,255,0.3) inset, 0 0 14px rgba(250, 204, 21, 0.6); }
        }

        .sb-brand {
          background: linear-gradient(90deg, #ffffff, #fff7d6 50%, #ffffff);
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: brandShine 4s ease-in-out infinite;
        }
        @keyframes brandShine {
          0%, 100% { background-position: 0% center; }
          50% { background-position: 100% center; }
        }

        .fade-in-left {
          opacity: 0;
          animation: fadeInLeft 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes fadeInLeft {
          0% { opacity: 0; transform: translateX(-14px); }
          100% { opacity: 1; transform: translateX(0); }
        }

        .sb-item {
          position: relative;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid transparent;
          transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
        }
        .sb-item::before {
          content: '';
          position: absolute;
          left: -4px; top: 50%;
          width: 4px; height: 0;
          background: #facc15;
          border-radius: 4px;
          transform: translateY(-50%);
          box-shadow: 0 0 10px rgba(250, 204, 21, 0.7);
          transition: height 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .sb-item-icon {
          display: flex; align-items: center; justify-content: center;
          width: 30px; height: 30px;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.2);
          color: #1e3a8a;
          flex-shrink: 0;
          transition: background-color 0.25s ease, transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), color 0.25s ease;
        }
        .sb-item:hover {
          background: rgba(255, 255, 255, 0.22);
          border-color: rgba(255, 255, 255, 0.35);
          transform: translateX(3px);
          box-shadow: 0 8px 20px -10px rgba(30, 58, 138, 0.4);
        }
        .sb-item:hover::before {
          height: 55%;
        }
        .sb-item:hover .sb-item-icon {
          background: rgba(255, 255, 255, 0.45);
          transform: scale(1.08);
        }
        .sb-item-active {
          background: rgba(255, 255, 255, 0.3);
          border-color: rgba(255, 255, 255, 0.5);
          box-shadow: 0 8px 24px -10px rgba(30, 58, 138, 0.5);
        }
        .sb-item-active::before {
          height: 65%;
        }
        .sb-item-active .sb-item-icon {
          background: #facc15;
          color: #1e3a8a;
        }

        .sb-me-line { height: 1px; margin-bottom: 0.75rem; background: rgba(255, 255, 255, 0.35); }
        .sb-me-head { display: flex; align-items: center; justify-content: space-between; gap: 0.6rem; }
        .sb-me-label { font-size: 0.65rem; font-weight: 600; letter-spacing: 0.06em; color: rgba(15, 23, 42, 0.75); }
        .sb-me-email {
          margin-top: 0.15rem; font-size: 0.8rem; font-weight: 600; color: #0f172a;
          overflow-wrap: anywhere;
        }
        .sb-me-logout {
          flex: none; display: inline-flex; align-items: center; justify-content: center;
          width: 2.1rem; height: 2.1rem; border: 0; border-radius: 0.6rem; cursor: pointer;
          color: #0f172a; background: rgba(255, 255, 255, 0.4);
          transition: background-color 0.2s ease, color 0.2s ease, transform 0.25s ease;
        }
        .sb-me-logout:hover { background: #fff; color: #dc2626; transform: translateY(-1px); }
        .sb-me-logout:focus-visible { outline: 3px solid #facc15; outline-offset: 2px; }
        @media (max-width: 900px) {
          .sb-me-label, .sb-me-email { display: none; }
          .sb-me-head { justify-content: center; }
        }

        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </div>
  );
}

export default Sidebar;