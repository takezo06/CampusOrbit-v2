import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { expect, it } from 'vitest';
import { admin, saveAccount, student } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import AdminPage from './AdminPage';

const adminAt = (path) =>
  renderPage(<Routes><Route path="/admin/*" element={<AdminPage />} /></Routes>, { path });

it('refuses a student', async () => {
  await saveAccount(student);
  fakeServer({ 'GET /me': student });
  adminAt('/admin/vehicles');
  await screen.findByText('Only admins can see this page.');
});

it('refuses a guest', async () => {
  fakeServer({});
  adminAt('/admin');
  await screen.findByText('Only admins can see this page.');
});

it.each([['/admin', 'Sightings'], ['/admin/stops', 'Stops']])('marks the open section at %s', async (path, label) => {
  await saveAccount(admin);
  fakeServer({ 'GET /me': admin });
  adminAt(path);
  expect(await screen.findByRole('link', { current: 'page' })).toHaveTextContent(label);
});

it('adds a vehicle with the fields it was given', async () => {
  await saveAccount(admin);
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/vehicles': { vehicles: [] },
    'POST /admin/vehicles': { status: 201, body: { id: 7, plateNumber: 'VFK307', bodyNumber: '01', type: 'ikot', isActive: true } },
  });
  adminAt('/admin/vehicles');
  await userEvent.type(await screen.findByLabelText('Plate number'), 'vfk 307');
  await userEvent.type(screen.getByLabelText('Body number'), '01');
  await userEvent.click(screen.getByRole('button', { name: 'Add vehicle' }));
  await waitFor(() => expect(requests(fetch, 'POST /admin/vehicles')).toHaveLength(1));
  expect(requests(fetch, 'POST /admin/vehicles')[0]).toEqual({ plateNumber: 'vfk 307', bodyNumber: '01', type: 'ikot' });
});

it('shows a duplicate plate number from the server', async () => {
  await saveAccount(admin);
  fakeServer({
    'GET /me': admin,
    'GET /admin/vehicles': { vehicles: [] },
    'POST /admin/vehicles': { status: 409, body: { error: { code: 'ALREADY_EXISTS', message: 'That plate number is already in use.' } } },
  });
  adminAt('/admin/vehicles');
  await userEvent.type(await screen.findByLabelText('Plate number'), 'VFK307');
  await userEvent.type(screen.getByLabelText('Body number'), '01');
  await userEvent.click(screen.getByRole('button', { name: 'Add vehicle' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('That plate number is already in use.');
});

it('switches a vehicle off', async () => {
  await saveAccount(admin);
  const vehicle = { id: 3, plateNumber: 'ABC123', bodyNumber: '02', type: 'ikot', isActive: true };
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/vehicles': { vehicles: [vehicle] },
    'PATCH /admin/vehicles/3': { ...vehicle, isActive: false },
  });
  adminAt('/admin/vehicles');
  await userEvent.click(await screen.findByRole('button', { name: 'Switch off ABC123' }));
  await waitFor(() => expect(requests(fetch, 'PATCH /admin/vehicles/3')).toHaveLength(1));
  expect(requests(fetch, 'PATCH /admin/vehicles/3')[0]).toEqual({ isActive: false });
});

it('sends an empty coordinate as null and the order as a number', async () => {
  await saveAccount(admin);
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/stops': { stops: [] },
    'POST /admin/stops': { status: 201, body: { id: 1, name: 'Gate 1' } },
  });
  adminAt('/admin/stops');
  await userEvent.type(await screen.findByLabelText('Stop name'), 'Gate 1');
  await userEvent.click(screen.getByRole('button', { name: 'Add stop' }));
  await waitFor(() => expect(requests(fetch, 'POST /admin/stops')).toHaveLength(1));
  expect(requests(fetch, 'POST /admin/stops')[0]).toEqual({
    name: 'Gate 1', description: '', lat: null, lng: null, sortOrder: 0,
  });
});

const sighting = (overrides = {}) => ({
  id: 's1', plateNumber: 'VFK307', stopName: 'Gate 1', note: 'Full', seenAt: 1_700_000_000_000,
  receivedAt: 1_700_000_000_000, hidden: false, confirmations: 2, userId: 'u1', userName: 'Sam Reyes',
  userEmail: 'sam@up.edu.ph', ...overrides,
});

it('hides a sighting', async () => {
  await saveAccount(admin);
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/sightings': { sightings: [sighting()], nextBefore: null },
    'PATCH /admin/sightings/s1': { ok: true },
  });
  adminAt('/admin');
  await userEvent.click(await screen.findByRole('button', { name: 'Hide' }));
  await waitFor(() => expect(requests(fetch, 'PATCH /admin/sightings/s1')).toHaveLength(1));
  expect(requests(fetch, 'PATCH /admin/sightings/s1')[0]).toEqual({ hidden: true });
});

it('loads the next page of sightings once', async () => {
  await saveAccount(admin);
  fakeServer({
    'GET /me': admin,
    'GET /admin/sightings': { sightings: [sighting({ id: 's1', note: 'First page' })], nextBefore: 1_700_000_000_000 },
    'GET /admin/sightings?before=1700000000000': { sightings: [sighting({ id: 's2', note: 'Second page' })], nextBefore: null },
  });
  adminAt('/admin');
  await screen.findByText('First page');
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
  await screen.findByText('Second page');
  expect(screen.getByText('First page')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getAllByRole('heading', { level: 3 })[1]).toHaveFocus());
});

it('suspends a student only after a second click', async () => {
  await saveAccount(admin);
  const target = { id: 'u1', name: 'Sam Reyes', email: 'sam@up.edu.ph', isAdmin: false, suspended: false, reportCount: 3 };
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/users?search=': { users: [target] },
    'PATCH /admin/users/u1': { ok: true },
  });
  adminAt('/admin/users');
  await userEvent.click(await screen.findByRole('button', { name: 'Suspend' }));
  expect(requests(fetch, 'PATCH /admin/users/u1')).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Yes, suspend' }));
  await waitFor(() => expect(requests(fetch, 'PATCH /admin/users/u1')).toHaveLength(1));
  expect(requests(fetch, 'PATCH /admin/users/u1')[0]).toEqual({ suspended: true });
});

it('gives admins no suspend button', async () => {
  await saveAccount(admin);
  fakeServer({
    'GET /me': admin,
    'GET /admin/users?search=': { users: [{ id: 'a1', name: 'Ada Admin', email: 'admin@up.edu.ph', isAdmin: true, suspended: false, reportCount: 0 }] },
  });
  adminAt('/admin/users');
  await screen.findByText('Ada Admin');
  expect(screen.queryByRole('button', { name: 'Suspend' })).not.toBeInTheDocument();
});

const target = { id: 'u1', name: 'Sam Reyes', email: 'sam@up.edu.ph', isAdmin: false, suspended: false, reportCount: 3 };

it('cancels a suspension with Escape and returns to the button', async () => {
  await saveAccount(admin);
  const fetch = fakeServer({ 'GET /me': admin, 'GET /admin/users?search=': { users: [target] } });
  adminAt('/admin/users');
  const suspend = await screen.findByRole('button', { name: 'Suspend' });
  await userEvent.click(suspend);
  expect(screen.getByRole('dialog', { name: 'Suspend Sam Reyes?' })).toBeInTheDocument();

  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(suspend).toHaveFocus();
  expect(requests(fetch, 'PATCH /admin/users/u1')).toHaveLength(0);
});

it('announces a suspension and leaves focus on Unsuspend', async () => {
  await saveAccount(admin);
  let suspended = false;
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/users?search=': () => ({ users: [{ ...target, suspended }] }),
    'PATCH /admin/users/u1': () => {
      suspended = true;
      return { ok: true };
    },
  });
  adminAt('/admin/users');
  await userEvent.click(await screen.findByRole('button', { name: 'Suspend' }));
  await userEvent.setup({ delay: null }).dblClick(screen.getByRole('button', { name: 'Yes, suspend' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Sam Reyes suspended.'));
  expect(screen.getByRole('button', { name: 'Unsuspend' })).toHaveFocus();
  expect(requests(fetch, 'PATCH /admin/users/u1')).toHaveLength(1);
});

it('shows why a suspension failed inside the dialog', async () => {
  await saveAccount(admin);
  fakeServer({
    'GET /me': admin,
    'GET /admin/users?search=': { users: [target] },
    'PATCH /admin/users/u1': { status: 500, body: { error: { code: 'INTERNAL', message: 'Something went wrong.' } } },
  });
  adminAt('/admin/users');
  await userEvent.click(await screen.findByRole('button', { name: 'Suspend' }));
  await userEvent.click(screen.getByRole('button', { name: 'Yes, suspend' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
  expect(screen.getByRole('dialog')).toContainElement(screen.getByRole('alert'));
});

it('announces what a search found without leaving the search box', async () => {
  await saveAccount(admin);
  fakeServer({
    'GET /me': admin,
    'GET /admin/users?search=': { users: [] },
    'GET /admin/users?search=sam': { users: [target] },
  });
  adminAt('/admin/users');
  const box = await screen.findByLabelText('Search by name or email');
  await userEvent.type(box, 'sam');
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('1 user found for “sam”.'));
  expect(box).toHaveFocus();
});

const jeep = { id: 3, plateNumber: 'ABC123', bodyNumber: '02', type: 'ikot', isActive: true };

it('moves to the first field to edit, and back to Edit on cancel', async () => {
  await saveAccount(admin);
  const fetch = fakeServer({ 'GET /me': admin, 'GET /admin/vehicles': { vehicles: [jeep] } });
  adminAt('/admin/vehicles');
  await userEvent.click(await screen.findByRole('button', { name: 'Edit ABC123' }));
  const [editedPlate] = screen.getAllByLabelText('Plate number');
  expect(editedPlate).toHaveValue('ABC123');
  expect(editedPlate).toHaveFocus();

  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('button', { name: 'Edit ABC123' })).toHaveFocus();
  expect(requests(fetch, 'PATCH /admin/vehicles/3')).toHaveLength(0);
});

it('returns to Edit after saving and announces it', async () => {
  await saveAccount(admin);
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/vehicles': { vehicles: [jeep] },
    'PATCH /admin/vehicles/3': jeep,
  });
  adminAt('/admin/vehicles');
  await userEvent.click(await screen.findByRole('button', { name: 'Edit ABC123' }));
  await userEvent.setup({ delay: null }).dblClick(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Edit ABC123' })).toHaveFocus());
  expect(screen.getByRole('status')).toHaveTextContent('Changes to ABC123 saved.');
  expect(requests(fetch, 'PATCH /admin/vehicles/3')).toHaveLength(1);
});

it('says which sighting a button acts on', async () => {
  await saveAccount(admin);
  fakeServer({ 'GET /me': admin, 'GET /admin/sightings': { sightings: [sighting()], nextBefore: null } });
  adminAt('/admin');
  expect(await screen.findByRole('button', { name: 'Hide' })).toHaveAccessibleDescription(/VFK307 at Gate 1/);
});
