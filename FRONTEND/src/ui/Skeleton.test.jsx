import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { fakeServer, renderPage } from '@/test/render';
import { saveAccount, student } from '@/test/fixtures';
import DashboardPage from '@/pages/DashboardPage';
import StopsPage from '@/transit/StopsPage';
import { SkeletonRows } from './Skeleton';

it('says what is loading once and hides its shapes from screen readers', () => {
  const { container } = render(<SkeletonRows label="Loading users…" count={3} />);
  expect(screen.getByRole('status')).toHaveTextContent('Loading users…');
  expect(container.querySelectorAll('.orbit-row')).toHaveLength(3);
  container.querySelectorAll('.orbit-bone').forEach((bone) => expect(bone.closest('[aria-hidden="true"]')).not.toBeNull());
});

it('holds the place of the stops until they are downloaded', async () => {
  let answer;
  fakeServer({ 'GET /transit': () => new Promise((resolve) => { answer = resolve; }) });
  renderPage(<StopsPage />);
  expect(screen.getByText('Loading stops…')).toBeInTheDocument();
  await expect.poll(() => answer).toBeTypeOf('function');
  answer({ serverTime: Date.now(), stops: [], vehicles: [] });
  expect(await screen.findByText('No stops are in use right now.')).toBeInTheDocument();
  expect(screen.queryByText('Loading stops…')).not.toBeInTheDocument();
});

it('gives way to the reason when the leaderboard cannot load', async () => {
  await saveAccount(student);
  let fail;
  fakeServer({ 'GET /me': student, 'GET /leaderboard': () => new Promise((_, reject) => { fail = reject; }) });
  renderPage(<DashboardPage />);
  expect(await screen.findByText('Loading the leaderboard…')).toBeInTheDocument();
  await expect.poll(() => fail).toBeTypeOf('function');
  fail(new TypeError('offline'));
  expect(await screen.findByText('Connect to see the leaderboard.')).toBeInTheDocument();
  expect(screen.queryByText('Loading the leaderboard…')).not.toBeInTheDocument();
});
