import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccount } from '@/account/useAccount';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useTransit } from '@/transit/useTransit';

/**
 * One driver. The name, photo, average and jeep are already on this phone when the jeep is on the route. How the
 * ratings are spread, and the student's own one, are downloaded.
 * status: 'loading' | 'ready' | 'missing' (not listed any more) | 'failed'
 * details: { stars, tags, mine }, or undefined while they are not here
 */
export function useDriver(id) {
  const { account, isLoaded } = useAccount();
  const transit = useTransit();
  const { data, error, isPaused, refetch } = useQuery({
    queryKey: queryKeys.driver(id, account?.user.id),
    queryFn: () => api(`/drivers/${encodeURIComponent(id)}`),
    enabled: isLoaded,
  });
  const saved = transit.vehicles.find(({ driver }) => String(driver?.id) === id);

  let status = 'loading';
  if (error?.status === 404) status = 'missing';
  else if (data || saved) status = 'ready';
  else if (transit.status !== 'loading' && (error || isPaused)) status = 'failed';

  return {
    status,
    driver: data?.driver ?? saved?.driver,
    vehicle: data?.vehicle ?? saved,
    latest: saved?.sightings[0],
    stopName: transit.stopName,
    now: transit.now,
    details: data,
    /** Why there are no details, or no newer ones. Nothing while they are on their way. */
    problem: isPaused ? 'offline' : error && 'failed',
    refetch,
    account,
    isAccountLoaded: isLoaded,
  };
}

/** What students wrote about a driver, last changed first. */
export function useReviews(id) {
  const query = useInfiniteQuery({
    queryKey: queryKeys.driverReviews(id),
    queryFn: ({ pageParam }) => api(`/drivers/${encodeURIComponent(id)}/reviews${pageParam === null ? '' : `?before=${encodeURIComponent(pageParam)}`}`),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextBefore,
  });
  // A review that was changed between two downloads moves to the top, and would then be in both.
  const reviews = query.data && [...new Map(query.data.pages.flatMap((page) => page.reviews).map((review) => [review.id, review])).values()];
  return { ...query, reviews };
}

/** Sends a student's rating, for the first time or changed. */
export function useRate(id, userId) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (rating) => api(`/drivers/${encodeURIComponent(id)}/rating`, { method: 'PUT', body: rating }),
    // Without signal it fails at once and says so. The default would wait for signal and say nothing.
    networkMode: 'always',
    onSuccess: ({ mine }) => {
      client.setQueryData(queryKeys.driver(id, userId), (details) => details && { ...details, mine });
      // Not returned, because the dialog must not stay open for it.
      client.invalidateQueries({ queryKey: queryKeys.driver(id, userId) });
      client.invalidateQueries({ queryKey: queryKeys.transit });
    },
  });
}
