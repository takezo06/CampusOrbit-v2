import { useLiveQuery } from 'dexie-react-hooks';
import { useNow } from '@/lib/useNow';
import { readRewards } from './awards';
import { confirmAward, totals } from './totals';

/**
 * The signed-in student's points as every screen shows them, or null for guests and while they are being read:
 * { points, level, pointsToNextLevel, today, nextConfirm: what confirming now would earn,
 *   account and awards: what they were worked out from }
 */
export function useRewards() {
  const saved = useLiveQuery(readRewards);
  const now = useNow(15_000);
  if (!saved) return null;
  const { account, awards, waiting } = saved;
  const phone = { awards, waiting, now };
  return { ...totals(account, phone), nextConfirm: confirmAward(account, phone), account, awards };
}
