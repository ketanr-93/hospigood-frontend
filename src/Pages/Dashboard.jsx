import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';

export default function Dashboard() {
  const { user } = useAuth();
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get('/patients?limit=1'),
      api.get('/appointments?limit=1&status=scheduled'),
    ])
      .then(([patients, appointments]) => {
        setCounts({
          patients: patients.pagination?.total ?? 0,
          appointments: appointments.pagination?.total ?? 0,
        });
      })
      .catch(() => setCounts({ patients: '—', appointments: '—' }));
  }, []);

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900">
        Welcome back, {user?.userCode} <span className="text-slate-400">·</span>{' '}
        <span className="capitalize text-slate-500">{user?.role?.replace('_', ' ')}</span>
      </h1>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total patients" value={counts?.patients} />
        <StatCard label="Scheduled appointments" value={counts?.appointments} />
        <StatCard label="Today" value={new Date().toLocaleDateString()} />
      </div>

      <div className="mt-8 flex gap-3">
        <Link to="/patients" className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
          Go to Patients
        </Link>
        <Link
          to="/appointments"
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Go to Appointments
        </Link>
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value ?? '…'}</div>
    </div>
  );
}
