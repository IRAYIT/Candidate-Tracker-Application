import { useEffect,useState ,useRef} from "react";
import { Bars3Icon, XMarkIcon, UserIcon, PencilSquareIcon, KeyIcon, ArrowRightOnRectangleIcon, CalendarDaysIcon } from "@heroicons/react/24/outline";
import { useNavigate } from "react-router-dom";
import { useIntro, phase } from "./chromeMotion";
import { clearSession } from "./setupAuth";
import LogoutConfirm from "./components/LogoutConfirm";
import GlobalSearch from "./GlobalSearch";
import NotificationBell from "./NotificationBell";
import CalendarButton from "./CalendarButton";

const ROLE_NAMES = { "1": "Admin", "2": "HR", "3": "Manager", "4": "Employee" };

function Header()
{
const [role,setRole]=useState(() => ROLE_NAMES[localStorage.getItem("permissionid")] ?? "Applicant");
const [resourcename,setResourcename]=useState(() => `${localStorage.getItem("firstName")} ${localStorage.getItem("lastName")}`);
const [isOpen, setIsOpen] = useState(false);
const [confirmLogout, setConfirmLogout] = useState(false);
const menuRef = useRef(null);
const navigate=useNavigate();
const intro = useIntro("header");
useEffect(() => {
const temp_permissionid = localStorage.getItem("permissionid");
const temp_firstname = localStorage.getItem("firstName");
const temp_lastname = localStorage.getItem("lastName");
setResourcename(`${temp_firstname} ${temp_lastname}`);

// Updated mapping: 1=Admin, 2=HR, 3=Manager, 4=Employee
const roleMap = {
"1": "Admin",
"2": "HR",
"3": "Manager",
"4": "Employee",
    };
setRole(roleMap[temp_permissionid] ?? "Applicant");

const handleClickOutside = (event) => {
if (menuRef.current && !menuRef.current.contains(event.target)) {
setIsOpen(false);
        }
    };
document.addEventListener("mousedown", handleClickOutside);
return () => document.removeEventListener("mousedown", handleClickOutside);
}, []);
const toggleMenu = () => setIsOpen(!isOpen);

// Purely presentational — derives initials from the already-loaded name for the avatar badge.
const initials = resourcename
  .split(" ")
  .filter(Boolean)
  .map((n) => n[0])
  .join("")
  .slice(0, 2)
  .toUpperCase();

return(
<div className="hdr-scene sticky top-0 z-50 flex items-center justify-between px-5 py-3 shadow relative">
<div className="hdr-bg-layer" aria-hidden="true">
<div className="hdr-blob hdr-blob-a" style={phase(7)} />
<div className="hdr-blob hdr-blob-b" style={phase(9)} />
</div>
<div className="hdr-gradient-border" aria-hidden="true" style={phase(5)} />

<div className={`flex items-center gap-4 relative z-10 ${intro ? "fade-in-down" : ""}`}>
  <div className="hdr-avatar" style={phase(3.5)}>
    <span>{initials || "?"}</span>
  </div>
  <div className="flex flex-col leading-tight text-gray-800 font-medium text-sm">
    <p className="flex items-center gap-1.5">
      <span className="hdr-role-badge">{role}</span>
    </p>
    <p className="hdr-name">{resourcename}</p>
  </div>
</div>

{/* Global search (middle of the header) */}
<div style={{ flex: "1 1 0%", minWidth: 0, maxWidth: "52rem", margin: "0 auto", padding: "0 1rem" }}>
  <GlobalSearch />
</div>

<div className="relative z-10 flex items-center">
  <CalendarButton />
</div>

{role === "Admin" && (
<div className="relative z-10 flex items-center">
  <NotificationBell />
</div>
)}

<div className="relative inline-block text-left z-10" ref={menuRef}>
<button
onClick={toggleMenu}
className="menu-toggle-btn p-2 rounded-full focus:outline-none cursor-pointer"
>
<span className="menu-icon-flip" style={{ transform: isOpen ? "rotate(90deg)" : "rotate(0deg)" }}>
{isOpen ? (
<XMarkIcon className="h-6 w-6 text-gray-700" />
          ) : (
<Bars3Icon className="h-6 w-6 text-gray-700" />
          )}
</span>
</button>

{isOpen && (
<div className="dropdown-menu absolute right-0 mt-3 w-56 rounded-xl overflow-hidden z-50">
<div className="dropdown-header">
  <p className="text-xs text-white/80">Signed in as</p>
  <p className="text-sm font-semibold text-white truncate">{resourcename}</p>
</div>
<div className="py-1.5 text-sm text-gray-700">
<button className="dropdown-item flex items-center gap-2.5 w-full text-left px-4 py-2.5 cursor-pointer" onClick={() =>navigate('/myprofile')}>
                <UserIcon className="w-4 h-4 dropdown-item-icon" />
                My Profile
</button>
<button className="dropdown-item flex items-center gap-2.5 w-full text-left px-4 py-2.5 cursor-pointer" onClick={() =>navigate('/editprofile')}>
                <PencilSquareIcon className="w-4 h-4 dropdown-item-icon" />
                Edit Profile
</button>
{/* <button className="block w-full text-left px-4 py-2 hover:bg-white/50 cursor-pointer">
                Change Picture
              </button> */}
<button className="dropdown-item flex items-center gap-2.5 w-full text-left px-4 py-2.5 cursor-pointer"
onClick={() => navigate('/change-password')}
>
                <KeyIcon className="w-4 h-4 dropdown-item-icon" />
                Change Password
</button>
<div className="dropdown-divider" />
<button className="dropdown-item-danger flex items-center gap-2.5 w-full text-left px-4 py-2.5 text-red-600 font-semibold cursor-pointer" onClick={() => { setIsOpen(false); setConfirmLogout(true); }}>
                <ArrowRightOnRectangleIcon className="w-4 h-4" />
                Log Out
</button>
</div>
</div>
        )}
        </div>
        
        {confirmLogout && (
          <LogoutConfirm
            onCancel={() => setConfirmLogout(false)}
            onConfirm={() => { clearSession(); navigate('/'); }}
          />
        )}
        
        <style>{`
             .hdr-scene {
     background: linear-gradient(90deg, #3b82f6 0%, #60a5fa 55%, #7db4fb 100%);
   }
  @keyframes hdrPan {
    0%, 100% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
  }

  .hdr-bg-layer {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    border-radius: inherit;
    z-index: 0;
  }

     .hdr-blob {
     position: absolute;
     border-radius: 9999px;
     filter: blur(40px);
     opacity: 0.22;
     pointer-events: none;
   }
   .hdr-blob-a { width: 140px; height: 140px; background: #ffffff; top: -70px; left: 15%; animation: hdrFloat 7s ease-in-out infinite; }
   .hdr-blob-b { width: 110px; height: 110px; background: #bfdbfe; top: -50px; right: 20%; animation: hdrFloat 9s ease-in-out infinite reverse; }
  @keyframes hdrFloat {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(14px); }
  }

  .hdr-gradient-border {
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 2px;
    background: linear-gradient(90deg, #2563eb, #facc15, #2563eb);
    background-size: 200% auto;
    animation: borderFlow 5s linear infinite;
  }
  @keyframes borderFlow {
    0% { background-position: 0% 50%; }
    100% { background-position: 200% 50%; }
  }

  .fade-in-down {
    opacity: 0;
    animation: fadeInDown 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }
  @keyframes fadeInDown {
    0% { opacity: 0; transform: translateY(-8px); }
    100% { opacity: 1; transform: translateY(0); }
  }

  .hdr-avatar {
    width: 40px; height: 40px;
    border-radius: 9999px;
    display: flex; align-items: center; justify-content: center;
    font-weight: 700; font-size: 0.85rem;
    color: #1e3a8a;
    background: radial-gradient(circle at 30% 30%, #ffffff, #fef9c3 60%, #facc15);
    box-shadow: 0 0 0 3px rgba(255,255,255,0.5), 0 6px 16px -4px rgba(30, 58, 138, 0.4);
    animation: avatarPulse 3.5s ease-in-out infinite;
    transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  .hdr-avatar:hover {
    transform: scale(1.1) rotate(-4deg);
  }
  @keyframes avatarPulse {
    0%, 100% { box-shadow: 0 0 0 3px rgba(255,255,255,0.5), 0 6px 16px -4px rgba(30, 58, 138, 0.4); }
    50% { box-shadow: 0 0 0 6px rgba(255,255,255,0.25), 0 8px 20px -4px rgba(30, 58, 138, 0.5); }
  }

  .hdr-role-badge {
    display: inline-block;
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    padding: 2px 10px;
    border-radius: 9999px;
    color: #1e3a8a;
    background: rgba(255, 255, 255, 0.55);
    box-shadow: inset 0 0 0 1px rgba(30, 58, 138, 0.15);
    transition: background-color 0.3s ease, transform 0.3s ease;
  }
  .hdr-role-badge:hover {
    background: rgba(255, 255, 255, 0.85);
    transform: translateY(-1px);
  }

  .hdr-name {
    color: #1f2937;
    font-weight: 600;
    transition: color 0.3s ease;
  }

  .menu-toggle-btn {
    position: relative;
    transition: background-color 0.25s ease, transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.25s ease;
  }
  .menu-toggle-btn::before {
    content: '';
    position: absolute;
    inset: -4px;
    border-radius: 9999px;
    background: rgba(255, 255, 255, 0.5);
    transform: scale(0.6);
    opacity: 0;
    transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.35s ease;
    z-index: -1;
  }
  .menu-toggle-btn:hover {
    background-color: rgba(255, 255, 255, 0.6);
    transform: scale(1.1) rotate(8deg);
    box-shadow: 0 6px 16px -6px rgba(0, 0, 0, 0.25);
  }
  .menu-toggle-btn:hover::before {
    transform: scale(1);
    opacity: 1;
  }
  .menu-toggle-btn:active {
    transform: scale(0.9) rotate(0deg);
  }
  .menu-icon-flip {
    display: inline-block;
    transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .dropdown-menu {
    transform-origin: top right;
    background: rgba(255, 255, 255, 0.85);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    box-shadow: 0 20px 45px -15px rgba(30, 58, 138, 0.45), 0 0 0 1px rgba(255,255,255,0.4) inset;
    animation: menuIn 0.28s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  }
  @keyframes menuIn {
    0% { opacity: 0; transform: scale(0.9) translateY(-8px); }
    100% { opacity: 1; transform: scale(1) translateY(0); }
  }

  .dropdown-header {
    padding: 12px 16px;
    background: linear-gradient(115deg, #2563eb, #3b82f6 60%, #facc15);
    background-size: 200% auto;
    animation: hdrPan 6s ease-in-out infinite;
  }

  .dropdown-divider {
    height: 1px;
    margin: 4px 12px;
    background: linear-gradient(90deg, transparent, rgba(0,0,0,0.08), transparent);
  }

  .dropdown-item {
    position: relative;
    transition: background-color 0.2s ease, padding-left 0.2s ease;
  }
  .dropdown-item::before {
    content: '';
    position: absolute;
    left: 0; top: 0; bottom: 0;
    width: 3px;
    background: #2563eb;
    transform: scaleY(0);
    transition: transform 0.2s ease;
  }
  .dropdown-item-icon {
    color: #6b7280;
    transition: color 0.2s ease, transform 0.2s ease;
  }
  .dropdown-item:hover {
    background-color: rgba(37, 99, 235, 0.08);
    padding-left: 20px;
  }
  .dropdown-item:hover::before {
    transform: scaleY(1);
  }
  .dropdown-item:hover .dropdown-item-icon {
    color: #2563eb;
    transform: scale(1.1);
  }

  .dropdown-item-danger {
    position: relative;
    transition: background-color 0.2s ease, padding-left 0.2s ease;
  }
  .dropdown-item-danger::before {
    content: '';
    position: absolute;
    left: 0; top: 0; bottom: 0;
    width: 3px;
    background: #dc2626;
    transform: scaleY(0);
    transition: transform 0.2s ease;
  }
  .dropdown-item-danger:hover {
    background-color: rgba(220, 38, 38, 0.08);
    padding-left: 20px;
  }
  .dropdown-item-danger:hover::before {
    transform: scaleY(1);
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
export default Header;