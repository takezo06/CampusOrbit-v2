import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { queryKeys } from '@/lib/queryKeys';
import { admin, driver, saveAccount } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import AdminPage from './AdminPage';
import { shrinkPhoto } from './shrinkPhoto';

vi.mock('./shrinkPhoto', () => ({ shrinkPhoto: vi.fn() }));

const jeep = { id: 1, plateNumber: 'ABC123', bodyNumber: '02', type: 'ikot', isActive: true };
const ben = driver({ vehicleId: 1, photoUrl: '/api/drivers/3/photo?v=1' });
const jun = driver({ id: 9, vehicleId: 1, nickname: 'Kuya Jun', average: null, ratingCount: 0 });
const picture = (name) => new File([name], name, { type: 'image/jpeg' });
const shrunk = (name) => ({ base64: `base64 of ${name}`, preview: `data:image/webp;base64,${name}` });
const broken = { status: 500, body: { error: { code: 'INTERNAL', message: 'Something went wrong.' } } };

beforeEach(async () => {
  shrinkPhoto.mockReset().mockImplementation(async (file) => shrunk(file.name));
  await saveAccount(admin);
});

/** Opens Admin, Vehicles. list holds the drivers, and a route can change it as the server would. */
function open(list, routes = {}) {
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/vehicles': { vehicles: [jeep] },
    'GET /admin/drivers': () => ({ drivers: [...list] }),
    ...routes,
  });
  const page = renderPage(<Routes><Route path="/admin/*" element={<AdminPage />} /></Routes>, { path: '/admin/vehicles' });
  return { ...page, fetch };
}

const button = (name) => screen.getByRole('button', { name });
const click = async (name) => userEvent.click(await screen.findByRole('button', { name }));
const photoBox = () => screen.getByLabelText(/photo \(optional\)/i);
const shownPhoto = () => photoBox().closest('form').querySelector('img')?.getAttribute('src');

it('puts the nickname first and the plate, body number and type below', async () => {
  const { container } = open([ben]);
  const heading = await screen.findByRole('heading', { level: 3, name: 'Kuya Ben' });
  expect(heading.nextSibling).toHaveTextContent('ABC123 · Body no. 02 · Ikot jeep');
  expect(screen.getByText('4.8 from 23 ratings')).toBeInTheDocument();
  expect(container.querySelector('img')).toHaveAttribute('src', ben.photoUrl);
  for (const name of ['Edit ABC123', 'Switch off ABC123', 'Edit driver Kuya Ben of ABC123',
    'Change driver Kuya Ben of ABC123', 'Remove driver Kuya Ben of ABC123']) expect(button(name)).toBeInTheDocument();
});

it('keeps the plate as the heading of a vehicle without a driver', async () => {
  open([]);
  expect(await screen.findByText('No driver yet')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 3, name: 'ABC123' })).toBeInTheDocument();
  expect(button('Add driver to ABC123')).toBeInTheDocument();
});

it('says that the drivers failed, keeps the vehicles working, and tries again', async () => {
  let works = false;
  const { fetch } = open([], {
    'GET /admin/drivers': () => (works ? { drivers: [ben] } : broken),
    'PATCH /admin/vehicles/1': jeep,
  });
  expect(await screen.findByRole('alert')).toHaveTextContent('The drivers could not be loaded');
  expect(screen.queryByText('No driver yet')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Add driver to ABC123' })).not.toBeInTheDocument();
  await click('Switch off ABC123');
  await waitFor(() => expect(requests(fetch, 'PATCH /admin/vehicles/1')).toEqual([{ isActive: false }]));

  works = true;
  await click('Try again');
  expect(await screen.findByRole('heading', { name: 'Kuya Ben' })).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('adds a driver with a photo once, announces it, and moves to Edit', async () => {
  const list = [];
  const { fetch, client } = open(list, {
    'POST /admin/drivers': () => {
      list.push(ben);
      return { status: 201, body: ben };
    },
  });
  const refreshed = vi.spyOn(client, 'invalidateQueries');
  await click('Add driver to ABC123');
  expect(screen.getByLabelText('Nickname')).toHaveFocus();
  expect(screen.getByText('Add a driver only after they agree to it.')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Nickname'), ' Kuya Ben ');
  await userEvent.upload(photoBox(), picture('ben'));
  await waitFor(() => expect(shownPhoto()).toBe(shrunk('ben').preview));

  await userEvent.setup({ delay: null }).dblClick(button('Add driver to ABC123'));
  await waitFor(() => expect(button('Edit driver Kuya Ben of ABC123')).toHaveFocus());
  expect(requests(fetch, 'POST /admin/drivers')).toEqual([{ vehicleId: 1, nickname: 'Kuya Ben', photo: 'base64 of ben' }]);
  expect(screen.getByRole('status')).toHaveTextContent('Kuya Ben added to ABC123.');
  expect(refreshed).toHaveBeenCalledWith({ queryKey: queryKeys.admin() });
  expect(refreshed).toHaveBeenCalledWith({ queryKey: queryKeys.transit });
});

it('asks for a nickname before sending anything', async () => {
  const { fetch } = open([]);
  await click('Add driver to ABC123');
  await click('Add driver to ABC123');
  expect(screen.getByLabelText('Nickname')).toHaveAccessibleDescription('Enter a nickname.');
  expect(screen.getByLabelText('Nickname')).toHaveFocus();
  expect(requests(fetch, 'POST /admin/drivers')).toHaveLength(0);
});

it('keeps the form and what was typed when adding fails', async () => {
  open([], { 'POST /admin/drivers': broken });
  await click('Add driver to ABC123');
  await userEvent.type(screen.getByLabelText('Nickname'), 'Kuya Ben');
  await click('Add driver to ABC123');
  const alert = await screen.findByRole('alert');
  expect(screen.getByRole('form', { name: 'Add a driver to ABC123' })).toContainElement(alert);
  expect(screen.getByLabelText('Nickname')).toHaveValue('Kuya Ben');
});

it.each([
  ['the nickname', async () => {
    await userEvent.clear(screen.getByLabelText('Nickname'));
    await userEvent.type(screen.getByLabelText('Nickname'), 'Manong Ben');
  }, { nickname: 'Manong Ben' }],
  ['a replaced photo', async () => {
    await userEvent.upload(photoBox(), picture('new'));
    await waitFor(() => expect(shownPhoto()).toBe(shrunk('new').preview));
  }, { photo: 'base64 of new' }],
  ['a removed photo', async () => {
    await click('Remove photo of Kuya Ben');
    expect(photoBox()).toHaveFocus();
    expect(shownPhoto()).toBeUndefined();
  }, { photo: null }],
])('sends only %s when that changed', async (_, edit, body) => {
  const { fetch } = open([ben], { 'PATCH /admin/drivers/3': ben });
  await click('Edit driver Kuya Ben of ABC123');
  await edit();
  await click('Save changes to Kuya Ben');
  await waitFor(() => expect(button('Edit driver Kuya Ben of ABC123')).toHaveFocus());
  expect(requests(fetch, 'PATCH /admin/drivers/3')).toEqual([body]);
});

it('sends nothing when nothing changed', async () => {
  const { fetch } = open([ben]);
  await click('Edit driver Kuya Ben of ABC123');
  await click('Save changes to Kuya Ben');
  expect(button('Edit driver Kuya Ben of ABC123')).toHaveFocus();
  expect(screen.getByRole('status')).toHaveTextContent('Nothing was changed.');
  expect(requests(fetch, 'PATCH /admin/drivers/3')).toHaveLength(0);
});

it('changes the driver only after naming what is deleted', async () => {
  const list = [ben];
  const { fetch } = open(list, {
    'POST /admin/drivers': () => {
      list[0] = jun;
      return { status: 201, body: jun };
    },
  });
  await click('Change driver Kuya Ben of ABC123');
  expect(screen.getByText('Add a driver only after they agree to it.')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Nickname'), 'Kuya Jun');
  await click('Change driver of ABC123');
  const dialog = screen.getByRole('dialog', { name: 'Replace Kuya Ben with Kuya Jun?' });
  expect(dialog).toHaveTextContent('This deletes Kuya Ben’s profile for good, with the photo and 23 ratings.');
  expect(requests(fetch, 'POST /admin/drivers')).toHaveLength(0);

  await userEvent.keyboard('{Escape}');
  expect(button('Change driver of ABC123')).toHaveFocus();
  await click('Change driver of ABC123');
  await click('Yes, replace Kuya Ben');
  await waitFor(() => expect(button('Edit driver Kuya Jun of ABC123')).toHaveFocus());
  expect(requests(fetch, 'POST /admin/drivers')).toEqual([{ vehicleId: 1, nickname: 'Kuya Jun', replaces: 3 }]);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('removes a driver only after naming what is deleted, and moves to Add driver', async () => {
  const list = [ben];
  const { fetch } = open(list, {
    'DELETE /admin/drivers/3': () => {
      list.pop();
      return { ok: true };
    },
  });
  await click('Remove driver Kuya Ben of ABC123');
  expect(screen.getByRole('dialog', { name: 'Remove Kuya Ben?' })).toHaveTextContent('with the photo and 23 ratings');
  expect(requests(fetch, 'DELETE /admin/drivers/3')).toHaveLength(0);
  await click('Yes, remove Kuya Ben');
  await waitFor(() => expect(button('Add driver to ABC123')).toHaveFocus());
  expect(requests(fetch, 'DELETE /admin/drivers/3')).toHaveLength(1);
  expect(screen.getByRole('status')).toHaveTextContent('Kuya Ben removed from ABC123.');
});

it('shows why removing failed inside the dialog, and returns to Remove on cancel', async () => {
  open([ben], { 'DELETE /admin/drivers/3': broken });
  await click('Remove driver Kuya Ben of ABC123');
  await click('Yes, remove Kuya Ben');
  const dialog = screen.getByRole('dialog');
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Something went wrong.');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(button('Remove driver Kuya Ben of ABC123')).toHaveFocus();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('says when a picture cannot be read, and keeps the photo there was', async () => {
  shrinkPhoto.mockRejectedValue(new Error('This picture could not be read. Try a JPEG or PNG photo.'));
  open([ben]);
  await click('Edit driver Kuya Ben of ABC123');
  await userEvent.upload(photoBox(), picture('notes'));
  await waitFor(() => expect(photoBox()).toHaveAccessibleDescription(/could not be read/));
  expect(shownPhoto()).toBe(ben.photoUrl);
});

it('uses the last of two pictures, and cannot save before it is ready', async () => {
  const finish = {};
  shrinkPhoto.mockImplementation((file) => new Promise((resolve) => {
    finish[file.name] = () => resolve(shrunk(file.name));
  }));
  const { fetch } = open([ben], { 'PATCH /admin/drivers/3': ben });
  await click('Edit driver Kuya Ben of ABC123');
  await userEvent.upload(photoBox(), picture('slow'));
  await userEvent.upload(photoBox(), picture('last'));
  const save = button('Save changes to Kuya Ben');
  finish.slow();
  await click('Save changes to Kuya Ben');
  expect(save).toHaveAttribute('aria-disabled', 'true');
  expect(requests(fetch, 'PATCH /admin/drivers/3')).toHaveLength(0);

  finish.last();
  await waitFor(() => expect(save).toHaveAttribute('aria-disabled', 'false'));
  await userEvent.click(save);
  await waitFor(() => expect(requests(fetch, 'PATCH /admin/drivers/3')).toEqual([{ photo: 'base64 of last' }]));
});

it('cannot be cancelled once the driver is being deleted', async () => {
  const list = [ben];
  let finish;
  open(list, {
    'DELETE /admin/drivers/3': () => new Promise((resolve) => {
      finish = () => {
        list.pop();
        resolve({ ok: true });
      };
    }),
  });
  await click('Remove driver Kuya Ben of ABC123');
  await click('Yes, remove Kuya Ben');
  await screen.findByRole('button', { name: 'Sending…' });
  await click('Cancel');
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  finish();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
