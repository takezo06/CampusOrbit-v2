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
        {[home, vehicles, report, account].map(({ to, label, shortLabel, Icon, ActiveIcon }) => (
          <li key={to} className="min-w-0 flex-1">
            <NavLink
              to={to}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[min(0.75rem,16px)] font-semibold ${
                  isActive ? 'text-ink forced-colors:underline' : 'text-muted'
                }`
              }
            >
              {({ isActive }) => {
                const Shown = isActive ? ActiveIcon : Icon;
                return (
                  <>
                    <span className={`flex h-8 w-14 items-center justify-center rounded-full ${isActive ? 'orbit-maroon' : ''}`}>
                      <Shown aria-hidden="true" className="h-6 w-6" />
                    </span>
                    {shortLabel ?? label}
                  </>
                );
              }}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
