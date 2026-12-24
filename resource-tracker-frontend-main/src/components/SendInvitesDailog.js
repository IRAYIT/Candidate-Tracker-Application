const link = "px-3 py-2 text-sm font-medium text-blue-700 hover:underline cursor-pointer";

export default function SendInvitesDialog({ deleting, onBack, onSkip, onSend }) {
  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/40 px-4">
      <div role="dialog" aria-modal="true" aria-labelledby="send-title"
        className="rounded-3xl bg-white p-6 shadow-2xl" style={{ width: "100%", maxWidth: "28rem" }}>
        <p id="send-title" className="text-xl text-gray-900">
          {deleting ? "Would you like to send cancellation emails to guests?" : "Would you like to send invitation emails to guests?"}
        </p>
        <div className="mt-8 flex flex-wrap justify-end gap-2">
          <span role="button" tabIndex={0} className={link} onClick={onBack}
            onKeyDown={(e) => e.key === "Enter" && onBack()}>{deleting ? "Go back" : "Back to editing"}</span>
          <span role="button" tabIndex={0} className={link} onClick={onSkip}
            onKeyDown={(e) => e.key === "Enter" && onSkip()}>Don’t send</span>
          <button type="button" autoFocus onClick={onSend}
            className="rounded-full bg-blue-700 px-6 py-2 text-sm font-medium text-white cursor-pointer">Send</button>
        </div>
      </div>
    </div>
  );
}
