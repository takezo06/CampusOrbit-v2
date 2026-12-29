import { useEffect, useId, useRef } from 'react';

/** Makes a dialog grow out of the button that opened it, and shrink back into it. Otherwise it rises, as shared.css says. */
function growFrom(opener, dialog) {
  dialog.style.transformOrigin = ''; // From the last time it was open
  const button = opener?.closest('button, a')?.getBoundingClientRect();
  if (!button) return;
  const x = button.left + button.width / 2 - dialog.offsetLeft;
  const y = button.top + button.height / 2 - dialog.offsetTop;
  dialog.style.transformOrigin = `${x}px ${y}px`;
}

/**
 * Asks before something important happens. Escape calls onClose.
 * Keep it mounted and change open: the browser then returns focus to the button that opened it.
 * actions: the buttons, with Cancel first so that it has focus when the dialog opens
 */
export default function Dialog({ open, title, onClose, actions, children }) {
  const titleId = useId();
  const dialog = useRef(null);

  useEffect(() => {
    if (open && !dialog.current.open) {
      const opener = document.activeElement;
      dialog.current.showModal();
      growFrom(opener, dialog.current);
    }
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
