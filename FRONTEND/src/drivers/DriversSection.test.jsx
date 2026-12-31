import { screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import HomePage from '@/pages/HomePage';
import { driver, saveTransit, vehicle } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';

const drivers = () => within(screen.getByRole('region', { name: 'Drivers' }));

it('lists drivers on Home by name, with their average and jeep', async () => {
  await saveTransit([
    vehicle({ driver: driver() }),
    vehicle({ id: 2, plateNumber: 'GAP670', bodyNumber: '02', sightings: [], driver: driver({ id: 4, nickname: 'Kuya Jun', average: null, ratingCount: 0 }) }),
  ]);
  fakeServer({});
  renderPage(<HomePage />);
  await screen.findByRole('heading', { name: 'Drivers' });

  const [ben, jun] = drivers().getAllByRole('link');
  expect(ben).toHaveAttribute('href', '/drivers/3');
  expect(within(ben).getByRole('heading', { name: 'Kuya Ben' })).toBeInTheDocument();
  expect(ben).toHaveTextContent('4.8 out of 5(23 ratings)');
  expect(ben).toHaveTextContent('VFK307, body no. 01');
  expect(jun).toHaveTextContent('No ratings yet');
});

it('names the driver on the jeep card, under the stop', async () => {
  await saveTransit([vehicle({ driver: driver() })]);
  fakeServer({});
  renderPage(<HomePage />);
  const card = (await screen.findByRole('heading', { name: 'Gate 1' })).closest('li');
  expect(within(card).getByRole('link', { name: 'Driver: Kuya Ben' })).toHaveAttribute('href', '/drivers/3');
});

it.each([
  ['saved before there were drivers', vehicle()],
  ['of jeeps without a driver', vehicle({ driver: null })],
])('leaves the section out for sightings %s', async (_, saved) => {
  await saveTransit([saved]);
  fakeServer({});
  renderPage(<HomePage />);
  await screen.findByRole('heading', { name: 'Gate 1' });
  expect(screen.queryByRole('heading', { name: 'Drivers' })).not.toBeInTheDocument();
  expect(screen.queryByText('Driver:')).not.toBeInTheDocument();
});
