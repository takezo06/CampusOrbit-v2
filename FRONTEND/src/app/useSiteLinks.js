import {
  PiHouse, PiHouseFill, PiInfo, PiInfoFill, PiMapPin, PiMapPinFill, PiMapPinPlusFill,
  PiUserCircle, PiUserCircleFill, PiUserPlus, PiUserPlusFill,
} from 'react-icons/pi';
import { useAccount } from '@/account/useAccount';

export const SOURCE_URL = 'https://github.com/takezo06/CampusOrbit-v2';

/**
 * Every link to a main page. Each bar picks the ones it shows. admin is null for everyone but admins.
 * Icon, ActiveIcon (for the current page) and shortLabel (when the label is too long) are for the phone's tab bar.
 * isAccount marks the link that points fly to and that can have a dot.
 */
export function useSiteLinks() {
  const { account } = useAccount();
  return {
    home: { to: '/', label: 'Home', Icon: PiHouse, ActiveIcon: PiHouseFill },
    stops: { to: '/stops', label: 'Stops', Icon: PiMapPin, ActiveIcon: PiMapPinFill },
    report: { to: '/report', label: 'Report', Icon: PiMapPinPlusFill },
    about: { to: '/about', label: 'About', Icon: PiInfo, ActiveIcon: PiInfoFill },
    privacy: { to: '/privacy', label: 'Privacy' },
    cookies: { to: '/cookies', label: 'Cookies' },
    terms: { to: '/terms', label: 'Terms' },
    account: account
      ? { to: '/dashboard', label: 'My account', shortLabel: 'Account', Icon: PiUserCircle, ActiveIcon: PiUserCircleFill, isAccount: true }
      : { to: '/signup', label: 'Sign up', Icon: PiUserPlus, ActiveIcon: PiUserPlusFill, isAccount: true },
    admin: account?.user.isAdmin ? { to: '/admin', label: 'Admin' } : null,
  };
}
