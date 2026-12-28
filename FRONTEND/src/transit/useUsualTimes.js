import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { writeSaved } from '@/lib/db';
import { queryKeys } from '@/lib/queryKeys';
import { useSaved } from '@/lib/useSaved';

async function refreshUsualTimes() {
  const { usualTimes } = await api('/usual-times');
  await writeSaved('usualTimes', usualTimes);
  return usualTimes;
}

/** Usual arrival hours per stop, by stop and then hour: [{ stopId, hour, daysSeen }]. */
export function useUsualTimes() {
  useQuery({ queryKey: queryKeys.usualTimes, queryFn: refreshUsualTimes, staleTime: 12 * 60 * 60_000 });
  return useSaved('usualTimes') ?? [];
}
