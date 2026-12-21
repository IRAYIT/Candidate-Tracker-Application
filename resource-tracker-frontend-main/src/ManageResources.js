import Header from "./Header";
import Sidebar from "./Sidebar";
import { GlobalFilter } from "./Globarfilter";
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { MANAGERESOURCECOLUMNS } from "./column";
import { useNavigate } from "react-router-dom";
import { ClipLoader } from "react-spinners";
import useTick from "./useTick";
import useQuietState from "./useQuietState";
import Pagination from "./components/Pagination";
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
} from "@tanstack/react-table";

function ManageResources() {
  const [permissionid, setPermissionid] = useState(() => localStorage.getItem("permissionid") || "");
  const [resources, setResources] = useQuietState([]);
  const [id, setId] = useState(localStorage.getItem("employeeid"));
  const [globalFilter, setGlobalFilter] = useState("");
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedOpeningId, setSelectedOpeningId] = useState(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const tick = useTick();

  useEffect(() => {
    let temp_permissionid = localStorage.getItem("permissionid");
    setPermissionid(temp_permissionid);
  }, []);

  useEffect(() => {
    const fetchResources = async () => {
      try {
        if (permissionid === "1") {
          const res = await axios.get(`https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/list`);
          const activeResources = res.data?.filter(
            (resource) =>
              (showDeleted
                ? resource.status?.toLowerCase() === "terminated"
                : resource.status?.toLowerCase() !== "terminated") &&
              resource.permissionId != "1" &&
              String(resource.id) !== String(id)
          ) || [];
          setResources(transformResourceData(activeResources));

        } else if (permissionid === "2") {
          const res = await axios.get(`https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/list`);
          const activeResources = res.data?.filter(
            (resource) =>
              resource.status?.toLowerCase() !== "terminated" &&
              resource.permissionId != "1" &&
              String(resource.id) !== String(id)
          ) || [];
          setResources(transformResourceData(activeResources));

        } else if (permissionid === "3") {
          const res = await axios.get(
            `https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/getAllResourcesByManagerId/${id}`
          );
          const activeResources = res.data.filter(
            (resource) =>
              resource.status?.toLowerCase() !== "terminated" &&
              String(resource.id) !== String(id)
          );
          setResources(transformResourceData(activeResources));

        } else {
          const res = await axios.get(`https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/${id}`);
          setResources([res.data]);
        }
      } catch (error) {
        console.error("Error fetching resources:", error);
      }
    };

    if (permissionid) {
      fetchResources();
    }
  }, [permissionid, id, showDeleted, tick]);

  const transformResourceData = (resources) => {
    return resources.map((res) => {
      const skillArray =
        res.skill?.split(",").map((s) => s.trim()).filter(Boolean) || [];

      let displayTechnology = res.technology || "";
      if (displayTechnology.startsWith("OTHER,")) {
        displayTechnology = displayTechnology.replace(/^OTHER,\s*/, "").trim() || "OTHER";
      }

      return {
        ...res,
        skill: skillArray.join(", "),
        technology: displayTechnology,
      };
    });
  };

  const deleteRes = async (resourceId) => {
    try {
      setLoading(true);
      const deleteResponse = await axios.delete(
        `https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/${resourceId}`
      );
      if (deleteResponse.status === 200) {
        if (permissionid === "1") {
          const response = await axios.get(`https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/list`);
          const activeResources = response.data?.filter(
            (resource) =>
              resource.status?.toLowerCase() !== "terminated" &&
              resource.permissionId != "1" &&
              String(resource.id) !== String(id)
          ) || [];
          setResources(transformResourceData(activeResources));
        } else if (permissionid === "3") {
          const response = await axios.get(
            `https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/getAllResourcesByManagerId/${id}`
          );
          const activeResources = response.data.filter(
            (resource) =>
              resource.status?.toLowerCase() !== "terminated" &&
              String(resource.id) !== String(id)
          );
          setResources(transformResourceData(activeResources));
        } else {
          const response = await axios.get(`https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/${id}`);
          setResources([response.data]);
        }
        setLoading(false);
      }
    } catch (error) {
      console.error("Error deleting resource:", error);
      setLoading(false);
    }
  };

  const restoreRes = async (resourceId) => {
    try {
      setLoading(true);
      await axios.patch(`https://candidatetrackerdev-htgsguh7bdc0hqbw.centralindia-01.azurewebsites.net/api/v1/resource/restore/${resourceId}`);
      setResources((prev) => prev.filter((r) => r.id !== resourceId));
    } catch (error) {
      alert(error.response?.data?.details?.[0] || "Could not restore this user.");
    } finally {
      setLoading(false);
    }
  };

  const columns = useMemo(() => MANAGERESOURCECOLUMNS, []);
  const data = useMemo(() => resources, [resources]);

  const table = useReactTable({
    data,
    columns,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });
  useEffect(() => {
    table.setPageIndex(0);
  }, [globalFilter, showDeleted]);

  useEffect(() => {
    const last = Math.max(table.getPageCount() - 1, 0);
    if (table.getState().pagination.pageIndex > last) table.setPageIndex(last);
  }, [data, table]);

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
          {/* Filter + Add User button — shown for Admin, HR, Manager */}
          {(permissionid === "1" || permissionid === "2" || permissionid === "3") && (
            <div className="rt-toolbar">
              <GlobalFilter filter={globalFilter} setFilter={setGlobalFilter} />
              <div className="space-x-3">
                {permissionid === "1" && (
                  <button
                    className="border border-gray-300 text-gray-700 rounded-md px-4 py-2 font-medium hover:bg-gray-100 transition cursor-pointer"
                    onClick={() => setShowDeleted((v) => !v)}
                  >
                    {showDeleted ? "Active Users" : "Deleted Users"}
                  </button>
                )}
                <button
                  className="bg-gradient-to-r from-yellow-400 to-yellow-600 text-white rounded-md px-4 py-2 font-medium hover:from-yellow-500 hover:to-yellow-700 transition cursor-pointer"
                  onClick={() => navigate("/addresource")}
                >
                  Add User
                </button>
              </div>
            </div>
          )}

          {/* Table — shown for all roles except self-view (permissionid 4+) */}
          {loading ? (
            <div className="flex justify-center items-center h-[400px]">
              <ClipLoader size={60} color="#FACC15" />
            </div>
          ) : (
            <div className="rt-table-card">
              <div className="overflow-auto flex-grow">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gradient-to-br from-blue-600 via-blue-400 to-yellow-400 text-white sticky top-0 z-10">
                    {table.getHeaderGroups().map((headerGroup) => (
                      <tr key={headerGroup.id} style={{ height: "3.57rem" }}>
                        {headerGroup.headers.map((header) => (
                          <th
                            key={header.id}
                            className="px-6 py-3 text-left text-sm font-semibold uppercase tracking-wider"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                          </th>
                        ))}
                        <th className="px-6 py-3 text-left text-sm font-semibold uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    ))}
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-100">
                    {table.getRowModel().rows.map((row) => (
                      <tr key={row.id} className="hover:bg-gray-50 transition">
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className="px-6 py-4 text-sm">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                        <td className="px-6 py-4 text-sm">
                          <div className="flex gap-2 flex-nowrap overflow-x-auto">

                            {/* View — Admin (1) and HR (2) */}
                            {(permissionid === "1" || permissionid === "2") && (
                              <button
                                onClick={() => {
                                  navigate("/resource_view");
                                  localStorage.setItem("rid", `${row.original.id}`);
                                }}
                                className="px-3 py-1 rounded border text-gray-700 hover:bg-gray-100 text-xs transition cursor-pointer"
                              >
                                View
                              </button>
                            )}

                            {/* Edit — Admin only (1) */}
                            {permissionid === "1" && (
                              <button
                                onClick={() => {
                                  navigate("/resource_edit");
                                  localStorage.setItem("temp_id_for_use", `${row.original.id}`);
                                }}
                                className="px-3 py-1 rounded border text-gray-700 hover:bg-gray-100 text-xs transition cursor-pointer"
                              >
                                Edit
                              </button>
                            )}

                            {/* Attachments — Admin only (1) */}
                            {/* {permissionid === "1" && (
                              <button
                                className="px-3 py-1 rounded border text-gray-700 hover:bg-gray-100 text-xs transition cursor-pointer"
                                onClick={() => {
                                  localStorage.setItem("attachments_id", `${row.original.id}`);
                                  navigate("/attachments");
                                }}
                              >
                                Attachments
                              </button>
                            )} */}

                            {/* Delete — Admin only (1), hidden in Deleted Users view */}
                            {permissionid === "1" && !showDeleted && (
                              <button
                                className="px-3 py-1 rounded border text-red-600 hover:bg-red-50 text-xs transition cursor-pointer"
                                onClick={() => {
                                  setSelectedOpeningId(row.original.id);
                                  setShowDeleteModal(true);
                                }}
                              >
                                Delete
                              </button>
                            )}

                            {/* Restore — Admin only (1), shown only in Deleted Users view */}
                            {permissionid === "1" && showDeleted && (
                              <button
                                className="px-3 py-1 rounded border text-green-700 hover:bg-green-50 text-xs transition cursor-pointer"
                                onClick={() => restoreRes(row.original.id)}
                              >
                                Restore
                              </button>
                            )}

                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <Pagination
                pageIndex={table.getState().pagination.pageIndex}
                pageCount={table.getPageCount()}
                pageSize={table.getState().pagination.pageSize}
                totalItems={table.getFilteredRowModel().rows.length}
                onPageChange={(i) => table.setPageIndex(i)}
                onPageSizeChange={(s) => table.setPageSize(s)}
                itemLabel="user"
              />
            </div>
          )}
        </main>

        {/* Delete Confirmation Modal */}
        {permissionid === "1" && showDeleteModal && (
          <div
            className="rt-overlay rt-ui"
            style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", overflow: "hidden" }}
          >
            <div className="bg-white rounded-lg shadow-lg text-center" style={{ width: "350px", padding: "24px" }}>
              <h2 className="text-lg font-semibold text-blue-700 mb-4">Confirm Deletion</h2>
              <p className="text-gray-700 mb-6">Please confirm that you want to delete this resource.</p>
              <div className="flex justify-center gap-4">
                <button
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md"
                  onClick={() => {
                    deleteRes(selectedOpeningId);
                    setShowDeleteModal(false);
                  }}
                >
                  Yes, Delete
                </button>
                <button
                  className="bg-gray-300 hover:bg-gray-400 text-gray-900 px-4 py-2 rounded-md"
                  onClick={() => setShowDeleteModal(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ManageResources;