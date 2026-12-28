import { NavLink } from 'react-router-dom';
import { useSiteLinks } from './useSiteLinks';

/**
 * The phone's main navigation. It must stay outside the header: the header's blur would
 * otherwise hold this fixed bar inside the header. Its height is --tab-bar in index.css.
 */
export default function TabBar() {
  const { home, vehicles, report, account } = useSiteLinks();

  return (
    <nav aria-label="Main" className="orbit-bar fixed inset-x-4 bottom-[var(--tab-bar-gap)] z-50 mx-auto max-w-md rounded-[2rem] md:hidden">
      <ul className="flex p-1">
        {[home, vehicles, report, account].map(({ to, label, shortLabel, Icon, ActiveIcon }) => (
          <li key={to} className="min-w-0 flex-1">
            <NavLink
              to={to}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[1.75rem] text-[min(0.75rem,16px)] font-semibold ${
                  isActive ? 'orbit-maroon forced-colors:underline' : 'text-ink'
                }`
              }
            >
              {({ isActive }) => {
                const Shown = isActive ? ActiveIcon : Icon;
                return (
                  <>
                    <Shown aria-hidden="true" className="h-6 w-6" />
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
