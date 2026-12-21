import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/time';

const LATE_AFTER_MS = 2 * 60_000;
const smallButton = 'min-h-11 rounded-lg border border-[#840000] px-4 font-semibold text-[#840000] hover:bg-[#840000]/5 disabled:opacity-60';

export default function AdminSightings() {
  const client = useQueryClient();

  const list = useInfiniteQuery({
    queryKey: ['admin', 'sightings'],
    queryFn: ({ pageParam }) =>
      api(pageParam == null ? '/admin/sightings' : `/admin/sightings?before=${pageParam}`),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextBefore ?? undefined,
  });

  const hide = useMutation({
    mutationFn: ({ id, hidden }) => api(`/admin/sightings/${encodeURIComponent(id)}`, { method: 'PATCH', body: { hidden } }),
    onSuccess: () =>
      Promise.all([client.invalidateQueries({ queryKey: ['admin'] }), client.invalidateQueries({ queryKey: ['transit'] })]),
  });

  const sightings = list.data?.pages.flatMap((page) => page.sightings) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold text-[#1e1e1e]">Sightings</h2>

      {hide.isError && <p role="alert" className="break-words text-[#840000]">{hide.error.message}</p>}

      {list.isPending && <p className="text-[#5f5c5c]">Loading sightings...</p>}
      {list.isError && (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-[#840000]">{list.error.message}</p>
          <button type="button" onClick={() => list.refetch()} className={smallButton}>Try again</button>
        </div>
      )}

      {list.isSuccess && sightings.length === 0 && <p className="text-[#5f5c5c]">No sightings have been reported yet.</p>}

      {sightings.length > 0 && (
        <ul className="flex list-none flex-col gap-4 p-0">
          {sightings.map((sighting) => (
            <li
              key={sighting.id}
              className={`orbit-card flex flex-col gap-3 md:flex-row md:justify-between ${sighting.hidden ? 'opacity-70' : ''}`}
            >
              <div className="flex min-w-0 flex-col gap-1">
                <p className="break-words text-lg font-bold text-[#1e1e1e]">
                  {sighting.plateNumber} at {sighting.stopName ?? 'an unknown stop'}
                </p>
                <p className="text-[#5f5c5c]">Seen {formatDateTime(sighting.seenAt)}</p>
                {sighting.receivedAt - sighting.seenAt > LATE_AFTER_MS && (
                  <p className="text-[#5f5c5c]">Sent late, received {formatDateTime(sighting.receivedAt)}</p>
                )}
                {sighting.note && <p className="break-words text-[#1e1e1e]">{sighting.note}</p>}
                <p className="break-words text-[#5f5c5c]">
                  {sighting.userId ? `${sighting.userName}, ${sighting.userEmail}` : 'No student (device)'} ·{' '}
                  {sighting.confirmations} confirmed
                </p>
                {sighting.hidden && <p className="font-semibold text-[#840000]">Hidden from the public</p>}
              </div>
              <div>
                <button
                  type="button"
                  disabled={hide.isPending}
                  onClick={() => hide.mutate({ id: sighting.id, hidden: !sighting.hidden })}
                  className={smallButton}
                >
                  {sighting.hidden ? 'Show' : 'Hide'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {list.hasNextPage && (
        <button
          type="button"
          onClick={() => list.fetchNextPage()}
          disabled={list.isFetchingNextPage}
          className={`${smallButton} self-start`}
        >
          Load more
        </button>
      )}
    </div>
  );
}
