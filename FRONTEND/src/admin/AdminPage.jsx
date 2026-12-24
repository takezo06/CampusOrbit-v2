import { NavLink, Route, Routes } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import Page from '@/ui/Page';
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
  `inline-flex min-h-11 items-center rounded-lg px-4 font-semibold ${
    isActive ? 'bg-maroon text-white' : 'text-maroon hover:bg-maroon/5'
  }`;

export default function AdminPage() {
  const { account, isLoaded } = useAccount();

  if (!isLoaded) return <Page title="Admin"><p className="text-muted">Loading...</p></Page>;
  if (!account?.user.isAdmin) return <Page title="Admin"><p>Only admins can see this page.</p></Page>;

  return (
    <Page title="Admin">
      <nav aria-label="Admin sections" className="flex flex-wrap gap-2 border-b border-line pb-2">
        {SECTIONS.map(({ path, label }) => (
          <NavLink key={path} to={path ? `/admin/${path}` : '/admin'} end className={tabClass}>{label}</NavLink>
        ))}
      </nav>

      <Routes>
        {SECTIONS.map(({ path, element }) => <Route key={path} path={path} element={element} />)}
        <Route path="*" element={<p>That admin page does not exist.</p>} />
      </Routes>
    </Page>
  );
}
