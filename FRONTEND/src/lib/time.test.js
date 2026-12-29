import { expect, it } from 'vitest';
import { formatAge, formatClock } from './time';

it.each([[59_000, 'just now'], [-5000, 'just now'], [60_000, '1 min ago'], [3_600_000, '1 hr ago'], [86_400_000, '1 day ago'], [172_800_000, '2 days ago']])(
  'formats an age of %i ms', (ms, text) => expect(formatAge(ms)).toBe(text));
it('shows Manila time whatever the phone is set to', () => expect(formatClock(0)).toMatch(/8:00/));
