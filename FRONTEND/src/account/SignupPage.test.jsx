import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { expect, it } from 'vitest';
import { writeSaved } from '@/lib/db';
import { student } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';
import LoginPage from './LoginPage';
import SignupPage from './SignupPage';

function Arrived({ at }) {
  return <p>{at}{useLocation().state?.welcome && ' with a welcome'}</p>;
}

const routes = () => (
  <Routes>
    <Route path="/signup" element={<SignupPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/" element={<Arrived at="Home" />} />
    <Route path="/report" element={<Arrived at="Report" />} />
    <Route path="/drivers/3" element={<Arrived at="Driver 3" />} />
    <Route path="/dashboard" element={<Arrived at="Account" />} />
  </Routes>
);

function signInServer(account) {
  let signedIn = false;
  fakeServer({
    'GET /config': { googleClientId: '', devLogin: true },
    'GET /me': () => (signedIn ? account : { user: null }),
    'POST /auth/dev': () => {
      signedIn = true;
      return { ok: true };
    },
  });
}

async function join(button) {
  await userEvent.type(await screen.findByLabelText('Email'), 'sam@up.edu.ph');
  await userEvent.click(screen.getByRole('button', { name: button }));
}

const newcomer = { ...student, points: 0, reportCount: 0 };

it('offers the tour first, and the account first once the tour was seen', async () => {
  signInServer(newcomer);
  const { unmount } = renderPage(routes(), { path: '/signup' });
  expect(await screen.findByRole('link', { name: 'Show me how it works' })).toHaveAttribute('href', '/?tour=1');
  expect(screen.getByText('@up.edu.ph')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Terms of Use' })).toHaveAttribute('href', '/terms');
  expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
  unmount();

  await writeSaved('tourSeen', true);
  renderPage(routes(), { path: '/signup' });
  expect(await screen.findByRole('link', { name: 'See how it works again' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Show me how it works' })).not.toBeInTheDocument();
});

it.each([
  ['a newcomer on Home with a welcome', '/signup', newcomer, 'Home with a welcome'],
  ['someone who has reported on their account', '/signup', student, 'Account'],
  ['someone who came from Report back there', '/signup?from=report', newcomer, 'Report'],
  ['someone who wanted to rate a driver back there', '/signup?from=driver-3', newcomer, 'Driver 3'],
  ['someone with a made-up address on Home', '/signup?from=driver-3/../../admin', newcomer, 'Home with a welcome'],
])('puts %s', async (_, path, account, arrival) => {
  signInServer(account);
  renderPage(routes(), { path });
  await join('Sign up (development only)');
  expect(await screen.findByText(arrival)).toBeInTheDocument();
});

it('links to sign-in and back, and remembers where the student came from', async () => {
  signInServer(newcomer);
  renderPage(routes(), { path: '/signup?from=report' });
  await userEvent.click(screen.getByRole('link', { name: 'Sign in' }));
  expect(screen.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/signup?from=report');
  await join('Sign in (development only)');
  expect(await screen.findByText('Report')).toBeInTheDocument();
});
