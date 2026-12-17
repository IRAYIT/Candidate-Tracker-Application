import { useEffect, useState } from "react";

// Returns a number that goes up every `ms` milliseconds while the tab is visible
// (and once more when you switch back to the tab). Add it to a data-loading
// effect's dependency list to make that effect reload quietly.
export default function useTick(ms = 15000) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => {
      if (document.visibilityState === "visible") setTick((t) => t + 1);
    };
    const timer = setInterval(bump, ms);
    document.addEventListener("visibilitychange", bump);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", bump);
    };
  }, [ms]);
  return tick;
}