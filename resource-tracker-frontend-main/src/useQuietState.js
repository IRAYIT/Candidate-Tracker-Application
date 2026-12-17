import { useCallback, useState } from "react";

// Same as useState, but setting a value that is identical (by content) to the
// current one does nothing: no re-render, so the screen stays perfectly still.
export default function useQuietState(initial) {
  const [value, setValue] = useState(initial);
  const set = useCallback((next) => {
    setValue((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      return JSON.stringify(prev) === JSON.stringify(resolved) ? prev : resolved;
    });
  }, []);
  return [value, set];
}