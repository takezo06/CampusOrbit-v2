import { Link, NavLink } from 'react-router-dom';
import logo from '@/assets/orbit.png';
import ThemeButton from './ThemeButton';
import { useSiteLinks } from './useSiteLinks';

const linkClass = ({ isActive }) =>
  `flex min-h-11 items-center whitespace-nowrap rounded-xl px-3 font-semibold ${
    isActive ? 'bg-white text-maroon forced-colors:underline' : 'hover:bg-white/10'
  }`;

/** The top bar. On phones it holds only the logo and theme button, and TabBar has the links. */
export default function Navbar() {
  const { home, vehicles, report, about, account, admin } = useSiteLinks();

  return (
    <header className="orbit-maroon sticky top-0 z-50">
      <div className="orbit-container flex h-14 items-center justify-between gap-4 md:h-16">
        <Link to="/" aria-label="CampusOrbit home" className="flex min-h-11 shrink-0 items-center rounded-xl">
          {/* The logo file is white, so it only needs help when the device replaces our colours. */}
          <span
            aria-hidden="true"
            className="h-8 w-[71px] bg-white forced-colors:bg-[CanvasText]"
            style={{ mask: `url("${logo}") center / contain no-repeat` }}
          />
        </Link>

        <div className="flex items-center gap-2">
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {[home, vehicles, report, about, account, admin].filter(Boolean).map((link) => (
                <li key={link.to}>
                  <NavLink to={link.to} className={linkClass}>{link.label}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <ThemeButton />
        </div>
      </div>
    </header>
  );
}
