import { useEffect, useId, useRef, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { formatDateTime } from '@/lib/time';
import ErrorMessage from '@/ui/ErrorMessage';
import Section from '@/ui/Section';
import AdminList, { AdminRow } from './AdminList';
import Announcement from './Announcement';
import { useAdminChange } from './useAdminChange';

const LATE_AFTER_MS = 2 * 60_000;

export default function AdminSightings() {
  const [notice, setNotice] = useState('');
  const query = useInfiniteQuery({
    queryKey: queryKeys.admin('sightings'),
    queryFn: ({ pageParam }) => api(`/admin/sightings${pageParam === null ? '' : `?before=${pageParam}`}`),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextBefore,
  });
  const change = useAdminChange('sightings');
  const sightings = query.data?.pages.flatMap((page) => page.sightings);
  const count = sightings?.length;
  const list = useRef(null);
  // How many sightings were listed when Load more was pressed.
  const countBefore = useRef(null);

  // Load more disappears on the last page and would take the focus with it, so go to the first new sighting.
  useEffect(() => {
    if (countBefore.current === null || !(count > countBefore.current)) return;
    list.current.querySelectorAll('h3')[countBefore.current].focus();
    countBefore.current = null;
  }, [count]);

  const setHidden = (sighting, hidden) => {
    setNotice('');
    change.mutate({ id: sighting.id, body: { hidden } }, {
      onSuccess: () => setNotice(`${sighting.plateNumber} sighting ${hidden ? 'hidden' : 'shown'}.`),
    });
  };

  const loadMore = async () => {
    setNotice('');
    countBefore.current = count;
    // A second click while loading must not restart the download.
    const result = await query.fetchNextPage({ cancelRefetch: false });
    if (!result.isError) setNotice('More sightings loaded.');
  };

  return (
    <Section title="Sightings">
      <ErrorMessage error={change.error} />
      <Announcement message={notice} />

      <div ref={list}>
        <AdminList
          query={query}
          items={sightings}
          loadingText="Loading sightings…"
          emptyText="No sightings have been reported yet."
        >
          {(sighting) => (
            <SightingRow
              key={sighting.id}
              sighting={sighting}
              busy={change.isPending}
              onToggle={() => setHidden(sighting, !sighting.hidden)}
            />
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

function SightingRow({ sighting, busy, onToggle }) {
  const titleId = useId();
  const timeId = useId();
  return (
    <AdminRow
      actions={
        <button
          type="button"
          aria-disabled={busy}
          aria-describedby={`${titleId} ${timeId}`}
          onClick={onToggle}
          className="orbit-btn orbit-btn-secondary"
        >
          {sighting.hidden ? 'Show' : 'Hide'}
        </button>
      }
    >
      <h3 id={titleId} tabIndex={-1} className="orbit-h3">
        {sighting.plateNumber} at {sighting.stopName ?? 'an unknown stop'}
      </h3>
      <p id={timeId} className="tabular-nums text-muted">Seen {formatDateTime(sighting.seenAt)}</p>
      {sighting.receivedAt - sighting.seenAt > LATE_AFTER_MS && (
        <p className="tabular-nums text-muted">Sent late, received {formatDateTime(sighting.receivedAt)}</p>
      )}
      {sighting.note && <p>{sighting.note}</p>}
      <p className="tabular-nums text-muted">
        {sighting.userId ? `${sighting.userName}, ${sighting.userEmail}` : 'No student (device)'} ·{' '}
        {sighting.confirmations} confirmed
      </p>
      {sighting.hidden && <p className="orbit-badge">Hidden from the public</p>}
    </AdminRow>
  );
}
