import { useEffect, useState } from 'react';
import { readSaved, writeSaved } from '@/lib/db';

/**
 * What this phone had saved under a key when the component appeared: undefined while it is being read, null when
 * there was nothing. After that it saves the current value there, for the next visit. A null value is not saved.
 * To use another key, give the component another React key as well.
 */
export function useLastSeen(key, value) {
  const [before, setBefore] = useState();
  const isRead = before !== undefined;
  const json = JSON.stringify(value);

  useEffect(() => {
    let isCurrent = true;
    readSaved(key).then((saved) => isCurrent && setBefore(saved ?? null));
    return () => {
      isCurrent = false;
    };
  }, [key]);

  useEffect(() => {
    if (isRead && json !== 'null') writeSaved(key, JSON.parse(json));
  }, [isRead, key, json]);

  return before;
}
