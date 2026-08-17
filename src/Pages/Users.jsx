import { useCallback, useEffect, useState } from 'react';
import { api } from '../utils/api';
import Table from '../components/ui/Table';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';

const ROLE_ENDPOINT = { physician: 'physician', nurse: 'nurse', front_desk: 'front-desk' };

export default function Users() {
  const [users, setUsers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ role: 'nurse', userCode: '', fullName: '', email: '', password: '' });

  const load = useCallback(() => {
    api.get('/users?limit=100').then((res) => setUsers(res.items));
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
        <h1 className="text-xl font-semibold text-slate-900">Users</h1>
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
              render: (r) => (
                <button className="text-xs text-brand-600 hover:underline" onClick={() => toggleActive(r)}>
                  {r.isActive ? 'Deactivate' : 'Activate'}
                </button>
              ),
            },
          ]}
        />
      </div>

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
