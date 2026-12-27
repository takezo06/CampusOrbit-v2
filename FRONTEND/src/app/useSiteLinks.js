import {
  PiHouse, PiHouseFill, PiJeep, PiJeepFill, PiMapPinPlus, PiMapPinPlusFill,
  PiSignIn, PiSignInFill, PiUserCircle, PiUserCircleFill,
} from 'react-icons/pi';
import { useAccount } from '@/account/useAccount';

/**
 * Every link to a main page. Each bar picks the ones it shows. admin is null for everyone but admins.
 * Icon, ActiveIcon (for the current page) and shortLabel (when the label is too long) are for the phone's tab bar.
 */
export function useSiteLinks() {
  const { account } = useAccount();
  return {
    home: { to: '/', label: 'Home', Icon: PiHouse, ActiveIcon: PiHouseFill },
    vehicles: { to: '/vehicles', label: 'Vehicles', Icon: PiJeep, ActiveIcon: PiJeepFill },
    report: { to: '/report', label: 'Report', Icon: PiMapPinPlus, ActiveIcon: PiMapPinPlusFill },
    about: { to: '/about', label: 'About' },
    privacy: { to: '/privacy', label: 'Privacy' },
    account: account
      ? { to: '/dashboard', label: 'My account', shortLabel: 'Account', Icon: PiUserCircle, ActiveIcon: PiUserCircleFill }
      : { to: '/login', label: 'Sign in', Icon: PiSignIn, ActiveIcon: PiSignInFill },
    admin: account?.user.isAdmin ? { to: '/admin', label: 'Admin' } : null,
  };
}
