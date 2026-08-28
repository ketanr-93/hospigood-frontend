import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import { CalendarIcon, ClipboardIcon, ClockIcon, StethoscopeIcon, UserCogIcon, UsersIcon } from '../components/icons';

const STATUS_LABELS = {
  scheduled: 'Scheduled',
  checked_in: 'Checked in',
  completed: 'Completed',
  no_show: 'No-show',
  cancelled: 'Cancelled',
};

const QUICK_ACTIONS = [
  { key: 'register-patient', label: 'Register Patient', icon: UsersIcon, roles: ['admin', 'front_desk'], to: '/patients', state: { openCreate: true } },
  { key: 'book-appointment', label: 'Book Appointment', icon: CalendarIcon, roles: ['admin', 'front_desk'], to: '/appointments', state: { openBook: true } },
  { key: 'view-patients', label: 'View Patients', icon: UsersIcon, roles: ['physician', 'nurse'], to: '/patients' },
  { key: 'todays-appointments', label: "Today's Appointments", icon: CalendarIcon, roles: ['physician', 'nurse'], to: '/appointments' },
  { key: 'manage-users', label: 'Manage Users', icon: UserCogIcon, roles: ['admin'], to: '/users' },
  { key: 'access-logs', label: 'Access Logs', icon: ClipboardIcon, roles: ['admin'], to: '/settings', state: { tab: 'access-logs' } },
];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const todayISO = () => new Date().toISOString().slice(0, 10);

export default function Dashboard() {
  const { user } = useAuth();
  const { clinic } = useOutletContext() ?? {};
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState(null);
  const [trend, setTrend] = useState(null);
  const [now] = useState(new Date());

  useEffect(() => {
    const today = todayISO();
    const total = (res) => res?.pagination?.total ?? 0;

    Promise.all([
      api.get('/patients?status=active&limit=1'),
      api.get(`/appointments?date=${today}&limit=1`),
      api.get(`/appointments?date=${today}&status=checked_in&limit=1`),
      api.get(`/appointments?date=${today}&status=completed&limit=1`),
      ...Object.keys(STATUS_LABELS).map((status) => api.get(`/appointments?date=${today}&status=${status}&limit=1`)),
    ])
      .then(([activePatients, todayTotal, checkedIn, completed, ...statusResults]) => {
        setMetrics({
          activePatients: total(activePatients),
          todayTotal: total(todayTotal),
          checkedIn: total(checkedIn),
          completed: total(completed),
          byStatus: Object.keys(STATUS_LABELS).map((status, i) => ({
            status,
            label: STATUS_LABELS[status],
            count: total(statusResults[i]),
          })),
        });
      })
      .catch(() => setMetrics({ activePatients: 0, todayTotal: 0, checkedIn: 0, completed: 0, byStatus: [] }));

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return d.toISOString().slice(0, 10);
    });
    Promise.all(days.map((date) => api.get(`/appointments?date=${date}&limit=1`)))
      .then((results) => setTrend(days.map((date, i) => ({ date, count: total(results[i]) }))))
      .catch(() => setTrend([]));
  }, []);

  const completionRate = metrics && metrics.todayTotal > 0 ? Math.round((metrics.completed / metrics.todayTotal) * 100) : 0;
  const quickActions = QUICK_ACTIONS.filter((a) => a.roles.includes(user?.role));

  return (
    <div className="space-y-6">
      <HeroCard
        userCode={user?.userCode}
        clinicName={clinic?.name}
        now={now}
        completionRate={completionRate}
        checkedIn={metrics?.checkedIn}
        completed={metrics?.completed}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={UsersIcon} label="Active Patients" value={metrics?.activePatients} tag="Enrolled" />
        <StatCard icon={CalendarIcon} label="Today's Appointments" value={metrics?.todayTotal} tag="Scheduled" />
        <StatCard icon={StethoscopeIcon} label="Checked In" value={metrics?.checkedIn} tag="In progress" tone="warning" />
        <StatCard icon={ClockIcon} label="Completed Today" value={metrics?.completed} tag="Done" tone="success" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Analytics</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TrendCard trend={trend} />
            <StatusBreakdownCard byStatus={metrics?.byStatus} total={metrics?.todayTotal} />
          </div>
        </div>

        <div>
          <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-slate-100">Quick actions</h2>
          {quickActions.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No quick actions for your role.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {quickActions.map((action) => (
                <button
                  key={action.key}
                  onClick={() => navigate(action.to, action.state ? { state: action.state } : undefined)}
                  className="flex flex-col items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 text-left shadow-sm transition-colors hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-brand-700 dark:hover:bg-slate-700/50"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300">
                    <action.icon className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-100">{action.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function HeroCard({ userCode, clinicName, now, completionRate, checkedIn, completed }) {
  const circumference = 2 * Math.PI * 42;
  const offset = circumference - (completionRate / 100) * circumference;

  return (
    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-brand-700 to-brand-600 p-6 text-white shadow-sm sm:p-8">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
            CLINIC PULSE · LIVE
          </div>
          <h1 className="text-3xl font-bold">
            {greeting()}, {userCode}
          </h1>
          <p className="mt-1 text-sm text-brand-100">
            {clinicName ?? 'HospiGood'} · {now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} · Updated{' '}
            {now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
          </p>
          <span className="mt-4 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-medium">All clear today</span>
        </div>

        <div className="flex items-center gap-6">
          <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
            <svg viewBox="0 0 100 100" className="h-28 w-28 -rotate-90">
              <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="8" />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="white"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
              />
            </svg>
            <div className="absolute text-center">
              <div className="text-xl font-bold">{completionRate}%</div>
              <div className="text-[10px] uppercase tracking-wide text-brand-100">Completed</div>
            </div>
          </div>

          <div className="space-y-3">
            <MiniStat icon={StethoscopeIcon} label="Checked in today" value={checkedIn} />
            <MiniStat icon={ClockIcon} label="Completed today" value={completed} />
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2">
      <Icon className="h-4 w-4 text-brand-100" />
      <div>
        <div className="text-xs text-brand-100">{label}</div>
        <div className="text-base font-semibold">{value ?? '…'}</div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, tag, tone = 'brand' }) {
  const toneClasses = {
    brand: 'bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300',
    warning: 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300',
    success: 'bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300',
  };
  const tagClasses = {
    brand: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
    warning: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    success: 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-start justify-between">
        <span className="text-sm text-slate-500 dark:text-slate-400">{label}</span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${toneClasses[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{value ?? '…'}</div>
      <span className={`mt-2 inline-block rounded px-1.5 py-0.5 text-xs font-medium ${tagClasses[tone]}`}>{tag}</span>
    </div>
  );
}

function TrendCard({ trend }) {
  const max = Math.max(1, ...(trend ?? []).map((d) => d.count));
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Appointments — last 7 days</h3>
      {!trend ? (
        <p className="mt-8 text-center text-sm text-slate-400">Loading…</p>
      ) : (
        <div className="mt-6 flex h-32 items-end gap-2">
          {trend.map((d) => (
            <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
              <div
                className="w-full rounded-t bg-brand-500 dark:bg-brand-400"
                style={{ height: `${Math.max(4, (d.count / max) * 100)}%` }}
                title={`${d.count} on ${d.date}`}
              />
              <span className="text-[10px] text-slate-400">
                {new Date(d.date).toLocaleDateString(undefined, { weekday: 'narrow' })}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBreakdownCard({ byStatus, total }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Today's status breakdown</h3>
        <span className="text-xs text-slate-400">{total ?? 0} total</span>
      </div>
      {!byStatus ? (
        <p className="mt-8 text-center text-sm text-slate-400">Loading…</p>
      ) : (
        <div className="mt-4 space-y-3">
          {byStatus.map((s) => (
            <div key={s.status} className="flex items-center gap-3 text-sm">
              <span className="w-24 shrink-0 text-slate-600 dark:text-slate-300">{s.label}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                <div
                  className="h-full rounded-full bg-brand-500 dark:bg-brand-400"
                  style={{ width: `${total ? Math.max(2, (s.count / total) * 100) : 0}%` }}
                />
              </div>
              <span className="w-6 shrink-0 text-right font-medium text-slate-700 dark:text-slate-200">{s.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
