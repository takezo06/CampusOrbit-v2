import { screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderPage } from '@/test/render';
import CookiesPage from './CookiesPage';
import PrivacyPage from './PrivacyPage';
import TermsPage from './TermsPage';

const contact = vi.hoisted(() => ({ CONTACT_EMAIL: '', LAST_UPDATED: '1 January 2030' }));
vi.mock('./contact', () => contact);

afterEach(() => {
  contact.CONTACT_EMAIL = '';
});

it.each([
  ['Privacy Policy', PrivacyPage, ['/cookies', '/terms']],
  ['Cookie Policy', CookiesPage, ['/privacy', '/terms']],
  ['Terms of Use', TermsPage, ['/privacy', '/cookies']],
])('%s shows its date and links to the other two', (title, LegalPage, others) => {
  renderPage(<LegalPage />);
  expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  expect(document.title).toBe(`${title} · CampusOrbit`);
  expect(screen.getByText('Last updated 1 January 2030')).toBeInTheDocument();
  const links = within(screen.getByRole('navigation', { name: 'Legal pages' })).getAllByRole('link');
  expect(links.map((link) => link.getAttribute('href'))).toEqual(others);
});

it('gives the contact address once there is one, and the team links until then', () => {
  const { unmount } = renderPage(<PrivacyPage />);
  expect(screen.getAllByRole('link', { name: 'About' })[0]).toHaveAttribute('href', '/about');
  unmount();

  contact.CONTACT_EMAIL = 'privacy@example.com';
  renderPage(<PrivacyPage />);
  expect(screen.getAllByRole('link', { name: 'privacy@example.com' })[0]).toHaveAttribute('href', 'mailto:privacy@example.com');
  expect(screen.queryByRole('link', { name: 'About' })).not.toBeInTheDocument();
});
