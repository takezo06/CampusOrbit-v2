import { NavLink, Route, Routes } from 'react-router-dom';
import { useAccount } from '@/hooks/useAccount';
import { cn } from '@/utils/cn';
import AdminSightings from './AdminSightings';
import AdminStops from './AdminStops';
import AdminUsers from './AdminUsers';
import AdminVehicles from './AdminVehicles';

const tabs = [
  { to: '/admin', label: 'Sightings' },
  { to: '/admin/vehicles', label: 'Vehicles' },
  { to: '/admin/stops', label: 'Stops' },
  { to: '/admin/users', label: 'Users' },
];

export default function AdminPage() {
  const { account, isLoaded } = useAccount();

  if (!isLoaded) {
    return (
      <section className="orbit-container py-8">
        <h1 className="orbit-h1">Admin</h1>
        <p className="mt-6 text-[#5f5c5c]">Loading...</p>
      </section>
    );
  }
  if (!account?.user.isAdmin) {
    return (
      <section className="orbit-container flex flex-col gap-6 py-8">
        <h1 className="orbit-h1">Admin</h1>
        <p className="text-[#1e1e1e]">Only admins can see this page.</p>
      </section>
    );
  }

  return (
    <section className="orbit-container flex flex-col gap-8 py-8">
      <h1 className="orbit-h1">Admin</h1>

      <nav aria-label="Admin sections" className="flex flex-wrap gap-2 border-b border-[#dbdbdb] pb-2">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/admin'}
            className={({ isActive }) =>
              cn(
                'inline-flex min-h-11 items-center rounded-lg px-4 font-semibold',
                isActive ? 'bg-[#840000] text-white' : 'text-[#840000] hover:bg-[#840000]/5',
              )
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <Routes>
        <Route index element={<AdminSightings />} />
        <Route path="vehicles" element={<AdminVehicles />} />
        <Route path="stops" element={<AdminStops />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="*" element={<p className="text-[#1e1e1e]">That admin page does not exist.</p>} />
      </Routes>
    </section>
  );
}
