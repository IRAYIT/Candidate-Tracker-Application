import React, { useEffect, useState } from "react";
import Header from "../Header";
import Sidebar from "../Sidebar";
import axios from "axios";
import { useNavigate } from "react-router-dom";

function Resource_view() {
  const [resData, setResData]           = useState(null);
  const [role, setRole]                 = useState("");
  const [storedId, setStoredId]         = useState("");
  const [assignedEmployees, setAssignedEmployees] = useState([]);
  const [loadingEmployees, setLoadingEmployees]   = useState(false);
  const [permissionid] = useState(localStorage.getItem("permissionid"));
  const navigate = useNavigate();

  /* ── fetch resource ─────────────────────────────────────────────── */
  useEffect(() => {
    const sid = localStorage.getItem("rid");
    setStoredId(sid);
    if (!sid) return;

    axios
      .get(`https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/${sid}`)
      .then((res) => {
        const data = res.data;
        const permMap = { 1: "Admin", 2: "HR", 3: "Manager", 4: "Employee" };
        setRole(permMap[data.permissionId] ?? "Unknown");
        setResData(data);

        /* fetch assigned employees only for Manager (permissionId === 3) */
        if (data.permissionId === 3) {
          setLoadingEmployees(true);
          axios
            .get(`https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/getAllResourcesByManagerId/${sid}`)
            .then((empRes) => setAssignedEmployees(empRes.data ?? []))
            .catch((err) => console.error("Error fetching employees:", err))
            .finally(() => setLoadingEmployees(false));
        }
      })
      .catch((err) => console.error("Error fetching resource:", err));
  }, []);

  // NOTE: Skill field is hidden from the UI (see below), but this derived
  // value is kept in case the field is re-enabled later.
  const skillsArray = resData?.skill
    ? resData.skill.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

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

            {/* ── Page title ── */}
            <h2 className="rt-card-title">
              User Details
            </h2>

            {resData && (
              <div className="space-y-6">

                {/* Row 1 – Name */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="First Name" value={resData.firstName} />
                  <Field label="Last Name"  value={resData.lastName}  />
                </div>

                {/* Row 2 – Contact */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Email" value={resData.email} />
                  <Field label="Phone" value={resData.phone || ""} />
                </div>

                {/* Row 3 – Technology & Experience */}
                {/* Skill field is hidden per request; Experience now shares this row instead. */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Technology" value={resData.technology} />
                  <Field label="Experience" value={resData.experience} />
                </div>

                {/* Row 4 – Employment Type & Role */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Employment Type" value={resData.employmentType} />
                  <div className="w-full md:w-[48%]">
                    <label className="font-semibold block text-gray-700 mb-1">Employment Role</label>
                    <input
                      type="text"
                      value={role}
                      disabled
                      className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm"
                    />
                  </div>
                </div>
                {/* Skills */}
                <div className="flex flex-wrap gap-4 justify-between">
                  <Field label="Skills" value={resData.skill || ""} />
                </div>

                {/* Row 5 – Assigned Employees (Manager only) */}
                {role === "Manager" && (
                  <div className="flex flex-wrap gap-4 justify-between">
                    <div className="w-full md:w-[48%]">
                      <label className="font-semibold block text-gray-700 mb-1">Assigned Employees</label>
                      <input
                        type="text"
                        value={
                          loadingEmployees
                            ? "Loading..."
                            : assignedEmployees.length === 0
                            ? "No employees assigned"
                            : assignedEmployees
                                .map((emp) => `${emp.firstName} ${emp.lastName}`)
                                .join(", ")
                        }
                        disabled
                        className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm"
                      />
                    </div>
                  </div>
                )}

                {/* Skill and Comments rows are hidden per request. */}

                {/* Buttons */}
                <div className="flex gap-4 p-4 items-center justify-center mt-8">
                  <button
                    onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/manageresources"))}
                    className="border-2 rounded-2xl border-gray-900 px-4 py-2 cursor-pointer hover:bg-gray-100 transition-colors"
                  >
                    Back
                  </button>

                  {/* Edit — Admin only */}
                  {permissionid === "1" && (
                    <button
                      onClick={() => {
                        navigate("/resource_edit");
                        localStorage.setItem("temp_id_for_use", storedId);
                      }}
                      className="border-2 rounded-2xl border-gray-900 px-4 py-2 cursor-pointer hover:bg-gray-100 transition-colors"
                    >
                      Edit
                    </button>
                  )}
                </div>

              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ── Reusable read-only field ────────────────────────────────────────── */
function Field({ label, value }) {
  return (
    <div className="w-full md:w-[48%]">
      <label className="font-semibold block text-gray-700 mb-1">{label}</label>
      <input
        type="text"
        value={value ?? ""}
        disabled
        className="w-full border-2 border-yellow-400 p-2 rounded bg-gray-100 text-gray-800 text-sm"
      />
    </div>
  );
}

export default Resource_view;