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
  `inline-flex min-h-11 flex-auto items-center justify-center rounded-xl px-2 font-semibold md:px-4 ${
    isActive ? 'bg-fill text-white' : 'text-ink hover:bg-card'
  }`;

export default function AdminPage() {
  const { account, isLoaded } = useAccount();

  if (!isLoaded) return <Page title="Admin"><p className="text-muted">Loading…</p></Page>;
  if (!account?.user.isAdmin) return <Page title="Admin"><p>Only admins can see this page.</p></Page>;

  return (
    <Page title="Admin">
      {/* The padding leaves room for the focus outline, which scrolling would otherwise cut off. */}
      <nav aria-label="Admin sections" className="flex overflow-x-auto rounded-card bg-wash p-2 md:self-start">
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
