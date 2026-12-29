import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, expect, it, onTestFinished, vi } from 'vitest';
import SignupPage from '@/account/SignupPage';
import Layout from '@/app/Layout';
import { readSaved } from '@/lib/db';
import HomePage from '@/pages/HomePage';
import ReportPage from '@/reports/ReportPage';
import { saveAccount, saveTransit, student } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';
import StopsPage from '@/transit/StopsPage';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}));

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  localStorage.clear();
});

const Address = () => {
  const { pathname, search } = useLocation();
  return <output>{pathname + search}</output>;
};
const address = () => document.querySelector('output').textContent;

const app = () => (
  <>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="stops" element={<StopsPage />} />
        <Route path="report" element={<ReportPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="admin" element={<h1>Admin</h1>} />
      </Route>
    </Routes>
    <Address />
  </>
);

const tip = (name) => screen.findByRole('dialog', { name });
const press = (name) => userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));

it('takes a guest from Home through Stops to a practice report', async () => {
  await saveTransit();
  fakeServer({});
  renderPage(app());
  await userEvent.click(await screen.findByRole('link', { name: 'See how it works' }));

  await waitFor(async () => expect(await tip('Where the jeep was last seen')).toHaveFocus());
  await press('Next');
  await tip('How long ago that was');
  expect(address()).toBe('/?tour=2');
  await press('Next');
  await waitFor(async () => expect(await tip('Check your stop')).toHaveFocus());
  expect(screen.getByRole('heading', { level: 1, name: 'Stops' })).toBeInTheDocument();
  await press('Next');
  expect(await tip('Seen a jeep? Tell the others')).toHaveAccessibleDescription(/this is practice/);
  await press('Try it');

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(address()).toBe('/report?practice=1');
  expect(screen.getByRole('button', { name: 'Send practice report' })).toBeInTheDocument();
  await waitFor(async () => expect(await readSaved('tourSeen')).toBe(true));
});

it('skips from any tip to sign-up, and does not invite again', async () => {
  await saveTransit();
  fakeServer({ 'GET /config': { googleClientId: '', devLogin: true } });
  renderPage(app(), { path: '/stops?tour=3' });
  await tip('Check your stop');
  await press('Skip to sign up');
  expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
  await userEvent.click(screen.getAllByRole('link', { name: 'Home' })[0]);
  await screen.findByRole('heading', { name: 'Where’s the jeep?' });
  await waitFor(() => expect(screen.queryByText('New here?')).not.toBeInTheDocument());
});

it('still explains the page when there are no sightings to point at', async () => {
  fakeServer({});
  renderPage(app(), { path: '/?tour=1' });
  expect(await tip('Where the jeep was last seen')).toBeInTheDocument();
});

it('dismisses the invitation for good', async () => {
  await saveTransit();
  fakeServer({});
  renderPage(app());
  await userEvent.click(await screen.findByRole('button', { name: 'Dismiss' }));
  await waitFor(() => expect(screen.queryByText('New here?')).not.toBeInTheDocument());
  expect(await readSaved('tourSeen')).toBe(true);
});

it('explains only this page from the help button, and Escape returns to it', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({ 'GET /me': student });
  renderPage(app(), { path: '/stops?open=1' });
  await waitFor(() => expect(screen.getAllByRole('link', { name: 'My account' }).length).toBeGreaterThan(0));
  const help = screen.getByRole('button', { name: 'Help with this page' });
  await userEvent.click(help);
  await tip('Check your stop');
  expect(screen.queryByRole('button', { name: 'Take the tour' })).not.toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(help).toHaveFocus();
  expect(address()).toBe('/stops?open=1');
  expect(await readSaved('tourSeen')).toBeUndefined();
});

it('has no help button on admin pages', async () => {
  fakeServer({});
  renderPage(app(), { path: '/admin' });
  await screen.findByRole('heading', { name: 'Admin' });
  expect(screen.queryByRole('button', { name: 'Help with this page' })).not.toBeInTheDocument();
});

it('welcomes a student who has just joined until they dismiss it', async () => {
  const newcomer = { ...student, reportCount: 0 };
  await saveTransit();
  await saveAccount(newcomer);
  fakeServer({ 'GET /me': newcomer });
  renderPage(app(), { path: { pathname: '/', state: { welcome: true } } });
  expect(await screen.findByText('You’re in.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText('You’re in.')).not.toBeInTheDocument();
});

/** Opens Home and says whether a card is there in the very first render, before the phone's storage is read. */
function firstRender(text, path = '/') {
  const view = renderPage(app(), { path });
  const isShown = screen.queryByText(text) !== null;
  return { ...view, isShown };
}

it('has the invitation in place from the first render, once this phone is known to belong to a newcomer', async () => {
  await saveTransit();
  fakeServer({});
  const first = firstRender('New here?');
  expect(first.isShown).toBe(false); // Nothing is known yet, and a student must not see it
  await screen.findByText('New here?');
  first.unmount();

  const second = firstRender('New here?');
  expect(second.isShown).toBe(true);
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  await waitFor(() => expect(screen.queryByText('New here?')).not.toBeInTheDocument());
  second.unmount();
  expect(firstRender('New here?').isShown).toBe(false);
});

it.each([
  ['invites at once on a first visit, when no service worker runs yet', null, true],
  ['waits on a phone that had the app before but not yet this answer', {}, false],
])('%s', async (_, controller, isShown) => {
  vi.stubGlobal('navigator', Object.create(navigator, { serviceWorker: { value: { controller } } }));
  fakeServer({});
  expect(firstRender('New here?').isShown).toBe(isShown);
  expect(await screen.findByText('New here?')).toBeInTheDocument();
});

it('does not show the invitation for a moment to someone who has signed in since', async () => {
  await saveTransit();
  const routes = {};
  fakeServer(routes);
  const guest = firstRender('New here?');
  await screen.findByText('New here?');
  guest.unmount();
  await saveAccount();
  routes['GET /me'] = student;
  const elsewhere = renderPage(app(), { path: '/stops' });
  await waitFor(() => expect(localStorage.getItem('invite')).toBe('none'));
  elsewhere.unmount();
  expect(firstRender('New here?').isShown).toBe(false);
});

it('welcomes from the first render after joining, even if Home opens before the invitation is forgotten', async () => {
  const newcomer = { ...student, reportCount: 0 };
  await saveTransit();
  fakeServer({});
  const guest = firstRender('New here?');
  await screen.findByText('New here?');
  guest.unmount();
  await saveAccount(newcomer);
  fakeServer({ 'GET /me': newcomer });
  expect(firstRender('You’re in.', { pathname: '/', state: { welcome: true } }).isShown).toBe(true);
  expect(screen.queryByText('New here?')).not.toBeInTheDocument();
});

it('does not bring the invitation back for a moment when the tour is closed', async () => {
  await saveTransit();
  fakeServer({});
  renderPage(app(), { path: '/?tour=1' });
  await tip('Where the jeep was last seen');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(address()).toBe('/');
  expect(screen.queryByText('New here?')).not.toBeInTheDocument(); // Before the phone has saved it
});

it('still invites newcomers when the browser blocks storage', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  await saveTransit();
  fakeServer({});
  renderPage(app());
  expect(await screen.findByText('New here?')).toBeInTheDocument();
});

/**
 * jsdom has no layout and no frames, so parts of the page get places here and frames run on request.
 * boxes: { sighting: [left, top, width, height] }, which a test may change. The tip is 300 by 200.
 */
function fakeLayout(boxes) {
  const styles = document.head.appendChild(document.createElement('style'));
  styles.textContent = '.orbit-tip { bottom: 100px; }';
  onTestFinished(() => styles.remove());
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200);
  vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function box() {
    const [left, top, width, height] = boxes[this.dataset?.tour] ?? [0, 0, 0, 0];
    return new DOMRect(left, top, width, height);
  });

  let waiting = [];
  let id = 0;
  let clock = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    waiting.push({ id: ++id, callback });
    return id;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((cancelled) => {
    waiting = waiting.filter((frame) => frame.id !== cancelled);
  });
  return (count = 1) => {
    for (let n = 0; n < count; n++) {
      clock = Math.max(clock, performance.now()) + 16;
      const frames = waiting;
      waiting = [];
      frames.forEach(({ callback }) => callback(clock));
    }
  };
}

const restTop = window.innerHeight - 100 - 200; // Of the tip, when it points at nothing
const ring = () => document.querySelector('.orbit-tip-ring');
/** Where something is drawn, from its transform. jsdom leaves out a second 0. */
const placeOf = (element) => {
  const [x, y = 0] = element.style.transform.match(/-?[\d.]+(?=px)/g).map(Number);
  return [x, y];
};

it('glides from one target to the next on the same page, and stays on a target that moves', async () => {
  await saveTransit();
  fakeServer({});
  const boxes = { sighting: [100, 100, 400, 80], age: [300, 400, 100, 30] };
  const frame = fakeLayout(boxes);
  renderPage(app(), { path: '/?tour=1' });
  await tip('Where the jeep was last seen');
  frame();
  expect(placeOf(ring())).toEqual([92, 92]);
  boxes.sighting = [100, 90, 400, 80]; // Scrolled a little
  frame();
  expect(placeOf(ring())).toEqual([92, 82]);
  const before = placeOf(screen.getByRole('dialog'));

  await press('Next');
  const next = await tip('How long ago that was');
  // Before any frame, so nothing is ever painted somewhere else.
  expect(placeOf(ring())).toEqual([92, 82]);
  expect(ring().style.width).toBe('416px');
  expect(placeOf(next)).toEqual(before);
  // The ring dims the page, so fading it in again would flash the whole screen.
  expect(ring()).toHaveAttribute('data-glide');

  frame(5);
  const [, halfway] = placeOf(ring());
  expect(halfway).toBeGreaterThan(82);
  expect(halfway).toBeLessThan(392);
  frame(60);
  expect(placeOf(ring())).toEqual([292, 392]);
  expect(ring().style.width).toBe('116px');
  await waitFor(() => expect(next).toHaveFocus());
});

it('jumps to the next target when motion is reduced', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  await saveTransit();
  fakeServer({});
  const frame = fakeLayout({ sighting: [100, 100, 400, 80], age: [300, 400, 100, 30] });
  renderPage(app(), { path: '/?tour=1' });
  await tip('Where the jeep was last seen');
  frame();
  await press('Next');
  await tip('How long ago that was');
  frame();
  expect(placeOf(ring())).toEqual([292, 392]);
});

it('starts at the target on another page', async () => {
  await saveTransit();
  fakeServer({});
  const frame = fakeLayout({ age: [300, 400, 100, 30], stops: [50, 120, 600, 60] });
  renderPage(app(), { path: '/?tour=2' });
  await tip('How long ago that was');
  frame();
  await press('Next');
  await tip('Check your stop');
  frame();
  expect(placeOf(ring())).toEqual([42, 112]);
  expect(placeOf(screen.getByRole('dialog'))).toEqual([200, 200 - restTop]);
});

it('goes straight to a target that loads while the tip appears, and glides to one that loads later', async () => {
  await saveTransit();
  fakeServer({});
  const boxes = {};
  const frame = fakeLayout(boxes);
  const show = async (framesBefore) => {
    const { unmount } = renderPage(app(), { path: '/?tour=1' });
    const card = await tip('Where the jeep was last seen');
    frame(framesBefore);
    expect(placeOf(card)).toEqual([0, 0]);
    boxes.sighting = [100, 100, 400, 80];
    frame();
    const place = placeOf(card);
    unmount();
    delete boxes.sighting;
    return place;
  };
  expect(await show(3)).toEqual([150, 200 - restTop]);
  expect(await show(30)).toEqual([0, 0]);
});

it('starts at the target after it was closed', async () => {
  await saveTransit();
  fakeServer({});
  const frame = fakeLayout({ sighting: [100, 100, 400, 80], age: [300, 400, 100, 30] });
  renderPage(app(), { path: '/?help=2' });
  await tip('How long ago that was');
  frame();
  await userEvent.keyboard('{Escape}');
  await userEvent.click(screen.getByRole('button', { name: 'Help with this page' }));
  await tip('Where the jeep was last seen');
  frame();
  expect(placeOf(ring())).toEqual([92, 92]);
});

it('fades the ring in when there was none on screen before', async () => {
  await saveTransit();
  fakeServer({});
  const boxes = {};
  const frame = fakeLayout(boxes);
  renderPage(app(), { path: '/?tour=1' });
  await tip('Where the jeep was last seen');
  frame();
  await press('Next');
  await tip('How long ago that was');
  boxes.age = [300, 400, 100, 30];
  frame();
  expect(ring()).not.toHaveAttribute('hidden');
  expect(ring()).not.toHaveAttribute('data-glide');
});

it('shows the arrow only once the tip is on the side it points from', async () => {
  await saveTransit();
  fakeServer({});
  const boxes = { sighting: [100, 100, 400, 80] };
  const frame = fakeLayout(boxes);
  renderPage(app(), { path: '/?tour=1' });
  const card = await tip('Where the jeep was last seen');
  frame(20); // No longer appearing
  expect(card).toHaveAttribute('data-side', 'below');
  boxes.sighting = [100, 500, 400, 80]; // Only fits above now
  frame();
  expect(card).toHaveAttribute('data-side', 'none');
  frame(60);
  expect(card).toHaveAttribute('data-side', 'above');
});

/** A long page that really scrolls, with a target 2000px down. */
function fakeScrolling(boxes) {
  vi.stubGlobal('scrollY', 0);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(5000);
  const scrollPage = (top) => {
    window.scrollY = top;
    boxes.sighting = [100, 2000 - top, 400, 80];
    if (boxes.age) boxes.age = [300, 2010 - top, 100, 30];
  };
  scrollPage(0);
  window.scrollTo.mockImplementation((options) => scrollPage(options.top ?? 0));
  return scrollPage;
}
const offTarget = () => Math.abs(placeOf(ring())[1] - (2000 - window.scrollY - 8));

it.each([
  ['touches the screen', (scrollPage) => { window.dispatchEvent(new Event('touchstart')); return scrollPage; }],
  ['scrolls', (scrollPage) => scrollPage(window.scrollY + 50)],
])('scrolls a target into view, and lets go without the ring leaving it when the reader %s', async (_, interrupt) => {
  await saveTransit();
  fakeServer({});
  const boxes = {};
  const scrollPage = fakeScrolling(boxes);
  const frame = fakeLayout(boxes);
  renderPage(app(), { path: '/?tour=1' });
  await tip('Where the jeep was last seen');
  frame(6);
  expect(window.scrollY).toBeGreaterThan(0);
  expect(window.scrollY).toBeLessThan(1908);
  expect(offTarget()).toBeLessThan(1);

  interrupt(scrollPage);
  const { scrollY } = window;
  for (let n = 0; n < 40; n++) {
    frame();
    expect(offTarget()).toBeLessThan(1);
  }
  expect(window.scrollY).toBe(scrollY);
});

it('takes no speed from the scroll along to the next tip', async () => {
  await saveTransit();
  fakeServer({});
  const boxes = { age: [0, 0, 0, 0] };
  fakeScrolling(boxes);
  const frame = fakeLayout(boxes);
  renderPage(app(), { path: '/?tour=1' });
  await tip('Where the jeep was last seen');
  frame();
  while (placeOf(ring())[1] > 650) frame();
  boxes.age = [300, 600, 100, 30]; // In view and just ahead of the ring, which would shoot past it
  const from = placeOf(ring())[1];
  await press('Next');
  await tip('How long ago that was');
  for (let n = 0; n < 40; n++) {
    frame();
    const [, top] = placeOf(ring());
    expect(top).toBeGreaterThanOrEqual(591.9);
    expect(top).toBeLessThanOrEqual(from + 0.1);
  }
});
