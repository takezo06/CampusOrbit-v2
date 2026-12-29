import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { readSaved, writeSaved } from '@/lib/db';
import { oldStudent, saveAccount, student } from '@/test/fixtures';
import { renderPage } from '@/test/render';
import { useAccountNotice } from './useAccountNotice';

const Probe = () => <p>{useAccountNotice() ? 'dot' : 'no dot'}</p>;
const withConfirmations = (confirmations, extra) => ({ ...student, recent: [{ id: 'a', points: 10, bonus: 0, confirmations, hidden: false, ...extra }] });
const settled = async () => { await new Promise((resolve) => { setTimeout(resolve, 50); }); };

it('starts silently, then tells about confirmations that are new since My account was opened', async () => {
  await saveAccount(withConfirmations(1));
  renderPage(<Probe />);
  await waitFor(async () => expect(await readSaved('seenConfirmations:u1')).toEqual({ a: 1 }));
  expect(screen.getByText('no dot')).toBeInTheDocument();
  await saveAccount(withConfirmations(2));
  await screen.findByText('dot');
  await writeSaved('seenConfirmations:u1', { a: 2 });
  await screen.findByText('no dot');
});

it("never shows one student's news to another", async () => {
  await writeSaved('seenConfirmations:u1', {});
  await saveAccount(withConfirmations(2));
  renderPage(<Probe />);
  await screen.findByText('dot');
  await saveAccount({ ...withConfirmations(2), user: { ...student.user, id: 'u2' } });
  await screen.findByText('no dot');
  await waitFor(async () => expect(await readSaved('seenConfirmations:u2')).toEqual({ a: 2 }));
});

it('says nothing about hidden reports, and waits for an account that has counts', async () => {
  await saveAccount({ ...oldStudent, recent: [{ id: 'a', points: 10, hidden: false }] });
  renderPage(<Probe />);
  await settled();
  expect(await readSaved('seenConfirmations:u1')).toBeUndefined();
  await writeSaved('seenConfirmations:u1', {});
  await saveAccount(withConfirmations(3, { hidden: true }));
  await settled();
  expect(screen.getByText('no dot')).toBeInTheDocument();
});
