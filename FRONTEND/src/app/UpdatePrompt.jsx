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

  // Makes the browser scroll a focused control above this message, not behind it.
  // 5rem is the space index.css already keeps for the tab bar.
  useEffect(() => {
    if (!needRefresh) return undefined;
    const { style } = document.documentElement;
    style.scrollPaddingBottom = `calc(${ref.current.offsetHeight}px + 5rem + env(safe-area-inset-bottom))`;
    return () => {
      style.scrollPaddingBottom = '';
    };
  }, [needRefresh]);

  if (!needRefresh) return null;

  // Sticky, not fixed: it has its own space after the footer, so it cannot hide the last control.
  return (
    <section
      ref={ref}
      aria-label="App update"
      className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-line bg-card md:bottom-0"
    >
      <div className="orbit-container flex flex-wrap items-center justify-between gap-3 py-3">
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
