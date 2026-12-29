import { useEffect, useRef, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';

const newestFirst = (a, b) => b.seenAt - a.seenAt || (a.id < b.id ? 1 : -1);

/**
 * A stop's sightings: the latest ones saved on this phone, then older ones downloaded by showMore().
 * isWaiting: the download needs signal and will continue by itself when there is some
 */
export function useStopHistory(stop, isOpen) {
  const [isWanted, setIsWanted] = useState(false);
  const { data, error, hasNextPage, isFetching, isFetchingNextPage, isPaused, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey: queryKeys.stopHistory(stop.id),
    queryFn: ({ pageParam }) => api(`/stops/${stop.id}/sightings${pageParam === null ? '' : `?before=${encodeURIComponent(pageParam)}`}`),
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextBefore,
    // Data from an earlier visit is shown again, so it is refreshed again too.
    enabled: (query) => isOpen && (isWanted || query.state.data !== undefined),
  });

  // A new sighting pushes another out of the latest ones. Download again, or that one would be in neither list.
  const newestId = stop.sightings[0].id;
  const knownNewestId = useRef(newestId);
  useEffect(() => {
    if (knownNewestId.current === newestId) return;
    knownNewestId.current = newestId;
    if (data && isOpen) refetch({ cancelRefetch: false });
  }, [newestId, data, isOpen, refetch]);

  const isLoadingMore = isFetchingNextPage || (isFetching && !data);

  return {
    // The saved ones come second, so their newer details win.
    sightings: data
      ? [...new Map([...data.pages.flatMap((page) => page.sightings), ...stop.sightings].map((s) => [s.id, s])).values()].toSorted(newestFirst)
      : stop.sightings,
    hasMore: data ? hasNextPage : stop.hasMore,
    isLoadingMore,
    isWaiting: isPaused,
    error,
    showMore() {
      if (isLoadingMore || isPaused) return;
      if (data) fetchNextPage();
      else if (isWanted) refetch(); // The first download failed.
      else setIsWanted(true);
    },
  };
}
