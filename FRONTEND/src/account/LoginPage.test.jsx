import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { saveAccount, student } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import LoginPage from './LoginPage';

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
    expect(document.querySelector('script[src="https://accounts.google.com/gsi/client"]')).not.toBeNull());
  expect(screen.queryByText("Sign-in isn't set up yet.")).toBeNull();
});

it("draws Google's button again in dark colours when the theme changes", async () => {
  const renderButton = vi.fn();
  vi.stubGlobal('google', { accounts: { id: { initialize: vi.fn(), renderButton } } });
  fakeServer({ 'GET /config': { googleClientId: 'test-client-id', devLogin: false } });
  renderPage(<LoginPage />, { path: '/login' });
  await waitFor(() => expect(renderButton).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ theme: 'outline' })));
  document.documentElement.dataset.theme = 'dark';
  await waitFor(() => expect(renderButton).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ theme: 'filled_black' })));
  delete document.documentElement.dataset.theme;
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
