import { useAccount } from '@/account/useAccount';

/** The site's main links: pages for everyone, and personal ones that depend on who is signed in. */
export function useSiteLinks() {
  const { account } = useAccount();
  const personal = [account ? { to: '/dashboard', label: 'My account' } : { to: '/login', label: 'Sign in' }];
  if (account?.user.isAdmin) personal.push({ to: '/admin', label: 'Admin' });
  return {
    pages: [
      { to: '/', label: 'Home' },
      { to: '/vehicles', label: 'Vehicles' },
      { to: '/report', label: 'Report' },
      { to: '/about', label: 'About' },
    ],
    personal,
  };
}
