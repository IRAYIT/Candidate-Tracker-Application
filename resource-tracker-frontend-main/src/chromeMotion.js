import { useEffect, useRef } from "react";

// Every page renders its own <Sidebar/> and <Header/>, so React rebuilds them on each
// navigation. These helpers make that rebuild invisible:
//  - useIntro(): true only the FIRST time the component appears since the app loaded,
//    so the fade-in entrance plays once instead of on every click.
//  - phase(): continuous looping animations (floating blobs, glow...) resume exactly where
//    they were instead of jumping back to the start.
const played = {};

export function useIntro(key) {
  const first = useRef(!played[key]).current;
  useEffect(() => { played[key] = true; }, [key]);
  return first;
}

export const phase = (seconds) => ({
  animationDelay: `-${((performance.now() / 1000) % seconds).toFixed(3)}s`,
});