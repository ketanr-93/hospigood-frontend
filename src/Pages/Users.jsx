import { useCallback, useEffect, useState } from 'react';
import { api } from '../utils/api';
import Table from '../components/ui/Table';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import { AvailabilityRows, useAvailabilityEditor } from '../components/AvailabilityEditor';

const ROLE_ENDPOINT = { physician: 'physician', nurse: 'nurse', front_desk: 'front-desk' };

export default function Users() {
  const [users, setUsers] = useState([]);
  const [physicians, setPhysicians] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [availabilityTarget, setAvailabilityTarget] = useState(null);
  const [form, setForm] = useState({ role: 'nurse', userCode: '', fullName: '', email: '', password: '' });

  const load = useCallback(() => {
    api.get('/users?limit=100').then((res) => setUsers(res.items));
    // GET /users doesn't include the linked Physician record — fetched separately so
    // physician-role rows can be matched to their Physician id (needed for the availability
    // endpoints, which key off Physician.id, not User.id) via the shared userId field.
    api.get('/physicians').then(setPhysicians);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    const { role, ...payload } = form;
    await api.post(`/users/${ROLE_ENDPOINT[role]}`, payload);
    setModalOpen(false);
    setForm({ role: 'nurse', userCode: '', fullName: '', email: '', password: '' });
    load();
  };

  const toggleActive = async (u) => {
    await api.patch(`/users/${u.id}/${u.isActive ? 'deactivate' : 'activate'}`);
    load();
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Users</h1>
        <Button onClick={() => setModalOpen(true)}>+ Add staff</Button>
      </div>

      <div className="mt-4">
        <Table
          rows={users}
          columns={[
            { key: 'userCode', header: 'User code' },
            { key: 'fullName', header: 'Name' },
            { key: 'role', header: 'Role', render: (r) => <Badge tone="brand">{r.role}</Badge> },
            { key: 'email', header: 'Email' },
            {
              key: 'isActive',
              header: 'Status',
              render: (r) => <Badge tone={r.isActive ? 'success' : 'neutral'}>{r.isActive ? 'active' : 'inactive'}</Badge>,
            },
            {
              key: 'actions',
              header: 'Actions',
              render: (r) => {
                const physician = r.role === 'physician' ? physicians.find((p) => p.userId === r.id) : null;
                return (
                  <div className="flex gap-3">
                    <button className="text-xs text-brand-600 hover:underline" onClick={() => toggleActive(r)}>
                      {r.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    {physician && (
                      <button className="text-xs text-brand-600 hover:underline" onClick={() => setAvailabilityTarget(physician)}>
                        Edit availability
                      </button>
                    )}
                  </div>
                );
              },
            },
          ]}
        />
      </div>

      <AvailabilityModal
        open={Boolean(availabilityTarget)}
        onClose={() => setAvailabilityTarget(null)}
        physicianId={availabilityTarget?.id}
        physicianName={availabilityTarget?.fullName}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add staff member"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit}>Create</Button>
          </>
        }
      >
        <form className="space-y-3" onSubmit={submit}>
          <Select label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="physician">Physician</option>
            <option value="nurse">Nurse</option>
            <option value="front_desk">Front desk</option>
          </Select>
          <Input label="User code" value={form.userCode} onChange={(e) => setForm({ ...form, userCode: e.target.value })} required />
          <Input label="Full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <Input
            label="Temporary password"
            type="text"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
        </form>
      </Modal>
    </div>
  );
}

function AvailabilityModal({ open, onClose, physicianId, physicianName }) {
  const { rows, loading, saving, error, updateRow, submit } = useAvailabilityEditor(physicianId);

  const handleSave = async (e) => {
    e.preventDefault();
    const ok = await submit();
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={physicianName ? `Availability — Dr. ${physicianName}` : 'Availability'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || loading}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>
      ) : (
        <form className="space-y-2" onSubmit={handleSave}>
          <AvailabilityRows rows={rows} updateRow={updateRow} />
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
      )}
    </Modal>
  );
}
