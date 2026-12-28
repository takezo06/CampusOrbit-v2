import { FaBus, FaHouse, FaLocationDot, FaRightToBracket, FaUser } from 'react-icons/fa6';
import { NavLink } from 'react-router-dom';
import { useSiteLinks } from './useSiteLinks';

const ICONS = { '/': FaHouse, '/vehicles': FaBus, '/report': FaLocationDot, '/login': FaRightToBracket, '/dashboard': FaUser };

/**
 * The phone's main navigation. It must stay outside the header: the header's blur would
 * otherwise hold this fixed bar inside the header.
 */
export default function TabBar() {
  const { pages, personal } = useSiteLinks();
  const [account] = personal;
  const tabs = [
    ...pages.filter((page) => page.to !== '/about'),
    // "My account" is too long for a quarter of a narrow screen.
    account.to === '/dashboard' ? { ...account, label: 'Account' } : account,
  ];

  return (
    <nav aria-label="Main" className="orbit-bar fixed inset-x-0 bottom-0 z-50 pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="flex px-2 py-1">
        {tabs.map(({ to, label }) => {
          const Icon = ICONS[to];
          return (
            <li key={to} className="min-w-0 flex-1">
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[min(0.75rem,16px)] font-semibold ${
                    isActive ? 'bg-maroon/10 text-maroon forced-colors:underline' : 'text-ink'
                  }`
                }
              >
                <Icon aria-hidden="true" className="h-5 w-5" />
                {label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
