import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { db } from '@/lib/db';
import { flyPoints } from '@/rewards/flyPoints';
import { saveAccount, savedReport, saveTransit } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';
import { UNDO_MS } from './outbox';
import ReportPill from './ReportPill';

vi.mock('@/rewards/flyPoints', () => ({ flyPoints: vi.fn(), placeOf: () => ({ x: 1, y: 2 }) }));

it.each([[true, 1], [false, 0]])('flies the points back only when Undo worked: %s', async (isInTime, flights) => {
  await saveTransit();
  await saveAccount();
  fakeServer({});
  await db.outbox.add(savedReport({ points: 10, holdUntil: Date.now() + UNDO_MS - 2000 }));
  renderPage(<ReportPill userId="u1" />);
  const undo = await screen.findByRole('button', { name: 'Undo' });
  flyPoints.mockClear();
  const get = vi.spyOn(db.outbox, 'get');
  if (!isInTime) get.mockResolvedValueOnce(undefined); // Another tab has just sent it
  await userEvent.click(undo);
  await waitFor(() => expect(get).toHaveBeenCalled());
  await new Promise((resolve) => { setTimeout(resolve, 50); });
  expect(flyPoints).toHaveBeenCalledTimes(flights);
  if (isInTime) expect(flyPoints).toHaveBeenCalledWith(10, { x: 1, y: 2 }, { isBack: true });
});
