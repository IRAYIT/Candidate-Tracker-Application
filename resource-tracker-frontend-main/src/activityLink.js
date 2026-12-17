// Works out which page an activity entry belongs to, and opens it.
// The detail pages read their record id from localStorage, so we set the
// same keys the list pages already set before navigating.

const LIST_ONLY_WHEN_DELETED = { USER: "/manageresources", OPENING: "/current_openings" };

export function activityTarget(row) {
  if (!row) return null;
  const id = row.entityId;
  const deleted = row.action === "DELETED";

  switch (row.category) {
    case "CANDIDATE":
      if (!id) return { label: "Open candidate", path: "/applied-candidates", prepare: () => {} };
      return {
        label: "Open candidate",
        path: "/candidate-view",
        prepare: () => {
          localStorage.setItem("view_candidate_id", id);
          localStorage.setItem("view_deleted_candidate", deleted ? "true" : "false");
        },
      };

    case "VENDOR":
      if (!id) return { label: "Open vendor candidate", path: "/vendors", prepare: () => {} };
      return {
        label: "Open vendor candidate",
        path: "/vendor-candidate-view",
        prepare: () => {
          localStorage.setItem("view_vendor_candidate_id", id);
          localStorage.setItem("view_vendor_deleted", deleted ? "true" : "false");
        },
      };

    case "OPENING":
      if (!id || deleted) return { label: "Open job openings", path: LIST_ONLY_WHEN_DELETED.OPENING, prepare: () => {} };
      return {
        label: "Open job opening",
        path: "/view_opening",
        prepare: () => localStorage.setItem("opening_id", id),
      };

    case "USER":
      if (!id || deleted) return { label: "Open users", path: LIST_ONLY_WHEN_DELETED.USER, prepare: () => {} };
      return {
        label: "Open user",
        path: "/resource_view",
        prepare: () => localStorage.setItem("rid", id),
      };

    default:
      return null; // sign-ins & security etc. have nothing to open
  }
}

export function openActivity(row, navigate) {
  const t = activityTarget(row);
  if (!t) return false;
  t.prepare();
  // already on that page: the page only reads the id once, so reload it
  if (window.location.pathname === t.path) window.location.reload();
  else navigate(t.path);
  return true;
}