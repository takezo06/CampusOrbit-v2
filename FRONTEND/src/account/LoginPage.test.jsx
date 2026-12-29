import { Fragment, StrictMode, useEffect } from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import PageRoutes from '@/app/PageRoutes';
import { saveAccount, student } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import LoginPage from './LoginPage';

afterEach(() => {
  delete document.startViewTransition;
  delete document.documentElement.dataset.boarding;
});

it('sends a signed-in student straight to the dashboard from the login page', async () => {
  fakeServer({ 'GET /config': { googleClientId: '', devLogin: true }, 'GET /me': student });
  await saveAccount();
  renderPage(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<p>Dashboard home</p>} />
    </Routes>,
    { path: '/login' },
  );
  expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
});

it('says so on the login page when there is no signal', async () => {
  fakeServer({});
  renderPage(<LoginPage />, { path: '/login' });
  expect(await screen.findByRole('alert')).toHaveTextContent('You need a connection to sign in.');
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
});

it("says sign-in isn't set up when neither Google nor development login is on", async () => {
  fakeServer({ 'GET /config': { googleClientId: '', devLogin: false } });
  renderPage(<LoginPage />, { path: '/login' });
  expect(await screen.findByText("Sign-in isn't set up yet.")).toBeInTheDocument();
});

it('loads Google sign-in on the login page when a client id is set', async () => {
  fakeServer({ 'GET /config': { googleClientId: 'test-client-id', devLogin: false } });
  renderPage(<LoginPage />, { path: '/login' });
  await waitFor(() =>
    expect(document.querySelector('script[src="https://accounts.google.com/gsi/client?hl=en"]')).not.toBeNull());
  expect(screen.queryByText("Sign-in isn't set up yet.")).toBeNull();
});

it("draws Google's button once, as a white pill, and passes its token to the server", async () => {
  const google = { initialize: vi.fn(), renderButton: vi.fn() };
  vi.stubGlobal('google', { accounts: { id: google } });
  let finish;
  const fetch = fakeServer({
    'GET /config': { googleClientId: 'test-client-id', devLogin: false },
    'GET /me': { user: null },
    'POST /auth/google': () => new Promise((resolve) => { finish = resolve; }),
  });
  renderPage(<LoginPage />, { path: '/login' });
  await waitFor(() => expect(google.renderButton).toHaveBeenCalledWith(
    expect.anything(), expect.objectContaining({ theme: 'outline', shape: 'pill', text: 'signin_with', locale: 'en' }),
  ));

  act(() => google.initialize.mock.calls[0][0].callback({ credential: 'token' }));
  expect(await screen.findByText('Signing you in…')).toBeInTheDocument();
  await waitFor(() => expect(requests(fetch, 'POST /auth/google')).toEqual([{ credential: 'token' }]));
  finish({ status: 403, body: { error: { code: 'WRONG_DOMAIN', message: 'Please use your @up.edu.ph account.' } } });
  expect(await screen.findByRole('alert')).toHaveTextContent('Please use your @up.edu.ph account.');
  expect(screen.queryByText('Signing you in…')).not.toBeInTheDocument();
  expect(google.renderButton).toHaveBeenCalledTimes(1);
});

it('signs in with development login and reaches the dashboard', async () => {
  const user = userEvent.setup();
  let signedIn = false;
  const fetch = fakeServer({
    'GET /config': { googleClientId: '', devLogin: true },
    'GET /me': () => (signedIn ? student : { user: null }),
    'POST /auth/dev': () => {
      signedIn = true;
      return { ok: true };
    },
  });
  renderPage(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<p>Dashboard home</p>} />
    </Routes>,
    { path: '/login' },
  );
  await user.type(await screen.findByLabelText('Email'), 'sam@up.edu.ph');
  await user.click(screen.getByRole('button', { name: 'Sign in (development only)' }));
  expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
  expect(requests(fetch, 'POST /auth/dev')).toEqual([{ email: 'sam@up.edu.ph' }]);
});

it('shows the wrong-domain error from the server', async () => {
  const user = userEvent.setup();
  fakeServer({
    'GET /config': { googleClientId: '', devLogin: true },
    'GET /me': { user: null },
    'POST /auth/dev': {
      status: 403,
      body: { error: { code: 'WRONG_DOMAIN', message: 'Please use your @up.edu.ph account.' } },
    },
  });
  renderPage(<LoginPage />, { path: '/login' });
  await user.type(await screen.findByLabelText('Email'), 'sam@gmail.com');
  await user.click(screen.getByRole('button', { name: 'Sign in (development only)' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Please use your @up.edu.ph account.');
});

/** Every address the app goes to, counting repeats. */
function Visits({ visits }) {
  const location = useLocation();
  useEffect(() => {
    if (visits.at(-1) !== location) visits.push(location);
  }, [visits, location]);
  return null;
}

/** The app's own page changes, in a browser that takes a picture of the old page first, which takes pictureMs. Strict Mode, as in development, runs effects twice. */
function renderWithTransitions({ path = '/login', pictureMs = 0, isStrict = false } = {}) {
  const pictures = [];
  const visits = [];
  const Mode = isStrict ? StrictMode : Fragment;
  document.startViewTransition = vi.fn((change) => {
    pictures.push({
      jeep: document.querySelector('.orbit-board-jeep')?.dataset.leaving,
      isBoarding: 'boarding' in document.documentElement.dataset,
    });
    setTimeout(() => act(change), pictureMs);
    return { ready: Promise.resolve(), finished: Promise.resolve(), skipTransition: vi.fn() };
  });
  renderPage(
    <Mode>
      <Visits visits={visits} />
      <main>
        <PageRoutes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<p>Dashboard home</p>} />
          <Route path="/report" element={<p>Report page</p>} />
          <Route path="/" element={<p>Home page</p>} />
        </PageRoutes>
      </main>
    </Mode>,
    { path },
  );
  return { pictures, visits };
}

/** me: what GET /me answers once signed in. */
function serveSignIn(me) {
  let signedIn = false;
  fakeServer({
    'GET /config': { googleClientId: '', devLogin: true },
    'GET /me': () => (signedIn ? me : { user: null }),
    'POST /auth/dev': () => {
      signedIn = true;
      return { ok: true };
    },
  });
}

async function signIn() {
  await userEvent.type(await screen.findByLabelText('Email'), 'sam@up.edu.ph');
  await userEvent.click(screen.getByRole('button', { name: 'Sign in (development only)' }));
}

it('keeps the scene, with the jeep driving off, until the next page takes its place', async () => {
  serveSignIn(student);
  const { pictures } = renderWithTransitions();
  await signIn();
  expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
  expect(pictures).toEqual([{ jeep: 'true', isBoarding: true }]);
});

it.each([
  ['Home', '/login', { ...student, reportCount: 0 }, 'Home page', '/'],
  ['the account', '/login', student, 'Dashboard home', '/dashboard'],
  ['Report', '/login?from=report', student, 'Report page', '/report'],
])('goes to %s only once, however long the picture of the old page takes', async (_, path, me, page, pathname) => {
  serveSignIn(me);
  const { visits } = renderWithTransitions({ path, pictureMs: 80 });
  await signIn();
  expect(await screen.findByText(page)).toBeInTheDocument();
  expect(visits.map((location) => location.pathname).slice(1)).toEqual([pathname]);
});

it('still opens the scene when the picture of the old page takes longer than a second', async () => {
  serveSignIn(student);
  renderWithTransitions({ pictureMs: 1200, isStrict: true });
  await signIn();
  await waitFor(() => expect(document.documentElement.dataset).toHaveProperty('boarding'));
  await screen.findByText('Dashboard home', {}, { timeout: 2000 });
  expect(document.documentElement.dataset).toHaveProperty('boarding');
  await waitFor(() => expect(document.documentElement.dataset).not.toHaveProperty('boarding'), { timeout: 2000 });
});

it('says so, and brings the jeep back, when the account cannot be loaded after signing in', async () => {
  serveSignIn({ status: 500, body: { error: { code: 'INTERNAL', message: 'Oops' } } });
  renderPage(<LoginPage />, { path: '/login' });
  await signIn();
  expect(await screen.findByRole('alert')).toHaveTextContent('Signed in, but your account could not be loaded. Try again.');
  expect(document.querySelector('.orbit-board-jeep')).toHaveAttribute('data-leaving', 'false');
  expect(screen.queryByText('Signing you in…')).not.toBeInTheDocument();
});

it('does not open the scene for a student who was already signed in', async () => {
  fakeServer({ 'GET /config': { googleClientId: '', devLogin: true }, 'GET /me': student });
  await saveAccount();
  const { pictures } = renderWithTransitions();
  expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
  expect(pictures).toEqual([]);
});

const pointAt = (clientX, clientY) => fireEvent(window, new MouseEvent('pointermove', { clientX, clientY }));

it('lets the scene follow the mouse once per frame, on computers only', async () => {
  let frames = [];
  let matching = [];
  vi.stubGlobal('requestAnimationFrame', (callback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal('matchMedia', (query) => ({ matches: matching.some((part) => query.includes(part)) }));
  const nextFrame = () => frames.splice(0).forEach((callback) => callback());
  fakeServer({ 'GET /config': { googleClientId: '', devLogin: false } });
  renderPage(<LoginPage />, { path: '/login' });
  await screen.findByText("Sign-in isn't set up yet.");
  const look = () => document.querySelector('.orbit-board-scene').style.getPropertyValue('--look-x');

  frames = [];
  pointAt(0, 0);
  expect(frames).toHaveLength(0); // A phone

  matching = ['min-width: 1024px'];
  pointAt(10, 0);
  pointAt(window.innerWidth, 0);
  expect(frames).toHaveLength(1);
  nextFrame();
  expect(look()).toBe('1');

  matching = ['min-width: 1024px', 'prefers-reduced-motion'];
  pointAt(0, 0);
  nextFrame();
  expect(look()).toBe('1');
});
