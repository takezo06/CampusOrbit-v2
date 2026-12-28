import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { formatDateTime } from '@/lib/time';
import ErrorMessage from '@/ui/ErrorMessage';
import AdminList, { AdminRow } from './AdminList';
import { useAdminChange } from './useAdminChange';

const LATE_AFTER_MS = 2 * 60_000;

export default function AdminSightings() {
  const query = useInfiniteQuery({
    queryKey: queryKeys.admin('sightings'),
    queryFn: ({ pageParam }) => api(`/admin/sightings${pageParam === null ? '' : `?before=${pageParam}`}`),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextBefore,
  });
  const change = useAdminChange('sightings');

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold">Sightings</h2>
      <ErrorMessage error={change.error} />

      <AdminList
        query={query}
        items={query.data?.pages.flatMap((page) => page.sightings)}
        loadingText="Loading sightings..."
        emptyText="No sightings have been reported yet."
      >
        {(sighting) => (
          <AdminRow
            key={sighting.id}
            faded={sighting.hidden}
            actions={
              <button
                type="button"
                disabled={change.isPending}
                onClick={() => change.mutate({ id: sighting.id, body: { hidden: !sighting.hidden } })}
                className="orbit-btn-outline"
              >
                {sighting.hidden ? 'Show' : 'Hide'}
              </button>
            }
          >
            <p className="break-words text-lg font-bold">
              {sighting.plateNumber} at {sighting.stopName ?? 'an unknown stop'}
            </p>
            <p className="text-muted">Seen {formatDateTime(sighting.seenAt)}</p>
            {sighting.receivedAt - sighting.seenAt > LATE_AFTER_MS && (
              <p className="text-muted">Sent late, received {formatDateTime(sighting.receivedAt)}</p>
            )}
            {sighting.note && <p className="break-words">{sighting.note}</p>}
            <p className="break-words text-muted">
              {sighting.userId ? `${sighting.userName}, ${sighting.userEmail}` : 'No student (device)'} ·{' '}
              {sighting.confirmations} confirmed
            </p>
            {sighting.hidden && <p className="font-semibold text-maroon">Hidden from the public</p>}
          </AdminRow>
        )}
      </AdminList>

      {query.hasNextPage && (
        <button
          type="button"
          onClick={() => query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          className="orbit-btn-outline self-start"
        >
          Load more
        </button>
      )}
    </div>
  );
}
