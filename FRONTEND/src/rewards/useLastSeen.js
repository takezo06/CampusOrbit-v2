import { useEffect, useState } from 'react';
import { db, readSaved, writeSaved } from '@/lib/db';

const onlyValue = (value) => value;

/**
 * What this phone had saved under a key when the component appeared: undefined while it is being read, null when
 * there was nothing. After that it saves the current value there, for the next visit. A null value is not saved.
 * merge(value, saved) decides what to save. It must be the same function every time.
 * To use another key, give the component another React key as well.
 */
export function useLastSeen(key, value, merge = onlyValue) {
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
    if (!isRead || json === 'null') return;
    db.transaction('rw', db.saved, async () => writeSaved(key, merge(JSON.parse(json), await readSaved(key))));
  }, [isRead, key, json, merge]);

  return before;
}
