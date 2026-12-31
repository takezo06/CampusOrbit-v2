import { useEffect, useState } from 'react';
import { useHold } from './useHold';

const UNSEEN_MS = 150; // The same as the wait of .orbit-skeleton in shared.css
const LEAVE_MS = 900; // Until the last part has left and the last part of the content has risen

const COLUMN = 'flex flex-col gap-6 md:gap-8';

/**
 * Shows a skeleton until its content is ready. Then the skeleton slides up and away, part by part, while the content
 * rises into its place. The content can be used at once.
 * label: what screen readers hear while it loads; skeleton: Bones in the shape of the content
 * page: a name, for the main part of a page. Its skeleton is then always seen the first time the page is opened.
 * Otherwise a skeleton only shows when loading takes a moment, and one that nobody saw does not slide away.
 */
export default function Reveal({ label, page, isReady = true, skeleton, children }) {
  const isHolding = useHold(page);
  const [isFirstVisit] = useState(isHolding);
  const isLoading = isHolding || !isReady;
  const [isSeen, setIsSeen] = useState(isHolding);

  useEffect(() => {
    if (isLoading === isSeen) return undefined;
    const timer = setTimeout(() => setIsSeen(isLoading), isLoading ? UNSEEN_MS : LEAVE_MS);
    return () => clearTimeout(timer);
  }, [isLoading, isSeen]);

  return (
    <div className="orbit-reveal" data-seen={isSeen || undefined} data-held={isFirstVisit || undefined}>
      {!isLoading && <div className={`orbit-enter ${COLUMN}`}>{children}</div>}
      {/* The same element while it loads and while it leaves, so it goes from how it looked. */}
      {(isLoading || isSeen) && (
        <div key="skeleton" className="orbit-skeleton" data-leaving={!isLoading || undefined}>
          {isLoading && <p role="status" className="sr-only">{label}</p>}
          <div key="shapes" aria-hidden="true" className={COLUMN}>{skeleton}</div>
        </div>
      )}
    </div>
  );
}
