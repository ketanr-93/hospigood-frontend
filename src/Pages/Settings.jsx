import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../utils/api';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Tabs from '../components/ui/Tabs';
import Table from '../components/ui/Table';

export default function Settings() {
  const location = useLocation();
  const [tab, setTab] = useState(location.state?.tab ?? 'profile');

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Settings</h1>
      <div className="mt-4">
        <Tabs
          tabs={[
            { key: 'profile', label: 'Clinic profile' },
            { key: 'appointments', label: 'Appointment settings' },
            { key: 'access-logs', label: 'Access logs' },
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>
      <div className="mt-4">
        {tab === 'profile' && <ClinicProfile />}
        {tab === 'appointments' && <AppointmentSettings />}
        {tab === 'access-logs' && <AccessLogs />}
      </div>
    </div>
  );
}

function ClinicProfile() {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get('/clinics/profile').then(setForm);
  }, []);

  if (!form) return <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>;

  const submit = async (e) => {
    e.preventDefault();
    await api.put('/clinics/profile', { name: form.name, address: form.address, contactNumber: form.contactNumber, email: form.email });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <form className="max-w-md space-y-3" onSubmit={submit}>
      <Input label="Clinic name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <Input label="Address" value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      <Input label="Contact number" value={form.contactNumber || ''} onChange={(e) => setForm({ ...form, contactNumber: e.target.value })} />
      <Input label="Email" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <Button type="submit">Save</Button>
      {saved && <span className="ml-3 text-sm text-green-600">Saved</span>}
    </form>
  );
}

function AppointmentSettings() {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.get('/clinics/appointment-settings').then(setForm);
  }, []);

  if (!form) return <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>;

  const submit = async (e) => {
    e.preventDefault();
    await api.patch('/clinics/appointment-settings', {
      defaultSlotDurationMinutes: Number(form.defaultSlotDurationMinutes),
      reminderLeadHours: Number(form.reminderLeadHours),
      allowWalkIns: form.allowWalkIns,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <form className="max-w-md space-y-3" onSubmit={submit}>
      <Input
        label="Default slot duration (minutes)"
        type="number"
        value={form.defaultSlotDurationMinutes}
        onChange={(e) => setForm({ ...form, defaultSlotDurationMinutes: e.target.value })}
      />
      <Input
        label="Reminder lead time (hours)"
        type="number"
        value={form.reminderLeadHours}
        onChange={(e) => setForm({ ...form, reminderLeadHours: e.target.value })}
      />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.allowWalkIns} onChange={(e) => setForm({ ...form, allowWalkIns: e.target.checked })} />
        Allow walk-ins
      </label>
      <Button type="submit">Save</Button>
      {saved && <span className="ml-3 text-sm text-green-600">Saved</span>}
    </form>
  );
}

function AccessLogs() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api.get('/clinics/access-logs?limit=50').then((res) => setLogs(res.items));
  }, []);

  return (
    <Table
      rows={logs}
      emptyMessage="No access log entries yet"
      columns={[
        { key: 'createdAt', header: 'When', render: (r) => new Date(r.createdAt).toLocaleString() },
        { key: 'accessedBy', header: 'User', render: (r) => `${r.accessedBy.fullName} (${r.accessedBy.role})` },
        { key: 'patient', header: 'Patient', render: (r) => `${r.patient.fullName} (${r.patient.mrn})` },
        { key: 'accessType', header: 'Type' },
        { key: 'resource', header: 'Resource' },
      ]}
    />
  );
}
