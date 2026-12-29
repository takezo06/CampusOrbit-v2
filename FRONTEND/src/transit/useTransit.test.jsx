import { screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { transit } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';
import { useTransit } from './useTransit';

vi.mock('@/lib/useSaved', () => ({ useSaved: () => null })); // Storage that has not shown the download yet

const Status = () => <p>{useTransit().status}</p>;

it('is still loading while a finished download comes out of storage', async () => {
  fakeServer({ 'GET /transit': transit() });
  const { client } = renderPage(<Status />);
  await waitFor(() => expect(client.isFetching()).toBe(0));
  await waitFor(() => expect(client.getQueryCache().getAll()[0].state.status).toBe('success'));
  await new Promise((resolve) => { setTimeout(resolve, 50); });
  expect(screen.getByText('loading')).toBeInTheDocument();
});

it('is empty when nothing is saved and there is no signal', async () => {
  fakeServer({});
  renderPage(<Status />);
  expect(await screen.findByText('empty')).toBeInTheDocument();
});
