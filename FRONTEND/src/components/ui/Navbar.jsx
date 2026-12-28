import { useEffect, useRef, useState } from 'react';
import { FaBars, FaXmark } from 'react-icons/fa6';
import { NavLink, useLocation } from 'react-router-dom';
import orbitLogo from '../../assets/orbit.png';
import upLogo from '../../assets/up.webp';
import { useAccount } from '@/hooks/useAccount';

const linkClass = ({ isActive }) =>
  `flex min-h-[44px] items-center rounded-lg px-3 py-2 text-base font-semibold text-white transition-colors ${
    isActive ? 'bg-white !text-maroon-dark' : 'hover:bg-white/10'
  }`;

export default function Navbar() {
  const { account } = useAccount();
  const location = useLocation();
  // The menu remembers the page it was opened on. Navigating to another page closes it
  // without an extra state update, so it cannot cover the new page.
  const [menuPath, setMenuPath] = useState(null);
  const menuOpen = menuPath === location.pathname;
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setMenuPath(null);
      buttonRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const links = [
    { to: '/', label: 'Home' },
    { to: '/vehicles', label: 'Vehicles' },
    { to: '/report', label: 'Report' },
    { to: '/about', label: 'About' },
    account ? { to: '/dashboard', label: 'My account' } : { to: '/login', label: 'Sign in' },
    ...(account?.user.isAdmin ? [{ to: '/admin', label: 'Admin' }] : []),
  ];

  return (
    <header className="sticky top-0 z-50 bg-maroon text-white shadow-md">
      <nav aria-label="Main" className="orbit-container flex items-center justify-between gap-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <NavLink to="/" className="flex shrink-0 items-center rounded-md">
            <img src={orbitLogo} alt="CampusOrbit home" className="h-9 w-auto object-contain" />
          </NavLink>
          <span aria-hidden="true" className="h-6 w-px bg-white/25" />
          <img src={upLogo} alt="UP Mindanao" className="h-9 w-auto shrink-0 object-contain" />
        </div>

        <ul className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <li key={link.to}>
              <NavLink to={link.to} className={linkClass}>{link.label}</NavLink>
            </li>
          ))}
        </ul>

        <button
          ref={buttonRef}
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-lg text-white hover:bg-white/10 md:hidden"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuPath(menuOpen ? null : location.pathname)}
        >
          {menuOpen ? <FaXmark aria-hidden="true" className="text-xl" /> : <FaBars aria-hidden="true" className="text-xl" />}
        </button>
      </nav>

      {menuOpen && (
        <div id="mobile-menu" className="border-t border-white/15 bg-maroon md:hidden">
          <ul className="orbit-container flex flex-col gap-1 py-3">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} className={linkClass}>{link.label}</NavLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}
