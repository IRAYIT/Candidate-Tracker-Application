import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDaysIcon } from "@heroicons/react/24/outline";
import axios from "axios";
import useTick from "./useTick";

const API = process.env.REACT_APP_API_URL || "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net";

// Header calendar icon. The red badge shows how many of the signed-in user's
// events are still to come (or running now) today. Calendar.js fires a
// "calendar-updated" window event after every save/delete so it refreshes at once.
export default function CalendarButton() {
  const navigate = useNavigate();
  const tick = useTick(60000); // re-check every minute while the tab is visible
  const [events, setEvents] = useState([]);

  const load = useCallback(async () => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    try {
      const { data } = await axios.get(`${API}/api/v1/calendar/events`, {
        params: { from: from.toISOString(), to: to.toISOString() },
      });
      setEvents(data.map((e) => ({ id: e.id, end: new Date(e.endAt) })));
    } catch {
      // keep the last known count; the badge is only a hint
    }
  }, []);

  useEffect(() => { load(); }, [load, tick]);

  useEffect(() => {
    window.addEventListener("calendar-updated", load);
    return () => window.removeEventListener("calendar-updated", load);
  }, [load]);

  const now = new Date();
  const left = events.filter((e) => e.end >= now).length;
  const label = left > 0
    ? `Calendar, ${left} event${left === 1 ? "" : "s"} left today`
    : "Calendar";

  return (
    <button
      type="button"
      onClick={() => navigate("/calendar")}
      className="relative p-2 rounded-full cursor-pointer hover:bg-white/50 transition mr-2"
      aria-label={label}
      title={label}
    >
      <CalendarDaysIcon className="h-6 w-6 text-gray-700" />
      {left > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-red-500 text-white text-[0.65rem] font-bold flex items-center justify-center leading-none">
          {left > 99 ? "99+" : left}
        </span>
      )}
    </button>
  );
}