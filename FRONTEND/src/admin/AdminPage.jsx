import { NavLink, Route, Routes } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { SkeletonRows } from '@/ui/Skeleton';
import AdminReviews from './AdminReviews';
import AdminSightings from './AdminSightings';
import AdminStops from './AdminStops';
import AdminUsers from './AdminUsers';
import AdminVehicles from './AdminVehicles';

/** path is relative to /admin. The first section is the one /admin itself opens. */
const SECTIONS = [
  { path: '', label: 'Sightings', element: <AdminSightings /> },
  { path: 'reviews', label: 'Reviews', element: <AdminReviews /> },
  { path: 'vehicles', label: 'Vehicles', element: <AdminVehicles /> },
  { path: 'stops', label: 'Stops', element: <AdminStops /> },
  { path: 'users', label: 'Users', element: <AdminUsers /> },
];

// Three to a line on phones, so that none is out of sight.
const tabClass = ({ isActive }) =>
  `inline-flex min-h-11 grow basis-[30%] items-center justify-center rounded-xl px-2 font-semibold md:basis-auto md:px-4 ${
    isActive ? 'bg-maroon text-white forced-colors:underline' : 'text-ink hover:bg-card'
  }`;

/** Everything under the heading, which App.jsx shows while this is still downloading. */
export default function AdminPage() {
  const { account, isLoaded } = useAccount();

  if (!isLoaded) return <SkeletonRows label="Loading…" />;
  if (!account?.user.isAdmin) return <p>Only admins can see this page.</p>;

  return (
    <>
      <nav aria-label="Admin sections" className="flex flex-wrap rounded-card bg-wash p-2 md:self-start">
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
