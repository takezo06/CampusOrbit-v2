import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { expect, it } from 'vitest';
import { writeSaved } from '@/lib/db';
import { fakeServer, renderPage } from '@/test/render';
import AdminPage from './AdminPage';

const admin = { user: { id: 'a1', name: 'Ada Admin', email: 'admin@up.edu.ph', isAdmin: true }, points: 0, level: 1, pointsToNextLevel: 100, reportCount: 0, recent: [] };
const student = { ...admin, user: { id: 'u1', name: 'Sam Reyes', email: 'sam@up.edu.ph', isAdmin: false } };

const adminAt = (path) =>
  renderPage(<Routes><Route path="/admin/*" element={<AdminPage />} /></Routes>, { path });
const posts = (fetch, path) => fetch.mock.calls.filter(([url, init]) => init?.method === 'POST' && url === `/api${path}`);
const patches = (fetch, path) => fetch.mock.calls.filter(([url, init]) => init?.method === 'PATCH' && url === `/api${path}`);

it('refuses a student', async () => {
  await writeSaved('account', student);
  fakeServer({ 'GET /me': student });
  adminAt('/admin/vehicles');
  await screen.findByText('Only admins can see this page.');
});

it('refuses a guest', async () => {
  fakeServer({});
  adminAt('/admin');
  await screen.findByText('Only admins can see this page.');
});

it('adds a vehicle with the fields it was given', async () => {
  await writeSaved('account', admin);
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/vehicles': { vehicles: [] },
    'POST /admin/vehicles': { status: 201, body: { id: 7, plateNumber: 'VFK307', bodyNumber: '01', type: 'ikot', isActive: true } },
  });
  adminAt('/admin/vehicles');
  await userEvent.type(await screen.findByLabelText('Plate number'), 'vfk 307');
  await userEvent.type(screen.getByLabelText('Body number'), '01');
  await userEvent.click(screen.getByRole('button', { name: 'Add vehicle' }));
  await waitFor(() => expect(posts(fetch, '/admin/vehicles')).toHaveLength(1));
  expect(JSON.parse(posts(fetch, '/admin/vehicles')[0][1].body)).toEqual({ plateNumber: 'vfk 307', bodyNumber: '01', type: 'ikot' });
});

it('shows a duplicate plate number from the server', async () => {
  await writeSaved('account', admin);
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
  await writeSaved('account', admin);
  const vehicle = { id: 3, plateNumber: 'ABC123', bodyNumber: '02', type: 'ikot', isActive: true };
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/vehicles': { vehicles: [vehicle] },
    'PATCH /admin/vehicles/3': { ...vehicle, isActive: false },
  });
  adminAt('/admin/vehicles');
  await userEvent.click(await screen.findByRole('button', { name: 'Switch off ABC123' }));
  await waitFor(() => expect(patches(fetch, '/admin/vehicles/3')).toHaveLength(1));
  expect(JSON.parse(patches(fetch, '/admin/vehicles/3')[0][1].body)).toEqual({ isActive: false });
});

it('sends an empty coordinate as null and the order as a number', async () => {
  await writeSaved('account', admin);
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/stops': { stops: [] },
    'POST /admin/stops': { status: 201, body: { id: 1, name: 'Gate 1' } },
  });
  adminAt('/admin/stops');
  await userEvent.type(await screen.findByLabelText('Stop name'), 'Gate 1');
  await userEvent.click(screen.getByRole('button', { name: 'Add stop' }));
  await waitFor(() => expect(posts(fetch, '/admin/stops')).toHaveLength(1));
  expect(JSON.parse(posts(fetch, '/admin/stops')[0][1].body)).toEqual({
    name: 'Gate 1', description: '', lat: null, lng: null, sortOrder: 0,
  });
});

const sighting = (overrides = {}) => ({
  id: 's1', plateNumber: 'VFK307', stopName: 'Gate 1', note: 'Full', seenAt: 1_700_000_000_000,
  receivedAt: 1_700_000_000_000, hidden: false, confirmations: 2, userId: 'u1', userName: 'Sam Reyes',
  userEmail: 'sam@up.edu.ph', ...overrides,
});

it('hides a sighting', async () => {
  await writeSaved('account', admin);
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/sightings': { sightings: [sighting()], nextBefore: null },
    'PATCH /admin/sightings/s1': { ok: true },
  });
  adminAt('/admin');
  await userEvent.click(await screen.findByRole('button', { name: 'Hide' }));
  await waitFor(() => expect(patches(fetch, '/admin/sightings/s1')).toHaveLength(1));
  expect(JSON.parse(patches(fetch, '/admin/sightings/s1')[0][1].body)).toEqual({ hidden: true });
});

it('loads the next page of sightings once', async () => {
  await writeSaved('account', admin);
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
});

it('suspends a student only after a second click', async () => {
  await writeSaved('account', admin);
  const target = { id: 'u1', name: 'Sam Reyes', email: 'sam@up.edu.ph', isAdmin: false, suspended: false, reportCount: 3 };
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/users': { users: [target] },
    'PATCH /admin/users/u1': { ok: true },
  });
  adminAt('/admin/users');
  await userEvent.click(await screen.findByRole('button', { name: 'Suspend' }));
  expect(patches(fetch, '/admin/users/u1')).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Yes, suspend' }));
  await waitFor(() => expect(patches(fetch, '/admin/users/u1')).toHaveLength(1));
  expect(JSON.parse(patches(fetch, '/admin/users/u1')[0][1].body)).toEqual({ suspended: true });
});

it('gives admins no suspend button', async () => {
  await writeSaved('account', admin);
  fakeServer({
    'GET /me': admin,
    'GET /admin/users': { users: [{ id: 'a1', name: 'Ada Admin', email: 'admin@up.edu.ph', isAdmin: true, suspended: false, reportCount: 0 }] },
  });
  adminAt('/admin/users');
  await screen.findByText('Ada Admin');
  expect(screen.queryByRole('button', { name: 'Suspend' })).not.toBeInTheDocument();
});
