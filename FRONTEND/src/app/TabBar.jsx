import { NavLink } from 'react-router-dom';
import { useSiteLinks } from './useSiteLinks';

/**
 * The phone's main navigation. It must stay outside the header: the header's blur would
 * otherwise hold this fixed bar inside the header. Its height is --tab-bar in index.css.
 */
export default function TabBar() {
  const { home, vehicles, report, account } = useSiteLinks();

  return (
    <nav aria-label="Main" className="orbit-bar fixed inset-x-0 bottom-0 z-50 pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="flex px-2 py-1">
        {[home, vehicles, report, account].map(({ to, label, shortLabel, Icon }) => (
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
              {shortLabel ?? label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
