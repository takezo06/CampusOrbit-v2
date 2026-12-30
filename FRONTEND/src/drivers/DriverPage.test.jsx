import { onlineManager } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { driver, saveAccount, saveTransit, student, vehicle } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import Layout from '@/app/Layout';
import HomePage from '@/pages/HomePage';
import DriverPage from './DriverPage';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}));

const details = (overrides = {}) => ({
  driver: driver(),
  vehicle: { id: 1, plateNumber: 'VFK307', bodyNumber: '01' },
  stars: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: stars === 5 ? 19 : 1 })),
  tags: [{ id: 'safe', count: 18 }, { id: 'from-a-newer-server', count: 2 }],
  mine: null,
  ...overrides,
});
const review = (overrides = {}) => ({ id: 'r1', stars: 5, tags: ['safe', 'clean'], comment: 'Always waits for us', month: '2026-12', ...overrides });
const reviews = (list = [review()], nextBefore = null) => ({ reviews: list, nextBefore });

const open = () => renderPage(<Routes><Route path="/drivers/:id" element={<DriverPage />} /></Routes>, { path: '/drivers/3' });

afterEach(() => onlineManager.setOnline(true));

it('shows the driver, the jeep, the ratings and the reviews', async () => {
  await saveTransit([vehicle({ driver: driver() })]);
  fakeServer({ 'GET /drivers/3': details(), 'GET /drivers/3/reviews': reviews() });
  open();
  await screen.findByRole('heading', { level: 1, name: 'Kuya Ben' });
  expect(document.title).toBe('Kuya Ben · CampusOrbit');
  expect(screen.getByText('Last seen at Gate 1, 1 min ago')).toBeInTheDocument();
  expect(await screen.findByText('5 stars: 19')).toBeInTheDocument();
  expect(screen.getByText('1 star: 1')).toBeInTheDocument();
  expect(within(screen.getByRole('list', { name: 'What students liked' })).getAllByRole('listitem')).toHaveLength(1);

  const item = (await screen.findByText('Always waits for us')).closest('li');
  expect(item).toHaveTextContent('5 out of 5 stars');
  expect(item).toHaveTextContent('December 2026');
  expect(item).toHaveTextContent('Safe driver, Clean jeep');
});

it('opens from a link on a phone that has nothing saved', async () => {
  fakeServer({ 'GET /drivers/3': details(), 'GET /drivers/3/reviews': reviews([]) });
  open();
  await screen.findByRole('heading', { level: 1, name: 'Kuya Ben' });
  expect(await screen.findByText('No reviews yet.')).toBeInTheDocument();
  expect(screen.queryByText(/Last seen/)).not.toBeInTheDocument();
});

it('says so when nobody has rated the driver', async () => {
  const unrated = driver({ average: null, ratingCount: 0 });
  await saveTransit([vehicle({ driver: unrated })]);
  fakeServer({ 'GET /drivers/3': details({ driver: unrated, tags: [] }), 'GET /drivers/3/reviews': reviews([]) });
  open();
  expect(await screen.findByText(/No ratings yet/)).toBeInTheDocument();
});

it('shows what is saved without signal, and offers no rating', async () => {
  onlineManager.setOnline(false);
  await saveAccount();
  await saveTransit([vehicle({ driver: driver() })]);
  open();
  await screen.findByRole('heading', { level: 1, name: 'Kuya Ben' });
  expect(screen.getByText('4.8')).toBeInTheDocument();
  expect(await screen.findByText('Reviews will load when you’re back online.')).toBeInTheDocument();
  expect(await screen.findByText('You need a connection to rate Kuya Ben.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Rate/ })).not.toBeInTheDocument();
});

it('says when the driver could not be loaded, and when there is no such driver', async () => {
  fakeServer({});
  const { unmount } = open();
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  unmount();

  const gone = { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Not found.' } } };
  fakeServer({ 'GET /drivers/3': gone, 'GET /drivers/3/reviews': gone });
  open();
  expect(await screen.findByRole('heading', { name: 'Driver not found' })).toBeInTheDocument();
});

it('asks guests to sign up, and remembers the driver', async () => {
  fakeServer({ 'GET /drivers/3': details(), 'GET /drivers/3/reviews': reviews() });
  open();
  expect(await screen.findByRole('link', { name: 'Sign up to rate' })).toHaveAttribute('href', '/signup?from=driver-3');
});

const signedIn = async (routes) => {
  await saveAccount();
  return fakeServer({ 'GET /me': student, 'GET /drivers/3': details(), 'GET /drivers/3/reviews': reviews(), ...routes });
};

it('sends a first rating, thanks the student and lets them change it', async () => {
  vi.spyOn(console, 'error');
  const mine = { id: 'r9', stars: 4, tags: ['safe'], comment: 'Kind', hidden: false };
  let saved = null;
  const fetch = await signedIn({
    'GET /drivers/3': () => details({ mine: saved }),
    'GET /drivers/3/reviews': () => reviews(saved ? [review({ id: 'r9', comment: 'Kind' }), review()] : [review()]),
    'PUT /drivers/3/rating': () => {
      saved = mine;
      return { mine };
    },
  });
  open();
  const button = await screen.findByRole('button', { name: 'Rate Kuya Ben' });
  await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'false'));
  await userEvent.click(button);

  const dialog = within(screen.getByRole('dialog', { name: 'Rate Kuya Ben' }));
  await userEvent.click(dialog.getByRole('button', { name: 'Send rating' }));
  expect(dialog.getByRole('alert')).toHaveTextContent('Choose how many stars.');
  expect(requests(fetch, 'PUT /drivers/3/rating')).toHaveLength(0);

  await userEvent.click(dialog.getByRole('radio', { name: '4 stars, Good' }));
  await userEvent.click(dialog.getByRole('checkbox', { name: 'Safe driver' }));
  await userEvent.type(dialog.getByLabelText('Comment (optional)'), 'Kind');
  await userEvent.click(dialog.getByRole('button', { name: 'Send rating' }));

  expect(await screen.findByText('Your rating is saved. Thank you!')).toBeInTheDocument();
  expect(requests(fetch, 'PUT /drivers/3/rating')).toEqual([{ stars: 4, tags: ['safe'], comment: 'Kind' }]);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(await screen.findByText('Your review')).toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: 'Change your rating' }));
  const again = within(screen.getByRole('dialog', { name: 'Your rating for Kuya Ben' }));
  expect(again.getByRole('radio', { name: '4 stars, Good' })).toBeChecked();
  expect(again.getByRole('checkbox', { name: 'Safe driver' })).toBeChecked();
  expect(again.getByLabelText('Comment (optional)')).toHaveValue('Kind');
});

it('keeps what was filled in when sending fails, and after closing', async () => {
  await signedIn(); // The rating itself has no route, so it fails as if there were no signal
  open();
  const button = await screen.findByRole('button', { name: 'Rate Kuya Ben' });
  await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'false'));
  await userEvent.click(button);
  await userEvent.click(screen.getByRole('radio', { name: '2 stars, Poor' }));
  await userEvent.type(screen.getByLabelText('Comment (optional)'), 'Too fast');
  await userEvent.click(screen.getByRole('button', { name: 'Send rating' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach CampusOrbit right now.");

  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(button).toHaveFocus();
  await userEvent.click(button);
  expect(screen.getByLabelText('Comment (optional)')).toHaveValue('Too fast');
  expect(screen.getByRole('radio', { name: '2 stars, Poor' })).toBeChecked();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('tells a student that their review is hidden', async () => {
  await signedIn({ 'GET /drivers/3': details({ mine: { id: 'r9', stars: 1, tags: [], comment: 'x', hidden: true } }) });
  open();
  await userEvent.click(await screen.findByRole('button', { name: 'Change your rating' }));
  expect(screen.getByText(/An admin has hidden your review/)).toBeInTheDocument();
});

it('loads more reviews, lists none twice, and moves focus to the first new one', async () => {
  fakeServer({
    'GET /drivers/3': details(),
    'GET /drivers/3/reviews': reviews([review()], 'r1'),
    'GET /drivers/3/reviews?before=r1': reviews([review(), review({ id: 'r2', comment: 'Second page' })]),
  });
  open();
  await userEvent.click(await screen.findByRole('button', { name: 'Show more' }));
  const added = (await screen.findByText('Second page')).closest('li');
  expect(screen.getAllByText('Always waits for us')).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  await waitFor(() => expect(added).toHaveFocus());
});

it.each([
  ['the name of the driver', details(), 'Kuya Ben'],
  ['the heading that says the driver is gone', { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Not found.' } } }, 'Driver not found'],
])('moves the focus from Home to %s', async (_, answer, heading) => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  await saveTransit([vehicle({ driver: driver() })]);
  fakeServer({ 'GET /drivers/3': answer, 'GET /drivers/3/reviews': reviews([]) });
  renderPage(
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="drivers/:id" element={<DriverPage />} />
      </Route>
    </Routes>,
  );
  await userEvent.click(await screen.findByRole('link', { name: 'Driver: Kuya Ben' }));
  await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: heading })).toHaveFocus());
});
