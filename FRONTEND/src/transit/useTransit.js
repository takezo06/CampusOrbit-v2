import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { writeSaved } from '@/lib/db';
import { queryKeys } from '@/lib/queryKeys';
import { useNow } from '@/lib/useNow';
import { useSaved } from '@/lib/useSaved';

async function refreshTransit() {
  const { serverTime, stops, vehicles, fares } = await api('/transit');
  const fetchedAt = Date.now();
  await writeSaved('transit', { stops, vehicles, fares, fetchedAt, clockOffset: serverTime - fetchedAt });
  return fetchedAt;
}

/**
 * Stops and vehicles with their newest sightings, always read from this phone and refreshed when there is signal.
 * status: 'loading' | 'empty' (never downloaded) | 'ready'
 * fares: what rides cost, as in fares/fares.js. undefined if this phone last downloaded before there were fares
 * stopName(id), plateNumber(id): what to call one, even if it was switched off since
 * now: the current time by the server's clock; compare it with seenAt
 * updatedAgo: milliseconds since the last download
 * isPaused: a download is waiting for signal, so refresh() will not finish until then
 */
export function useTransit() {
  const { isError, isPaused, refetch } = useQuery({
    queryKey: queryKeys.transit,
    queryFn: refreshTransit,
    refetchInterval: 30_000,
  });
  const saved = useSaved('transit');
  const phoneNow = useNow(15_000);
  const isOffline = isError || isPaused;

  const { stops, vehicles, fares, fetchedAt, clockOffset } = saved ?? { stops: [], vehicles: [], fetchedAt: phoneNow, clockOffset: 0 };
  let status = 'ready';
  // A finished download takes a moment to come out of storage. Until it does this is still loading, not empty.
  if (!saved) status = saved === null && isOffline ? 'empty' : 'loading';

  return {
    status,
    stops,
    vehicles,
    fares,
    stopName: (id) => stops.find((stop) => stop.id === id)?.name ?? 'Unknown stop',
    plateNumber: (id) => vehicles.find((vehicle) => vehicle.id === id)?.plateNumber ?? 'Unknown vehicle',
    now: Math.max(phoneNow, fetchedAt) + clockOffset,
    updatedAgo: Math.max(0, phoneNow - fetchedAt),
    isOffline,
    isPaused,
    refresh: refetch,
  };
}
