import { Link } from 'react-router-dom';
import upLogo from '@/assets/up.webp';
import { useSiteLinks } from './useSiteLinks';

export default function Footer() {
  const { personal } = useSiteLinks();
  const links = [
    { to: '/about', label: 'About' },
    { to: '/privacy', label: 'Privacy' },
    ...personal.filter((link) => link.to === '/admin'),
  ];

  return (
    <footer className="border-t border-line">
      <div className="orbit-container flex flex-col gap-4 py-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <img src={upLogo} alt="UP Mindanao" width="48" height="48" className="h-12 w-12 shrink-0" />
          <p className="text-sm text-muted">A student project at UP Mindanao.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          {links.map((link) => (
            <Link key={link.to} to={link.to} className="flex min-h-11 min-w-11 items-center text-sm text-muted hover:text-ink">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
