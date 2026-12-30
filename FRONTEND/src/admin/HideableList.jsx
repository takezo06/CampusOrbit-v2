import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import ErrorMessage from '@/ui/ErrorMessage';
import Section from '@/ui/Section';
import AdminList from './AdminList';
import Announcement from './Announcement';
import { useAdminChange } from './useAdminChange';

/**
 * What students wrote, a page at a time, which admins can hide and show.
 * list: its name in the API and on screen, such as 'sightings'
 * nameOf(entry): what to call an entry when its state is read out
 * Row: one <li> with an <h3 tabIndex={-1}>, given entry, busy and onToggle
 */
export default function HideableList({ list: name, title, emptyText, nameOf, Row }) {
  const [notice, setNotice] = useState('');
  const query = useInfiniteQuery({
    queryKey: queryKeys.admin(name),
    queryFn: ({ pageParam }) =>
      api(`/admin/${name}${pageParam === null ? '' : `?before=${encodeURIComponent(pageParam)}`}`),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextBefore,
  });
  const change = useAdminChange(name);
  // A review that was changed between two downloads moves to the top, and would then be in both.
  const entries = query.data && [...new Map(query.data.pages.flatMap((page) => page[name]).map((entry) => [entry.id, entry])).values()];
  const count = entries?.length;
  const list = useRef(null);
  // How many entries were listed when Load more was pressed.
  const countBefore = useRef(null);

  // Load more disappears on the last page and would take the focus with it, so go to the first new entry.
  useEffect(() => {
    if (countBefore.current === null || !(count > countBefore.current)) return;
    list.current.querySelectorAll('h3')[countBefore.current].focus();
    countBefore.current = null;
  }, [count]);

  const setHidden = (entry, hidden) => {
    setNotice('');
    change.mutate({ id: entry.id, body: { hidden } }, {
      onSuccess: () => setNotice(`${nameOf(entry)} ${hidden ? 'hidden' : 'shown'}.`),
    });
  };

  const loadMore = async () => {
    setNotice('');
    countBefore.current = count;
    // A second click while loading must not restart the download.
    const result = await query.fetchNextPage({ cancelRefetch: false });
    if (!result.isError) setNotice(`More ${name} loaded.`);
  };

  return (
    <Section title={title}>
      <ErrorMessage error={change.error} />
      <Announcement message={notice} />

      <div ref={list}>
        <AdminList query={query} items={entries} loadingText={`Loading ${name}…`} emptyText={emptyText}>
          {(entry) => (
            <Row key={entry.id} entry={entry} busy={change.isPending} onToggle={() => setHidden(entry, !entry.hidden)} />
          )}
        </AdminList>
      </div>

      {query.hasNextPage && (
        <button
          type="button"
          onClick={loadMore}
          aria-disabled={query.isFetchingNextPage}
          className="orbit-btn orbit-btn-secondary md:self-start"
        >
          Load more
        </button>
      )}
    </Section>
  );
}

/** Hides or shows an entry. describedBy: the ids of the texts that say which one */
export function HideButton({ hidden, busy, describedBy, onToggle }) {
  return (
    <button
      type="button"
      aria-disabled={busy}
      aria-describedby={describedBy}
      onClick={onToggle}
      className="orbit-btn orbit-btn-secondary"
    >
      {hidden ? 'Show' : 'Hide'}
    </button>
  );
}
