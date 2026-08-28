import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import Table from '../components/ui/Table';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import Pagination from '../components/ui/Pagination';

const STATUS_TONE = {
  scheduled: 'brand',
  checked_in: 'warning',
  completed: 'success',
  no_show: 'danger',
  cancelled: 'neutral',
};

const STATUS_OPTIONS = ['scheduled', 'checked_in', 'completed', 'no_show', 'cancelled'];

export default function Appointments() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [page, setPage] = useState(1);
  const [date, setDate] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [data, setData] = useState({ items: [], pagination: {} });
  const [modalOpen, setModalOpen] = useState(Boolean(location.state?.openBook));

  const canBook = ['admin', 'front_desk'].includes(user?.role);
  const canManage = ['admin', 'front_desk', 'nurse'].includes(user?.role);

  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), limit: '10' });
    if (date) params.set('date', date);
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    api.get(`/appointments?${params.toString()}`).then(setData);
  }, [page, date, status, search]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id, status) => {
    await api.patch(`/appointments/${id}/status`, { status });
    load();
  };

  const checkIn = async (id) => {
    const result = await api.post(`/appointments/${id}/check-in`);
    navigate(`/encounters/${result.encounter.id}`);
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Appointments</h1>
        {canBook && <Button onClick={() => setModalOpen(true)}>+ Book appointment</Button>}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:max-w-2xl">
        <Input
          type="date"
          label="Filter by date"
          value={date}
          onChange={(e) => {
            setPage(1);
            setDate(e.target.value);
          }}
        />
        <Select
          label="Filter by status"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </Select>
        <Input
          label="Search by patient name"
          placeholder="e.g. Asha Verma"
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />
      </div>

      <div className="mt-4">
        <Table
          rows={data.items}
          columns={[
            { key: 'scheduledDate', header: 'Date', render: (r) => new Date(r.scheduledDate).toLocaleDateString() },
            { key: 'scheduledTime', header: 'Time' },
            { key: 'patient', header: 'Patient', render: (r) => r.patient.fullName },
            { key: 'physician', header: 'Physician', render: (r) => `Dr. ${r.physician.fullName}` },
            { key: 'type', header: 'Type' },
            { key: 'status', header: 'Status', render: (r) => <Badge tone={STATUS_TONE[r.status]}>{r.status.replace('_', ' ')}</Badge> },
            {
              key: 'actions',
              header: 'Actions',
              render: (r) =>
                canManage && r.status === 'scheduled' ? (
                  <div className="flex gap-2">
                    <button className="text-xs text-brand-600 hover:underline" onClick={() => checkIn(r.id)}>
                      Check in
                    </button>
                    <button className="text-xs text-slate-500 hover:underline" onClick={() => updateStatus(r.id, 'no_show')}>
                      No-show
                    </button>
                    <button className="text-xs text-red-600 hover:underline" onClick={() => updateStatus(r.id, 'cancelled')}>
                      Cancel
                    </button>
                  </div>
                ) : r.status === 'checked_in' && r.encounterId ? (
                  <button className="text-xs text-brand-600 hover:underline" onClick={() => navigate(`/encounters/${r.encounterId}`)}>
                    Open encounter
                  </button>
                ) : null,
            },
          ]}
        />
        <Pagination page={data.pagination?.page ?? 1} totalPages={data.pagination?.totalPages ?? 1} onChange={setPage} />
      </div>

      <BookAppointmentModal open={modalOpen} onClose={() => setModalOpen(false)} onBooked={load} />
    </div>
  );
}

function BookAppointmentModal({ open, onClose, onBooked }) {
  const [patients, setPatients] = useState([]);
  const [physicians, setPhysicians] = useState([]);
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    patientId: '',
    physicianId: '',
    scheduledDate: new Date().toISOString().slice(0, 10),
    scheduledTime: '',
    type: 'new',
    source: 'walk_in',
  });

  useEffect(() => {
    if (!open) return;
    api.get('/patients?limit=50').then((res) => setPatients(res.items));
    api.get('/physicians').then((list) => {
      setPhysicians(list);
      setForm((f) => ({ ...f, physicianId: list[0]?.id ?? '', patientId: '' }));
    });
  }, [open]);

  // Slots are computed server-side from the physician's actual availability minus existing
  // bookings (GET /appointments/calendar) — refetch whenever physician or date changes, and
  // clear any previously-selected time since it may no longer be valid for the new combination.
  useEffect(() => {
    if (!open || !form.physicianId || !form.scheduledDate) return;
    setSlotsLoading(true);
    setForm((f) => ({ ...f, scheduledTime: '' }));
    api
      .get(`/appointments/calendar/${form.physicianId}?date=${form.scheduledDate}`)
      .then((res) => setSlots(res.slots))
      .finally(() => setSlotsLoading(false));
  }, [open, form.physicianId, form.scheduledDate]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/appointments', form);
      onClose();
      onBooked();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Book appointment"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>Book</Button>
        </>
      }
    >
      <form className="space-y-3" onSubmit={submit}>
        <Select label="Patient" value={form.patientId} onChange={(e) => setForm({ ...form, patientId: e.target.value })} required>
          <option value="">Select a patient</option>
          {patients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.fullName} ({p.mrn})
            </option>
          ))}
        </Select>
        <Select label="Physician" value={form.physicianId} onChange={(e) => setForm({ ...form, physicianId: e.target.value })}>
          {physicians.map((p) => (
            <option key={p.id} value={p.id}>
              Dr. {p.fullName}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Date"
            type="date"
            value={form.scheduledDate}
            onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
          />
          <Select
            label="Time"
            value={form.scheduledTime}
            onChange={(e) => setForm({ ...form, scheduledTime: e.target.value })}
            disabled={slotsLoading || slots.length === 0}
            required
          >
            <option value="">{slotsLoading ? 'Loading slots…' : slots.length ? 'Select a time' : 'No slots available'}</option>
            {slots.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Select label="Type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="new">New</option>
            <option value="follow_up">Follow-up</option>
          </Select>
          <Select label="Source" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
            <option value="walk_in">Walk-in</option>
            <option value="pre_booked">Pre-booked</option>
          </Select>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </Modal>
  );
}
