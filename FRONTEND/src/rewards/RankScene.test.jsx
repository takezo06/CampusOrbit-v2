import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes } from 'react-router-dom';
import { expect, it, onTestFinished, vi } from 'vitest';
import { db, readSaved, writeSaved } from '@/lib/db';
import { oldStudent, saveAccount, savedReport, student } from '@/test/fixtures';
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
/** Longer than the scene waits before it opens. Not with act, which would hold back what React does until the end. */
function wait() {
  const end = Date.now() + 1200;
  return waitFor(() => expect(Date.now()).toBeGreaterThan(end), { timeout: 3000 });
}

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

it('does not celebrate the level a student had before the update', async () => {
  await saveAccount({ ...oldStudent, level: 1 });
  app();
  await wait();
  expect(await readSaved('celebrated:u1')).toBeUndefined();
  await saveAccount(atLevel(2));
  await waitFor(async () => expect(await readSaved('celebrated:u1')).toBe(2));
  await wait();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('waits until another dialog has closed', async () => {
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  app();
  const other = document.createElement('dialog');
  document.body.append(other);
  onTestFinished(() => other.remove());
  other.showModal();
  await wait();
  expect(screen.queryByRole('dialog', { name: /Suki/ })).not.toBeInTheDocument();
  expect(await readSaved('celebrated:u1')).toBe(1);
  other.close();
  await scene();
});

it('opens in only one of two tabs', async () => {
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  app();
  app();
  await wait();
  expect(screen.getAllByRole('dialog', { name: /Suki/ })).toHaveLength(1);
});

it('stays closed in a tab that nobody is looking at', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  app();
  await wait();
  expect(await readSaved('celebrated:u1')).toBe(1);
  visibility.mockReturnValue('visible');
  await scene();
});

it('leaves shortcuts, function keys and held keys alone', async () => {
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  app();
  await scene();
  const button = screen.getByRole('button', { name: 'Continue' });
  for (const init of [{ key: 'r', ctrlKey: true }, { key: 'r', metaKey: true }, { key: 'ArrowLeft', altKey: true }, { key: 'F5' }]) {
    expect(fireEvent.keyDown(button, init)).toBe(true); // Not prevented, so the browser still acts on it
  }
  fireEvent.keyDown(button, { key: 'x', repeat: true });
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

it('keeps Escape to itself, so a tour tip behind it stays open', async () => {
  const onPage = vi.fn();
  document.addEventListener('keydown', onPage);
  onTestFinished(() => document.removeEventListener('keydown', onPage));
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  app();
  await scene();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(onPage).not.toHaveBeenCalled();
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

it('moves the focus to the heading when the page behind it changed', async () => {
  await writeSaved('celebrated:u1', 1);
  await saveAccount(atLevel(2));
  app();
  const heading = document.createElement('h1');
  const oldLink = document.createElement('button');
  document.body.append(heading, oldLink);
  onTestFinished(() => heading.remove());
  oldLink.focus();
  await scene();
  oldLink.remove(); // As Back does with the old page
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(heading).toHaveFocus();
});
