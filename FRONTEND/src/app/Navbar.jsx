import { useLayoutEffect, useRef } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAccountNotice } from '@/rewards/useAccountNotice';
import LogoMark from '@/ui/LogoMark';
import NoticeDot, { NoticeText } from './NoticeDot';
import ThemeButton from './ThemeButton';
import { useSiteLinks } from './useSiteLinks';

const itemClass = 'flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-3 font-semibold';

/** The top bar. On phones it holds only the logo and theme button, and TabBar has the links. */
export default function Navbar() {
  const { home, stops, report, about, account, admin } = useSiteLinks();
  const hasNotice = useAccountNotice();
  const links = [home, stops, report, about, account, admin].filter(Boolean);
  const hasDot = (link) => link === account && hasNotice;

  return (
    <header className="orbit-header orbit-maroon sticky top-0 z-50">
      <div className="orbit-container flex h-14 items-center justify-between gap-4 md:h-16">
        <Link to="/" aria-label="CampusOrbit home" className="orbit-press flex min-h-11 shrink-0 items-center gap-2 rounded-xl">
          <LogoMark className="h-8 w-8" />
          <span className="text-xl font-bold tracking-tight">CampusOrbit</span>
        </Link>

        <div className="flex items-center gap-2">
          <nav aria-label="Main" className="relative hidden md:block">
            <ul className="flex items-center gap-1">
              {links.map((link) => (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    data-points-target={link.isAccount}
                    className={({ isActive }) => `${itemClass} ${isActive ? 'forced-colors:underline' : 'hover:bg-white/10 active:bg-white/20'}`}
                  >
                    {link.label}
                    {hasDot(link) && <><NoticeDot /><NoticeText /></>}
                  </NavLink>
                </li>
              ))}
            </ul>
            <Marker>
              {links.map((link) => <span key={link.to} className={itemClass}>{link.label}{hasDot(link) && <NoticeDot />}</span>)}
            </Marker>
          </nav>
          <ThemeButton />
        </div>
      </div>
    </header>
  );
}

/**
 * The white shape on the current link. It is a second row of the same links, maroon on white, and only the
 * part over the current one is cut out. So the words change colour exactly where the shape's edge is.
 */
function Marker({ children }) {
  const marker = useRef(null);

  useLayoutEffect(() => {
    const row = marker.current;
    const list = row.previousElementSibling;
    const place = () => {
      const current = list.querySelector('[aria-current="page"]');
      if (row.offsetWidth === 0) {
        // Hidden on a narrow screen. Without a shape to start from, it appears in place when the screen widens.
        row.style.clipPath = '';
        return;
      }
      row.style.opacity = current ? 1 : 0;
      if (!current) return; // Fades out where it is, on a page that has no link here
      const left = current.offsetLeft;
      row.style.clipPath = `inset(0 ${row.offsetWidth - left - current.offsetWidth}px 0 ${left}px round 12px)`;
    };
    place();
    if (!('ResizeObserver' in window)) return undefined;
    const observer = new ResizeObserver(place);
    observer.observe(row);
    return () => observer.disconnect();
  });

  return (
    <div ref={marker} aria-hidden="true" className="orbit-nav-marker pointer-events-none absolute inset-0 flex items-center gap-1 bg-white text-maroon forced-colors:hidden">
      {children}
    </div>
  );
}
