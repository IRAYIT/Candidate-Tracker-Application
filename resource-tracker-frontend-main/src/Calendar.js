import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { ClipLoader } from "react-spinners";
import Header from "./Header";
import Sidebar from "./Sidebar";
import { apiError } from "./setupAuth";
import QuickEventPopup from "./components/QuickEventPopup";
import DayView from "./components/DayView";
import SendInvitesDialog from "./components/SendInvitesDialog";
import GuestInput from "./components/GuestInput";
import AttachmentInput from "./components/AttachmentInput";

const API = process.env.REACT_APP_API_URL || "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net";

const TYPES = [
  { value: "EVENT", label: "Event", chip: "bg-blue-100 text-blue-800", dot: "bg-blue-500" },
  { value: "MEETING", label: "Meeting", chip: "bg-purple-100 text-purple-800", dot: "bg-purple-500" },
  { value: "INTERVIEW", label: "Interview", chip: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
  { value: "REMINDER", label: "Reminder", chip: "bg-rose-100 text-rose-800", dot: "bg-rose-500" },
  { value: "TASK", label: "Task", chip: "bg-green-100 text-green-800", dot: "bg-green-500" },
];
const typeOf = (v) => TYPES.find((t) => t.value === v) || TYPES[0];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const fieldCls =
  "border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";

// ---------- local-date helpers (everything the user sees is in THEIR time zone) ----------
const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timeKey = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const fromLocal = (date, time) => new Date(`${date}T${time}:00`);

// Monday-first grid that fully covers the month (always whole weeks)
function monthGrid(anchor) {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = addDays(first, -offset);
  const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  const total = Math.ceil((offset + last.getDate()) / 7) * 7;
  return Array.from({ length: total }, (_, i) => addDays(start, i));
}

function fmtTime(e) {
  if (e.allDay) return "All day";
  return `${timeKey(e.start)} – ${timeKey(e.end)}`;
}

// Turns "www.google.com" or "https://meet.x.com/abc" into a safe http(s) link.
// Anything else (a room name, an address) stays plain text. Never allows javascript: etc.
function safeLink(text) {
  const t = (text || "").trim();
  if (!t || /\s/.test(t)) return null;
  const candidate = /^https?:\/\//i.test(t) ? t : /^(www\.|[a-z0-9-]+(\.[a-z0-9-]+)+)(\/|:|\?|#|$)/i.test(t) ? `https://${t}` : null;
  if (!candidate) return null;
  try {
    const u = new URL(candidate);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}

function LocationText({ text, className = "" }) {
  const href = safeLink(text);
  if (!href) return <span className={className}>{text}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className={`text-blue-600 underline hover:text-blue-800 break-all ${className}`}>
      {text}
    </a>
  );
}

function rangeText(f) {
  const opts = { weekday: "short", day: "numeric", month: "short", year: "numeric" };
  const s = fromLocal(f.startDate, f.allDay ? "00:00" : f.startTime);
  const e = fromLocal(f.endDate, f.allDay ? "00:00" : f.endTime);
  if (isNaN(s) || isNaN(e)) return "";
  const sameDay = f.startDate === f.endDate;
  if (f.allDay) {
    return sameDay
      ? `${s.toLocaleDateString(undefined, opts)} · All day`
      : `${s.toLocaleDateString(undefined, opts)} – ${e.toLocaleDateString(undefined, opts)} · All day`;
  }
  return sameDay
    ? `${s.toLocaleDateString(undefined, opts)} · ${f.startTime} – ${f.endTime}`
    : `${s.toLocaleDateString(undefined, opts)} ${f.startTime} – ${e.toLocaleDateString(undefined, opts)} ${f.endTime}`;
}

function blankForm(date) {
  const d = dayKey(date);
  return {
    id: null, title: "", eventType: "EVENT", allDay: false,
    startDate: d, startTime: "09:00", endDate: d, endTime: "10:00",
    location: "", notes: "", guests: [], savedGuests: [], attachments: [],
  };
}

function formFromEvent(e) {
  return {
    id: e.id, title: e.title, eventType: e.eventType, allDay: e.allDay,
    startDate: dayKey(e.start), startTime: timeKey(e.start),
    endDate: dayKey(e.end), endTime: timeKey(e.end),
    location: e.location || "", notes: e.notes || "", guests: e.guests || [], savedGuests: e.guests || [], attachments: e.attachments || [],
  };
}

// Read-only card shown when an event is opened
function EventDetails({ form, onEdit, onDelete, onClose, saving, error }) {
  const [copied, setCopied] = useState(false);
  const t = typeOf(form.eventType);
  const link = /^https?:\/\/\S+$/i.test(form.location.trim()) ? form.location.trim() : "";
  const meet = link.startsWith("https://meet.google.com/");
  const action = (label, text, run, color = "text-gray-700") => (
    <span role="button" tabIndex={0} aria-label={label} onClick={run}
      className={`rounded-md px-3 py-1.5 text-sm font-medium hover:bg-gray-100 cursor-pointer ${color}`}
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); run(); } }}>{text}</span>
  );
  const row = (label, children) => (
    <div className="flex gap-3">
      <span className="w-20 shrink-0 text-sm font-medium text-gray-500">{label}</span>
      <div className="min-w-0 flex-1 text-sm text-gray-800">{children}</div>
    </div>
  );
  const host = localStorage.getItem("userEmail") || "";
  const people = [...(host ? [host] : []), ...form.guests.filter((g) => g.toLowerCase() !== host.toLowerCase())];
  const [fileError, setFileError] = useState("");
  const download = async (file) => {
    setFileError("");
    try {
      const { data } = await axios.get(`${API}/api/v1/calendar/events/${form.id}/attachments/${file.id}`, { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setFileError(apiError(err, "Could not download the file."));
    }
  };
  const copy = () => navigator.clipboard?.writeText(link).then(() => setCopied(true)).catch(() => {});

  return (
    <div>
      <div className="border-b border-gray-200 px-6 py-4">
        <h2 className="text-lg font-semibold text-gray-900 break-words">{form.title}</h2>
        <p className="mt-1 text-sm text-gray-600">{rangeText(form)}</p>
        <span className={`mt-2 inline-block rounded px-2 py-0.5 text-xs font-medium ${t.chip}`}>{t.label}</span>
      </div>

      <div className="space-y-4 px-6 py-4">
        {link && row("Meeting", (
          <>
            <a href={link} target="_blank" rel="noopener noreferrer"
              className="inline-block rounded-full bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
              style={{ color: "#fff" }}>
              {meet ? "Join with Google Meet" : "Open meeting link"}
            </a>
            <p className="mt-1 break-all text-xs text-gray-500">{link.replace(/^https?:\/\//, "")}</p>
            <span role="button" tabIndex={0} onClick={copy} onKeyDown={(e) => e.key === "Enter" && copy()}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer">
              {copied ? "Link copied" : "Copy link"}
            </span>
          </>
        ))}

        {!link && form.location && row("Location", <p className="break-words">{form.location}</p>)}
        {form.notes && row("Notes", <p className="whitespace-pre-wrap break-words">{form.notes}</p>)}

        {form.guests.length > 0 && row("Guests", (
          <>
            <p className="font-medium">{form.guests.length} guest{form.guests.length === 1 ? "" : "s"}</p>
            <ul className="mt-2 space-y-2">
              {people.map((g) => (
                <li key={g} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-500 text-sm font-semibold uppercase text-white">{g[0]}</span>
                  <span className="truncate">{g}{g === host && <span className="block text-xs text-gray-500">Organizer</span>}</span>
                </li>
              ))}
            </ul>
          </>
        ))}

        {form.attachments.length > 0 && row("Files", (
          <ul className="space-y-1">
            {form.attachments.map((f) => (
              <li key={f.id}>
                <span role="button" tabIndex={0} onClick={() => download(f)} onKeyDown={(e) => e.key === "Enter" && download(f)}
                  className="break-all text-blue-700 hover:underline cursor-pointer">{f.name}</span>
              </li>
            ))}
          </ul>
        ))}

        {fileError && <p className="text-sm text-red-600" role="alert">{fileError}</p>}
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      </div>

      <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3">
        {action("Delete event", "Delete", () => { if (!saving) onDelete(); }, "text-red-600")}
        <div className="flex gap-1">
          {action("Close", "Close", onClose)}
          {action("Edit event", "Edit", onEdit, "text-blue-700")}
        </div>
      </div>
    </div>
  );
}

function EventModal({ form, setForm, mode, onEdit, onSave, onDelete, onClose, saving, error }) {
  const readOnly = mode === "view";

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const t = typeOf(form.eventType);
  const heading = !form.id ? "Add event" : readOnly ? "Event details" : "Edit event";

  const buttons = (
    <div className="flex items-center justify-between pt-2">
      <div>
        {form.id && (
          <button type="button" onClick={onDelete} disabled={saving}
            className="px-4 py-2 rounded-md text-sm font-medium text-red-600 border border-red-300 hover:bg-red-50 cursor-pointer">
            Delete
          </button>
        )}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onClose}
          className="px-4 py-2 rounded-md text-sm font-medium text-gray-700 border border-gray-300 hover:bg-gray-50 cursor-pointer">
          Cancel
        </button>
        {readOnly && (
          <button type="button" onClick={onEdit}
            className="px-4 py-2 rounded-md text-sm font-medium text-blue-700 border border-blue-300 hover:bg-blue-50 cursor-pointer">
            Edit
          </button>
        )}
        <button type={readOnly ? "button" : "submit"} disabled={readOnly || saving}
          className={`px-4 py-2 rounded-md text-sm font-medium text-white ${readOnly ? "bg-blue-300 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700 cursor-pointer disabled:opacity-60"}`}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4"
      role="dialog" aria-modal="true" aria-label={heading}
      onClick={onClose}
    >
      <div className="bg-white rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: readOnly ? "28rem" : "34rem" }}>
        {readOnly ? (
          <EventDetails form={form} onEdit={onEdit} onDelete={onDelete} onClose={onClose} saving={saving} error={error} />
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); onSave(); }} className="p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-800">{heading}</h2>

            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Title *</label>
              <input className={`${fieldCls} w-full`} value={form.title} onChange={set("title")} maxLength={150} autoFocus required />
            </div>

            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-gray-500 mb-1">Type</label>
                <select className={`${fieldCls} w-full`} value={form.eventType} onChange={set("eventType")}>
                  {TYPES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700 pb-2 cursor-pointer">
                <input type="checkbox" checked={form.allDay} onChange={set("allDay")} /> All day
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Start date</label>
                <input type="date" className={`${fieldCls} w-full`} value={form.startDate} onChange={set("startDate")} required />
              </div>
              {!form.allDay && (
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">Start time</label>
                  <input type="time" className={`${fieldCls} w-full`} value={form.startTime} onChange={set("startTime")} required />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">End date</label>
                <input type="date" className={`${fieldCls} w-full`} value={form.endDate} min={form.startDate} onChange={set("endDate")} required />
              </div>
              {!form.allDay && (
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">End time</label>
                  <input type="time" className={`${fieldCls} w-full`} value={form.endTime} onChange={set("endTime")} required />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Location / meeting link</label>
              <input className={`${fieldCls} w-full`} value={form.location} onChange={set("location")} maxLength={200} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Notes</label>
              <textarea className={`${fieldCls} w-full`} rows={3} value={form.notes} onChange={set("notes")} maxLength={2000} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Guests</label>
              <GuestInput guests={form.guests} onChange={(guests) => setForm((f) => f && { ...f, guests })} />
              <div className="mt-2">
                <AttachmentInput files={form.attachments} onChange={(attachments) => setForm((f) => f && { ...f, attachments })} />
              </div>
            </div>

            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
            {buttons}
          </form>
        )}
      </div>
    </div>
  );
}

function UpcomingItem({ e, onOpen }) {
  return (
    <li className="flex gap-2">
      <span className={`mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ${typeOf(e.eventType).dot}`} />
      <div className="min-w-0">
        <button type="button" onClick={() => onOpen(e)} className="block w-full text-left cursor-pointer">
          <span className="block text-sm font-medium text-gray-800">{e.title}</span>
          <span className="block text-xs text-gray-500">
            {e.start.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · {fmtTime(e)}
          </span>
        </button>
        {e.location && <LocationText text={e.location} className="block text-xs truncate" />}
      </div>
    </li>
  );
}

function UpcomingModal({ list, onOpen, onClose }) {
  useEffect(() => {
    const onKey = (ev) => { if (ev.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4"
      role="dialog" aria-modal="true" aria-label="All upcoming events"
      onClick={onClose}
    >
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md flex flex-col max-h-[80vh]" style={{ width: "100%", maxWidth: "28rem" }} onClick={(ev) => ev.stopPropagation()}>
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-800">Upcoming ({list.length})</h2>
          <button type="button" onClick={onClose} aria-label="Close"
            className="text-gray-500 hover:text-gray-800 text-xl leading-none cursor-pointer">×</button>
        </div>
        <ul className="space-y-4 px-6 py-4 overflow-y-auto">
          {list.map((e) => <UpcomingItem key={e.id} e={e} onOpen={onOpen} />)}
        </ul>
        <div className="px-6 py-3 border-t border-gray-100 flex justify-end">
          <button type="button" onClick={onClose}
            className="px-4 py-2 rounded-md text-sm font-medium text-gray-700 border border-gray-300 hover:bg-gray-50 cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmDelete({ title, onConfirm, onCancel }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onCancel(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 px-4"
      onClick={onCancel}
    >
      <div
        role="alertdialog" aria-modal="true" aria-labelledby="del-title" aria-describedby="del-msg"
        className="rounded-3xl bg-white p-6 shadow-2xl" style={{ width: "100%", maxWidth: "28rem" }}
        onClick={(e) => e.stopPropagation()}
      >
        <p id="del-title" className="text-xl text-gray-900">Delete this event?</p>
        <p id="del-msg" className="mt-3 text-sm text-gray-600 break-words">
          “{title}” will be removed from your calendar. This can't be undone.
        </p>
        <div className="mt-8 flex justify-end items-center gap-3">
          <button type="button" autoFocus onClick={onCancel}
            className="px-4 py-2 rounded-full text-sm font-medium text-blue-700 hover:bg-gray-100 cursor-pointer">
            Cancel
          </button>
          <button type="button" onClick={onConfirm}
            className="rounded-full bg-red-600 px-6 py-2 text-sm font-medium text-white hover:bg-red-700 cursor-pointer">
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Calendar() {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [anchor, setAnchor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(null);
  const [mode, setMode] = useState("edit"); // "view" for an existing event, "edit" for a new one
  const [saving, setSaving] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState("");

  const [view, setView] = useState("month"); // "month" | "day"
  const [day, setDay] = useState(today);
  const [quick, setQuick] = useState(false); // small popup instead of the full form
  const [askSend, setAskSend] = useState(null); // "save" or "delete"

  const days = useMemo(() => monthGrid(anchor), [anchor]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const from = days[0];
      const to = addDays(days[days.length - 1], 1); // exclusive
      const { data } = await axios.get(`${API}/api/v1/calendar/events`, {
        params: { from: from.toISOString(), to: to.toISOString() },
      });
      setEvents(
        data.map((e) => ({ ...e, start: new Date(e.startAt), end: new Date(e.endAt) }))
      );
    } catch (err) {
      setLoadError(apiError(err, "Could not load your calendar."));
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => { load(); }, [load]);

  // events grouped by every local day they touch
  const byDay = useMemo(() => {
    const map = {};
    events.forEach((e) => {
      let d = startOfDay(e.start);
      const last = startOfDay(e.end);
      for (let i = 0; i < 62 && d <= last; i++) {
        (map[dayKey(d)] ||= []).push(e);
        d = addDays(d, 1);
      }
    });
    Object.values(map).forEach((list) => list.sort((a, b) => a.start - b.start));
    return map;
  }, [events]);

  const upcomingAll = useMemo(() => {
    const now = new Date();
    return events.filter((e) => e.end >= now).sort((a, b) => a.start - b.start);
  }, [events]);
  const PREVIEW_COUNT = 5;
  const upcoming = upcomingAll.slice(0, PREVIEW_COUNT);

  const openNew = (date) => { setFormError(""); setMode("edit"); setQuick(false); setForm(blankForm(date)); };
  const openEdit = (e) => { setFormError(""); setMode("view"); setQuick(false); setForm(formFromEvent(e)); };
  const openQuick = (date, mins = 9 * 60) => {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, mins);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    setFormError("");
    setMode("edit");
    setQuick(true);
    setForm({ ...blankForm(start), startTime: timeKey(start), endDate: dayKey(end), endTime: timeKey(end) });
  };
  const closeForm = () => { if (!saving && !confirmDelete && !askSend) setForm(null); };

  const save = async (sendInvites) => {
    const start = form.allDay ? fromLocal(form.startDate, "00:00") : fromLocal(form.startDate, form.startTime);
    const end = form.allDay ? fromLocal(form.endDate, "23:59") : fromLocal(form.endDate, form.endTime);
    if (!form.title.trim()) { setFormError("Title is required."); return; }
    if (isNaN(start) || isNaN(end)) { setFormError("Choose a valid date and time."); return; }
    if (end < start) { setFormError("End cannot be before start."); return; }

    // with guests involved, ask first whether to email them
    if (sendInvites === undefined && (form.guests.length || form.savedGuests.length)) {
      setFormError("");
      setAskSend("save");
      return;
    }

    const body = {
      title: form.title.trim(), eventType: form.eventType, allDay: form.allDay,
      startAt: start.toISOString(), endAt: end.toISOString(),
      location: form.location, notes: form.notes,
      sendInvites: sendInvites !== false,
      guests: form.guests, attachments: form.attachments.map(({ id, name, data }) => (id ? { id, name } : { name, data })), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
    setSaving(true);
    setFormError("");
    try {
      if (form.id) await axios.put(`${API}/api/v1/calendar/events/${form.id}`, body);
      else await axios.post(`${API}/api/v1/calendar/events`, body);
      setForm(null);
      window.dispatchEvent(new Event("calendar-updated")); // refreshes the header badge
      await load();
    } catch (err) {
      setFormError(apiError(err, "Could not save the event."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (sendInvites = true) => {
    setSaving(true);
    setFormError("");
    try {
      await axios.delete(`${API}/api/v1/calendar/events/${form.id}?sendInvites=${sendInvites}`);
      setForm(null);
      window.dispatchEvent(new Event("calendar-updated")); // refreshes the header badge
      await load();
    } catch (err) {
      setFormError(apiError(err, "Could not delete the event."));
    } finally {
      setSaving(false);
    }
  };

  // load() fetches by month, so move the anchor only when the month changes
  const showDay = (d) => {
    setDay(d);
    if (d.getMonth() !== anchor.getMonth() || d.getFullYear() !== anchor.getFullYear()) {
      setAnchor(new Date(d.getFullYear(), d.getMonth(), 1));
    }
  };
  const step = (n) => (view === "day" ? showDay(addDays(day, n)) : shiftMonth(n));
  const switchView = (v) => {
    if (v === "day") showDay(today.getMonth() === anchor.getMonth() && today.getFullYear() === anchor.getFullYear() ? today : anchor);
    setView(v);
  };

  let draft = null;
  if (form && quick && !form.allDay && form.startDate === dayKey(day)) {
    const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    draft = { title: form.title, from: mins(form.startTime), to: form.endDate === form.startDate ? mins(form.endTime) : 1440 };
  }

  const monthLabel = anchor.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const shiftMonth = (n) => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + n, 1));
  const goToday = () => setAnchor(new Date(today.getFullYear(), today.getMonth(), 1));

  return (
    <div className="rt-shell rt-ui">
      <aside className="rt-aside"><Sidebar /></aside>

      <div className="flex-1 flex flex-col">
        <header className="rt-header"><Header /></header>

        <main className="rt-main">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Calendar</h1>
              <p className="text-sm text-gray-500 mt-1">Events and updates</p>
            </div>
            <button type="button" onClick={() => openNew(today)}
              className="px-4 py-2 rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 cursor-pointer">
              + Add event
            </button>
          </div>

          <div className="flex flex-col xl:flex-row gap-4">
            {/* month grid */}
            <section className="flex-1 rounded-xl bg-white border border-gray-200 shadow-sm p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => step(-1)} aria-label={`Previous ${view}`}
                    className="px-3 py-1.5 rounded-md border border-gray-300 text-sm hover:bg-gray-50 cursor-pointer">‹</button>
                  <button type="button" onClick={() => step(1)} aria-label={`Next ${view}`}
                    className="px-3 py-1.5 rounded-md border border-gray-300 text-sm hover:bg-gray-50 cursor-pointer">›</button>
                  <button type="button" onClick={() => { goToday(); setDay(today); }}
                    className="px-3 py-1.5 rounded-md border border-gray-300 text-sm hover:bg-gray-50 cursor-pointer">Today</button>
                </div>
                <h2 className="text-lg font-semibold text-gray-800">
                  {view === "day" ? day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : monthLabel}
                </h2>
                <div className="flex items-center gap-2">
                  {loading && <ClipLoader size={18} />}
                  <select aria-label="Calendar view" value={view} onChange={(e) => switchView(e.target.value)}
                    className="px-3 py-1.5 rounded-md border border-gray-300 text-sm cursor-pointer">
                    <option value="month">Month</option>
                    <option value="day">Day</option>
                  </select>
                </div>
              </div>

              {loadError && <p className="text-sm text-red-600 mb-2" role="alert">{loadError}</p>}

              {view === "day" ? (
                <DayView day={day} events={byDay[dayKey(day)] || []} draft={draft}
                  chipOf={(v) => typeOf(v).chip} onSlot={openQuick} onOpen={openEdit} />
              ) : (
              <div className="overflow-x-auto">
                <div className="min-w-[640px]">
                  <div className="grid grid-cols-7 text-xs font-semibold text-gray-500 uppercase mb-1">
                    {WEEKDAYS.map((w) => <div key={w} className="px-2 py-1">{w}</div>)}
                  </div>
                  <div className="grid grid-cols-7 border-t border-l border-gray-200">
                    {days.map((d) => {
                      const k = dayKey(d);
                      const list = byDay[k] || [];
                      const inMonth = d.getMonth() === anchor.getMonth();
                      const isToday = k === dayKey(today);
                      return (
                        <div key={k}
                          onClick={() => openQuick(d)}
                          className={`border-r border-b border-gray-200 min-h-[104px] p-1.5 cursor-pointer hover:bg-blue-50/40 ${inMonth ? "bg-white" : "bg-gray-50"}`}>
                          <div className="flex justify-end">
                            <span className={`text-xs w-6 h-6 flex items-center justify-center rounded-full ${isToday ? "bg-blue-600 text-white font-bold" : inMonth ? "text-gray-700" : "text-gray-400"}`}>
                              {d.getDate()}
                            </span>
                          </div>
                          <div className="space-y-1 mt-0.5">
                            {list.slice(0, 3).map((e) => (
                              <button key={`${e.id}-${k}`} type="button"
                                onClick={(ev) => { ev.stopPropagation(); openEdit(e); }}
                                title={`${e.title} (${fmtTime(e)})`}
                                className={`w-full text-left truncate text-xs rounded px-1.5 py-0.5 cursor-pointer ${typeOf(e.eventType).chip}`}>
                                {!e.allDay && <span className="font-semibold">{timeKey(e.start)} </span>}{e.title}
                              </button>
                            ))}
                            {list.length > 3 && (
                              <p className="text-xs text-gray-500 px-1">+{list.length - 3} more</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              )}
            </section>

            {/* upcoming */}
            <aside className="xl:w-80 rounded-xl bg-white border border-gray-200 shadow-sm p-4 h-fit">
              <h2 className="text-base font-semibold text-gray-800 mb-3">Upcoming</h2>
              {upcoming.length === 0 ? (
                <p className="text-sm text-gray-500">Nothing coming up. Click a day to add an event.</p>
              ) : (
                <>
                  <ul className="space-y-3">
                    {upcoming.map((e) => <UpcomingItem key={e.id} e={e} onOpen={openEdit} />)}
                  </ul>
                  {upcomingAll.length > PREVIEW_COUNT && (
                    <button type="button" onClick={() => setShowAll(true)}
                      className="mt-3 w-full px-3 py-2 rounded-md text-sm font-medium text-blue-700 border border-blue-200 hover:bg-blue-50 cursor-pointer">
                      View all ({upcomingAll.length})
                    </button>
                  )}
                </>
              )}
              <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap gap-2">
                {TYPES.map((t) => (
                  <span key={t.value} className="flex items-center gap-1 text-xs text-gray-600">
                    <span className={`w-2 h-2 rounded-full ${t.dot}`} />{t.label}
                  </span>
                ))}
              </div>
            </aside>
          </div>
        </main>
      </div>

      {showAll && (
        <UpcomingModal list={upcomingAll} onClose={() => setShowAll(false)}
          onOpen={(e) => { setShowAll(false); openEdit(e); }} />
      )}

      {form && quick && (
        <QuickEventPopup form={form} setForm={setForm} types={TYPES} onSave={() => save()} onMore={() => setQuick(false)}
          onClose={closeForm} saving={saving} error={formError} />
      )}

      {form && !quick && (
        <EventModal form={form} setForm={setForm} mode={mode} onEdit={() => setMode("edit")} onSave={() => save()} onDelete={() => setConfirmDelete(true)}
          onClose={closeForm} saving={saving} error={formError} />
      )}

      {form && confirmDelete && (
        <ConfirmDelete
          title={form.title}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            if (form.savedGuests.length) setAskSend("delete");
            else remove();
          }}
        />
      )}

      {form && askSend && (
        <SendInvitesDialog deleting={askSend === "delete"} onBack={() => setAskSend(null)}
          onSkip={() => { const a = askSend; setAskSend(null); (a === "delete" ? remove : save)(false); }}
          onSend={() => { const a = askSend; setAskSend(null); (a === "delete" ? remove : save)(true); }} />
      )}
    </div>
  );
}