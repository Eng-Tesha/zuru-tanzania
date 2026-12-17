import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

const tabs = [
  { to: '/admin', end: true, label: 'Overview' },
  { to: '/admin/destinations', label: 'Destinations' },
  { to: '/admin/tours', label: 'Tours' },
  { to: '/admin/bookings', label: 'Bookings' },
  { to: '/admin/payments', label: 'Payments', adminOnly: true },
  { to: '/admin/users', label: 'Users', adminOnly: true },
];

export default function AdminLayout() {
  const { user } = useAuth();
  return (
    <div className="px-6 md:px-14 py-10">
      <h1 className="font-display font-bold text-3xl mb-1">Dashboard</h1>
      <p className="text-sm text-muted mb-6">Signed in as {user.name} ({user.role})</p>
      <div className="flex flex-wrap gap-1 border-b border-line mb-8">
        {tabs.filter((t) => !t.adminOnly || user.role === 'admin').map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `text-sm font-semibold px-4 py-2.5 border-b-2 transition-colors ${isActive ? 'border-gp text-gp' : 'border-transparent text-muted hover:text-ink'}`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  );
}
