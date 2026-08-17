import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import Table from '../components/ui/Table';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Pagination from '../components/ui/Pagination';
import Badge from '../components/ui/Badge';

const patientSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  emergencyContactName: z.string().optional().or(z.literal('')),
  emergencyContactPhone: z.string().optional().or(z.literal('')),
});

export default function Patients() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], pagination: {} });
  const [modalOpen, setModalOpen] = useState(false);
  const [duplicates, setDuplicates] = useState([]);

  const canCreate = user?.role === 'admin' || user?.role === 'front_desk';

  const load = useCallback(() => {
    api.get(`/patients?page=${page}&limit=10${search ? `&search=${encodeURIComponent(search)}` : ''}`).then(setData);
  }, [page, search]);

  useEffect(() => {
    load();
  }, [load]);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(patientSchema) });

  const watchedName = watch('fullName');
  const watchedPhone = watch('phone');

  useEffect(() => {
    if (!modalOpen || (!watchedName && !watchedPhone)) {
      setDuplicates([]);
      return;
    }
    const timeout = setTimeout(() => {
      const params = new URLSearchParams();
      if (watchedName) params.set('name', watchedName);
      if (watchedPhone) params.set('phone', watchedPhone);
      api.get(`/patients/duplicate-check?${params.toString()}`).then(setDuplicates).catch(() => setDuplicates([]));
    }, 400);
    return () => clearTimeout(timeout);
  }, [watchedName, watchedPhone, modalOpen]);

  const onSubmit = async (values) => {
    const payload = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== ''));
    const created = await api.post('/patients', payload);
    setModalOpen(false);
    reset();
    setDuplicates([]);
    load();
    navigate(`/patients/${created.id}`);
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900">Patients</h1>
        {canCreate && <Button onClick={() => setModalOpen(true)}>+ Register patient</Button>}
      </div>

      <div className="mt-4 max-w-sm">
        <Input
          placeholder="Search by name, MRN, or phone"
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
          onRowClick={(row) => navigate(`/patients/${row.id}`)}
          columns={[
            { key: 'mrn', header: 'MRN' },
            { key: 'fullName', header: 'Name' },
            { key: 'dateOfBirth', header: 'DOB', render: (r) => new Date(r.dateOfBirth).toLocaleDateString() },
            { key: 'phone', header: 'Phone' },
            {
              key: 'status',
              header: 'Status',
              render: (r) => <Badge tone={r.status === 'active' ? 'success' : 'neutral'}>{r.status}</Badge>,
            },
          ]}
        />
        <Pagination page={data.pagination?.page ?? 1} totalPages={data.pagination?.totalPages ?? 1} onChange={setPage} />
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Register new patient"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Register'}
            </Button>
          </>
        }
      >
        <form className="space-y-3" onSubmit={handleSubmit(onSubmit)} noValidate>
          <Input label="Full name" error={errors.fullName?.message} {...register('fullName')} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Date of birth" type="date" error={errors.dateOfBirth?.message} {...register('dateOfBirth')} />
            <Select label="Gender" {...register('gender')}>
              <option value="">—</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Phone" error={errors.phone?.message} {...register('phone')} />
            <Input label="Email" error={errors.email?.message} {...register('email')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Emergency contact name" {...register('emergencyContactName')} />
            <Input label="Emergency contact phone" {...register('emergencyContactPhone')} />
          </div>

          {duplicates.length > 0 && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
              <p className="font-medium">Possible existing patient(s) — please confirm this is a new patient:</p>
              <ul className="mt-1 list-disc pl-5">
                {duplicates.map((d) => (
                  <li key={d.id}>
                    {d.fullName} — MRN {d.mrn} — DOB {new Date(d.dateOfBirth).toLocaleDateString()}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
