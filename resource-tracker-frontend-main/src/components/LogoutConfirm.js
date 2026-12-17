import { useEffect } from "react";
import { createPortal } from "react-dom";

export default function LogoutConfirm({
  message = "Are you sure you want to log out?",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onCancel(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return createPortal(
    <div className="rt-overlay rt-ui" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="logout-title"
        aria-describedby="logout-msg"
        style={{ width: "100%", maxWidth: "24rem", padding: "1.75rem", textAlign: "center" }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="logout-title" style={{ fontSize: "1.2rem", marginBottom: "0.5rem" }}>Log out?</h2>
        <p id="logout-msg" style={{ color: "#475569", fontSize: "0.9rem" }}>{message}</p>
        <div
          className="rt-modal-btns"
          style={{ display: "flex", justifyContent: "center", gap: "0.75rem", marginTop: "1.5rem" }}
        >
          <button type="button" autoFocus className="border border-gray-400 px-5 py-2 cursor-pointer" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="bg-red-600 text-white px-5 py-2 cursor-pointer" onClick={onConfirm}>
            Log out
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}