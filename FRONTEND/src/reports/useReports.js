import { useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect } from 'react';
import { queryKeys } from '@/lib/queryKeys';
import { useNow } from '@/lib/useNow';
import { cooldownLeft, listReports, reportOutcome, requestBackgroundSend, saveReport, sendReports } from './outbox';

/**
 * Reports on this phone that the server does not have yet, newest first: { waiting, rejected }.
 * With a userId, only that student's, because a phone can be shared. Without one, everybody's.
 */
export function useOutbox(userId) {
  const reports = useLiveQuery(listReports, [], []);
  const shown = userId ? reports.filter((report) => report.userId === userId) : reports;
  return {
    waiting: shown.filter((report) => report.state === 'pending'),
    rejected: shown.filter((report) => report.state === 'rejected'),
  };
}

/** Milliseconds until this student can report again, or 0. Read from the phone, so it survives a reload. */
export function useCooldown(userId) {
  const now = useNow(1000);
  return useLiveQuery(() => cooldownLeft(userId), [userId, now], 0);
}

function useSendReports() {
  const client = useQueryClient();
  return useCallback(async () => {
    const { sent } = await sendReports();
    if (sent === 0) return;
    await Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.transit }),
      client.invalidateQueries({ queryKey: queryKeys.account }),
    ]);
  }, [client]);
}

/** Returns report({ userId, vehicleId, stopId, note }): saves on the phone, tries to send, and resolves to reportOutcome. */
export function useReport() {
  const send = useSendReports();
  return useCallback(async (details) => {
    const id = await saveReport(details);
    await send();
    const outcome = await reportOutcome(id);
    if (outcome.status === 'saved') await requestBackgroundSend();
    return outcome;
  }, [send]);
}

/** Mount once. Sends saved reports when the app opens, regains signal or returns to the screen. */
export function useAutoSend(userId) {
  const send = useSendReports();
  useEffect(() => {
    if (!userId) return undefined;
    const trySend = () => {
      if (document.visibilityState === 'visible') send();
    };
    trySend();
    const timer = setInterval(trySend, 30_000);
    window.addEventListener('online', trySend);
    document.addEventListener('visibilitychange', trySend);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', trySend);
      document.removeEventListener('visibilitychange', trySend);
    };
  }, [userId, send]);
}
