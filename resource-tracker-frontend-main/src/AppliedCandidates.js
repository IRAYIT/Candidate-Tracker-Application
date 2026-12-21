import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "./Header";
import Sidebar from "./Sidebar";
import { ClipLoader } from "react-spinners";
import { highlightMatch } from "./column";
import Pagination from "./components/Pagination";
import useQuietState from "./useQuietState";

const BASE_URL = "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/public/apply";
const STATUS_OPTIONS = ["APPLIED", "SHORTLISTED", "REJECTED", "INTERVIEW","SELECTED"];

// Sort candidates alphabetically by first name
const sortByFirstName = (data) => {
  return [...data].sort((a, b) =>
    (a.firstName || "").localeCompare(b.firstName || "", undefined, { sensitivity: "base" })
  );
};

// Renders a skills list as up to `visibleCount` skills followed by a
// "+N more" pill badge (full remaining list available via title tooltip).
// When `query` is set, matching skills are highlighted and floated to the
// front of the visible slice so a match never gets stuck behind the pill.
const renderSkillsCell = (skillStr, visibleCount = 3, query = "") => {
  const allSkills = skillStr
    ? skillStr.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  if (allSkills.length === 0) return <span className="text-gray-400">—</span>;

  const trimmedQuery = query ? query.trim().toLowerCase() : "";

  let orderedSkills = allSkills;
  if (trimmedQuery) {
    const matching = allSkills.filter((s) => s.toLowerCase().includes(trimmedQuery));
    const nonMatching = allSkills.filter((s) => !s.toLowerCase().includes(trimmedQuery));
    orderedSkills = [...matching, ...nonMatching];
  }

  const visible = orderedSkills.slice(0, visibleCount);
  const hidden = orderedSkills.slice(visibleCount);
  const remaining = hidden.length;
  const hiddenHasMatch = trimmedQuery && hidden.some((s) => s.toLowerCase().includes(trimmedQuery));

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-gray-800 text-sm">
        {visible.map((skill, idx) => (
          <span key={idx}>
            {highlightMatch(skill, query)}
            {idx < visible.length - 1 ? ", " : ""}
          </span>
        ))}
      </span>
      {remaining > 0 && (
        <span
          className={`text-xs font-normal px-2 py-0.5 rounded-full ${
            hiddenHasMatch
              ? "bg-yellow-200 text-yellow-800 font-semibold"
              : "bg-gray-100 text-gray-400"
          }`}
          title={hidden.join(", ")}
        >
          +{remaining} more
        </span>
      )}
    </div>
  );
};

// Shows a salary with commas, e.g. ₹7,50,000. Empty or invalid values show "—".
const formatSalary = (currency, value) => {
  const n = Number(String(value ?? "").replace(/[^0-9.]/g, ""));
  if (!value || !n) return "—";
  const symbol = currency || "₹";
  return `${symbol}${n.toLocaleString(symbol === "₹" ? "en-IN" : "en-US")}`;
};

function AppliedCandidates({ referralsOnly = false }) {
  const [permissionid, setPermissionid] = useState(() => localStorage.getItem("permissionid") || "");
  const [candidates, setCandidates] = useQuietState([]);
  const [loading, setLoading] = useState(false);
  const [filterOpeningName, setFilterOpeningName] = useState(() => localStorage.getItem("filter_opening_name") || "");
  const [filterOpeningId, setFilterOpeningId] = useState(() => localStorage.getItem("filter_opening_id") || null);
  // Set by the dashboard's pipeline / tiles (e.g. "INTERVIEW")
  const [filterStatus, setFilterStatus] = useState(localStorage.getItem("filter_status") || "");
// Set by the opening dashboard's "Where applicants came from" (e.g. "LinkedIn"); used once, then cleared
const [filterSource, setFilterSource] = useState(localStorage.getItem("filter_source") || "");
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [editModal, setEditModal] = useState({ open: false, candidateId: null, currentStatus: "" });
  const [newStatus, setNewStatus] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [deleteModal, setDeleteModal] = useState({ open: false, candidateId: null });
  const [restoreModal, setRestoreModal] = useState({ open: false, candidateId: null });
  const [showDeleted, setShowDeleted] = useState(false);
  const [pageSize, setPageSize] = useState(10);
  const [pageIndex, setPageIndex] = useState(0);

  const navigate = useNavigate();

  useEffect(() => {
    const temp_permissionid = localStorage.getItem("permissionid");
    setPermissionid(temp_permissionid);
    localStorage.removeItem("filter_source");

    const openingId = localStorage.getItem("filter_opening_id");
    const openingName = localStorage.getItem("filter_opening_name");

    if (openingId && !referralsOnly) {
      setFilterOpeningId(openingId);
        setFilterOpeningName(openingName);
        fetchCandidatesByOpening(openingId);   // ← filtered
      } else {
        fetchCandidates();                     // ← all candidates
    }

  }, []);

  const fetchCandidatesByOpening = async (openingId, source = filterSource) => {
    try {
        setLoading(true);
        setError(null);
        const isReferralFilter = (source || "").trim().toLowerCase() === "referral";
        const res = await fetch(
          isReferralFilter
            ? `${BASE_URL}/referrals/byOpening/${openingId}`
            : `https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/public/apply/byOpening/${openingId}`
        );
        if (!res.ok) throw new Error("Failed to fetch candidates");
        const data = await res.json();
        setCandidates(sortByFirstName(data));
    } catch (err) {
        setError(err.message);
    } finally {
        setLoading(false);
    }
  };

  const fetchCandidates = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(referralsOnly ? `${BASE_URL}/referrals` : `${BASE_URL}/getAllCandidate`);
      if (!res.ok) throw new Error("Failed to fetch candidates");
      const data = await res.json();
      setCandidates(sortByFirstName(data));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetches soft-deleted candidates (is_deleted = true) via a dedicated
  // backend endpoint. Requires a native-query repository method since
  // @SQLRestriction on the entity excludes deleted rows from normal queries.
  const fetchDeletedCandidates = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(referralsOnly ? `${BASE_URL}/referrals/deleted` : `${BASE_URL}/deleted`);
      if (!res.ok) throw new Error("Failed to fetch deleted candidates");
      const data = await res.json();
      setCandidates(sortByFirstName(data));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Toggles between the active candidate list and the deleted (soft-deleted)
  // list. Resets search/pagination so stale filters don't carry over.
  const toggleDeletedView = () => {
    const next = !showDeleted;
    setShowDeleted(next);
    setSearch("");
    setPageIndex(0);

    if (next) {
      fetchDeletedCandidates();
    } else if (filterOpeningId) {
      fetchCandidatesByOpening(filterOpeningId);
    } else {
      fetchCandidates();
    }
  };

    // Quietly re-check the list every 30 s while this tab is open.
    useEffect(() => {
      const refresh = async () => {
        if (document.visibilityState !== "visible") return;
        try {
          const url = showDeleted
            ? (referralsOnly ? `${BASE_URL}/referrals/deleted` : `${BASE_URL}/deleted`)
            : filterOpeningId
              ? ((filterSource || "").trim().toLowerCase() === "referral"
                  ? `${BASE_URL}/referrals/byOpening/${filterOpeningId}`
                  : `${BASE_URL}/byOpening/${filterOpeningId}`)
              : (referralsOnly ? `${BASE_URL}/referrals` : `${BASE_URL}/getAllCandidate`);
          const res = await fetch(url);
          if (!res.ok) return;
          setCandidates(sortByFirstName(await res.json()));
        } catch (e) {
          /* ignore, the next tick retries */
        }
      };
      const timer = setInterval(refresh, 30000);
      document.addEventListener("visibilitychange", refresh);
      return () => {
        clearInterval(timer);
        document.removeEventListener("visibilitychange", refresh);
      };
      
    }, [showDeleted, filterOpeningId, filterSource]);
    const filtered = candidates.filter((c) => {
      if (filterStatus && !showDeleted && c.applicationStatus !== filterStatus) return false;
      if (filterSource && !showDeleted && (c.source && c.source.trim() ? c.source : "Unknown") !== filterSource) return false;
      const q = search.toLowerCase();
      return (
        c.firstName?.toLowerCase().includes(q) ||
        c.lastName?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.skills?.toLowerCase().includes(q) ||        // add skills search
        c.referralEmployeeId?.toLowerCase().includes(q) ||   // search by Employee ID
        c.jobTitle?.toLowerCase().includes(q)             // search by Job Title
      );
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));

  // Whenever the search term or the underlying candidate list changes, the
  // number of matching rows can shrink — jump back to page 1 rather than
  // stranding the user on a now-empty page.
  useEffect(() => {
    setPageIndex(0);
  }, [search]);

  // Clamp in case pageSize grows/shrinks the page count out from under the
  // current index (e.g. switching from "Show 5" to "Show 20" on page 3).
  useEffect(() => {
    setPageIndex((prev) => Math.min(prev, pageCount - 1));
  }, [pageCount]);

  const paginated = filtered.slice(pageIndex * pageSize, pageIndex * pageSize + pageSize);

  // Same compact layout on both Job Applied and Employee Referrals pages.
  const noWrap = "";
  const emailCellStyle = { minWidth: "12rem", overflowWrap: "anywhere" };

  const handleView = (candidateId) => {
    localStorage.setItem("view_candidate_id", candidateId);
    localStorage.setItem("view_deleted_candidate", showDeleted ? "true" : "false");
    navigate("/candidate-view");
  };

  const openEditModal = (candidate) => {
    setEditModal({ open: true, candidateId: candidate.id, currentStatus: candidate.applicationStatus });
    setNewStatus(candidate.applicationStatus);
  };

  const handleStatusUpdate = async () => {
    try {
      setEditLoading(true);
      const res = await fetch(`${BASE_URL}/status/${editModal.candidateId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationStatus: newStatus }),
      });
      if (!res.ok) throw new Error("Failed to update status");
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === editModal.candidateId ? { ...c, applicationStatus: newStatus } : c
        )
      );
      setEditModal({ open: false, candidateId: null, currentStatus: "" });
    } catch (err) {
      alert("Error updating status: " + err.message);
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      const res = await fetch(`${BASE_URL}/delete/${deleteModal.candidateId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete candidate");
      setCandidates((prev) => prev.filter((c) => c.id !== deleteModal.candidateId));
      setDeleteModal({ open: false, candidateId: null });
    } catch (err) {
      alert("Error deleting candidate: " + err.message);
    }
  };

  // Restores a soft-deleted candidate. Only meaningful while showDeleted is
  // true, since that's the only view where the Restore button is shown.
  const handleRestore = async () => {
    try {
      const res = await fetch(`${BASE_URL}/restore/${restoreModal.candidateId}`, {
        method: "PATCH",
      });
      if (!res.ok) throw new Error("Failed to restore candidate");
      setCandidates((prev) => prev.filter((c) => c.id !== restoreModal.candidateId));
      setRestoreModal({ open: false, candidateId: null });
    } catch (err) {
      alert("Error restoring candidate: " + err.message);
    }
  };

  const statusBadge = (status) => {
    const map = {
      APPLIED: "bg-blue-100 text-blue-700",
      SHORTLISTED: "bg-yellow-100 text-yellow-700",
      INTERVIEW: "bg-purple-100 text-purple-700",
      OFFERED: "bg-green-100 text-green-700",
      SELECTED: "bg-green-100 text-green-700",
      HIRED: "bg-emerald-100 text-emerald-700",
      REJECTED: "bg-red-100 text-red-700",
    };
    return map[status] || "bg-gray-100 text-gray-600";
  };

  return (
    <div className="rt-shell rt-ui">
      {/* Sidebar */}
      <aside className="rt-aside">
        <Sidebar />
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col" style={{ maxWidth: "calc(100% - 256px)" }}>
        <header className="rt-header">
        <Header />
        </header>

        {filterStatus && !showDeleted && (
          <div className="flex items-center justify-between mx-6 mt-4 px-4 py-2 bg-blue-50 border border-blue-200 rounded-md">
            <span className="text-sm text-gray-700">
              Showing stage: <span className="text-blue-600 font-semibold">{filterStatus}</span>
            </span>
            <button
              onClick={() => {
                localStorage.removeItem("filter_status");
                setFilterStatus("");
              }}
              className="text-xs text-red-500 hover:underline cursor-pointer ml-4"
            >
              ✕ Clear Filter
            </button>
          </div>
        )}

        {filterSource && !showDeleted && (
          <div className="flex items-center justify-between mx-6 mt-4 px-4 py-2 bg-blue-50 border border-blue-200 rounded-md">
            <span className="text-sm text-gray-700">
              Showing applicants from: <span className="text-blue-600 font-semibold">{filterSource}</span>
            </span>
            <button
              onClick={() => {
                setFilterSource("");
                if (filterOpeningId) fetchCandidatesByOpening(filterOpeningId, "");
              }}
              className="text-xs text-red-500 hover:underline cursor-pointer ml-4"
            >
              ✕ Clear Filter
            </button>
          </div>
        )}

        {filterOpeningName && !showDeleted && (
            <div className="flex items-center justify-between mx-6 mt-4 px-4 py-2 bg-blue-50 border border-blue-200 rounded-md">
                <span className="text-sm text-gray-700">
                    Showing candidates for: <span className="text-blue-600 font-semibold">{filterOpeningName}</span>
                </span>
                <button
                    onClick={() => {
                        localStorage.removeItem("filter_opening_id");
                        localStorage.removeItem("filter_opening_name");
                        setFilterOpeningName("");
                        setFilterOpeningId(null);
                        fetchCandidates();
                    }}
                    className="text-xs text-red-500 hover:underline cursor-pointer ml-4"
                >
                    ✕ Clear Filter
                </button>
            </div>
        )}

        {showDeleted && (
          <div className="flex items-center justify-between mx-6 mt-4 px-4 py-2 bg-yellow-50 border border-yellow-200 rounded-md">
            <span className="text-sm text-gray-700">
              Showing <span className="text-yellow-700 font-semibold">deleted</span> candidates
            </span>
          </div>
        )}

        <main className="rt-main">
          {/* Search bar */}
          <div className="rt-toolbar">
            <input
              type="text"
              placeholder="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64 text-sm"
            />

            {/* Show Deleted toggle — Admin only */}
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

          {/* Error */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-600 text-sm flex items-center justify-between">
              <span>Error: {error}</span>
              <button
                onClick={showDeleted ? fetchDeletedCandidates : fetchCandidates}
                className="ml-4 px-3 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700"
              >
                Retry
              </button>
            </div>
          )}

          {/* Table */}
          {loading ? (
            <div className="flex justify-center items-center h-[400px]">
              <ClipLoader size={60} color="#FACC15" />
            </div>
          ) : (
            <div className="rt-table-card rt-no-scroll">
              <div className="overflow-auto flex-grow">
              <table className="min-w-full divide-y divide-gray-200 rt-compact">
                <thead className="bg-gradient-to-br from-blue-600 via-blue-400 to-yellow-400 text-white sticky top-0 z-10">
                    <tr style={{ height: "3.57rem" }}>
                    {[...(referralsOnly ? ["Employee ID"] : []), "First Name", "Last Name", "Email", "Job Title", "Experience", "Current Salary", "Expected Salary", "Skills", "Status", "Actions"].map(
                        (h) => (
                          <th key={h} className="px-6 py-3 text-left text-sm font-semibold uppercase tracking-wider">
                            {h}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {paginated.length === 0 ? (
                      <tr>
                        <td colSpan={referralsOnly ? 11 : 10} className="px-6 py-10 text-center text-gray-400 text-sm">
                          {showDeleted ? "No deleted candidates found." : "No candidates found."}
                        </td>
                      </tr>
                    ) : (
                      paginated.map((c) => (
                        <tr key={c.id} className="hover:bg-gray-50 transition">
                          {referralsOnly && (
                            <td className="px-6 py-4 text-sm font-medium" style={{ overflowWrap: "anywhere" }}>
                            {c.referralEmployeeId ? highlightMatch(c.referralEmployeeId, search) : "—"}
                            </td>
                          )}
                          <td className={`px-6 py-4 text-sm ${noWrap}`}>{highlightMatch(c.firstName, search)}</td>
                          <td className={`px-6 py-4 text-sm ${noWrap}`}>{highlightMatch(c.lastName, search)}</td>
                          <td className="px-6 py-4 text-sm" style={emailCellStyle}>{highlightMatch(c.email, search)}</td>
                          <td className="px-6 py-4 text-sm">
                            <div
                              title={c.jobTitle || ""}
                              style={{ maxWidth: "12rem", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                            >
                              {c.jobTitle ? highlightMatch(c.jobTitle, search) : "—"}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm whitespace-nowrap">{c.experience} yrs</td>
                          <td className="px-6 py-4 text-sm whitespace-nowrap">
                            {formatSalary(c.currentSalaryCurrency, c.currentSalary)}
                          </td> 
                          <td className="px-6 py-4 text-sm whitespace-nowrap">
                            {formatSalary(c.expectedSalaryCurrency, c.expectedSalary)}
                          </td>
                          <td className="px-6 py-4 text-sm">
                            {renderSkillsCell(c.skills || c.skillSet, 3, search)}
                          </td>
                          <td className="px-6 py-4 text-sm whitespace-nowrap">
                              <span className={`px-2 py-1 rounded-full text-xs font-semibold uppercase ${statusBadge(c.applicationStatus)}`}>
                              {c.applicationStatus}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm">
                          <div className="flex gap-2 flex-wrap">

                              {/* View — all roles */}
                              <button
                                onClick={() => handleView(c.id)}
                                className="px-3 py-1 rounded border border-gray-300 text-gray-700 hover:bg-gray-100 text-xs transition cursor-pointer"
                              >
                                View
                              </button>

                              {/* Edit — Admin (1), HR (2), Manager (3); hidden for deleted rows */}
                              {!showDeleted && (permissionid === "1" || permissionid === "2" || permissionid === "3") && (
                                <button
                                  onClick={() => openEditModal(c)}
                                  className="px-3 py-1 rounded border border-gray-300 text-gray-700 hover:bg-gray-100 text-xs transition cursor-pointer"
                                >
                                  Edit
                                </button>
                              )}

                              {/* Delete / Restore — Admin only (1) */}
                              {permissionid === "1" && (
                                showDeleted ? (
                                  <button
                                    onClick={() => setRestoreModal({ open: true, candidateId: c.id })}
                                    className="px-3 py-1 rounded border border-green-400 text-green-600 hover:bg-green-50 text-xs transition cursor-pointer"
                                  >
                                    Restore
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => setDeleteModal({ open: true, candidateId: c.id })}
                                    className="px-3 py-1 rounded border border-red-400 text-red-600 hover:bg-red-50 text-xs transition cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                )
                              )}

                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer */}
              <Pagination
                pageIndex={pageIndex}
                pageCount={pageCount}
                pageSize={pageSize}
                totalItems={filtered.length}
                onPageChange={setPageIndex}
                onPageSizeChange={(s) => { setPageSize(s); setPageIndex(0); }}
                pageSizeOptions={[10, 20, 50]}
                itemLabel="candidate"
              />
            </div>
          )}
        </main>
      </div>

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
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full mt-1 text-sm"
              >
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
                  onClick={() => setEditModal({ open: false, candidateId: null, currentStatus: "" })}
                  className="flex-1 border border-gray-300 text-gray-600 rounded-md px-4 py-2 text-sm hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
              <button
                onClick={handleDelete}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md text-sm cursor-pointer"
              >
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
              <button
                onClick={handleRestore}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md text-sm cursor-pointer"
              >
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
    </div>
  );
}

export default AppliedCandidates;