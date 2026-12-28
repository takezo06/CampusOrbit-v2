import { FaBus, FaHouse, FaLocationDot, FaRightToBracket, FaUser } from 'react-icons/fa6';
import { useAccount } from '@/account/useAccount';

/**
 * Every link to a main page. Each bar picks the ones it shows. admin is null for everyone but admins.
 * Icon and shortLabel (when the label is too long) are for the phone's tab bar.
 */
export function useSiteLinks() {
  const { account } = useAccount();
  return {
    home: { to: '/', label: 'Home', Icon: FaHouse },
    vehicles: { to: '/vehicles', label: 'Vehicles', Icon: FaBus },
    report: { to: '/report', label: 'Report', Icon: FaLocationDot },
    about: { to: '/about', label: 'About' },
    privacy: { to: '/privacy', label: 'Privacy' },
    account: account
      ? { to: '/dashboard', label: 'My account', shortLabel: 'Account', Icon: FaUser }
      : { to: '/login', label: 'Sign in', Icon: FaRightToBracket },
    admin: account?.user.isAdmin ? { to: '/admin', label: 'Admin' } : null,
  };
}
