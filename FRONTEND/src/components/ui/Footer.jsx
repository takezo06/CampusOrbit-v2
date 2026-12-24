import { Link } from 'react-router-dom';
import orbitLogo from '../../assets/orbitWhitebg.webp';
import upLogo from '../../assets/up.webp';
import { useAccount } from '@/hooks/useAccount';

export default function Footer() {
  const { account } = useAccount();
  const accountLink = account ? { to: '/dashboard', label: 'My account' } : { to: '/login', label: 'Sign in' };

  return (
    <footer className="bg-maroon text-white">
      <div className="orbit-container flex flex-col gap-8 py-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <img src={orbitLogo} alt="CampusOrbit" className="h-16 w-auto object-contain" />
            <img src={upLogo} alt="UP Mindanao" className="h-12 w-auto object-contain" />
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/" className="flex min-h-[44px] items-center text-white/80 hover:text-white">Home</Link>
            <Link to="/vehicles" className="flex min-h-[44px] items-center text-white/80 hover:text-white">Vehicles</Link>
            <Link to="/report" className="flex min-h-[44px] items-center text-white/80 hover:text-white">Report</Link>
            <Link to="/about" className="flex min-h-[44px] items-center text-white/80 hover:text-white">About</Link>
            <Link to="/privacy" className="flex min-h-[44px] items-center text-white/80 hover:text-white">Privacy</Link>
            <Link to={accountLink.to} className="flex min-h-[44px] items-center text-white/80 hover:text-white">{accountLink.label}</Link>
            {account?.user.isAdmin && (
              <Link to="/admin" className="flex min-h-[44px] items-center text-white/80 hover:text-white">Admin</Link>
            )}
          </nav>
        </div>
        <p className="text-sm text-white/80">A student project at UP Mindanao.</p>
      </div>
    </footer>
  );
}
