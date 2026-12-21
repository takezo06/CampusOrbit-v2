import { useRegisterSW } from 'virtual:pwa-register/react';

/** Offers the new version without interrupting the student. The old one keeps working until they tap Update. */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <section aria-label="App update" className="fixed inset-x-0 bottom-0 z-[60] border-t border-line bg-white shadow-lg">
      <div className="orbit-container flex flex-wrap items-center justify-between gap-3 py-3">
        <p className="text-sm font-semibold">A new version is ready.</p>
        <div className="flex gap-2">
          <button type="button" className="orbit-btn-maroon" onClick={() => updateServiceWorker(true)}>
            Update
          </button>
          <button
            type="button"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-line px-4 font-semibold"
            onClick={() => setNeedRefresh(false)}
          >
            Later
          </button>
        </div>
      </div>
    </section>
  );
}
