import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { db, readSaved, writeSaved } from '@/lib/db';
import { saveAccount, savedReport, student } from '@/test/fixtures';
import { renderPage } from '@/test/render';
import RankScene from './RankScene';

const atLevel = (level, id = 'u1') => ({ ...student, user: { ...student.user, id }, level, points: (level - 1) * 100 });
const app = (path = '/') => renderPage(
  <>
    <Routes>
      <Route path="/report" element={<Link to="/stops">Stops</Link>} />
      <Route path="*" element={<button type="button">Something</button>} />
    </Routes>
    <RankScene />
  </>,
  { path },
);
const scene = (name = /Suki/) => screen.findByRole('dialog', { name });
/** Longer than the scene waits before it opens. */
const wait = () => act(() => new Promise((resolve) => { setTimeout(resolve, 800); }));

it('opens once for a new rank, and never again for it', async () => {
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  const first = app();
  await scene();
  expect(await readSaved('celebrated:u1')).toBe(2);
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  first.unmount();

  // Points can be lost when a report is hidden, and come back.
  await saveAccount(atLevel(1));
  app();
  await wait();
  await saveAccount(atLevel(2));
  await wait();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(await readSaved('celebrated:u1')).toBe(2);
});

it('starts silently at the level a student already has, and stays silent for a level without a new rank', async () => {
  await saveAccount(atLevel(2));
  app();
  await waitFor(async () => expect(await readSaved('celebrated:u1')).toBe(2));
  await saveAccount(atLevel(4));
  await waitFor(async () => expect(await readSaved('celebrated:u1')).toBe(4));
  await wait();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await saveAccount(atLevel(5));
  await scene(/Barker/);
});

it('waits until the server has counted the points', async () => {
  await writeSaved('celebrated:u1', 1);
  await saveAccount({ ...atLevel(1), points: 95 });
  await db.outbox.add(savedReport());
  app();
  await wait();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('is not for the other student on a shared phone', async () => {
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2, 'u2'));
  app();
  await wait();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(await readSaved('celebrated:u1')).toBe(1);
  expect(await readSaved('celebrated:u2')).toBe(2);
});

it.each(['/report', '/admin/users', '/login', '/signup'])('does not open on %s', async (path) => {
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  app(path);
  await wait();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(await readSaved('celebrated:u1')).toBe(1);
});

it('opens on the page after the report form', async () => {
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  app('/report');
  await wait();
  await userEvent.click(screen.getByRole('link', { name: 'Stops' }));
  await scene();
});

it.each([['Escape', '{Escape}'], ['any other key', 'x']])('closes with %s and returns the focus', async (_name, key) => {
  const vibrate = vi.fn();
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { vibrate }));
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  app();
  screen.getByRole('button', { name: 'Something' }).focus();
  await scene();
  expect(vibrate).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus();
  await userEvent.tab();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  screen.getByRole('button', { name: 'Continue' }).focus(); // A real modal dialog does not let the focus out
  await userEvent.keyboard(key);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Something' })).toHaveFocus();
});

it('closes with a tap anywhere', async () => {
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  app();
  await userEvent.click(await screen.findByRole('heading', { name: /Suki/ }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
