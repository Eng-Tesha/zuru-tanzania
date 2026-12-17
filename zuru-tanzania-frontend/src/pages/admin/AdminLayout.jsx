import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../lib/i18n.jsx';

const tabs = [
  { to: '/admin', end: true, labelKey: 'admin.tab_overview' },
  { to: '/admin/destinations', labelKey: 'admin.tab_destinations' },
  { to: '/admin/tours', labelKey: 'admin.tab_tours' },
  { to: '/admin/bookings', labelKey: 'admin.tab_bookings' },
  { to: '/admin/payments', labelKey: 'admin.tab_payments', adminOnly: true },
  { to: '/admin/users', labelKey: 'admin.tab_users', adminOnly: true },
];

export default function AdminLayout() {
  const { user } = useAuth();
  const { t } = useLanguage();
  return (
    <div className="px-6 md:px-14 py-10">
      <h1 className="font-display font-bold text-3xl mb-1">{t('admin.dashboard')}</h1>
      <p className="text-sm text-muted mb-6">
        {t('admin.signed_in_as')} {user.name} ({t(`admin.role_${user.role}`, user.role)})
      </p>
      <div className="flex flex-wrap gap-1 border-b border-line mb-8">
        {tabs.filter((tab) => !tab.adminOnly || user.role === 'admin').map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `text-sm font-semibold px-4 py-2.5 border-b-2 transition-colors ${isActive ? 'border-gp text-gp' : 'border-transparent text-muted hover:text-ink'}`
            }
          >
            {t(tab.labelKey)}
          </NavLink>
        ))}
      </div>
      <Outlet />
    </div>
  );
}
