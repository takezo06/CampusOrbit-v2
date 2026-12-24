import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { db, readSaved } from '@/lib/db';
import { saveAccount, saveTransit, savedReport, student, transit } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';
import StatusBar from './StatusBar';

const statusText = () => screen.findByRole('status').then((el) => el.textContent);

it('shows nothing in the status bar when all is well', async () => {
  fakeServer({ 'GET /transit': transit(), 'GET /me': student });
  renderPage(<StatusBar />);
  // Wait for both downloads to reach the phone, which is when a message would appear.
  await waitFor(async () => {
    expect(await readSaved('transit')).toBeDefined();
    expect(await readSaved('account')).toBeDefined();
  });
  await expect(screen.findByRole('status', {}, { timeout: 200 })).rejects.toThrow();
});

it.each([
  [1, 'report was not accepted'],
  [2, 'reports were not accepted'],
])('says how many reports were refused (%i)', async (count, words) => {
  fakeServer({ 'GET /transit': transit(), 'GET /me': student });
  await saveAccount();
  for (let index = 0; index < count; index += 1) await db.outbox.add(savedReport({ id: `r${index}`, state: 'rejected' }));
  renderPage(<StatusBar />);
  expect(await statusText()).toContain(`${count} ${words}.`);
});

it.each([
  [1, 'Sign in to send 1 saved report.'],
  [2, 'Sign in to send 2 saved reports.'],
])('asks a signed-out student to sign in (%i waiting)', async (count, text) => {
  fakeServer({ 'GET /transit': transit() });
  for (let index = 0; index < count; index += 1) await db.outbox.add(savedReport({ id: `w${index}` }));
  renderPage(<StatusBar />);
  expect(await statusText()).toContain(text);
});

it.each([
  [0, "You're offline. Showing sightings from 12 min ago."],
  [1, "You're offline. Showing sightings from 12 min ago. 1 report will be sent when you're back online."],
  [2, "You're offline. Showing sightings from 12 min ago. 2 reports will be sent when you're back online."],
])('says when offline with %i reports waiting', async (count, text) => {
  fakeServer({});
  await saveAccount();
  await saveTransit([], 12);
  for (let index = 0; index < count; index += 1) await db.outbox.add(savedReport({ id: `o${index}` }));
  renderPage(<StatusBar />);
  expect(await statusText()).toBe(text);
});

it("ignores another student's reports on a shared phone", async () => {
  fakeServer({});
  await saveAccount();
  await saveTransit([], 12);
  await db.outbox.bulkAdd([savedReport({ id: 'x', state: 'rejected', userId: 'u2' }), savedReport({ id: 'y', userId: 'u2' })]);
  renderPage(<StatusBar />);
  expect(await statusText()).toBe("You're offline. Showing sightings from 12 min ago.");
});

it('says to connect once when nothing was ever downloaded', async () => {
  fakeServer({});
  renderPage(<StatusBar />);
  expect(await statusText()).toBe("You're offline. Connect once to download stops and vehicles.");
});
