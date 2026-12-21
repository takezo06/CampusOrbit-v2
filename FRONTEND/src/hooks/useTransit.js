import { useQuery } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { readSaved, writeSaved } from '@/lib/db';

const REFRESH_MS = 30_000;

async function refreshTransit() {
  const { serverTime, stops, vehicles } = await api('/transit');
  const fetchedAt = Date.now();
  await writeSaved('transit', { stops, vehicles, fetchedAt, clockOffset: serverTime - fetchedAt });
  return fetchedAt;
}

/** Re-renders regularly so "3 min ago" stays true while the page is open. */
function useClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/**
 * Stops and vehicles, always read from this phone and refreshed when there is signal.
 * status: 'loading' | 'empty' (never downloaded) | 'ready'
 * now: the current time by the server's clock; compare it with seenAt
 * updatedAgo: milliseconds since the last download
 */
export function useTransit() {
  const { isError, isPaused, refetch, isFetching } = useQuery({
    queryKey: ['transit'],
    queryFn: refreshTransit,
    refetchInterval: REFRESH_MS,
  });
  const saved = useLiveQuery(async () => (await readSaved('transit')) ?? null, []);
  const phoneNow = useClock();
  const isOffline = isError || isPaused;

  if (!saved) {
    const status = saved === undefined || (isFetching && !isOffline) ? 'loading' : 'empty';
    return { status, stops: [], vehicles: [], now: phoneNow, updatedAgo: 0, isOffline, refresh: refetch };
  }
  return {
    status: 'ready',
    stops: saved.stops,
    vehicles: saved.vehicles,
    now: Math.max(phoneNow, saved.fetchedAt) + saved.clockOffset,
    updatedAgo: Math.max(0, phoneNow - saved.fetchedAt),
    isOffline,
    refresh: refetch,
  };
}

/** Usual arrival hours per stop: [{ stopId, hour, daysSeen }]. */
export function useUsualTimes() {
  useQuery({
    queryKey: ['usualTimes'],
    queryFn: async () => {
      const { usualTimes } = await api('/usual-times');
      await writeSaved('usualTimes', usualTimes);
      return usualTimes;
    },
    staleTime: 12 * 60 * 60_000,
  });
  return useLiveQuery(async () => (await readSaved('usualTimes')) ?? [], [], []);
}
