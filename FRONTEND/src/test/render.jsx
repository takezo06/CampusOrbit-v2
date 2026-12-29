import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

/** Renders a page with routing and data fetching, as the real app does. */
export function renderPage(element, { path = '/' } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

/**
 * Fakes the server. routes maps 'GET /transit' to a body, or to a function(requestBody) returning
 * a body or { status, body }, or a promise of one. Unlisted routes behave as if there is no signal.
 */
export function fakeServer(routes) {
  const fetch = vi.fn(async (url, init = {}) => {
    const route = routes[`${init.method ?? 'GET'} ${String(url).replace(/^\/api/, '')}`];
    if (route === undefined) throw new TypeError('offline');
    const result = typeof route === 'function' ? await route(init.body && JSON.parse(init.body)) : route;
    const { status, body } = result.status ? result : { status: 200, body: result };
    return new Response(JSON.stringify(body), { status });
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

/** The bodies sent to one route, such as 'POST /sightings', in order. */
export function requests(fetch, route) {
  return fetch.mock.calls
    .filter(([url, init = {}]) => `${init.method ?? 'GET'} ${String(url).replace(/^\/api/, '')}` === route)
    .map(([, init]) => init?.body && JSON.parse(init.body));
}
