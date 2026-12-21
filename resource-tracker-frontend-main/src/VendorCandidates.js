import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { ClipLoader } from "react-spinners";
import Header from "./Header";
import Sidebar from "./Sidebar";
import Pagination from "./components/Pagination";
import { highlightMatch } from "./column";

const BASE_URL = "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/vendor";

// one-click phrases for the Send review popup
const REVIEW_PHRASES = [
  "Strong technical skills",
  "Good communication",
  "Needs improvement",
  "Not a fit for this role",
];
const STATUS_OPTIONS = ["APPLIED", "SHORTLISTED", "REJECTED", "INTERVIEW", "SELECTED"];

const statusBadge = (status) => {
  const map = {
    APPLIED: "bg-blue-100 text-blue-700",
    SHORTLISTED: "bg-yellow-100 text-yellow-700",
    INTERVIEW: "bg-purple-100 text-purple-700",
    SELECTED: "bg-green-100 text-green-700",
    REJECTED: "bg-red-100 text-red-700",
  };
  return map[status] || "bg-gray-100 text-gray-600";
};

const formatSalary = (currency, value) => {
  const n = Number(String(value ?? "").replace(/[^0-9.]/g, ""));
  if (!value || !n) return "—";
  const symbol = currency || "₹";
  return `${symbol}${n.toLocaleString(symbol === "₹" ? "en-IN" : "en-US")}`;
};

const formatDate = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const initialsOf = (text) =>
  String(text || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

// "4 applied · 1 shortlisted"
const stageSummary = (list) => {
  const counts = {};
  list.forEach((r) => {
    const s = r.applicationStatus || "APPLIED";
    counts[s] = (counts[s] || 0) + 1;
  });
  return Object.entries(counts).map(([s, n]) => `${n} ${s.toLowerCase()}`).join(" · ");
};

const normText = (v) => String(v || "").trim().toLowerCase().replace(/\s+/g, " ");

// vendor = organization (ignores letter case and extra spaces).
// Same rule as the backend. With no organization, the vendor name is used instead.
const vendorKeyOf = (r) => normText(r.vendorOrganization) || `vendor:${normText(r.vendorName)}`;


const contactsOf = (list) => {
  const map = new Map();
  list.forEach((r) => {
    const k = normText(r.vendorName);
    if (!map.has(k)) map.set(k, { name: r.vendorName, n: 0 });
    map.get(k).n += 1;
  });
  return [...map.values()].map((c) => `${c.name || "—"} (${c.n})`).join(" · ");
};

const slugName = (text) =>
  String(text || "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "vendor";

// ---- Compare vendors: numbers worked out from the rows already on the page ----
const uniqueOf = (list, key) => [...new Set(list.map((r) => String(r[key] || "").trim()).filter(Boolean))];
const pctText = (v) => (v == null ? "—" : `${v}%`);

const vendorStats = (list, reviewInfo) => {
  const total = list.length;
  const count = (st) => list.filter((r) => (r.applicationStatus || "APPLIED") === st).length;
  const applied = count("APPLIED");
  const shortlisted = count("SHORTLISTED");
  const interview = count("INTERVIEW");
  const selected = count("SELECTED");
  const rejected = count("REJECTED");
  const reviewed = list.filter((r) => reviewInfo[r.id]).length;
  const rate = (n) => (total ? Math.round((n / total) * 100) : null);
  const withNotice = list.filter((r) => r.noticePeriod != null);

  return {
    total, applied, shortlisted, interview, selected, rejected,
    reviewed,
    notReviewed: total - reviewed,
    selectionRate: rate(selected),
    shortlistRate: rate(shortlisted + interview + selected),
    rejectionRate: rate(rejected),
    reviewedRate: rate(reviewed),
    joinable30: withNotice.length
      ? Math.round((withNotice.filter((r) => Number(r.noticePeriod) <= 30).length / withNotice.length) * 100)
      : null,
    locations: uniqueOf(list, "location"),
    employmentTypes: uniqueOf(list, "employmentType"),
    visaStatuses: uniqueOf(list, "visaStatus"),
  };
};

// rows of the comparison table: a string, or a list of strings shown as small tags
const COMPARE_ROWS = [
  { section: "Quality (rates)" },
  { label: "Selection rate", get: (s) => pctText(s.selectionRate) },
  { label: "Shortlist rate", get: (s) => pctText(s.shortlistRate) },
  { label: "Rejection rate", get: (s) => pctText(s.rejectionRate) },
  { label: "Reviewed rate", get: (s) => pctText(s.reviewedRate) },
  { section: "Pipeline (counts)" },
  { label: "Candidates submitted", get: (s) => String(s.total) },
  { label: "Applied (pending)", get: (s) => String(s.applied) },
  { label: "Shortlisted", get: (s) => String(s.shortlisted) },
  { label: "Interview", get: (s) => String(s.interview) },
  { label: "Selected", get: (s) => String(s.selected) },
  { label: "Rejected", get: (s) => String(s.rejected) },
  { label: "Reviewed", get: (s) => String(s.reviewed) },
  { label: "Not reviewed", get: (s) => String(s.notReviewed) },
  { section: "Candidate profile" },
  { label: "Joinable within 30 days", get: (s) => pctText(s.joinable30) },
  { label: "Locations", get: (s) => s.locations },
  { label: "Employment type", get: (s) => s.employmentTypes },
  { label: "Visa status", get: (s) => s.visaStatuses },
];

// Vendors page: shows ONLY candidates submitted through the vendor form
function VendorCandidates() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [openingFilter, setOpeningFilter] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [pageIndex, setPageIndex] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [expanded, setExpanded] = useState({}); // empty = every vendor starts closed
  const [reviewInfo, setReviewInfo] = useState({}); // vendorCandidateId -> { reviewCount, lastSentAt }
  const [reportOpen, setReportOpen] = useState(false);
  const [reportScope, setReportScope] = useState("all"); // "all" | "selected"
  const [reportPicked, setReportPicked] = useState({}); // vendor key -> true
  const [reportStatuses, setReportStatuses] = useState({}); // status -> true (none = all)
  const [reportReview, setReportReview] = useState("ALL"); // ALL | REVIEWED | NOT_REVIEWED
  const [reportAllSheet, setReportAllSheet] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [compareSel, setCompareSel] = useState({}); // vendor key -> true (vendors ticked for comparison)
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareError, setCompareError] = useState("");
  const [selected, setSelected] = useState(null);
  const [permissionid] = useState(() => localStorage.getItem("permissionid") || "");
  const [showDeleted, setShowDeleted] = useState(false);
  const [editModal, setEditModal] = useState({ open: false, candidateId: null });
  const [newStatus, setNewStatus] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [deleteModal, setDeleteModal] = useState({ open: false, candidateId: null });
  const [restoreModal, setRestoreModal] = useState({ open: false, candidateId: null });
  const [reviewModal, setReviewModal] = useState({ open: false, row: null });
  const [reviewText, setReviewText] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewDone, setReviewDone] = useState("");
  const [reviewConfirm, setReviewConfirm] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [prevReviews, setPrevReviews] = useState([]);
  const [prevLoading, setPrevLoading] = useState(false);
  const [reviewTab, setReviewTab] = useState("history"); // "history" | "preview"

  const fetchRows = async (deleted = showDeleted) => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}/${deleted ? "deleted" : "candidates"}`);
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err?.response?.data?.details?.[0] || err.message || "Failed to load vendor candidates.");
    } finally {
      setLoading(false);
    }
  };

  const loadReviewInfo = async () => {
    try {
      const res = await axios.get(`${BASE_URL}/reviews/summary`);
      const map = {};
      (Array.isArray(res.data) ? res.data : []).forEach((s) => { map[s.vendorCandidateId] = s; });
      setReviewInfo(map);
    } catch {
      setReviewInfo({});
    }
  };

  useEffect(() => { fetchRows(false); loadReviewInfo(); }, []);

  // Switches between the active list and the deleted list (Admin only)
  const toggleDeletedView = () => {
    const next = !showDeleted;
    setShowDeleted(next);
    setSearch("");
    setOpeningFilter("");
    setStatusFilter("");
    setPageIndex(0);
    fetchRows(next);
  };

  const openEditModal = (row) => {
    setEditModal({ open: true, candidateId: row.id });
    setNewStatus(row.applicationStatus || "APPLIED");
  };

  const handleView = (row) => {
    localStorage.setItem("view_vendor_candidate_id", row.id);
    localStorage.setItem("view_vendor_deleted", showDeleted ? "true" : "false");
    navigate("/vendor-candidate-view");
  };

  const handleStatusUpdate = async () => {
    try {
      setEditLoading(true);
      await axios.put(`${BASE_URL}/status/${editModal.candidateId}`, { applicationStatus: newStatus });
      setRows((prev) => prev.map((r) => (r.id === editModal.candidateId ? { ...r, applicationStatus: newStatus } : r)));
      setEditModal({ open: false, candidateId: null });
    } catch (err) {
      alert("Error updating status: " + (err?.response?.data?.details?.[0] || err.message));
    } finally {
      setEditLoading(false);
    }
  };

  const loadPrevReviews = async (candidateId) => {
    try {
      setPrevLoading(true);
      const res = await axios.get(`${BASE_URL}/reviews/${candidateId}`);
      setPrevReviews(Array.isArray(res.data) ? res.data : []);
    } catch {
      setPrevReviews([]);
    } finally {
      setPrevLoading(false);
    }
  };

  const openReviewModal = (row) => {
    setReviewModal({ open: true, row });
    setReviewText("");
    setReviewError("");
    setReviewDone("");
    setReviewTab("history");
    setPrevReviews([]);
    setReviewConfirm(false);
    loadPrevReviews(row.id);
  };

  const closeReviewModal = () => {
    setReviewModal({ open: false, row: null });
    setReviewDone("");
    setReviewConfirm(false);
  };

  // Send button: check the text, then ask for confirmation
  const askConfirmReview = () => {
    if (!reviewText.trim()) {
      setReviewError("Write a review first");
      return;
    }
    setReviewConfirm(true);
  };

  // quick-add phrase: goes on a new line at the end of the review
  const addReviewPhrase = (phrase) => {
    setReviewText((prev) => {
      const sep = prev && !prev.endsWith("\n") ? "\n" : "";
      return (prev + sep + phrase + ".").slice(0, 2000);
    });
    setReviewError("");
  };

  const handleSendReview = async () => {
    setReviewConfirm(false);
    if (!reviewText.trim()) {
      setReviewError("Write a review first");
      return;
    }
    try {
      setReviewLoading(true);
      setReviewError("");
      await axios.post(`${BASE_URL}/review/${reviewModal.row.id}`, { review: reviewText.trim() });
      setReviewDone(`Review sent to ${reviewModal.row.vendorEmail}`);
      setReviewTab("history");
      loadPrevReviews(reviewModal.row.id);
      loadReviewInfo();
      setTimeout(closeReviewModal, 2500);
    } catch (err) {
      setReviewError(err?.response?.data?.details?.[0] || err.message || "Could not send the review");
    } finally {
      setReviewLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      await axios.delete(`${BASE_URL}/delete/${deleteModal.candidateId}`);
      setRows((prev) => prev.filter((r) => r.id !== deleteModal.candidateId));
      setDeleteModal({ open: false, candidateId: null });
    } catch (err) {
      alert("Error deleting candidate: " + (err?.response?.data?.details?.[0] || err.message));
    }
  };

  const handleRestore = async () => {
    try {
      await axios.patch(`${BASE_URL}/restore/${restoreModal.candidateId}`);
      setRows((prev) => prev.filter((r) => r.id !== restoreModal.candidateId));
      setRestoreModal({ open: false, candidateId: null });
    } catch (err) {
      alert("Error restoring candidate: " + (err?.response?.data?.details?.[0] || err.message));
    }
  };

  const openingNames = [...new Set(rows.map((r) => r.openingName).filter(Boolean))].sort();

  const q = search.trim().toLowerCase();
  const filtered = rows.filter((r) => {
    if (openingFilter && r.openingName !== openingFilter) return false;
    if (statusFilter && (r.applicationStatus || "APPLIED") !== statusFilter) return false;
    if (!q) return true;
    return [
      r.firstName, r.lastName, r.email, r.phone, r.openingName,
      r.vendorName, r.vendorOrganization, r.vendorEmail, r.skills,
    ].some((v) => String(v || "").toLowerCase().includes(q));
  });

  // one group per organization (case and extra spaces ignored), newest submission first
  const vendorGroups = (() => {
    const map = new Map();
    filtered.forEach((r) => {
      const key = vendorKeyOf(r);
      if (!map.has(key)) {
        map.set(key, {
          key,
          vendorName: r.vendorName,
          vendorOrganization: r.vendorOrganization,
          vendorEmail: r.vendorEmail,
          rows: [],
        });
      }
      map.get(key).rows.push(r);
    });
    return [...map.values()];
  })();

  const pageCount = Math.max(1, Math.ceil(vendorGroups.length / pageSize));
  useEffect(() => {
    setPageIndex((prev) => Math.min(prev, pageCount - 1));
  }, [pageCount]);
  const paginated = vendorGroups.slice(pageIndex * pageSize, pageIndex * pageSize + pageSize);

  const openResume = async (row) => {
    try {
      const res = await axios.get(`${BASE_URL}/resume/${row.id}`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      alert("Could not open the resume.");
    }
  };

    // ---- Excel report (Download report popup) ----
    const openReport = () => {
      setReportScope("all");
      setReportPicked({});
      setReportStatuses({});
      setReportReview("ALL");
      setReportAllSheet(true);
      setReportError("");
      loadReviewInfo();
      setReportOpen(true);
    };
  
    // every active vendor with its candidates (the report ignores the page's search and filters)
    const reportVendors = (() => {
      const map = new Map();
      rows.forEach((r) => {
        const key = vendorKeyOf(r);
        if (!map.has(key)) {
          map.set(key, { key, vendorName: r.vendorName, vendorOrganization: r.vendorOrganization, vendorEmail: r.vendorEmail, rows: [] });
        }
        map.get(key).rows.push(r);
      });
      return [...map.values()];
    })();
  
    const reportStatusList = Object.keys(reportStatuses).filter((s) => reportStatuses[s]);
    const reportMatch = (r) => {
      if (reportStatusList.length && !reportStatusList.includes(r.applicationStatus || "APPLIED")) return false;
      const reviewed = !!reviewInfo[r.id];
      if (reportReview === "REVIEWED" && !reviewed) return false;
      if (reportReview === "NOT_REVIEWED" && reviewed) return false;
      return true;
    };
    const reportChosen = reportScope === "all" ? reportVendors : reportVendors.filter((g) => reportPicked[g.key]);
    const reportPreview = reportChosen
      .map((g) => ({ ...g, matched: g.rows.filter(reportMatch) }))
      .filter((g) => g.matched.length > 0);
    const reportTotal = reportPreview.reduce((n, g) => n + g.matched.length, 0);
    const reportCount = (list, s) => list.filter((r) => (r.applicationStatus || "APPLIED") === s).length;
    const reportFileName =
      "vendor-report-" +
      (reportScope === "all"
        ? "all-vendors"
        : reportPreview.length === 1
          ? slugName(reportPreview[0].vendorOrganization || reportPreview[0].vendorName)
          : `${reportPreview.length}-vendors`) +
      `-${new Date().toISOString().slice(0, 10)}.xlsx`;
  
    const handleDownloadReport = async () => {
      try {
        setReportLoading(true);
        setReportError("");
        const res = await axios.post(
          `${BASE_URL}/report`,
          {
            vendors: reportScope === "all" ? [] : reportChosen.map((g) => g.key),
            statuses: reportStatusList,
            review: reportReview,
            includeAllSheet: reportAllSheet,
          },
          { responseType: "blob" }
        );
        const disposition = res.headers["content-disposition"] || "";
        const m = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition);
        let fileName = m ? m[1] || m[2] : reportFileName;
        // undo a MIME encoded name (=?UTF-8?Q?...?=) or percent-encoding, if a server sends one
        const mime = /^=\?UTF-8\?Q\?(.+)\?=$/i.exec(fileName);
        if (mime) {
          fileName = mime[1]
            .replace(/_/g, " ")
            .replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
        }
        try { fileName = decodeURIComponent(fileName); } catch { /* keep the name as it is */ }
        if (!/\.xlsx$/i.test(fileName)) fileName = reportFileName;
        const url = URL.createObjectURL(res.data);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        setReportOpen(false);
      } catch (err) {
        let msg = err?.message || "Could not create the report";
        try {
          const text = await err.response.data.text(); // error body arrives as a blob
          msg = JSON.parse(text)?.details?.[0] || msg;
        } catch {
          /* keep the generic message */
        }
        setReportError(msg);
      } finally {
        setReportLoading(false);
      }
    };

    // ---- Compare vendors ----
    const toggleCompare = (key) => {
      setCompareSel((prev) => ({ ...prev, [key]: !prev[key] }));
      setCompareError("");
    };
    // uses every active vendor (ignores the page's search, filter and page number)
    const compareVendors = reportVendors.filter((g) => compareSel[g.key]);
    const compareStats = compareVendors.map((g) => ({ g, s: vendorStats(g.rows, reviewInfo) }));
    const openCompare = () => {
      if (compareVendors.length < 2) {
        setCompareError("Select at least 2 vendors to compare");
        return;
      }
      setCompareError("");
      loadReviewInfo();
      setCompareOpen(true);
    };

  const labelCls = "text-[11px] uppercase tracking-wide text-gray-400";

  

  const renderCandidate = (r) => {
    const name = `${r.firstName || ""} ${r.lastName || ""}`.trim();
    const canEdit = !showDeleted && (permissionid === "1" || permissionid === "2" || permissionid === "3");
    return (
      <div key={r.id} className="px-5 py-4 border-t border-gray-100 hover:bg-gray-50 transition">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-semibold">
            {initialsOf(name)}
          </div>
          <div className="flex-1 min-w-[170px]">
            <p className="font-medium text-sm text-gray-800">{highlightMatch(name, search)}</p>
            <p className="text-xs text-gray-500">{highlightMatch(r.email, search)}</p>
          </div>
          <span className={`px-2 py-1 rounded-full text-xs font-semibold uppercase ${statusBadge(r.applicationStatus)}`}>
            {r.applicationStatus || "APPLIED"}
          </span>
          {reviewInfo[r.id] ? (
            <span
              className="px-2 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700"
              title={`Last review sent ${formatDate(reviewInfo[r.id].lastSentAt)}`}
            >
              ✓ Reviewed{reviewInfo[r.id].reviewCount > 1 ? ` (${reviewInfo[r.id].reviewCount})` : ""}
            </span>
          ) : (
            <span className="px-2 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-500">
              Not reviewed
            </span>
          )}
          <div className="flex gap-2 flex-wrap">
            {/* View: all roles */}
            <button
              onClick={() => handleView(r)}
              className="px-3 py-1 rounded border border-gray-300 text-gray-700 hover:bg-gray-100 text-xs transition cursor-pointer"
            >
              View
            </button>
            {/* Edit status + Send review: Admin (1), HR (2), Manager (3); hidden for deleted rows */}
            {canEdit && (
              <button
                onClick={() => openEditModal(r)}
                className="px-3 py-1 rounded border border-gray-300 text-gray-700 hover:bg-gray-100 text-xs transition cursor-pointer"
              >
                Edit status
              </button>
            )}
            {canEdit && (
              <button
                onClick={() => openReviewModal(r)}
                className="px-3 py-1 rounded border border-blue-400 text-blue-600 hover:bg-blue-50 text-xs transition cursor-pointer"
              >
                Send review
              </button>
            )}
            {/* Delete / Restore: Admin only (1) */}
            {permissionid === "1" && (
              showDeleted ? (
                <button
                  onClick={() => setRestoreModal({ open: true, candidateId: r.id })}
                  className="px-3 py-1 rounded border border-green-400 text-green-600 hover:bg-green-50 text-xs transition cursor-pointer"
                >
                  Restore
                </button>
              ) : (
                <button
                  onClick={() => setDeleteModal({ open: true, candidateId: r.id })}
                  className="px-3 py-1 rounded border border-red-400 text-red-600 hover:bg-red-50 text-xs transition cursor-pointer"
                >
                  Delete
                </button>
              )
            )}
          </div>
        </div>

        <div className="mt-3 ml-12">
          <p className={labelCls}>Applied for</p>
          <p className="text-sm text-gray-700">{highlightMatch(r.openingName || "—", search)}</p>
        </div>
        <div className="mt-3 ml-12 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-2">
          <div>
            <p className={labelCls}>Experience</p>
            <p className="text-sm text-gray-700">{r.experience != null ? `${r.experience} yrs` : "—"}</p>
          </div>
          <div>
            <p className={labelCls}>Current salary</p>
            <p className="text-sm text-gray-700">{formatSalary(r.salaryCurrency, r.currentSalary)}</p>
          </div>
          <div>
            <p className={labelCls}>Expected salary</p>
            <p className="text-sm text-gray-700">{formatSalary(r.salaryCurrency, r.expectedSalary)}</p>
          </div>
          <div>
            <p className={labelCls}>Submitted on</p>
            <p className="text-sm text-gray-700">{formatDate(r.createdAt)}</p>
          </div>
          <div>
            <p className={labelCls}>Review sent</p>
            <p className="text-sm text-gray-700">
              {reviewInfo[r.id] ? formatDate(reviewInfo[r.id].lastSentAt) : "Not yet"}
            </p>
          </div>
          <div>
            <p className={labelCls}>Submitted by</p>
            <p className="text-sm text-gray-700">{r.vendorName || "—"}</p>
            <p className="text-xs text-gray-500">{r.vendorEmail}</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="rt-shell rt-ui">
      <aside className="rt-aside">
        <Sidebar />
      </aside>

      <div className="flex-1 flex flex-col" style={{ maxWidth: "calc(100% - 256px)" }}>
        <header className="rt-header">
          <Header />
        </header>

        {showDeleted && (
          <div className="flex items-center justify-between mx-6 mt-4 px-4 py-2 bg-yellow-50 border border-yellow-200 rounded-md">
            <span className="text-sm text-gray-700">
              Showing <span className="text-yellow-700 font-semibold">deleted</span> vendor candidates
            </span>
          </div>
        )}

        <main className="rt-main">
          <div className="rt-toolbar">
            <input
              type="text"
              placeholder="Search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPageIndex(0); }}
              className="w-64 text-sm"
            />

<div className="flex gap-3">
              {/* Compare vendors: tick 2 or more vendors below */}
              {!showDeleted && (
                <div className="flex items-center gap-2">
                  {compareError && <span className="text-xs text-red-600">{compareError}</span>}
                  <button
                    onClick={openCompare}
                    className="px-4 py-2 rounded-md text-sm font-medium cursor-pointer transition border border-blue-600 text-blue-700 hover:bg-blue-50"
                  >
                    Compare ({compareVendors.length})
                  </button>
                </div>
              )}

              {/* Download report: active vendor candidates only */}
              {!showDeleted && (
                <button
                  onClick={openReport}
                  disabled={rows.length === 0}
                  className="px-4 py-2 rounded-md text-sm font-medium cursor-pointer transition bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Download report
                </button>
              )}

              {/* Show Deleted toggle: Admin only */}
              {permissionid === "1" && (
                <button
                  onClick={toggleDeletedView}
                  className={`px-4 py-2 rounded-md text-sm font-medium cursor-pointer transition ${
                    showDeleted
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                  }`}
                >
                  {showDeleted ? "← Back to Active" : "🗑 Show Deleted"}
                </button>
              )}
            </div>
          </div>

          {/* Status filter */}
          <div className="flex flex-wrap gap-2 mb-4">
            {["", ...STATUS_OPTIONS].map((s) => {
              const count = s ? rows.filter((r) => (r.applicationStatus || "APPLIED") === s).length : rows.length;
              const on = statusFilter === s;
              return (
                <button
                  key={s || "ALL"}
                  type="button"
                  onClick={() => { setStatusFilter(s); setPageIndex(0); }}
                  className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer border transition ${
                    on
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  {s ? s.charAt(0) + s.slice(1).toLowerCase() : "All"} {count}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-600 text-sm flex items-center justify-between">
              <span>Error: {error}</span>
              <button onClick={() => fetchRows()} className="ml-4 px-3 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700">
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex justify-center items-center h-[400px]">
              <ClipLoader size={60} color="#FACC15" />
            </div>
          ) : (
            <div className="rt-table-card rt-no-scroll">
              <div className="overflow-auto flex-grow p-4">
                {paginated.length === 0 ? (
                  <p className="px-6 py-10 text-center text-gray-400 text-sm">
                    {showDeleted ? "No deleted vendor candidates found." : "No vendor candidates found."}
                  </p>
                ) : (
                  paginated.map((g) => {
                    const open = !!expanded[g.key];
                    const reviewedCount = g.rows.filter((r) => reviewInfo[r.id]).length;
                    const toggle = () => setExpanded((prev) => ({ ...prev, [g.key]: !prev[g.key] }));
                    return (
                      <div key={g.key} className="bg-white rounded-xl border border-gray-200 shadow-sm mb-4 overflow-hidden">
                        {/* Vendor details */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={toggle}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }}
                          className="flex flex-wrap items-center gap-4 px-5 py-4 bg-gray-50 cursor-pointer"
                        >
                          {/* tick to compare (does not open or close the vendor) */}
                          {!showDeleted && (
                            <input
                              type="checkbox"
                              className="w-4 h-4 cursor-pointer"
                              checked={!!compareSel[g.key]}
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => e.stopPropagation()}
                              onChange={() => toggleCompare(g.key)}
                              aria-label={`Select ${g.vendorOrganization || g.vendorName || "vendor"} to compare`}
                            />
                          )}
                          <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-semibold text-sm">
                            {initialsOf(g.vendorOrganization || g.vendorName)}
                          </div>
                          <div className="flex-1 min-w-[200px]">
                            <p className={labelCls}>Vendor</p>
                            <p className="font-semibold text-gray-800">
                              {highlightMatch(g.vendorOrganization || g.vendorName || "—", search)}
                            </p>
                            <p className="text-xs text-gray-500">
                              Contacts: {highlightMatch(contactsOf(g.rows), search)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold text-gray-800">
                              {g.rows.length} {g.rows.length === 1 ? "candidate" : "candidates"} submitted
                            </p>
                            <p className="text-xs text-gray-500">{stageSummary(g.rows)}</p>
                            <p className="text-xs">
                              <span className="text-green-700">{reviewedCount} reviewed</span>
                              <span className="text-gray-400"> · </span>
                              <span className={g.rows.length - reviewedCount > 0 ? "text-amber-600" : "text-gray-400"}>
                                {g.rows.length - reviewedCount} not reviewed
                              </span>
                            </p>
                          </div>
                          <span className="text-gray-400 text-xs w-4 text-center">{open ? "▲" : "▼"}</span>
                        </div>

                        {/* Candidates of this vendor */}
                        {open && g.rows.map(renderCandidate)}
                      </div>
                    );
                  })
                )}
              </div>

              <Pagination
                pageIndex={pageIndex}
                pageCount={pageCount}
                pageSize={pageSize}
                totalItems={vendorGroups.length}
                onPageChange={setPageIndex}
                onPageSizeChange={(s) => { setPageSize(s); setPageIndex(0); }}
                itemLabel="vendor"
              />
            </div>
          )}
        </main>
      </div>

      {/* Download Report Modal */}
      {reportOpen && (
        <div
          className="rt-overlay rt-ui"
          style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", overflow: "hidden" }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-[980px] max-w-[95vw] max-h-[92vh] overflow-y-auto">

            {/* Header */}
            <div className="flex items-start justify-between px-6 py-4 border-b border-gray-200">
              <div>
                <h2 className="text-lg font-bold text-gray-800">Download Excel report</h2>
                <p className="text-sm text-gray-500">Choose which vendors to include</p>
              </div>
              <button
                onClick={() => setReportOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none cursor-pointer"
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 px-6 py-5">

              {/* Left: choices */}
              <div>
                <p className={`${labelCls} mb-2`}>Report for</p>
                <div className="flex gap-2 mb-3">
                  {[
                    ["all", "Entire report (all vendors)"],
                    ["selected", "Selected vendors"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setReportScope(key)}
                      className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer border transition ${
                        reportScope === key
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="border border-gray-200 rounded-lg mb-5 max-h-52 overflow-y-auto">
                  {reportVendors.map((g) => (
                    <label
                      key={g.key}
                      className={`flex items-center gap-3 px-3 py-2 border-b border-gray-100 last:border-b-0 ${
                        reportScope === "all" ? "opacity-60" : "cursor-pointer hover:bg-gray-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={reportScope === "all"}
                        checked={reportScope === "all" || !!reportPicked[g.key]}
                        onChange={() => setReportPicked((prev) => ({ ...prev, [g.key]: !prev[g.key] }))}
                      />
                      <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800">{g.vendorOrganization || g.vendorName || "—"}</p>
                      <p className="text-xs text-gray-500">{contactsOf(g.rows)}</p>
                      </div>
                      <span className="text-xs text-gray-500">
                        {g.rows.length} {g.rows.length === 1 ? "candidate" : "candidates"}
                      </span>
                    </label>
                  ))}
                </div>

                <p className={`${labelCls} mb-2`}>Status</p>
                <div className="flex flex-wrap gap-2 mb-5">
                  {["", ...STATUS_OPTIONS].map((s) => {
                    const active = s === "" ? reportStatusList.length === 0 : !!reportStatuses[s];
                    return (
                      <button
                        key={s || "ALL"}
                        type="button"
                        onClick={() => (s === "" ? setReportStatuses({}) : setReportStatuses((prev) => ({ ...prev, [s]: !prev[s] })))}
                        className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer border transition ${
                          active
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        {s ? s.charAt(0) + s.slice(1).toLowerCase() : "All"}
                      </button>
                    );
                  })}
                </div>

                <p className={`${labelCls} mb-2`}>Review</p>
                <div className="flex flex-wrap gap-2 mb-5">
                  {[
                    ["ALL", "All"],
                    ["REVIEWED", "Reviewed"],
                    ["NOT_REVIEWED", "Not reviewed"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setReportReview(key)}
                      className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer border transition ${
                        reportReview === key
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {label}
                      </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input type="checkbox" checked={reportAllSheet} onChange={(e) => setReportAllSheet(e.target.checked)} />
                  Also add one "All candidates" sheet
                </label>
              </div>

              {/* Right: what you will get */}
              <div>
                <p className={`${labelCls} mb-2`}>What you will get</p>
                <div className="border border-gray-200 rounded-lg bg-gray-50 px-4 py-3 mb-4">
                  <p className="text-xs text-gray-500">File name</p>
                  <p className="text-sm font-medium text-gray-800 break-all">
                    {reportTotal > 0 ? reportFileName : "—"}
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    {reportPreview.length} {reportPreview.length === 1 ? "vendor" : "vendors"} · {reportTotal}{" "}
                    {reportTotal === 1 ? "candidate" : "candidates"}
                  </p>
                </div>

                <p className="text-xs text-gray-500 mb-2">Sheets in the workbook</p>
                <div className="flex flex-col gap-2 mb-4">
                  {[
                    { name: "Summary" },
                    ...(reportAllSheet ? [{ name: "All candidates" }] : []),
                    ...reportPreview.map((g) => ({
                      name: g.vendorOrganization || g.vendorName,
                      count: g.matched.length,
                    })),
                  ].map((s, i) => (
                    <div key={`${s.name}-${i}`} className="flex items-center gap-2 text-sm border border-gray-200 rounded-md bg-gray-50 px-3 py-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-green-600" />
                      <span className="text-gray-800">{s.name}</span>
                      {s.count != null && <span className="text-xs text-gray-500">({s.count})</span>}
                    </div>
                  ))}
                </div>

                <p className="text-xs text-gray-500 mb-2">Summary sheet preview</p>
                <div className="overflow-x-auto">
                  {reportTotal === 0 ? (
                    <p className="text-sm text-gray-400">Nothing to show</p>
                  ) : (
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-blue-50 text-blue-800">
                        {["Organization", "Contacts", "Candidates", "Applied", "Shortlisted", "Selected", "Reviewed", "Not reviewed"].map((h) => (
                            <th key={h} className="border border-gray-200 px-2 py-1 text-left font-medium whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {reportPreview.map((g) => {
                          const reviewed = g.matched.filter((r) => reviewInfo[r.id]).length;
                          return (
                            <tr key={g.key}>
                              <td className="border border-gray-200 px-2 py-1 whitespace-nowrap">{g.vendorOrganization || g.vendorName}</td>
                              <td className="border border-gray-200 px-2 py-1 whitespace-nowrap">{contactsOf(g.matched)}</td>
                              <td className="border border-gray-200 px-2 py-1">{g.matched.length}</td>
                              <td className="border border-gray-200 px-2 py-1">{reportCount(g.matched, "APPLIED")}</td>
                              <td className="border border-gray-200 px-2 py-1">{reportCount(g.matched, "SHORTLISTED")}</td>
                              <td className="border border-gray-200 px-2 py-1">{reportCount(g.matched, "SELECTED")}</td>
                              <td className="border border-gray-200 px-2 py-1 text-green-700">{reviewed}</td>
                              <td className="border border-gray-200 px-2 py-1 text-amber-600">{g.matched.length - reviewed}</td>
                            </tr>
                          );
                        })}
                        <tr className="bg-gray-100 font-medium">
                          <td className="border border-gray-200 px-2 py-1" colSpan={2}>Total</td>
                          <td className="border border-gray-200 px-2 py-1">{reportTotal}</td>
                          <td className="border border-gray-200 px-2 py-1">{reportPreview.reduce((n, g) => n + reportCount(g.matched, "APPLIED"), 0)}</td>
                          <td className="border border-gray-200 px-2 py-1">{reportPreview.reduce((n, g) => n + reportCount(g.matched, "SHORTLISTED"), 0)}</td>
                          <td className="border border-gray-200 px-2 py-1">{reportPreview.reduce((n, g) => n + reportCount(g.matched, "SELECTED"), 0)}</td>
                          <td className="border border-gray-200 px-2 py-1">{reportPreview.reduce((n, g) => n + g.matched.filter((r) => reviewInfo[r.id]).length, 0)}</td>
                          <td className="border border-gray-200 px-2 py-1">{reportPreview.reduce((n, g) => n + g.matched.filter((r) => !reviewInfo[r.id]).length, 0)}</td>
                        </tr>
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-gray-200">
              <span className={`text-sm ${reportError || reportTotal === 0 ? "text-red-600" : "text-gray-500"}`}>
                {reportError ||
                  (reportTotal === 0
                    ? reportScope === "selected" && reportChosen.length === 0
                      ? "Select at least one vendor"
                      : "No candidates match this selection"
                    : "Reviews and every candidate detail are included.")}
              </span>
              <div className="flex gap-3">
                <button
                  onClick={() => setReportOpen(false)}
                  className="border border-gray-300 text-gray-600 rounded-md px-5 py-2 text-sm hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDownloadReport}
                  disabled={reportLoading || reportTotal === 0}
                  className="bg-blue-600 text-white rounded-md px-5 py-2 font-medium hover:bg-blue-700 transition cursor-pointer text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {reportLoading ? "Preparing report…" : "Download Excel"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compare Vendors Modal */}
      {compareOpen && (
        <div
          className="rt-overlay rt-ui"
          style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", overflow: "hidden" }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-[980px] max-w-[95vw] max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between px-6 py-4 border-b border-gray-200">
              <div>
                <h2 className="text-lg font-bold text-gray-800">Compare vendors</h2>
                <p className="text-sm text-gray-500">
                  {compareStats.length} vendors selected · figures come from each vendor's submitted candidates
                </p>
              </div>
              <button
                onClick={() => setCompareOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none cursor-pointer"
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <div className="px-6 py-5 overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr>
                    <th className="border-b border-gray-200 px-3 py-2 text-left w-48"></th>
                    {compareStats.map(({ g }) => (
                      <th key={g.key} className="border-b border-gray-200 px-3 py-2 text-left font-semibold text-gray-800 min-w-[170px]">
                        {g.vendorOrganization || g.vendorName || "—"}
                        <p className="text-xs font-normal text-gray-500">{contactsOf(g.rows)}</p>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARE_ROWS.map((row) =>
                    row.section ? (
                      <tr key={row.section}>
                        <td colSpan={compareStats.length + 1} className="bg-gray-50 px-3 py-1.5 text-[11px] uppercase tracking-wide text-gray-400">
                          {row.section}
                        </td>
                      </tr>
                    ) : (
                      <tr key={row.label}>
                        <td className="border-b border-gray-100 px-3 py-2 text-gray-500 align-top">{row.label}</td>
                        {compareStats.map(({ g, s }) => {
                          const value = row.get(s);
                          return (
                            <td key={g.key} className="border-b border-gray-100 px-3 py-2 text-gray-800 align-top">
                              {Array.isArray(value)
                                ? value.length === 0
                                  ? "—"
                                  : value.map((v) => (
                                      <span key={v} className="inline-block bg-gray-100 text-gray-700 text-xs rounded px-2 py-0.5 mr-1 mb-1">
                                        {v}
                                      </span>
                                    ))
                                : value}
                            </td>
                          );
                        })}
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end px-6 py-4 border-t border-gray-200">
              <button
                onClick={() => setCompareOpen(false)}
                className="border border-gray-300 text-gray-600 rounded-md px-5 py-2 text-sm hover:bg-gray-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Status Modal */}
      {editModal.open && (
        <div
          className="rt-overlay rt-ui"
          style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", overflow: "hidden" }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-96 overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 via-blue-400 to-yellow-400 px-6 py-5">
              <h2 className="text-xl font-bold text-white tracking-wide">Update Status</h2>
              <p className="text-blue-100 text-sm mt-1">Change the application stage for this candidate</p>
            </div>
            <div className="px-6 py-5">
              <label className="text-xs text-gray-400 uppercase font-semibold tracking-wide mb-2 block">
                New Status
              </label>
              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="w-full mt-1 text-sm">
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <div className="flex gap-3 mt-8">
                <button
                  onClick={handleStatusUpdate}
                  disabled={editLoading}
                  className="flex-1 bg-gradient-to-r from-yellow-400 to-yellow-600 text-white rounded-md px-4 py-2 font-medium hover:from-yellow-500 hover:to-yellow-700 transition cursor-pointer text-sm"
                >
                  {editLoading ? "Saving…" : "Save"}
                </button>
                <button
                  onClick={() => setEditModal({ open: false, candidateId: null })}
                  className="flex-1 border border-gray-300 text-gray-600 rounded-md px-4 py-2 text-sm hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Send Review Modal */}
      {reviewModal.open && (() => {
        const row = reviewModal.row || {};
        const fullName = `${row.firstName || ""} ${row.lastName || ""}`.trim();
        const initials = `${(row.firstName || "?")[0]}${(row.lastName || "")[0] || ""}`.toUpperCase();
        const jobTitle = row.openingName || "the position";
        const locked = reviewLoading || !!reviewDone;

        return (
          <>
          <div
            className="rt-overlay rt-ui"
            style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", overflow: "hidden" }}
          >
            <div className="bg-white rounded-2xl shadow-2xl w-[900px] max-w-[95vw] max-h-[92vh] overflow-y-auto">

              {/* Header */}
              <div className="flex items-start justify-between px-6 py-4 border-b border-gray-200">
                <div>
                  <h2 className="text-lg font-bold text-gray-800">Send review to vendor</h2>
                  <p className="text-sm text-gray-500">Your feedback goes by email to the vendor only</p>
                </div>
                <button
                  onClick={closeReviewModal}
                  className="text-gray-400 hover:text-gray-600 text-2xl leading-none cursor-pointer"
                  aria-label="Close"
                >
                  &times;
                </button>
              </div>

              {/* Candidate summary strip */}
              <div className="flex flex-wrap items-center gap-3 px-6 py-3 bg-gray-50 border-b border-gray-200">
                <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-sm font-semibold">
                  {initials}
                </div>
                <div className="flex-1 min-w-[160px]">
                  <p className="text-sm font-semibold text-gray-800">{fullName}</p>
                  <p className="text-xs text-gray-500">
                    {jobTitle} · Status {row.applicationStatus || "APPLIED"}
                  </p>
                </div>
                <div className="text-xs text-gray-500 text-right">
                  Vendor: {row.vendorName}
                  <br />
                  {row.vendorEmail}
                </div>
              </div>

              {/* Form + live preview */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 px-6 py-5">
                <div>
                  <label className="text-xs text-gray-400 uppercase font-semibold tracking-wide block mb-2">
                    Quick add
                  </label>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {REVIEW_PHRASES.map((p) => (
                      <button
                        key={p}
                        type="button"
                        disabled={locked}
                        onClick={() => addReviewPhrase(p)}
                        className="text-xs px-3 py-1 rounded-full border border-gray-300 text-gray-700 hover:bg-gray-100 cursor-pointer disabled:opacity-50"
                      >
                        {p}
                      </button>
                    ))}
                  </div>

                  <label className="text-xs text-gray-400 uppercase font-semibold tracking-wide block mb-2">
                    Review
                  </label>
                  <textarea
                    value={reviewText}
                    onChange={(e) => { setReviewText(e.target.value); setReviewError(""); }}
                    disabled={locked}
                    maxLength={2000}
                    rows={8}
                    placeholder="Write your feedback on this candidate…"
                    className="w-full text-sm border border-gray-300 rounded-md px-3 py-2"
                  />
                  {reviewError && <p className="text-xs text-red-600 mt-1">{reviewError}</p>}
                  <p className="text-xs text-gray-400 mt-1">{reviewText.length} / 2000</p>
                </div>

                <div>
                  {/* Tabs: previous reviews (default) | email preview */}
                  <div className="flex gap-4 border-b border-gray-200 mb-3">
                    {[
                      ["history", `Previous reviews (${prevReviews.length})`],
                      ["preview", "Email preview"],
                    ].map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setReviewTab(key)}
                        className={`pb-2 text-xs uppercase font-semibold tracking-wide cursor-pointer border-b-2 -mb-px ${
                          reviewTab === key
                            ? "border-blue-600 text-blue-700"
                            : "border-transparent text-gray-400 hover:text-gray-600"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {reviewTab === "history" ? (
                    <div className="max-h-[22rem] overflow-y-auto pr-1">
                      {prevLoading ? (
                        <p className="text-sm text-gray-400">Loading…</p>
                      ) : prevReviews.length === 0 ? (
                        <div className="border border-dashed border-gray-300 rounded-md px-4 py-6 text-center text-sm text-gray-400">
                          No reviews sent yet for this candidate
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3">
                          {prevReviews.map((r) => (
                            <div key={r.id} className="border border-gray-200 rounded-md bg-gray-50 px-4 py-3">
                              <p className="text-xs text-gray-500 mb-1">
                                {r.sentAt
                                  ? new Date(r.sentAt).toLocaleString("en-GB", {
                                      day: "2-digit", month: "short", year: "numeric",
                                      hour: "2-digit", minute: "2-digit",
                                    })
                                  : ""}
                                {r.sentByName ? ` · by ${r.sentByName}` : ""}
                              </p>
                              <p className="text-sm text-gray-800" style={{ whiteSpace: "pre-wrap" }}>
                                {r.review}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="border border-gray-200 rounded-md bg-gray-50 px-4 py-3 text-sm text-gray-700 leading-relaxed">
                      <p className="text-xs text-gray-500 mb-2">
                        Subject: Feedback on {fullName} for {jobTitle}
                      </p>
                      <p className="mb-2">Dear {row.vendorName || "Team"},</p>
                      <p className="mb-2">
                        Here is our feedback on <strong>{fullName}</strong>, submitted by you for the{" "}
                        <strong>{jobTitle}</strong> role.
                      </p>
                      <p className="mb-2">
                        <strong>Review:</strong>
                        <br />
                        {reviewText.trim() ? (
                          <span style={{ whiteSpace: "pre-wrap" }}>{reviewText.trim()}</span>
                        ) : (
                          <span className="text-gray-400">Your review appears here as you type</span>
                        )}
                      </p>
                      <p>Warm regards,<br />HR Team</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-gray-200">
                <span className="text-xs text-gray-500">
                  {reviewDone ? (
                    <span className="text-green-600 text-sm font-medium">{reviewDone}</span>
                  ) : (
                    `The candidate is not notified and the status stays ${row.applicationStatus || "APPLIED"}`
                  )}
                </span>
                <div className="flex gap-3">
                  <button
                    onClick={closeReviewModal}
                    className="border border-gray-300 text-gray-600 rounded-md px-5 py-2 text-sm hover:bg-gray-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={askConfirmReview}
                    disabled={locked}
                    className="bg-blue-600 text-white rounded-md px-5 py-2 font-medium hover:bg-blue-700 transition cursor-pointer text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {reviewLoading ? "Sending…" : "Send"}
                  </button>
                </div>
                </div>
            </div>

            </div>

            {/* Confirmation popup: its own overlay, so it gets the normal dialog styling */}
            {reviewConfirm && (
              <div
                className="rt-overlay rt-ui"
                style={{
                  position: "fixed", top: 0, left: 0, width: "100%", height: "100%",
                  overflow: "hidden", zIndex: 70,
                  background: "rgba(15, 23, 42, 0.25)",
                  backdropFilter: "none", WebkitBackdropFilter: "none",
                }}
                role="dialog"
                aria-modal="true"
              >
                <div className="bg-white rounded-2xl shadow-2xl w-[440px] max-w-full overflow-hidden">
                  <div className="px-6 pt-5 pb-3">
                    <h3 className="text-lg font-bold text-gray-800">Send this review?</h3>
                    <p className="text-sm text-gray-600 mt-2">
                      Your review for <strong>{fullName}</strong> will be emailed to{" "}
                      <strong>{row.vendorName || "the vendor"}</strong> ({row.vendorEmail}).
                    </p>
                    <div
                      className="mt-3 border border-gray-200 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700 max-h-32 overflow-y-auto"
                      style={{ whiteSpace: "pre-wrap" }}
                    >
                      {reviewText.trim()}
                    </div>
                    <p className="text-xs text-gray-500 mt-3">
                      The candidate is not notified and the status stays {row.applicationStatus || "APPLIED"}.
                      Once sent, it can't be unsent.
                    </p>
                  </div>
                  <div className="flex gap-3 px-6 py-4 border-t border-gray-200">
                    <button
                      onClick={() => setReviewConfirm(false)}
                      className="flex-1 border border-gray-300 text-gray-600 rounded-md px-4 py-2 text-sm hover:bg-gray-50 cursor-pointer"
                    >
                      Go back
                    </button>
                    <button
                      onClick={handleSendReview}
                      className="flex-1 bg-blue-600 text-white rounded-md px-4 py-2 text-sm font-medium hover:bg-blue-700 transition cursor-pointer"
                    >
                      Yes, send review
                    </button>
                  </div>
                </div>
              </div>
            )}
            </>
            );
            })()}

      {/* Delete Confirm Modal */}
      {deleteModal.open && (
        <div
          className="rt-overlay rt-ui"
          style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", overflow: "hidden" }}
        >
          <div className="bg-white rounded-lg shadow-lg text-center" style={{ width: "350px", padding: "24px" }}>
            <h2 className="text-lg font-semibold text-blue-700 mb-4">Confirm Deletion</h2>
            <p className="text-gray-700 mb-6 text-sm">Are you sure you want to delete this candidate?</p>
            <div className="flex justify-center gap-4">
              <button onClick={handleDelete} className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm cursor-pointer">
                Yes, Delete
              </button>
              <button
                onClick={() => setDeleteModal({ open: false, candidateId: null })}
                className="bg-gray-300 hover:bg-gray-400 text-gray-900 px-4 py-2 rounded-md text-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore Confirm Modal */}
      {restoreModal.open && (
        <div
          className="rt-overlay rt-ui"
          style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", overflow: "hidden" }}
        >
          <div className="bg-white rounded-lg shadow-lg text-center" style={{ width: "350px", padding: "24px" }}>
            <h2 className="text-lg font-semibold text-blue-700 mb-4">Confirm Restore</h2>
            <p className="text-gray-700 mb-6 text-sm">Restore this candidate to the active list?</p>
            <div className="flex justify-center gap-4">
              <button onClick={handleRestore} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md text-sm cursor-pointer">
                Yes, Restore
              </button>
              <button
                onClick={() => setRestoreModal({ open: false, candidateId: null })}
                className="bg-gray-300 hover:bg-gray-400 text-gray-900 px-4 py-2 rounded-md text-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View details */}
      {selected && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center" }}
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white rounded-xl shadow-xl"
            style={{ width: "92%", maxWidth: "720px", maxHeight: "88vh", overflowY: "auto", padding: "24px 28px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-800">
                  {selected.firstName} {selected.lastName}
                </h2>
                <p className="text-sm text-gray-500">{selected.openingName || "—"}</p>
              </div>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 text-xl cursor-pointer" aria-label="Close">×</button>
            </div>

            <DetailSection title="Vendor details" items={[
              ["Vendor name", selected.vendorName],
              ["Organization", selected.vendorOrganization],
              ["Vendor email", selected.vendorEmail],
              ["Submitted on", formatDate(selected.createdAt)],
              ["Status", selected.applicationStatus || "APPLIED"],
            ]} />
            <DetailSection title="Candidate details" items={[
              ["Email", selected.email],
              ["Mobile number", selected.phone],
              ["Alternative mobile", selected.alternatePhone],
              ["Location", selected.location],
              ["Visa / work authorization", selected.visaStatus],
              ["Employment type", selected.employmentType],
              ["Experience", selected.experience != null ? `${selected.experience} yrs` : null],
              ["Notice period", selected.noticePeriod != null ? `${selected.noticePeriod} days` : null],
              ["Current salary", formatSalary(selected.salaryCurrency, selected.currentSalary)],
              ["Expected salary", formatSalary(selected.salaryCurrency, selected.expectedSalary)],
              ["Skills", selected.skills],
              ["Languages known", selected.languagesKnown],
            ]} />

            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => openResume(selected)} className="px-4 py-2 rounded-md text-sm bg-blue-600 text-white hover:bg-blue-700 cursor-pointer">
                Open resume
              </button>
              <button onClick={() => setSelected(null)} className="px-4 py-2 rounded-md text-sm bg-gray-200 text-gray-700 hover:bg-gray-300 cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailSection({ title, items }) {
  return (
    <div className="mb-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-2">{title}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px 20px" }}>
        {items.map(([label, value]) => (
          <div key={label}>
            <div className="text-xs text-gray-500">{label}</div>
            <div className="text-sm text-gray-800" style={{ wordBreak: "break-word" }}>{value || "—"}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default VendorCandidates;