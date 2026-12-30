import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it } from 'vitest';
import { admin, saveAccount } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import AdminPage from './AdminPage';

const review = (overrides = {}) => ({
  id: 'r1', nickname: 'Kuya Ben', plateNumber: 'VFK307', stars: 4, tags: ['safe', 'clean'], comment: 'Always waits.',
  updatedAt: 1_700_000_000_000, hidden: false, userName: 'Sam Reyes', userEmail: 'sam@up.edu.ph', ...overrides,
});

beforeEach(() => saveAccount(admin));

const open = (routes) => {
  const fetch = fakeServer({ 'GET /me': admin, ...routes });
  renderPage(<Routes><Route path="/admin/*" element={<AdminPage />} /></Routes>, { path: '/admin/reviews' });
  return fetch;
};

it('shows who was rated, how, when and by whom', async () => {
  open({ 'GET /admin/reviews': { reviews: [review()], nextBefore: null } });
  expect(await screen.findByRole('heading', { level: 3, name: 'Kuya Ben' })).toBeInTheDocument();
  for (const text of ['VFK307', '4 out of 5 stars', 'Safe driver', 'Clean jeep', 'Always waits.', /Nov 15, 2023/,
    'Sam Reyes, sam@up.edu.ph']) expect(screen.getByText(text)).toBeInTheDocument();
  expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Reviews');
});

it('hides a review and offers to show it again', async () => {
  let hidden = false;
  const fetch = open({
    'GET /admin/reviews': () => ({ reviews: [review({ hidden })], nextBefore: null }),
    'PATCH /admin/reviews/r1': (body) => {
      hidden = body.hidden;
      return { ok: true };
    },
  });
  const hide = await screen.findByRole('button', { name: 'Hide' });
  expect(hide).toHaveAccessibleDescription('Kuya Ben VFK307 Sam Reyes, sam@up.edu.ph');
  await userEvent.setup({ delay: null }).dblClick(hide);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Review of Kuya Ben by Sam Reyes hidden.'));
  expect(requests(fetch, 'PATCH /admin/reviews/r1')).toEqual([{ hidden: true }]);
  expect(screen.getByText('Hidden from the public')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Show' }));
  await waitFor(() => expect(requests(fetch, 'PATCH /admin/reviews/r1')[1]).toEqual({ hidden: false }));
});

it('loads the next page and moves to its first review', async () => {
  open({
    'GET /admin/reviews': { reviews: [review()], nextBefore: 'r1' },
    'GET /admin/reviews?before=r1': { reviews: [review({ id: 'r2', nickname: 'Kuya Jun' })], nextBefore: null },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Kuya Jun' })).toHaveFocus());
  expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
});

it('says when nobody has rated yet', async () => {
  open({ 'GET /admin/reviews': { reviews: [], nextBefore: null } });
  expect(await screen.findByText('No drivers have been rated yet.')).toBeInTheDocument();
});

it('lists a review once when it moved between two pages', async () => {
  open({
    'GET /admin/reviews': { reviews: [review()], nextBefore: 'r1' },
    'GET /admin/reviews?before=r1': { reviews: [review(), review({ id: 'r2', comment: 'Second page' })], nextBefore: null },
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
  await screen.findByText('Second page');
  expect(screen.getAllByText('Always waits.')).toHaveLength(1);
});
