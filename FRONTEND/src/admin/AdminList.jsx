import { Problem } from '@/ui/ErrorMessage';
import { SkeletonRows } from '@/ui/Skeleton';

/** A downloaded list, or that it is loading, failed (with a retry) or empty. children(item) returns an <li>. */
export default function AdminList({ query, items, loadingText, emptyText, children }) {
  return (
    <>
      {query.isPending && <SkeletonRows label={loadingText} />}
      {query.isError && (
        <div role="alert" className="orbit-card flex flex-col items-start gap-3">
          <Problem>{query.error.message}</Problem>
          <button type="button" onClick={() => query.refetch()} className="orbit-btn orbit-btn-secondary">
            Try again
          </button>
        </div>
      )}
      {items?.length === 0 && <p className="orbit-card text-muted">{emptyText}</p>}
      {items?.length > 0 && <ul className="orbit-list orbit-appear">{items.map(children)}</ul>}
    </>
  );
}

/** One entry, with its buttons below on phones and at the side from md. */
export function AdminRow({ actions, children }) {
  return (
    <li className="orbit-row flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6">
      <div className="flex min-w-0 flex-col items-start gap-1">{children}</div>
      {actions && <div className="flex flex-wrap gap-2 md:shrink-0 md:justify-end">{actions}</div>}
    </li>
  );
}
