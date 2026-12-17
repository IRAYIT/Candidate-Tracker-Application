import { createPortal } from "react-dom";

export default function Modal({ children }) {
  return createPortal(
    <div className="rt-overlay rt-ui">
      <div className="rt-modal-bare">
        {children}
      </div>
    </div>,
    document.body
  );
}