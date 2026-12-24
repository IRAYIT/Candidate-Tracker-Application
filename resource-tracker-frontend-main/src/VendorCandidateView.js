import React, { useEffect, useState } from "react";
import axios from "axios";
import Header from "./Header";
import Sidebar from "./Sidebar";
import { useNavigate } from "react-router-dom";

const BASE_URL = "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/vendor";

const formatSalary = (currency, value) => {
  const n = Number(String(value ?? "").replace(/[^0-9.]/g, ""));
  if (!value || !n) return "";
  const symbol = currency || "₹";
  return `${symbol}${n.toLocaleString(symbol === "₹" ? "en-IN" : "en-US")}`;
};

const formatDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const boxCls = "w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm";

function Field({ label, value }) {
  return (
    <div className="w-full md:w-[48%]">
      <label className="font-semibold block text-gray-700 mb-1">{label}</label>
      <input type="text" value={value ?? ""} disabled className={boxCls} />
    </div>
  );
}

function TagList({ value }) {
  return value ? (
    <div className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 min-h-[38px] flex flex-wrap gap-1">
      {value.split(",").map((s) => s.trim()).filter(Boolean).map((item) => (
        <span key={item} style={{
          background: "white", color: "#374151", fontSize: "0.75rem", fontWeight: "600",
          padding: "2px 10px", borderRadius: "999px", border: "1px solid #d1d5db",
        }}>{item}</span>
      ))}
    </div>
  ) : (
    <input type="text" value="Not provided" disabled
      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-400 text-sm italic" />
  );
}

function VendorCandidateView() {
  const [candidate, setCandidate] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const goBack = (fallback) => {
    if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate(fallback);
  };

  useEffect(() => {
    const id = localStorage.getItem("view_vendor_candidate_id");
    if (!id) return;
    axios
      .get(`${BASE_URL}/reviews/${id}`)
      .then((res) => setReviews(Array.isArray(res.data) ? res.data : []))
      .catch(() => setReviews([]));
    axios
      .get(`${BASE_URL}/get/${id}`)
      .then((res) => setCandidate(res.data))
      .catch((err) => setError(err?.response?.data?.details?.[0] || err.message || "Failed to load candidate"));
  }, []);

  // ── DOCUMENT HELPERS (same as Candidate View) ─────────────────────────────
  const openDocument = async (url) => {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("Document not found");
      const blob = await res.blob();
      window.open(window.URL.createObjectURL(blob), "_blank");
    } catch (err) {
      alert("Error opening document: " + err.message);
    }
  };

  const downloadDocument = async (url, filename) => {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("Document not found");
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = window.URL.createObjectURL(blob);
      a.download = filename || "document";
      a.click();
    } catch (err) {
      alert("Error downloading document: " + err.message);
    }
  };

  return (
    <div className="rt-shell rt-ui">
      <aside className="rt-aside">
        <Sidebar />
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="rt-header">
          <Header />
        </header>

        <main className="rt-main">
          <div className="rt-card">
            <h2 className="rt-card-title">Vendor Candidate Details</h2>

            {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

            {candidate ? (
              <div className="space-y-6">

                {/* Vendor details */}
                <h3 className="font-semibold text-gray-700">Vendor Details</h3>
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Vendor Name" value={candidate.vendorName} />
                  <Field label="Vendor Organization" value={candidate.vendorOrganization} />
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Vendor Email" value={candidate.vendorEmail} />
                  <Field label="Opening" value={candidate.openingName} />
                </div>

                {/* Candidate details */}
                <div className="border-t pt-6">
                  <h3 className="font-semibold text-gray-700 mb-4">Candidate Details</h3>
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="First Name" value={candidate.firstName} />
                  <Field label="Last Name" value={candidate.lastName} />
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Email" value={candidate.email} />
                  <Field label="Phone" value={candidate.phone} />
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Alternative Mobile" value={candidate.alternatePhone} />
                  <Field label="Location" value={candidate.location} />
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Current Salary" value={formatSalary(candidate.salaryCurrency, candidate.currentSalary)} />
                  <Field label="Expected Salary" value={formatSalary(candidate.salaryCurrency, candidate.expectedSalary)} />
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Experience (Years)" value={candidate.experience} />
                  <Field label="Notice Period (Days)" value={candidate.noticePeriod} />
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Skills</label>
                    <TagList value={candidate.skills} />
                  </div>
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Languages Known</label>
                    <TagList value={candidate.languagesKnown} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Employment Type" value={candidate.employmentType} />
                  <Field label="Visa Status" value={candidate.visaStatus} />
                </div>
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Application Status" value={candidate.applicationStatus} />
                  <Field label="Submitted On" value={formatDate(candidate.createdAt)} />
                </div>

                {/* Documents: resume only */}
                <div className="border-t pt-6">
                  <h3 className="font-semibold text-gray-700 mb-4">Documents</h3>
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">CV</label>
                    {candidate.cvName ? (
                      <div className="border-2 border-yellow-400 p-3 rounded bg-gray-100">
                        <p className="text-sm text-gray-700 mb-2 truncate">📄 {candidate.cvName}</p>
                        <div className="flex gap-2">
                        <button onClick={() => openDocument(`${BASE_URL}/resume/${candidate.id}`)}
                            className="px-3 py-1 rounded border text-gray-700 hover:bg-gray-200 text-xs transition cursor-pointer">
                            View
                          </button>
                          <button onClick={() => downloadDocument(`${BASE_URL}/resume/${candidate.id}`, candidate.cvName)}
                            className="px-3 py-1 rounded border text-blue-600 hover:bg-blue-50 text-xs transition cursor-pointer">
                            ⬇ Download
                          </button>
                        </div>
                      </div>
                    ) : (
                      <input type="text" value="Not uploaded" disabled
                        className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-400 text-sm italic" />
                      )}
                      </div>
                    </div>
    
                    {/* Reviews sent to the vendor */}
                    <div className="border-t pt-6">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold text-gray-700">Reviews sent to vendor</h3>
                        <span className="text-xs text-gray-400">
                          {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
                        </span>
                      </div>
                      {reviews.length === 0 ? (
                        <input type="text" value="No reviews sent yet" disabled
                          className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-400 text-sm italic" />
                      ) : (
                        <div className="flex flex-col gap-3">
                          {reviews.map((r) => (
                            <div key={r.id} className="border-2 border-yellow-400 p-3 rounded bg-gray-100">
                              <p className="text-xs text-gray-500 mb-2">
                                {r.sentAt
                                  ? new Date(r.sentAt).toLocaleString("en-GB", {
                                      day: "2-digit", month: "short", year: "numeric",
                                      hour: "2-digit", minute: "2-digit",
                                    })
                                  : ""}
                                {r.sentByName ? ` · by ${r.sentByName}` : ""}
                                {r.sentTo ? ` · to ${r.sentTo}` : ""}
                              </p>
                              <p className="text-sm text-gray-800" style={{ whiteSpace: "pre-wrap" }}>{r.review}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  !error && <p className="text-gray-500 text-sm" style={{ minHeight: "80vh" }}>Loading candidate details...</p>
            )}

            <div className="flex gap-4 p-4 items-center justify-center mt-8">
              <button
                onClick={() => goBack("/vendors")}
                className="border-2 rounded-2xl border-gray-900 px-4 py-2 cursor-pointer hover:bg-gray-100 transition"
              >
                Back
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default VendorCandidateView;