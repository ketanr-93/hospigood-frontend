import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', roles: ['admin', 'physician', 'nurse', 'front_desk'] },
  { to: '/patients', label: 'Patients', roles: ['admin', 'physician', 'nurse', 'front_desk'] },
  { to: '/appointments', label: 'Appointments', roles: ['admin', 'physician', 'nurse', 'front_desk'] },
  { to: '/users', label: 'Users', roles: ['admin'] },
  { to: '/settings', label: 'Settings', roles: ['admin'] },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    // Explicit navigate (no state) so the next login — possibly a different user —
    // doesn't inherit this session's `location.state.from` and land on their page.
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="px-4 py-5">
          <span className="text-lg font-bold text-brand-700">HospiGood</span>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {NAV_ITEMS.filter((item) => item.roles.includes(user?.role)).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-3 text-xs text-slate-500">
          <div className="font-medium text-slate-700">{user?.userCode}</div>
          <div className="capitalize">{user?.role?.replace('_', ' ')}</div>
          <button onClick={handleLogout} className="mt-2 text-brand-600 hover:underline">
            Log out
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
