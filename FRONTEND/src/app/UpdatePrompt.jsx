import { useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { focusHeading } from '@/ui/focusHeading';

/** Offers the new version without interrupting the student. The old one keeps working until they tap Update. */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const ref = useRef(null);

  // Makes the browser scroll a focused control above this message, not behind it. See index.css.
  useEffect(() => {
    if (!needRefresh) return undefined;
    const { style } = document.documentElement;
    style.setProperty('--update-message', `${ref.current.offsetHeight}px`);
    return () => {
      style.removeProperty('--update-message');
    };
  }, [needRefresh]);

  // Sticky, not fixed: it has its own space after the footer, so it cannot hide the last control.
  // Always here but hidden, so that it can also move when it leaves.
  return (
    <section
      ref={ref}
      aria-label="App update"
      hidden={!needRefresh}
      className="orbit-message orbit-container sticky bottom-[var(--tab-bar)] z-40 pb-3"
    >
      <div className="orbit-bar flex flex-wrap items-center justify-between gap-3 rounded-card px-4 py-3">
        <p className="text-sm font-semibold">A new version is ready.</p>
        <div className="flex gap-2">
          <button type="button" className="orbit-btn orbit-btn-primary" onClick={() => updateServiceWorker(true)}>
            Update
          </button>
          <button
            type="button"
            className="orbit-btn orbit-btn-secondary"
            onClick={() => {
              focusHeading();
              setNeedRefresh(false);
            }}
          >
            Later
          </button>
        </div>
      </div>
    </section>
  );
}
