import { useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect } from 'react';
import { db } from '@/lib/db';
import { requestBackgroundSend, saveReport, sendReports } from '@/lib/outbox';

/** Reports on this phone that the server does not have yet, newest first. */
export function useOutbox() {
  return useLiveQuery(() => db.outbox.orderBy('seenAt').reverse().toArray(), [], []);
}

function useSendReports() {
  const client = useQueryClient();
  return useCallback(async () => {
    const result = await sendReports();
    if (result.sent > 0) {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['transit'] }),
        client.invalidateQueries({ queryKey: ['account'] }),
      ]);
    }
    return result;
  }, [client]);
}

/** Returns report({ userId, vehicleId, stopId, note }): saves on the phone, then tries to send. Resolves to 'sent', 'saved' or 'rejected'. */
export function useReport() {
  const send = useSendReports();
  return useCallback(async (details) => {
    const id = await saveReport(details);
    await send();
    const left = await db.outbox.get(id);
    if (!left) return 'sent';
    if (left.state === 'rejected') return 'rejected';
    await requestBackgroundSend();
    return 'saved';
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
