import { expect, it } from 'vitest';
import { formatAge, formatClock, formatHour } from './time';

it.each([[59_000, 'just now'], [-5000, 'just now'], [60_000, '1 min ago'], [3_600_000, '1 hr ago'], [86_400_000, '1 day ago'], [172_800_000, '2 days ago']])(
  'formats an age of %i ms', (ms, text) => expect(formatAge(ms)).toBe(text));
it('shows Manila time whatever the phone is set to', () => expect(formatClock(0)).toMatch(/8:00/));
it.each([[0, '12 AM'], [8, '8 AM'], [12, '12 PM'], [13, '1 PM']])('formats hour %i', (h, text) => expect(formatHour(h)).toBe(text));
