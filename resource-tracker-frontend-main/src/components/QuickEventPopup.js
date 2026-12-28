import { useEffect, useRef, useState } from "react";
import MeetButton from "./MeetButton";
import GuestInput from "./GuestInput";
import AttachmentInput from "./AttachmentInput";

const pad = (n) => String(n).padStart(2, "0");
const local = (d, t) => new Date(`${d}T${t}:00`);
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const timeKey = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const chip = "rounded-lg bg-gray-100 hover:bg-gray-200 px-3 py-2 text-sm text-gray-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500";
const line = "w-full rounded-lg bg-gray-100 px-3 py-2 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500";

// one labelled row
const Row = ({ label, children }) => (
  <div className="flex flex-col sm:flex-row gap-1 sm:gap-3">
    <span className="w-20 shrink-0 sm:pt-2 text-sm font-medium text-gray-500">{label}</span>
    <div className="min-w-0 flex-1 space-y-2">{children}</div>
  </div>
);

export default function QuickEventPopup({ form, setForm, types, onSave, onMore, onClose, saving, error }) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  // moving the start keeps the same duration
  const setStart = (startDate, startTime) => {
    const length = local(form.endDate, form.endTime) - local(form.startDate, form.startTime);
    const start = local(startDate, startTime);
    if (isNaN(start) || isNaN(length)) { setForm({ ...form, startDate, startTime }); return; }
    const end = new Date(start.getTime() + Math.max(length, 0));
    setForm({ ...form, startDate, startTime, endDate: dateKey(end), endTime: timeKey(end) });
  };

  // type the time, or use the picker
  const timeSelect = (value, onChange, name) => (
    <input type="time" required aria-label={name} className={chip} value={value} onChange={(e) => onChange(e.target.value)} />
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/20 px-4" onMouseDown={onClose}>
      <form role="dialog" aria-label="Quick add"
        className="flex flex-col overflow-hidden rounded-2xl bg-white border border-gray-200 shadow-2xl"
        style={{ width: "100%", maxWidth: "30rem", maxHeight: "90vh", transform: `translate(${pos.x}px, ${pos.y}px)` }}
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSave(); }}>
        <div className="flex justify-between items-center px-5 py-2 bg-gray-50 border-b border-gray-200 cursor-move touch-none select-none"
          onPointerDown={(e) => {
            if (e.target.closest("[data-close]")) return;
            drag.current = { x: e.clientX - pos.x, y: e.clientY - pos.y };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => drag.current && setPos({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })}
          onPointerUp={() => { drag.current = null; }}>
          <span className="text-sm font-semibold text-gray-700">New event</span>
          <span data-close role="button" tabIndex={0} aria-label="Close" onClick={onClose}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onClose(); } }}
            className="flex h-8 w-8 items-center justify-center rounded-full text-xl text-gray-500 hover:bg-gray-200 cursor-pointer">×</span>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <input autoFocus required maxLength={150} placeholder="Add title" value={form.title} onChange={set("title")}
            className="w-full bg-transparent text-2xl border-b-2 border-gray-200 focus:border-blue-600 focus:outline-none py-1" />

          <div className="flex flex-wrap gap-1">
            {types.map((t) => (
              <button key={t.value} type="button" onClick={() => setForm({ ...form, eventType: t.value })}
                className={`px-3 py-1.5 rounded-full text-sm font-medium cursor-pointer ${form.eventType === t.value ? t.chip : "text-gray-600 hover:bg-gray-100"}`}>
                {t.label}
              </button>
            ))}
          </div>

          <Row label="When">
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" required aria-label="Start date" className={chip} value={form.startDate}
                onChange={(e) => setStart(e.target.value, form.startTime)} />
              {(form.allDay || form.endDate !== form.startDate) && (
                <input type="date" required aria-label="End date" className={chip} value={form.endDate}
                  min={form.startDate} onChange={set("endDate")} />
              )}
            </div>
            {!form.allDay && (
              <div className="flex items-center gap-2">
                {timeSelect(form.startTime, (t) => setStart(form.startDate, t), "Start time")}
                <span className="text-gray-500">to</span>
                {timeSelect(form.endTime, (t) => setForm({ ...form, endTime: t }), "End time")}
              </div>
            )}
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={form.allDay} onChange={set("allDay")} /> All day
            </label>
          </Row>

          <Row label="Guests">
            <GuestInput guests={form.guests} onChange={(guests) => setForm((f) => f && { ...f, guests })} />
            <AttachmentInput files={form.attachments} onChange={(attachments) => setForm((f) => f && { ...f, attachments })} />
          </Row>

          <Row label="Meeting">
            <MeetButton onLink={(url) => setForm((f) => f && { ...f, location: url })} />
            <input className={line} aria-label="Location or meeting link" placeholder="Add location or meeting link" maxLength={200} value={form.location} onChange={set("location")} />
          </Row>

          <Row label="Notes">
            <textarea className={line} rows={2} aria-label="Description" placeholder="Add description" maxLength={2000} value={form.notes} onChange={set("notes")} />
          </Row>
        </div>

        <div className="border-t border-gray-200 px-5 py-3">
          {error && <p className="mb-2 text-sm text-red-600" role="alert">{error}</p>}
          <div className="flex justify-end items-center gap-3">
            <button type="button" onClick={onMore} className="px-3 py-2 text-sm font-medium text-blue-700 cursor-pointer">More options</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 rounded-full text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 cursor-pointer disabled:opacity-60">
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}