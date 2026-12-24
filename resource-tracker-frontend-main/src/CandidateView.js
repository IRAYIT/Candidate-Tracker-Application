import React, { useEffect, useState } from "react";
import Header from "./Header";
import Sidebar from "./Sidebar";
import { useNavigate } from "react-router-dom";

const BASE_URL = "https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/public/apply";

const isOldFormat = (languagesKnown) => {
  if (!languagesKnown) return false;
  return !languagesKnown.includes('(');
};

function CandidateView() {
  const [candidate, setCandidate] = useState(null);
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const readOnly = localStorage.getItem("view_deleted_candidate") === "true";
  const navigate = useNavigate();

  // A review can only be saved once a star rating is chosen or a note is written
  const hasReview = rating > 0 || note.trim().length > 0;

  // Go back to wherever the user came from (dashboard, filtered list...).
  // If the page was opened directly there is no history, so use the fallback.
  const goBack = (fallback) => {
    if (window.history.state && window.history.state.idx > 0) navigate(-1);
    else navigate(fallback);
  };

  useEffect(() => {
    const candidateId = localStorage.getItem("view_candidate_id");
    const isDeleted =
      localStorage.getItem("view_deleted_candidate") === "true";
  
    if (candidateId) {
  
      const url = isDeleted
        ? `${BASE_URL}/deleted/${candidateId}`
        : `${BASE_URL}/get/${candidateId}`;
  
      fetch(url)
        .then((res) => {
          if (!res.ok) throw new Error("Failed to fetch candidate");
          return res.json();
        })
        .then((data) => {
          setCandidate(data);
          setRating(data.rating || 0);
          setNote(data.recruiterNote || '');
        })
        .catch((err) =>
          console.error("Error fetching candidate:", err)
        );
    }
  }, []);
  const saveReview = async () => {
    if (!hasReview) return; // nothing to save yet
    setSaving(true);
    setSaveMsg('');
    try {
      const res = await fetch(`${BASE_URL}/review/${candidate.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, recruiterNote: note }),
      });
      if (!res.ok) throw new Error("Save failed");
      setSaveMsg('Saved');
      setTimeout(() => setSaveMsg(''), 2000);
    } catch (err) {
      setSaveMsg('Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ── DOCUMENT HELPERS ──────────────────────────────────────────────────────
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

  // ── Derived display values (safe — candidate may still be null) ───────────
  const displaySkills = candidate
    ? candidate.skills || (isOldFormat(candidate.languagesKnown) ? candidate.languagesKnown : '')
    : '';

  const displayLanguages = candidate
    ? (isOldFormat(candidate.languagesKnown) ? '' : (candidate.languagesKnown || ''))
    : '';

  // ── Tag renderer helper ───────────────────────────────────────────────────
  const TagList = ({ value, bg, border, color }) =>
    value ? (
      <div className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 min-h-[38px] flex flex-wrap gap-1">
        {value.split(',').map(s => s.trim()).filter(Boolean).map(item => (
          <span key={item} style={{
            background: bg, color, fontSize: '0.75rem',
            fontWeight: '600', padding: '2px 10px',
            borderRadius: '999px', border: `1px solid ${border}`
          }}>{item}</span>
        ))}
      </div>
    ) : (
      <input type="text" value="Not provided" disabled
        className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-400 text-sm italic" />
    );

  return (
    <div className="rt-shell rt-ui">
      {/* Sidebar */}
      <aside className="rt-aside">
        <Sidebar />
      </aside>

      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="rt-header">
          <Header />
        </header>

        <main className="rt-main">
          <div className="rt-card">

            {/* Page Title */}
            <h2 className="rt-card-title">
              Candidate Details
            </h2>

            {candidate ? (
              <div className="space-y-6">

                {/* Row 1 - First Name / Last Name */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">First Name</label>
                    <input type="text" value={candidate.firstName || ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Last Name</label>
                    <input type="text" value={candidate.lastName || ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                </div>

                {/* Row 2 - Email / Phone */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Email</label>
                    <input type="text" value={candidate.email || ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Phone</label>
                    <input type="text" value={candidate.phone || ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                </div>

                {/* Row 3 - Current Salary / Expected Salary */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Current Salary</label>
                    <input type="text"
                      value={candidate.currentSalary ? `${candidate.currentSalaryCurrency || '₹'}${candidate.currentSalary.toLocaleString()}` : ""}
                      disabled className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Expected Salary</label>
                    <input type="text"
                      value={candidate.expectedSalary ? `${candidate.expectedSalaryCurrency || '₹'}${candidate.expectedSalary.toLocaleString()}` : ""}
                      disabled className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                </div>

                {/* Row 4 - Experience / Location */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Experience (Years)</label>
                    <input type="text" value={candidate.experience ?? ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Location</label>
                    <input type="text" value={candidate.location || ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                </div>

                {/* Row 5 - Skills / Languages Known */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Skills</label>
                    <TagList
                      value={displaySkills}
                      bg="white" color="#374151" border="#d1d5db"
                    />
                    {/* Warn when old record — skills were stored in languagesKnown */}
                    {isOldFormat(candidate.languagesKnown) && !candidate.skills && (
                      <p className="text-xs text-amber-600 mt-1">
                      </p>
                    )}
                  </div>
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Languages Known</label>
                    <TagList
                      value={displayLanguages}
                      bg="white" color="#374151" border="#d1d5db"
                    />
                  </div>
                </div>

                {/* Row 6 - Employment Type / Notice Period */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Employment Type</label>
                    <input type="text" value={candidate.employmentType || ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Notice Period (Days)</label>
                    <input type="text" value={candidate.noticePeriod ?? ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                </div>

                {/* Row 7 - Visa Status / Source */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Visa Status</label>
                    <input type="text" value={candidate.visaStatus || ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Source</label>
                    <input type="text" value={candidate.source || ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                </div>

                {/* Referral Employee ID (only for referral candidates) */}
                {(candidate.source || "").trim().toLowerCase() === "referral" && (
                  <div className="flex flex-wrap gap-4 justify-between">
                    <div className="w-full md:w-[48%]">
                      <label className="font-semibold block text-gray-700 mb-1">Employee ID</label>
                      <input type="text" value={candidate.referralEmployeeId || "Not provided"} disabled
                        className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                    </div>
                  </div>
                )}

                {/* Row 8 - Application Status */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Application Status</label>
                    <input type="text" value={candidate.applicationStatus || ""} disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm" />
                  </div>
                </div>

                {/* Recruiter Review: rating + note */}
                <div className="border-t pt-6">
                  <h3 className="font-semibold text-gray-700 mb-4">Recruiter Review</h3>

                  <label className="font-semibold block text-gray-700 mb-1">Rating</label>
                  <div className="flex items-center gap-1 mb-4">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button key={star} type="button" disabled={readOnly}
                        onClick={() => setRating(rating === star ? 0 : star)}
                        onMouseEnter={() => !readOnly && setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        aria-label={`${star} star${star > 1 ? 's' : ''}`}
                        className={`text-3xl leading-none ${readOnly ? '' : 'cursor-pointer'} ${star <= (hoverRating || rating) ? 'text-yellow-400' : 'text-gray-300'}`}>
                        ★
                      </button>
                    ))}
                    <span className="ml-2 text-sm text-gray-500">{rating ? `${rating} / 5` : 'Not rated'}</span>
                  </div>

                  <label className="font-semibold block text-gray-700 mb-1">Notes</label>
                  <textarea value={note} rows={5} maxLength={2000} readOnly={readOnly}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Write your note about this candidate..."
                    className="w-full border-2 border-yellow-400 p-2 rounded text-sm resize-y" />

                  {!readOnly && (
                    <div className="flex items-center gap-3 mt-3">
                      <button onClick={saveReview} disabled={saving || !hasReview}
                        className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-md font-semibold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed">
                        {saving ? 'Saving...' : 'Save Review'}
                      </button>
                      {saveMsg && <span className="text-sm text-gray-600">{saveMsg}</span>}
                      {!hasReview && !saveMsg && (
                        <span className="text-sm text-gray-500">Select a star rating or write a note to save.</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Documents Section */}
                <div className="border-t pt-6">
                  <h3 className="font-semibold text-gray-700 mb-4">Documents</h3>
                  <div className="flex flex-wrap gap-4">

                    {/* CV */}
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

                    {/* Cover Letter */}
                    <div className="w-full md:w-[48%]">
                      <label className="font-semibold block text-gray-700 mb-1">Cover Letter</label>
                      {candidate.coverLetterName ? (
                        <div className="border-2 border-yellow-400 p-3 rounded bg-gray-100">
                          <p className="text-sm text-gray-700 mb-2 truncate">📄 {candidate.coverLetterName}</p>
                          <div className="flex gap-2">
                            <button onClick={() => openDocument(`${BASE_URL}/cover-letter/${candidate.id}`)}
                              className="px-3 py-1 rounded border text-gray-700 hover:bg-gray-200 text-xs transition cursor-pointer">
                              View
                            </button>
                            <button onClick={() => downloadDocument(`${BASE_URL}/cover-letter/${candidate.id}`, candidate.coverLetterName)}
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

                    {/* Additional Document */}
                    <div className="w-full md:w-[48%]">
                      <label className="font-semibold block text-gray-700 mb-1">Additional Document</label>
                      {candidate.additionalDocumentName ? (
                        <div className="border-2 border-yellow-400 p-3 rounded bg-gray-100">
                          <p className="text-sm text-gray-700 mb-2 truncate">📄 {candidate.additionalDocumentName}</p>
                          <div className="flex gap-2">
                            <button onClick={() => openDocument(`${BASE_URL}/additional-documents/${candidate.id}`)}
                              className="px-3 py-1 rounded border text-gray-700 hover:bg-gray-200 text-xs transition cursor-pointer">
                              View
                            </button>
                            <button onClick={() => downloadDocument(`${BASE_URL}/additional-documents/${candidate.id}`, candidate.additionalDocumentName)}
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
                </div>

              </div>
            ) : (
              <p className="text-gray-500 text-sm" style={{ minHeight: "80vh" }}>Loading candidate details...</p>
            )}

            {/* Back Button */}
            <div className="flex gap-4 p-4 items-center justify-center mt-8">
              <button
                onClick={() => goBack("/applied-candidates")}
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

export default CandidateView;