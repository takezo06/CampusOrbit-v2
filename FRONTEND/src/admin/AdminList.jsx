/** A downloaded list, or that it is loading, failed (with a retry) or empty. children(item) returns an <li>. */
export default function AdminList({ query, items, loadingText, emptyText, children }) {
  return (
    <>
      {query.isPending && <p className="text-muted">{loadingText}</p>}
      {query.isError && (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-maroon">{query.error.message}</p>
          <button type="button" onClick={() => query.refetch()} className="orbit-btn-outline">Try again</button>
        </div>
      )}
      {items?.length === 0 && <p className="text-muted">{emptyText}</p>}
      {items?.length > 0 && <ul className="flex list-none flex-col gap-4 p-0">{items.map(children)}</ul>}
    </>
  );
}

/** One entry with its buttons at the side. */
export function AdminRow({ actions, faded = false, children }) {
  return (
    <li
      className={`orbit-card flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${faded ? 'opacity-70' : ''}`}
    >
      <div className="flex min-w-0 flex-col gap-1">{children}</div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </li>
  );
}
