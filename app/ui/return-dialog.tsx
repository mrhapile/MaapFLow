"use client";

import { useEffect, useRef, useState } from "react";

export default function ReturnDialog({ busy, error, onClose, onSubmit }: {
  busy: boolean; error?: string; onClose: () => void; onSubmit: (reason: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    const current = dialog.current;
    const trigger = document.activeElement;
    current?.showModal();
    return () => {
      current?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return <dialog ref={dialog} className="return-dialog" aria-labelledby="return-title" onCancel={(event) => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      if (reason.trim() && !busy) onSubmit(reason.trim());
    }}>
      <h2 id="return-title">Return for correction</h2>
      <label>Return reason<textarea required maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} disabled={busy} /></label>
      <p className="notice warning">The engineer can address your reason in a new revision. This submission stays in the audit history.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="button-row dialog-actions">
        <button type="button" className="button-secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="button-warning" disabled={busy || !reason.trim()}>Return revision</button>
      </div>
    </form>
  </dialog>;
}
