import { Link } from 'react-router-dom';
import orbitLogo from '@/assets/orbitWhitebg.webp';
import upLogo from '@/assets/up.webp';
import { useSiteLinks } from './useSiteLinks';

export default function Footer() {
  const { pages, personal } = useSiteLinks();
  const links = [...pages, { to: '/privacy', label: 'Privacy' }, ...personal];

  return (
    <footer className="bg-maroon text-white">
      <div className="orbit-container flex flex-col gap-8 py-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <img src={orbitLogo} alt="CampusOrbit" className="h-16 w-auto object-contain" />
            <img src={upLogo} alt="UP Mindanao" className="h-12 w-auto object-contain" />
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            {links.map((link) => (
              <Link key={link.to} to={link.to} className="flex min-h-11 items-center text-white/80 hover:text-white">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <p className="text-sm text-white/80">A student project at UP Mindanao.</p>
      </div>
    </footer>
  );
}
