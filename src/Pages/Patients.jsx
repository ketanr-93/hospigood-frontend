import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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

const NAME_REGEX = /^[A-Za-z\s]+$/;
const PHONE_DIGITS_REGEX = /^\d{10}$/;

// Kept short and India-first since the clinic seed data and default timezone are India-based —
// extend this list if a clinic actually needs another country code.
const COUNTRY_CODES = ['+91', '+1', '+44', '+971', '+65', '+61'];

const patientSchema = z.object({
  fullName: z
    .string()
    .min(1, 'Full name is required')
    .regex(NAME_REGEX, 'Full name can only contain letters and spaces'),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  phoneCountryCode: z.string(),
  phone: z
    .string()
    .optional()
    .or(z.literal(''))
    .refine((v) => !v || PHONE_DIGITS_REGEX.test(v), 'Enter a 10-digit phone number'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  emergencyContactName: z.string().optional().or(z.literal('')),
  emergencyContactCountryCode: z.string(),
  emergencyContactPhone: z
    .string()
    .optional()
    .or(z.literal(''))
    .refine((v) => !v || PHONE_DIGITS_REGEX.test(v), 'Enter a 10-digit phone number'),
});

export default function Patients() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], pagination: {} });
  const [modalOpen, setModalOpen] = useState(Boolean(location.state?.openCreate));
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
  } = useForm({
    resolver: zodResolver(patientSchema),
    defaultValues: { phoneCountryCode: '+91', emergencyContactCountryCode: '+91' },
  });

  const fullNameField = register('fullName');
  const phoneField = register('phone');
  const emergencyContactPhoneField = register('emergencyContactPhone');

  const watchedName = watch('fullName');
  const watchedPhone = watch('phone');
  const watchedPhoneCountryCode = watch('phoneCountryCode');

  useEffect(() => {
    if (!modalOpen || (!watchedName && !watchedPhone)) {
      setDuplicates([]);
      return;
    }
    const timeout = setTimeout(() => {
      const params = new URLSearchParams();
      if (watchedName) params.set('name', watchedName);
      // Duplicate-check matches the stored phone exactly, which now includes the country code.
      if (watchedPhone) params.set('phone', `${watchedPhoneCountryCode}${watchedPhone}`);
      api.get(`/patients/duplicate-check?${params.toString()}`).then(setDuplicates).catch(() => setDuplicates([]));
    }, 400);
    return () => clearTimeout(timeout);
  }, [watchedName, watchedPhone, watchedPhoneCountryCode, modalOpen]);

  const onSubmit = async (values) => {
    const { phoneCountryCode, emergencyContactCountryCode, ...rest } = values;
    const payload = Object.fromEntries(
      Object.entries({
        ...rest,
        phone: rest.phone ? `${phoneCountryCode}${rest.phone}` : '',
        emergencyContactPhone: rest.emergencyContactPhone ? `${emergencyContactCountryCode}${rest.emergencyContactPhone}` : '',
      }).filter(([, v]) => v !== ''),
    );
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
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Patients</h1>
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
          <Input
            label="Full name"
            error={errors.fullName?.message}
            pattern="[A-Za-z\s]+"
            {...fullNameField}
            onChange={(e) => {
              e.target.value = e.target.value.replace(/[^A-Za-z\s]/g, '');
              fullNameField.onChange(e);
            }}
          />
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
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Phone</label>
              <div className="flex gap-2">
                <div className="w-28 shrink-0">
                  <Select {...register('phoneCountryCode')}>
                    {COUNTRY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </Select>
                </div>
                <Input
                  inputMode="numeric"
                  placeholder="10-digit number"
                  {...phoneField}
                  onChange={(e) => {
                    // No native maxLength here on purpose — it would truncate the raw (pre-filter)
                    // string first, so pasted text with non-digits mixed in loses real digits
                    // before this filter ever sees them. The slice(0, 10) below is the only cap.
                    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
                    phoneField.onChange(e);
                  }}
                />
              </div>
              {errors.phone && <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{errors.phone.message}</span>}
            </div>
            <Input label="Email" error={errors.email?.message} {...register('email')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Emergency contact name" {...register('emergencyContactName')} />
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Emergency contact phone</label>
              <div className="flex gap-2">
                <div className="w-28 shrink-0">
                  <Select {...register('emergencyContactCountryCode')}>
                    {COUNTRY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </Select>
                </div>
                <Input
                  inputMode="numeric"
                  placeholder="10-digit number"
                  {...emergencyContactPhoneField}
                  onChange={(e) => {
                    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
                    emergencyContactPhoneField.onChange(e);
                  }}
                />
              </div>
              {errors.emergencyContactPhone && (
                <span className="mt-1 block text-xs text-red-600 dark:text-red-400">{errors.emergencyContactPhone.message}</span>
              )}
            </div>
          </div>

          {duplicates.length > 0 && (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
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
