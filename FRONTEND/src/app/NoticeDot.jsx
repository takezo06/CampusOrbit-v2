/** Marks a link that has news behind it. A border, because it keeps its colour when the device replaces ours. */
export default function NoticeDot({ className = '' }) {
  return <span aria-hidden="true" className={`h-2 w-2 rounded-full border-4 border-current ${className}`} />;
}

/** The same for screen readers. It goes after the link's own words. */
export const NoticeText = () => <span className="sr-only">, New confirmations</span>;
