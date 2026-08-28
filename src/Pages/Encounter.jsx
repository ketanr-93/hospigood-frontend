import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';

export default function Encounter() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [encounter, setEncounter] = useState(null);

  const load = useCallback(() => {
    api.get(`/encounters/${id}`).then(setEncounter);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!encounter) return <p className="text-slate-500 dark:text-slate-400">Loading…</p>;

  const canDocument = ['admin', 'physician', 'nurse'].includes(user?.role);
  const canPrescribe = ['admin', 'physician'].includes(user?.role);
  const canClose = ['admin', 'physician'].includes(user?.role);

  return (
    <div className="space-y-6">
      <div>
        <button onClick={() => navigate(`/patients/${encounter.patient.id}`)} className="text-sm text-brand-600 hover:underline">
          ← Back to {encounter.patient.fullName}
        </button>
        <div className="mt-1 flex items-center justify-between">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {encounter.visitType.replace('_', ' ')} visit — {new Date(encounter.visitDate).toLocaleDateString()}
          </h1>
          <div className="flex items-center gap-3">
            <Badge tone={encounter.status === 'open' ? 'warning' : 'success'}>{encounter.status}</Badge>
            {canClose && encounter.status === 'open' && (
              <Button
                variant="secondary"
                onClick={async () => {
                  await api.post(`/encounters/${id}/close`);
                  load();
                }}
              >
                Close encounter
              </Button>
            )}
          </div>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Patient: {encounter.patient.fullName} ({encounter.patient.mrn}) · Physician: Dr. {encounter.physician.fullName}
        </p>
      </div>

      {canDocument && <VitalsSection encounterId={id} vitals={encounter.vitals} onSaved={load} />}
      {canDocument && (
        <ProgressNoteSection encounterId={id} note={encounter.progressNote} role={user?.role} onSaved={load} />
      )}
      {canPrescribe && <PrescriptionsSection encounterId={id} encounterStatus={encounter.status} prescriptions={encounter.prescriptions} onSaved={load} />}
    </div>
  );
}

function VitalsSection({ encounterId, vitals, onSaved }) {
  const [form, setForm] = useState({
    bloodPressureSystolic: vitals?.bloodPressureSystolic ?? '',
    bloodPressureDiastolic: vitals?.bloodPressureDiastolic ?? '',
    pulse: vitals?.pulse ?? '',
    temperatureCelsius: vitals?.temperatureCelsius ?? '',
    weightKg: vitals?.weightKg ?? '',
    heightCm: vitals?.heightCm ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const payload = Object.fromEntries(
      Object.entries(form)
        .filter(([, v]) => v !== '')
        .map(([k, v]) => [k, Number(v)]),
    );
    try {
      await api.post(`/encounters/${encounterId}/vitals`, payload);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Vitals</h2>
      <form className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3" onSubmit={submit}>
        <Input label="BP Systolic" type="number" min="40" max="300" value={form.bloodPressureSystolic} onChange={(e) => setForm({ ...form, bloodPressureSystolic: e.target.value })} />
        <Input label="BP Diastolic" type="number" min="20" max="200" value={form.bloodPressureDiastolic} onChange={(e) => setForm({ ...form, bloodPressureDiastolic: e.target.value })} />
        <Input label="Pulse" type="number" min="20" max="250" value={form.pulse} onChange={(e) => setForm({ ...form, pulse: e.target.value })} />
        <Input label="Temp (°C)" type="number" step="0.1" min="25" max="45" value={form.temperatureCelsius} onChange={(e) => setForm({ ...form, temperatureCelsius: e.target.value })} />
        <Input label="Weight (kg)" type="number" step="0.1" min="0.5" max="400" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} />
        <Input label="Height (cm)" type="number" step="0.1" min="20" max="280" value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: e.target.value })} />
        <div className="col-span-full">
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save vitals'}
          </Button>
          {vitals?.bmi && <span className="ml-3 text-sm text-slate-500 dark:text-slate-400">BMI: {vitals.bmi}</span>}
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </div>
      </form>
    </section>
  );
}

function ProgressNoteSection({ encounterId, note, role, onSaved }) {
  const [form, setForm] = useState({
    subjective: note?.subjective ?? '',
    objective: note?.objective ?? '',
    assessment: note?.assessment ?? '',
    plan: note?.plan ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const physicianOnly = role === 'nurse';

  useEffect(() => {
    setForm({
      subjective: note?.subjective ?? '',
      objective: note?.objective ?? '',
      assessment: note?.assessment ?? '',
      plan: note?.plan ?? '',
    });
  }, [note]);

  const pullForward = async () => {
    const source = await api.get(`/encounters/${encounterId}/pull-forward-source`);
    if (source.progressNote) {
      setForm({
        subjective: source.progressNote.subjective ?? '',
        objective: source.progressNote.objective ?? '',
        assessment: source.progressNote.assessment ?? '',
        plan: source.progressNote.plan ?? '',
      });
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = physicianOnly ? { subjective: form.subjective, objective: form.objective } : form;
      await api.post(`/encounters/${encounterId}/notes`, payload);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Progress note (SOAP)</h2>
        <button type="button" onClick={pullForward} className="text-xs text-brand-600 hover:underline">
          Pull forward from last visit
        </button>
      </div>
      <form className="mt-3 space-y-3" onSubmit={submit}>
        <TextArea label="Subjective" value={form.subjective} onChange={(v) => setForm({ ...form, subjective: v })} />
        <TextArea label="Objective" value={form.objective} onChange={(v) => setForm({ ...form, objective: v })} />
        <TextArea
          label="Assessment"
          value={form.assessment}
          onChange={(v) => setForm({ ...form, assessment: v })}
          disabled={physicianOnly}
        />
        <TextArea label="Plan" value={form.plan} onChange={(v) => setForm({ ...form, plan: v })} disabled={physicianOnly} />
        {physicianOnly && <p className="text-xs text-slate-500 dark:text-slate-400">Assessment and plan can only be written by a physician.</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save note'}
        </Button>
      </form>
    </section>
  );
}

function TextArea({ label, value, onChange, disabled }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700 dark:text-slate-300">{label}</span>
      <textarea
        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:bg-slate-50 disabled:text-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-900 dark:disabled:text-slate-600"
        rows={2}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function PrescriptionsSection({ encounterId, encounterStatus, prescriptions, onSaved }) {
  const [creating, setCreating] = useState(false);

  const createPrescription = async () => {
    setCreating(true);
    try {
      await api.post(`/encounters/${encounterId}/prescriptions`, {});
      onSaved();
    } finally {
      setCreating(false);
    }
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Prescriptions</h2>
        {encounterStatus === 'open' && (
          <Button variant="secondary" onClick={createPrescription} disabled={creating}>
            {creating ? 'Creating…' : '+ New prescription'}
          </Button>
        )}
      </div>
      <div className="mt-3 space-y-4">
        {prescriptions.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No prescriptions yet for this encounter.</p>}
        {prescriptions.map((rx) => (
          <PrescriptionCard key={rx.id} prescription={rx} onSaved={onSaved} />
        ))}
      </div>
    </section>
  );
}

function PrescriptionCard({ prescription, onSaved }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [drugs, setDrugs] = useState([]);
  const [form, setForm] = useState({ drugId: '', dosage: '', frequency: '', duration: '', route: 'oral', instructions: '' });
  const [warning, setWarning] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (modalOpen) api.get('/drugs').then(setDrugs);
  }, [modalOpen]);

  const submit = async (e, acknowledgeWarning = false) => {
    e?.preventDefault();
    setError('');
    try {
      const result = await api.post(`/prescriptions/${prescription.id}/items`, { ...form, acknowledgeWarning });
      if (result.requiresAcknowledgement) {
        setWarning(result.warnings);
        return;
      }
      setModalOpen(false);
      setWarning(null);
      setForm({ drugId: '', dosage: '', frequency: '', duration: '', route: 'oral', instructions: '' });
      onSaved();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="rounded-md border border-slate-200 p-3 dark:border-slate-700">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-600 dark:text-slate-400">Prescription {prescription.id.slice(0, 8)}</span>
        <div className="flex items-center gap-2">
          <Badge tone={prescription.status === 'active' ? 'success' : 'neutral'}>{prescription.status}</Badge>
          <button
            className="text-xs text-brand-600 hover:underline"
            onClick={() => api.downloadFile(`/prescriptions/${prescription.id}/pdf`, `prescription-${prescription.id}.pdf`)}
          >
            PDF
          </button>
          <button className="text-xs text-brand-600 hover:underline" onClick={() => setModalOpen(true)}>
            + Add item
          </button>
        </div>
      </div>
      <ul className="mt-2 space-y-1 text-sm text-slate-700 dark:text-slate-300">
        {prescription.items.map((item) => (
          <li key={item.id}>
            {item.drug.name} — {item.dosage}, {item.frequency}, {item.duration} ({item.route})
          </li>
        ))}
      </ul>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setWarning(null);
        }}
        title="Add prescription item"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            {warning ? (
              <Button variant="danger" onClick={(e) => submit(e, true)}>
                Acknowledge &amp; prescribe anyway
              </Button>
            ) : (
              <Button onClick={submit}>Add</Button>
            )}
          </>
        }
      >
        <form className="space-y-3" onSubmit={submit}>
          <Select label="Drug" value={form.drugId} onChange={(e) => setForm({ ...form, drugId: e.target.value })} required>
            <option value="">Select a drug</option>
            {drugs.map((d) => {
              const classNames = d.classes?.map((c) => c.drugClass.name).join(', ');
              return (
                <option key={d.id} value={d.id}>
                  {d.name} {d.genericName ? `(${d.genericName})` : ''}
                  {classNames ? ` — ${classNames}` : ''}
                </option>
              );
            })}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Dosage" value={form.dosage} onChange={(e) => setForm({ ...form, dosage: e.target.value })} placeholder="500mg" />
            <Select label="Route" value={form.route} onChange={(e) => setForm({ ...form, route: e.target.value })}>
              {['oral', 'topical', 'intravenous', 'intramuscular', 'subcutaneous', 'inhaled', 'other'].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Frequency" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })} placeholder="twice daily" />
            <Input label="Duration" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="5 days" />
          </div>
          <Input label="Instructions" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />

          {warning && (
            <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              <p className="font-semibold">⚠ Safety warning</p>
              <ul className="mt-1 list-disc pl-5">
                {warning.map((w, i) => (
                  <li key={i}>
                    <span className="font-medium">{w.type === 'interaction' ? 'Drug interaction' : 'Allergy'} ({w.severity}):</span>{' '}
                    {w.warningText}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
      </Modal>
    </div>
  );
}
