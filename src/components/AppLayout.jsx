import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { api } from '../utils/api';
import { getClinicMark } from '../utils/clinicLogos';
import {
  BellIcon,
  CalendarIcon,
  ChevronDownIcon,
  ClockIcon,
  GridIcon,
  MoonIcon,
  PanelIcon,
  SettingsIcon,
  SunIcon,
  UserCogIcon,
  UsersIcon,
} from './icons';

const NAV_GROUPS = [
  {
    label: 'General',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: GridIcon, roles: ['admin', 'physician', 'nurse', 'front_desk'] }],
  },
  {
    label: 'Clinical',
    items: [
      { to: '/patients', label: 'Patients', icon: UsersIcon, roles: ['admin', 'physician', 'nurse', 'front_desk'] },
      { to: '/appointments', label: 'Appointments', icon: CalendarIcon, roles: ['admin', 'physician', 'nurse', 'front_desk'] },
      { to: '/my-schedule', label: 'My Schedule', icon: ClockIcon, roles: ['physician'] },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/users', label: 'Users', icon: UserCogIcon, roles: ['admin'] },
      { to: '/settings', label: 'Settings', icon: SettingsIcon, roles: ['admin'] },
    ],
  },
];

const COLLAPSE_KEY = 'hospigood_sidebar_collapsed';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [clinic, setClinic] = useState(null);

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
  }, [collapsed]);

  useEffect(() => {
    api.get('/clinics/profile').then(setClinic).catch(() => {});
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <aside
        className={`flex shrink-0 flex-col border-r border-slate-800 bg-slate-900 text-slate-300 transition-all ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="flex items-center gap-2 px-4 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
            <img src={getClinicMark(clinic?.clinicCode)} alt={clinic?.name ?? 'HospiGood'} className="h-full w-full object-contain" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">{clinic?.name ?? 'HospiGood'}</div>
              <div className="truncate text-xs capitalize text-slate-400">{user?.role?.replace('_', ' ')}</div>
            </div>
          )}
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <PanelIcon className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-2">
          {NAV_GROUPS.map((group) => {
            const items = group.items.filter((item) => item.roles.includes(user?.role));
            if (items.length === 0) return null;
            return (
              <div key={group.label}>
                {!collapsed && (
                  <div className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {group.label}
                  </div>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                          collapsed ? 'justify-center' : ''
                        } ${
                          isActive
                            ? 'bg-brand-600/20 text-white'
                            : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                        }`
                      }
                    >
                      <item.icon className="h-[18px] w-[18px] shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar user={user} onLogout={handleLogout} />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet context={{ clinic }} />
        </main>
      </div>
    </div>
  );
}

function Topbar({ user, onLogout }) {
  const { theme, toggleTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  return (
    <header className="flex items-center justify-end gap-2 border-b border-slate-200 bg-white px-6 py-3 dark:border-slate-800 dark:bg-slate-900">
      <button
        onClick={toggleTheme}
        className="rounded-md p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        aria-label="Toggle dark mode"
      >
        {theme === 'dark' ? <SunIcon className="h-5 w-5" /> : <MoonIcon className="h-5 w-5" />}
      </button>

      <div className="relative" ref={notifRef}>
        <button
          onClick={() => setNotifOpen((v) => !v)}
          className="rounded-md p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label="Notifications"
        >
          <BellIcon className="h-5 w-5" />
        </button>
        {notifOpen && (
          <div className="absolute right-0 z-20 mt-2 w-72 rounded-lg border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-700 dark:bg-slate-800">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">Notifications</p>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">You're all caught up — no new notifications.</p>
          </div>
        )}
      </div>

      <div className="relative ml-1" ref={profileRef}>
        <button
          onClick={() => setProfileOpen((v) => !v)}
          className="flex items-center gap-2 rounded-md py-1.5 pl-1.5 pr-2 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
            {user?.userCode?.[0]?.toUpperCase() ?? '?'}
          </div>
          <div className="hidden text-left sm:block">
            <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{user?.userCode}</div>
            <div className="text-xs capitalize text-slate-500 dark:text-slate-400">{user?.role?.replace('_', ' ')}</div>
          </div>
          <ChevronDownIcon className="h-4 w-4 text-slate-400" />
        </button>
        {profileOpen && (
          <div className="absolute right-0 z-20 mt-2 w-48 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-700">
              <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{user?.userCode}</div>
              <div className="text-xs capitalize text-slate-500 dark:text-slate-400">{user?.role?.replace('_', ' ')}</div>
            </div>
            <button
              onClick={onLogout}
              className="block w-full px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
            >
              Log out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
