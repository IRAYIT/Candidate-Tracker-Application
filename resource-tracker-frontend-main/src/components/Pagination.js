// Returns page indexes (0-based) with "…" gaps, e.g. [0, "…", 4, 5, 6, "…", 19]
function getPages(current, count) {
    if (count <= 7) return Array.from({ length: count }, (_, i) => i);
    const set = new Set([0, count - 1, current - 1, current, current + 1]);
    if (current <= 2) [1, 2, 3].forEach((p) => set.add(p));
    if (current >= count - 3) [count - 2, count - 3, count - 4].forEach((p) => set.add(p));
    const sorted = [...set].filter((p) => p >= 0 && p < count).sort((a, b) => a - b);
    const out = [];
    sorted.forEach((p, i) => {
      if (i > 0) {
        const gap = p - sorted[i - 1];
        if (gap === 2) out.push(sorted[i - 1] + 1);
        else if (gap > 2) out.push("…");
      }
      out.push(p);
    });
    return out;
  }
  
  export default function Pagination({
    pageIndex,
    pageCount,
    pageSize,
    totalItems,
    onPageChange,
    onPageSizeChange,
    pageSizeOptions,
    itemLabel = "item",
  }) {
    const last = Math.max(pageCount - 1, 0);
    const label = totalItems === 1 ? itemLabel : `${itemLabel}s`;
  
    return (
      <div className="rt-pager">
      <div className="rt-pg-left">
        <span>
        <strong>{totalItems}</strong> {label}
        </span>

        {/* Rows-per-page dropdown: only shown when a page passes pageSizeOptions */}
        {pageSizeOptions && onPageSizeChange && (
          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
            <span>Show</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label="Rows per page"
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
      </div>
  
        {pageCount > 1 && (
          <nav className="rt-pg-nav" aria-label="Pagination">
            <button type="button" className="rt-pg-link rt-pg-step"
              onClick={() => onPageChange(pageIndex - 1)} disabled={pageIndex === 0}>
              ‹ Previous
            </button>
  
            {getPages(pageIndex, pageCount).map((p, i) =>
              p === "…" ? (
                <span key={`gap-${i}`} className="rt-pg-gap" aria-hidden="true">…</span>
              ) : (
                <button key={p} type="button" className="rt-pg-link"
                  aria-label={`Page ${p + 1}`}
                  aria-current={p === pageIndex ? "page" : undefined}
                  onClick={() => onPageChange(p)}>
                  {p + 1}
                </button>
              )
            )}
  
            <button type="button" className="rt-pg-link rt-pg-step"
              onClick={() => onPageChange(pageIndex + 1)} disabled={pageIndex >= last}>
              Next ›
            </button>
          </nav>
        )}
      </div>
    );
  }