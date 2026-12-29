import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Navigate, Route, useNavigate, useSearchParams } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fakeServer, renderPage } from '@/test/render';
import Layout from './Layout';
import PageRoutes from './PageRoutes';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}));

function Stops() {
  const [params, setParams] = useSearchParams();
  return (
    <>
      <h1>Stops page</h1>
      <p>Open: {params.get('open') ?? 'none'}</p>
      <button type="button" onClick={() => setParams({ open: '1' })}>Open a stop</button>
    </>
  );
}

function Controls() {
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => navigate(-1)}>Go back</button>
      <button type="button" onClick={() => navigate(1)}>Go on</button>
      {['/', '/stops', '/about', '/old', '/login', '/signup', '/admin', '/admin/users'].map((to) => <Link key={to} to={to}>{`To ${to}`}</Link>)}
    </>
  );
}

const renderApp = (path = '/') => {
  fakeServer({});
  return renderPage(
    <>
      <Controls />
      <PageRoutes>
        <Route element={<Layout />}>
          <Route index element={<h1>Home page</h1>} />
          <Route path="stops" element={<Stops />} />
          <Route path="about" element={<h1>About page</h1>} />
          <Route path="login" element={<h1>Login page</h1>} />
          <Route path="signup" element={<h1>Signup page</h1>} />
          <Route path="old" element={<Navigate to="/about" replace />} />
          <Route path="admin" element={<h1>Admin vehicles</h1>} />
          <Route path="admin/users" element={<h1>Admin users</h1>} />
        </Route>
      </PageRoutes>
    </>,
    { path },
  );
};

const heading = (name) => screen.queryByRole('heading', { level: 1, name });
const go = (name) => userEvent.click(screen.getByRole(name.startsWith('To ') ? 'link' : 'button', { name }));

/** A browser with view transitions. Like a real one, it changes the page later, when finish() is called. */
function supportTransitions() {
  const waiting = [];
  const skip = vi.fn();
  document.startViewTransition = vi.fn((change) => {
    waiting.push(change);
    return { ready: Promise.reject(new DOMException('Skipped', 'AbortError')), finished: new Promise(() => {}), skipTransition: skip };
  });
  return { skip, finish: () => act(() => waiting.splice(0).forEach((change) => change())) };
}

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  delete document.startViewTransition;
  delete document.documentElement.dataset.direction;
});

it('changes page at once in a browser without view transitions', async () => {
  renderApp();
  await go('To /stops');
  expect(heading('Stops page')).toHaveFocus();
  expect(heading('Home page')).toBeNull();
});

it('changes page inside a view transition, then focuses the new heading', async () => {
  const { finish } = supportTransitions();
  renderApp();
  await go('To /about');
  expect(document.startViewTransition).toHaveBeenCalledTimes(1);
  expect(heading('Home page')).toBeInTheDocument();
  finish();
  expect(heading('Home page')).toBeNull();
  expect(heading('About page')).toHaveFocus();
});

it('shows the last page when a second change starts during the first', async () => {
  const { finish } = supportTransitions();
  renderApp();
  await go('To /stops');
  await go('To /about');
  finish();
  expect(heading('About page')).toHaveFocus();
  expect(heading('Stops page')).toBeNull();

  // And when the second change goes back to the page still on screen.
  await go('To /stops');
  await go('To /about');
  finish();
  expect(heading('About page')).toBeInTheDocument();
});

it('slides the way the tabs are ordered, and Back slides the other way', async () => {
  const { finish } = supportTransitions();
  const direction = () => document.documentElement.dataset.direction;
  renderApp();
  await go('To /about');
  expect(direction()).toBe('forward');
  finish();
  await go('Go back');
  expect(direction()).toBe('back');
  finish();
  expect(heading('Home page')).toHaveFocus();
  await go('Go on');
  expect(direction()).toBe('forward');
  finish();
  await go('To /stops');
  expect(direction()).toBe('back');
  finish();

  // Sign in and Sign up share a place, so there only Back goes back.
  await go('To /login');
  finish();
  await go('To /signup');
  expect(direction()).toBe('forward');
  finish();
  await go('Go back');
  expect(direction()).toBe('back');
  finish();
  expect(heading('Login page')).toBeInTheDocument();
});

it('does not animate a change within a page', async () => {
  const { finish } = supportTransitions();
  renderApp('/stops');
  await go('Open a stop');
  expect(screen.getByText('Open: 1')).toBeInTheDocument();
  expect(document.startViewTransition).not.toHaveBeenCalled();

  // The old page keeps its latest address until it is gone.
  await go('To /admin');
  expect(screen.getByText('Open: 1')).toBeInTheDocument();
  finish();
  await go('To /admin/users');
  expect(heading('Admin users')).toBeInTheDocument();
  expect(document.startViewTransition).toHaveBeenCalledTimes(1);
});

it('does not hold up a redirect', async () => {
  const { finish } = supportTransitions();
  renderApp();
  await go('To /old');
  finish();
  await waitFor(() => expect(heading('About page')).toHaveFocus());
  expect(document.startViewTransition).toHaveBeenCalledTimes(1);
});

it('does not animate Back when the browser already did', async () => {
  const { finish } = supportTransitions();
  renderApp();
  await go('To /about');
  finish();
  window.dispatchEvent(Object.assign(new Event('popstate'), { hasUAVisualTransition: true }));
  await go('Go back');
  expect(heading('Home page')).toHaveFocus();
  expect(document.startViewTransition).toHaveBeenCalledTimes(1);
});

it.each(['pointerdown', 'keydown', 'click'])('takes scrolling over from the browser at the first %s, and gives it back for a reload', (type) => {
  history.scrollRestoration = 'auto';
  renderApp();
  // Not before, so that the browser can return to the same place after a reload.
  expect(history.scrollRestoration).toBe('auto');
  screen.getByRole('link', { name: 'To /stops' }).dispatchEvent(new Event(type, { bubbles: true }));
  expect(history.scrollRestoration).toBe('manual');
  window.dispatchEvent(new Event('pagehide'));
  expect(history.scrollRestoration).toBe('auto');
});

it('lets a press through while the pages are still sliding', async () => {
  const { finish, skip } = supportTransitions();
  renderApp();
  await go('To /stops');
  finish();
  expect(skip).not.toHaveBeenCalled();

  // Real browsers send the click to <html>, because the page itself cannot be hit during a transition.
  document.elementFromPoint = () => screen.getByRole('link', { name: 'To /about' });
  window.dispatchEvent(new Event('pointerdown'));
  expect(skip).toHaveBeenCalledTimes(1);
  act(() => document.documentElement.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
  finish();
  delete document.elementFromPoint;
  expect(heading('About page')).toHaveFocus();
});

it('focuses a text field that a press during the slide was meant for', async () => {
  const { finish } = supportTransitions();
  renderApp();
  await go('To /stops');
  finish();
  const field = document.body.appendChild(document.createElement('input'));
  document.elementFromPoint = () => field;
  window.dispatchEvent(new Event('pointerdown'));
  document.documentElement.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  delete document.elementFromPoint;
  expect(field).toHaveFocus();
  field.remove();
});

it('forgets a press that became a scroll', async () => {
  const { finish } = supportTransitions();
  renderApp();
  await go('To /stops');
  finish();
  document.elementFromPoint = vi.fn(() => null);
  window.dispatchEvent(new Event('pointerdown'));
  window.dispatchEvent(new Event('pointercancel'));
  document.documentElement.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(document.elementFromPoint).not.toHaveBeenCalled();
  delete document.elementFromPoint;
});
