import { useEffect, useRef } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { SkeletonRows } from '@/ui/Skeleton';
import AdminSightings from './AdminSightings';
import AdminStops from './AdminStops';
import AdminUsers from './AdminUsers';
import AdminVehicles from './AdminVehicles';

/** path is relative to /admin. The first section is the one /admin itself opens. */
const SECTIONS = [
  { path: '', label: 'Sightings', element: <AdminSightings /> },
  { path: 'vehicles', label: 'Vehicles', element: <AdminVehicles /> },
  { path: 'stops', label: 'Stops', element: <AdminStops /> },
  { path: 'users', label: 'Users', element: <AdminUsers /> },
];

const tabClass = ({ isActive }) =>
  `inline-flex min-h-11 flex-auto items-center justify-center rounded-xl px-2 font-semibold md:px-4 ${
    isActive ? 'bg-maroon text-white forced-colors:underline' : 'text-ink hover:bg-card'
  }`;

/** Everything under the heading, which App.jsx shows while this is still downloading. */
export default function AdminPage() {
  const { account, isLoaded } = useAccount();
  const { pathname } = useLocation();
  const sections = useRef(null);

  // On very narrow screens the links scroll sideways, so bring the current one into view.
  useEffect(() => {
    sections.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [pathname, isLoaded]);

  if (!isLoaded) return <SkeletonRows label="Loading…" />;
  if (!account?.user.isAdmin) return <p>Only admins can see this page.</p>;

  return (
    <>
      {/* The padding leaves room for the focus outline, which scrolling would otherwise cut off. */}
      <nav ref={sections} aria-label="Admin sections" className="flex overflow-x-auto rounded-card bg-wash p-2 md:self-start">
        {SECTIONS.map(({ path, label }) => (
          <NavLink key={path} to={path ? `/admin/${path}` : '/admin'} end className={tabClass}>{label}</NavLink>
        ))}
      </nav>

      <Routes>
        {SECTIONS.map(({ path, element }) => <Route key={path} path={path} element={element} />)}
        <Route path="*" element={<p>That admin page does not exist.</p>} />
      </Routes>
    </>
  );
}
