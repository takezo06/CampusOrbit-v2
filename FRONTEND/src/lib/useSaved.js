import { useLiveQuery } from 'dexie-react-hooks';
import { readSaved } from './db';

/** What this phone has saved under a key: undefined while it is being read, null when there is nothing. */
export function useSaved(key) {
  return useLiveQuery(async () => (await readSaved(key)) ?? null, [key]);
}
