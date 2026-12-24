import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { apiError } from "./setupAuth";
import Header from "./Header";
import Sidebar from "./Sidebar";

const API = process.env.REACT_APP_API_URL || "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net";
const URL_ = `${API}/api/v1/interns/sheets`;
const btn = "rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-50 disabled:opacity-40";
const cell = "border-b border-r border-gray-200";

// Excel cells can hold links, formulas or styled text; always return plain text
const text = (v) => {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v !== "object") return String(v).trim();
  if (v.richText) return v.richText.map((r) => r.text).join("").trim();
  if ("result" in v) return text(v.result);
  if ("text" in v) return text(v.text);
  if (v.hyperlink) return v.hyperlink.replace(/^mailto:/i, "");
  return v.error || "";
};

async function readWorkbook(file) {
  const ExcelJS = (await import("exceljs")).default;
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  return book.worksheets.map((ws) => {
    const all = [];
    ws.eachRow((row) => all.push(Array.from({ length: ws.columnCount }, (_, i) => text(row.getCell(i + 1).value))));
    // headings = first row with two or more different values, which skips title rows like "Table 1"
    const head = Math.max(all.findIndex((r) => new Set(r.filter(Boolean)).size > 1), 0);
    const table = all.slice(head);
    const used = Array.from({ length: ws.columnCount }, (_, i) => i).filter((i) => table.some((r) => r[i]));
    const columns = [];
    used.forEach((i) => {
      let name = table[0][i] || `Column ${i + 1}`;
      while (columns.includes(name)) name += ` (${i + 1})`;
      columns.push(name);
    });
    const rows = table.slice(1).map((r) => used.map((i) => r[i])).filter((r) => r.some(Boolean));
    return { name: ws.name, columns, rows };
  }).filter((s) => s.columns.length);
}

// add new columns and rows, update changed cells; blanks and missing rows keep old data
function merge(old, next, key) {
  const columns = [...old.columns, ...next.columns.filter((c) => !old.columns.includes(c))];
  const rows = old.rows.map((r) => columns.map((_, i) => r[i] ?? ""));
  const k = (v) => (v || "").trim().toLowerCase();
  const at = columns.indexOf(key);
  const index = new Map(rows.map((r, i) => [k(r[at]), i]));
  let added = 0, updated = 0, skipped = 0;
  next.rows.forEach((r) => {
    const id = k(r[next.columns.indexOf(key)]);
    if (!id) { skipped++; return; }
    let i = index.get(id), changed = false;
    const isNew = i === undefined;
    if (isNew) { i = rows.push(columns.map(() => "")) - 1; index.set(id, i); added++; }
    next.columns.forEach((c, j) => {
      const col = columns.indexOf(c);
      if (r[j] && rows[i][col] !== r[j]) { rows[i][col] = r[j]; changed = true; }
    });
    if (changed && !isNew) updated++;
  });
  return { columns, rows, added, updated, skipped, newColumns: columns.length - old.columns.length };
}

export default function Interns() {
  const [saved, setSaved] = useState([]);
  const [sheet, setSheet] = useState(null); // { id, version, name, columns, rows }
  const [dirty, setDirty] = useState(false);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({});
  const [sort, setSort] = useState(null);
  const [picked, setPicked] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const run = async (work) => {
    setBusy(true);
    setMessage("");
    try { await work(); } catch (err) { setMessage(apiError(err, "Something went wrong. Please try again.")); }
    setBusy(false);
  };
  const loadList = async () => setSaved((await axios.get(URL_)).data);
  useEffect(() => { run(loadList); }, []); // eslint-disable-line

  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const show = (s, changed = false) => {
    setSheet(s); setDirty(changed); setFilters({}); setSearch(""); setSort(null); setPicked(new Set());
  };
  const leaveOk = () => !dirty || window.confirm("Discard unsaved changes?");
  const edit = (next) => { setSheet((s) => ({ ...s, ...next })); setDirty(true); };

  const open = (id) => {
    if (!id || !leaveOk()) return;
    run(async () => {
      const { data } = await axios.get(`${URL_}/${id}`);
      show({ id: data.id, version: data.version, name: data.name, ...JSON.parse(data.content) });
    });
  };

  const body = (s) => ({ name: s.name, version: s.version, content: JSON.stringify({ columns: s.columns, rows: s.rows }) });

  // a new import is saved straight away, one saved sheet per workbook tab
  const importNew = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file || !leaveOk()) return;
    run(async () => {
      if (file.size > 5 * 1024 * 1024) { setMessage("The file must be 5 MB or smaller."); return; }
      const tabs = await readWorkbook(file);
      let first;
      for (const tab of tabs) {
        const s = { ...tab, name: `${file.name} - ${tab.name}`.slice(0, 200) };
        const { data } = await axios.post(URL_, body(s));
        first = first || { ...s, id: data.id, version: data.version };
      }
      if (first) show(first);
      await loadList();
    });
  };

  const importUpdate = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    run(async () => {
      const tabs = await readWorkbook(file);
      const next = tabs.find((t) => sheet.name.endsWith(` - ${t.name}`)) || tabs[0];
      const key = next && next.columns.find((c) => sheet.columns.includes(c) && /e-?mail|intern.?id/i.test(c));
      if (!key) { setMessage("Both sheets need an Email or Intern ID column to match rows."); return; }
      const r = merge(sheet, next, key);
      const summary = `Match by "${key}": ${r.newColumns} new columns, ${r.added} new rows, ${r.updated} updated, ${r.skipped} skipped (blank ${key}). Apply?`;
      if (window.confirm(summary)) edit({ columns: r.columns, rows: r.rows });
    });
  };

  const save = () => run(async () => {
    const { data } = await axios.put(`${URL_}/${sheet.id}`, body(sheet));
    setSheet((s) => ({ ...s, version: data.version }));
    setDirty(false);
    setMessage("Saved.");
    await loadList();
  });

  const removeSheet = () => {
    if (!window.confirm(`Delete "${sheet.name}" and all its rows? This can't be undone.`)) return;
    run(async () => { await axios.delete(`${URL_}/${sheet.id}`); show(null); await loadList(); });
  };

  // rows to display, each remembering its position in the sheet
  const visible = useMemo(() => {
    if (!sheet) return [];
    const q = search.toLowerCase();
    const list = sheet.rows.map((r, i) => ({ r, i })).filter(({ r }) =>
      (!q || r.some((v) => v.toLowerCase().includes(q))) &&
      Object.entries(filters).every(([c, f]) => (r[c] || "").toLowerCase().includes(f.toLowerCase())));
    if (sort) list.sort((a, b) => sort.dir * (a.r[sort.col] || "").localeCompare(b.r[sort.col] || "", undefined, { numeric: true }));
    return list;
  }, [sheet?.rows, search, filters, sort]); // eslint-disable-line

  const setCell = (i, c, value) => {
    if ((sheet.rows[i][c] || "") === value) return;
    edit({ rows: sheet.rows.map((r, n) => (n === i ? sheet.columns.map((_, x) => (x === c ? value : r[x] ?? "")) : r)) });
  };
  const addRow = () => { setSearch(""); setFilters({}); setSort(null); edit({ rows: [...sheet.rows, sheet.columns.map(() => "")] }); };
  const addColumn = () => {
    const name = (window.prompt("New column name") || "").trim();
    if (!name || sheet.columns.includes(name)) return;
    edit({ columns: [...sheet.columns, name], rows: sheet.rows.map((r) => [...r, ""]) });
  };
  const deleteRows = () => {
    if (!window.confirm(`Delete ${picked.size} selected row(s)?`)) return;
    edit({ rows: sheet.rows.filter((_, i) => !picked.has(i)) });
    setPicked(new Set());
  };
  const toggle = (i) => setPicked((p) => { const n = new Set(p); n.has(i) ? n.delete(i) : n.add(i); return n; });

  // downloads the rows currently shown
  const download = () => run(async () => {
    const ExcelJS = (await import("exceljs")).default;
    const book = new ExcelJS.Workbook();
    const ws = book.addWorksheet("Interns");
    ws.addRow(sheet.columns);
    visible.forEach(({ r }) => ws.addRow(r));
    const url = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${sheet.name.replace(/\.xlsx/i, "")}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  const upload = (label, onChange) => (
    <label className={btn}>
      {label}
      <input type="file" accept=".xlsx" className="hidden" disabled={busy} onChange={onChange} />
    </label>
  );

  const widths = (sheet?.columns || []).map((c, x) =>
    Math.min(Math.max(c.length, 8, ...sheet.rows.map((r) => (r[x] || "").length)), 60));

  return (
    <div className="rt-shell rt-ui">
      <aside className="rt-aside"><Sidebar /></aside>
      <div className="flex-1 min-w-0">
        <header className="rt-header"><Header /></header>
        <main className="rt-main" style={{ maxWidth: "none", width: "100%", padding: "16px" }}>
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Interns</h1>
          <p className="text-sm text-gray-500">{busy ? "Working…" : sheet ? `${visible.length} of ${sheet.rows.length} rows${dirty ? " · unsaved changes" : ""}` : "Upload an Excel file or open a saved sheet"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Saved sheets" className={btn} value={sheet?.id || ""} onChange={(e) => open(e.target.value)}>
            <option value="">Open saved sheet…</option>
            {saved.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {upload("Upload Excel", importNew)}
        </div>
      </div>

      {message && <p role="status" className="text-sm text-blue-800">{message}</p>}

      {!sheet && !busy && (
        <div className="rounded-xl border-2 border-dashed border-gray-300 bg-white p-12 text-center">
          <p className="text-lg font-semibold text-gray-800">No sheet open</p>
          <p className="mt-1 text-sm text-gray-500">Upload an .xlsx file, or choose a saved sheet above.</p>
        </div>
      )}

      {sheet && (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 p-3">
            <input aria-label="Search" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" style={{ width: "14rem" }} />
            <button type="button" className={btn} aria-pressed={showFilters}
              onClick={() => { if (showFilters) setFilters({}); setShowFilters(!showFilters); }}>
              {showFilters ? "Clear filters" : "Filter"}
            </button>
            <button type="button" className={btn} onClick={addRow}>Add row</button>
            <button type="button" className={btn} onClick={addColumn}>Add column</button>
            {picked.size > 0 && (
              <button type="button" className={`${btn} text-red-600`} onClick={deleteRows}>Delete {picked.size} selected</button>
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              {upload("Update from Excel", importUpdate)}
              <button type="button" className={btn} onClick={download}>Download</button>
              <button type="button" className={`${btn} text-red-600`} onClick={removeSheet}>Delete sheet</button>
              <button type="button" onClick={save} disabled={!dirty || busy}
                className="rounded-md bg-blue-700 px-5 py-2 text-sm font-medium text-white cursor-pointer hover:bg-blue-800 disabled:opacity-40">Save changes</button>
            </div>
          </div>

          <div className="overflow-auto" style={{ maxHeight: "65vh" }}>
            <table className="min-w-full text-sm" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className={`${cell} bg-gray-100 px-3 py-3 w-16 text-left text-xs text-gray-500`}>
                    <input type="checkbox" aria-label="Select all shown rows"
                      checked={visible.length > 0 && visible.every(({ i }) => picked.has(i))}
                      onChange={(e) => setPicked(e.target.checked ? new Set(visible.map(({ i }) => i)) : new Set())} />
                  </th>
                  {sheet.columns.map((c, x) => (
                    <th key={c} className={`${cell} bg-gray-100 px-3 py-3 text-left align-top text-xs font-bold uppercase tracking-wide text-gray-700 whitespace-nowrap`}>
                      <span role="button" tabIndex={0} className="cursor-pointer select-none"
                        onClick={() => setSort({ col: x, dir: sort?.col === x ? -sort.dir : 1 })}
                        onKeyDown={(e) => e.key === "Enter" && setSort({ col: x, dir: sort?.col === x ? -sort.dir : 1 })}>
                        {c} <span className="text-gray-400">{sort?.col === x ? (sort.dir > 0 ? "▲" : "▼") : "↕"}</span>
                      </span>
                      {showFilters && (
                        <input aria-label={`Filter ${c}`} placeholder="Contains…" value={filters[x] || ""}
                          onChange={(e) => setFilters({ ...filters, [x]: e.target.value })}
                          className="mt-1 block w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs font-normal focus:outline-none focus:ring-2 focus:ring-blue-500" />
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, 500).map(({ r, i }) => (
                  <tr key={i} className={picked.has(i) ? "bg-blue-100" : "odd:bg-white even:bg-gray-50 hover:bg-blue-50"}>
                    <td className={`${cell} px-3 whitespace-nowrap text-xs text-gray-500`}>
                      <input type="checkbox" className="mr-2 align-middle" aria-label={`Select row ${i + 1}`} checked={picked.has(i)} onChange={() => toggle(i)} />
                      {i + 1}
                    </td>
                    {sheet.columns.map((c, x) => (
                      <td key={c} className={cell}>
                        <input key={`${sheet.id}-${i}-${r[x] || ""}`} aria-label={`${c}, row ${i + 1}`} defaultValue={r[x] || ""}
                          onBlur={(e) => setCell(i, x, e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
                          title={r[x] || ""}
                          style={{ width: `calc(${widths[x]}ch + 3rem)`, minWidth: "100%" }}
                          className="bg-transparent px-3 py-2.5 text-gray-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500" />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!visible.length && <p className="p-8 text-center text-sm text-gray-500">No rows to show.</p>}
          </div>
          <div className="border-t border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-500">
            {visible.length > 500 ? "Showing the first 500 matching rows" : `${visible.length} row(s)`} · {sheet.columns.length} columns
          </div>
        </div>
      )}
    </div>
        </main>
      </div>
    </div>
  );
}