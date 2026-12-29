import { useEffect, useId, useRef } from 'react';

/**
 * Asks before something important happens. Escape calls onClose.
 * Keep it mounted and change open: the browser then returns focus to the button that opened it.
 * actions: the buttons, with Cancel first so that it has focus when the dialog opens
 */
export default function Dialog({ open, title, onClose, actions, children }) {
  const titleId = useId();
  const dialog = useRef(null);

  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
    if (!open && dialog.current.open) dialog.current.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Browsers may close it without asking, such as on a second Escape. Tell the parent then too.
      onClose={() => open && onClose()}
      className="orbit-dialog"
    >
      <div className="flex flex-col gap-4 p-6">
        <h2 id={titleId} className="orbit-h3">{title}</h2>
        {children}
        <div className="orbit-dialog-actions">{actions}</div>
      </div>
    </dialog>
  );
}
