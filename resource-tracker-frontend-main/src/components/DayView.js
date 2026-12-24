import { useEffect, useRef } from "react";

const HOUR = 48; // px
const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;

// minutes of the selected day covered by an event
function span(e, day) {
  const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  const mins = (d) => (d <= day ? 0 : d >= next ? 1440 : d.getHours() * 60 + d.getMinutes());
  const from = mins(e.start);
  return { e, from, to: Math.max(mins(e.end), from + 30) };
}

// overlapping events share the width side by side
function layout(items) {
  const out = [];
  let group = [], cols = [], groupEnd = 0;
  const flush = () => { group.forEach((i) => out.push({ ...i, cols: cols.length })); group = []; cols = []; };
  items.sort((a, b) => a.from - b.from).forEach((i) => {
    if (i.from >= groupEnd) flush();
    let col = cols.findIndex((end) => end <= i.from);
    if (col < 0) col = cols.length;
    cols[col] = i.to;
    groupEnd = group.length ? Math.max(groupEnd, i.to) : i.to;
    group.push({ ...i, col });
  });
  flush();
  return out;
}

export default function DayView({ day, events, draft, chipOf, onSlot, onOpen }) {
  const scroller = useRef(null);
  useEffect(() => { if (scroller.current) scroller.current.scrollTop = 7.5 * HOUR; }, []);

  const timed = layout(events.filter((e) => !e.allDay).map((e) => span(e, day)));
  const allDay = events.filter((e) => e.allDay);
  const now = new Date();
  const isToday = now.toDateString() === day.toDateString();

  const click = (ev) => {
    const y = ev.clientY - ev.currentTarget.getBoundingClientRect().top;
    const mins = Math.min(Math.max(Math.floor(y / (HOUR / 2)) * 30, 0), 1410);
    onSlot(day, mins);
  };

  return (
    <div>
      {allDay.length > 0 && (
        <div className="pl-16 pb-2 space-y-1 border-b border-gray-200">
          {allDay.map((e) => (
            <button key={e.id} type="button" onClick={() => onOpen(e)}
              className={`block w-full text-left truncate text-xs rounded px-2 py-1 cursor-pointer ${chipOf(e.eventType)}`}>{e.title}</button>
          ))}
        </div>
      )}
      <div ref={scroller} className="overflow-y-auto max-h-[60vh]">
        <div className="flex" style={{ height: 24 * HOUR }}>
          <div className="w-16 shrink-0 text-xs text-gray-500">
            {Array.from({ length: 24 }, (_, h) => <div key={h} style={{ height: HOUR }}>{h ? hourLabel(h) : ""}</div>)}
          </div>
          <div className="relative flex-1 cursor-pointer" onClick={click}>
            {Array.from({ length: 24 }, (_, h) => <div key={h} className="border-t border-gray-200" style={{ height: HOUR }} />)}
            {timed.map(({ e, from, to, col, cols }) => (
              <button key={e.id} type="button" onClick={(ev) => { ev.stopPropagation(); onOpen(e); }}
                className={`absolute overflow-hidden text-left text-xs rounded px-2 border border-white cursor-pointer ${chipOf(e.eventType)}`}
                style={{ top: (from / 60) * HOUR, height: ((to - from) / 60) * HOUR, left: `${(col / cols) * 100}%`, width: `${100 / cols}%` }}>
                <b>{e.title}</b>
              </button>
            ))}
            {draft && (
              <div className="absolute inset-x-0 rounded bg-blue-600 text-white text-xs px-2 pointer-events-none"
                style={{ top: (draft.from / 60) * HOUR, height: (Math.max(draft.to - draft.from, 30) / 60) * HOUR }}>
                {draft.title || "(No title)"}
              </div>
            )}
            {isToday && (
              <div className="absolute inset-x-0 h-0.5 bg-red-500 pointer-events-none"
                style={{ top: ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR }} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
