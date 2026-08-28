import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import Tabs from '../components/ui/Tabs';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Table from '../components/ui/Table';

const SEVERITY_TONE = { mild: 'neutral', moderate: 'warning', severe: 'danger', life_threatening: 'danger' };

export default function PatientProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [patient, setPatient] = useState(null);
  const [tab, setTab] = useState('overview');
  const [startModalOpen, setStartModalOpen] = useState(false);
  // Lifted above the AI Overview tab, including the in-flight guard ref: that tab unmounts on
  // every switch (but PatientProfile doesn't), so a local "isLoading" flag inside the tab would
  // reset on remount and let a switch-away-and-back mid-request kick off a duplicate call.
  // aiOverviewStarted flips true the instant a request starts and is never reset except when
  // the patient itself changes, so re-visiting the tab — even mid-flight — never restarts it.
  const [aiOverview, setAiOverview] = useState({ status: 'idle', summary: null, generatedAt: null, error: null });
  const aiOverviewStarted = useRef(false);

  const loadPatient = useCallback(() => {
    api.get(`/patients/${id}`).then(setPatient);
  }, [id]);

  useEffect(() => {
    loadPatient();
  }, [loadPatient]);

  useEffect(() => {
    setAiOverview({ status: 'idle', summary: null, generatedAt: null, error: null });
    aiOverviewStarted.current = false;
  }, [id]);

  const generateAiOverview = useCallback(() => {
    aiOverviewStarted.current = true;
    setAiOverview((s) => ({ ...s, status: 'loading', error: null }));
    api
      .get(`/patients/${id}/ai-overview`)
      .then((res) => setAiOverview({ status: 'done', summary: res.summary, generatedAt: res.generatedAt, error: null }))
      .catch((err) => setAiOverview({ status: 'error', summary: null, generatedAt: null, error: err.message }));
  }, [id]);

  if (!patient) return <p className="text-slate-500 dark:text-slate-400">Loading…</p>;

  const canStartEncounter = ['admin', 'nurse', 'physician'].includes(user?.role);

  return (
    <div>
      <button onClick={() => navigate('/patients')} className="text-sm text-brand-600 hover:underline">
        ← Back to patients
      </button>

      <div className="mt-2 flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{patient.fullName}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            MRN {patient.mrn} · DOB {new Date(patient.dateOfBirth).toLocaleDateString()} ·{' '}
            <span className="capitalize">{patient.gender ?? '—'}</span>
          </p>
        </div>
        {canStartEncounter && <Button onClick={() => setStartModalOpen(true)}>+ Start encounter</Button>}
      </div>

      <div className="mt-4">
        <Tabs
          tabs={[
            { key: 'overview', label: 'Overview' },
            { key: 'allergies', label: 'Allergies' },
            { key: 'history', label: 'History' },
            { key: 'timeline', label: 'Timeline' },
            { key: 'vitals', label: 'Vitals' },
            { key: 'medications', label: 'Medications' },
            { key: 'documents', label: 'Documents' },
            ...(['admin', 'physician', 'nurse'].includes(user?.role) ? [{ key: 'ai-overview', label: 'AI Overview' }] : []),
          ]}
          active={tab}
          onChange={setTab}
        />
      </div>

      <div className="mt-4">
        {tab === 'overview' && <Overview patient={patient} />}
        {tab === 'allergies' && <Allergies patientId={id} canEdit={['admin', 'physician', 'nurse'].includes(user?.role)} />}
        {tab === 'history' && <HistoryTab patientId={id} canEdit={['admin', 'physician'].includes(user?.role)} />}
        {tab === 'timeline' && <Timeline patientId={id} />}
        {tab === 'vitals' && <VitalsTrends patientId={id} />}
        {tab === 'medications' && <Medications patientId={id} />}
        {tab === 'documents' && (
          <Documents
            patientId={id}
            canUpload={['admin', 'physician', 'nurse', 'front_desk'].includes(user?.role)}
            canDelete={['admin', 'physician'].includes(user?.role)}
          />
        )}
        {tab === 'ai-overview' && (
          <AiOverview state={aiOverview} startedRef={aiOverviewStarted} onGenerate={generateAiOverview} />
        )}
      </div>

      <StartEncounterModal
        open={startModalOpen}
        onClose={() => setStartModalOpen(false)}
        patientId={id}
        onCreated={(encounterId) => navigate(`/encounters/${encounterId}`)}
      />
    </div>
  );
}

function Overview({ patient }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label="Phone" value={patient.phone} />
      <Field label="Email" value={patient.email} />
      <Field label="Address" value={patient.address} />
      <Field label="Status" value={patient.status} />
      <Field label="Emergency contact" value={patient.emergencyContactName} />
      <Field label="Emergency phone" value={patient.emergencyContactPhone} />
      <Field label="Payer" value={patient.payerName} />
      <Field label="Policy number" value={patient.policyNumber} />
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div className="rounded-md border border-slate-200 dark:border-slate-700 bg-white p-3 dark:bg-slate-800">
      <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-0.5 text-sm text-slate-800 dark:text-slate-200">{value || '—'}</div>
    </div>
  );
}

const EMPTY_ALLERGY_FORM = { isDrugAllergy: true, allergen: '', drugClassId: '', reaction: '', severity: 'mild' };

function Allergies({ patientId, canEdit }) {
  const [allergies, setAllergies] = useState([]);
  const [drugClasses, setDrugClasses] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ALLERGY_FORM);

  const load = useCallback(() => {
    api.get(`/patients/${patientId}/allergies`).then(setAllergies);
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.get('/drug-classes').then(setDrugClasses);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    await api.post(`/patients/${patientId}/allergies`, {
      allergen: form.allergen,
      reaction: form.reaction,
      severity: form.severity,
      drugClassId: form.isDrugAllergy && form.drugClassId ? form.drugClassId : undefined,
    });
    setModalOpen(false);
    setForm(EMPTY_ALLERGY_FORM);
    load();
  };

  return (
    <div>
      {canEdit && (
        <Button variant="secondary" onClick={() => setModalOpen(true)} className="mb-3">
          + Add allergy flag
        </Button>
      )}
      <Table
        rows={allergies}
        columns={[
          { key: 'allergen', header: 'Allergen' },
          { key: 'drugClass', header: 'Coded class', render: (r) => r.drugClass?.name ?? '—' },
          { key: 'reaction', header: 'Reaction' },
          {
            key: 'severity',
            header: 'Severity',
            render: (r) => <Badge tone={SEVERITY_TONE[r.severity]}>{r.severity.replace('_', ' ')}</Badge>,
          },
          { key: 'status', header: 'Status' },
        ]}
        emptyMessage="No allergy flags recorded"
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add allergy flag"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit}>Save</Button>
          </>
        }
      >
        <form className="space-y-3" onSubmit={submit}>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, isDrugAllergy: true })}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                form.isDrugAllergy
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-400 dark:hover:bg-slate-600'
              }`}
            >
              Drug allergy
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, isDrugAllergy: false, drugClassId: '' })}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                !form.isDrugAllergy
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-400 dark:hover:bg-slate-600'
              }`}
            >
              Other allergen
            </button>
          </div>

          {form.isDrugAllergy && (
            <Select
              label="Drug class"
              value={form.drugClassId}
              onChange={(e) => {
                const drugClass = drugClasses.find((c) => c.id === e.target.value);
                setForm({ ...form, drugClassId: e.target.value, allergen: drugClass?.name ?? form.allergen });
              }}
            >
              <option value="">Select a drug class…</option>
              {drugClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}

          <Input
            label="Allergen"
            value={form.allergen}
            onChange={(e) => setForm({ ...form, allergen: e.target.value })}
            placeholder={form.isDrugAllergy ? 'e.g. "Penicillin (childhood reaction)"' : undefined}
            required
          />
          <Input label="Reaction" value={form.reaction} onChange={(e) => setForm({ ...form, reaction: e.target.value })} />
          <Select label="Severity" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
            <option value="mild">Mild</option>
            <option value="moderate">Moderate</option>
            <option value="severe">Severe</option>
            <option value="life_threatening">Life-threatening</option>
          </Select>
        </form>
      </Modal>
    </div>
  );
}

const HISTORY_SECTIONS = [
  { key: 'problems', label: 'Problem list', endpoint: 'problems' },
  { key: 'surgical-history', label: 'Surgical history', endpoint: 'surgical-history' },
  { key: 'medical-history', label: 'Medical history', endpoint: 'medical-history' },
  { key: 'family-history', label: 'Family history', endpoint: 'family-history' },
  { key: 'immunizations', label: 'Immunizations', endpoint: 'immunizations' },
];

// Selects in HistoryForm show a default option, but a <select> only fires onChange when the user
// picks a *different* value — leaving a required enum field (type/relation) unset in `form` if the
// default is never touched. Seeding `form` with these defaults whenever the section changes or the
// modal opens is what actually gets them into the submitted payload.
const HISTORY_FORM_DEFAULTS = {
  problems: {},
  'surgical-history': { type: 'procedure' },
  'medical-history': { type: 'illness' },
  'family-history': { relation: 'parent' },
  immunizations: {},
};

function HistoryTab({ patientId, canEdit }) {
  const [section, setSection] = useState('problems');
  const [rows, setRows] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(HISTORY_FORM_DEFAULTS.problems);

  const activeSection = HISTORY_SECTIONS.find((s) => s.key === section);

  const changeSection = (key) => {
    setSection(key);
    // `form` is shared across all sections — without this reset, a field left over from a
    // previous section (or from a previous failed save) leaks into the next section's payload
    // and trips "property X should not exist" validation.
    setForm(HISTORY_FORM_DEFAULTS[key]);
  };

  const load = useCallback(() => {
    api.get(`/patients/${patientId}/${activeSection.endpoint}`).then(setRows);
  }, [patientId, activeSection.endpoint]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    await api.post(`/patients/${patientId}/${activeSection.endpoint}`, form);
    setModalOpen(false);
    setForm(HISTORY_FORM_DEFAULTS[section]);
    load();
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {HISTORY_SECTIONS.map((s) => (
          <button
            key={s.key}
            onClick={() => changeSection(s.key)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              section === s.key
                ? 'bg-brand-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-400 dark:hover:bg-slate-600'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {canEdit && (
        <Button
          variant="secondary"
          onClick={() => {
            setForm(HISTORY_FORM_DEFAULTS[section]);
            setModalOpen(true);
          }}
          className="mb-3"
        >
          + Add entry
        </Button>
      )}

      <HistoryTable section={section} rows={rows} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Add ${activeSection.label.toLowerCase()} entry`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit}>Save</Button>
          </>
        }
      >
        <HistoryForm section={section} form={form} setForm={setForm} onSubmit={submit} />
      </Modal>
    </div>
  );
}

function HistoryTable({ section, rows }) {
  if (section === 'problems') {
    return (
      <Table
        rows={rows}
        columns={[
          { key: 'condition', header: 'Condition' },
          { key: 'icdCode', header: 'ICD code' },
          { key: 'status', header: 'Status', render: (r) => <Badge tone={r.status === 'active' ? 'warning' : 'success'}>{r.status}</Badge> },
        ]}
      />
    );
  }
  if (section === 'surgical-history' || section === 'medical-history') {
    return (
      <Table
        rows={rows}
        columns={[
          { key: 'description', header: 'Description' },
          { key: 'eventDate', header: 'Date', render: (r) => (r.eventDate ? new Date(r.eventDate).toLocaleDateString() : '—') },
          { key: 'facility', header: 'Facility' },
        ]}
      />
    );
  }
  if (section === 'family-history') {
    return (
      <Table
        rows={rows}
        columns={[
          { key: 'relation', header: 'Relation' },
          { key: 'condition', header: 'Condition' },
          { key: 'notes', header: 'Notes' },
        ]}
      />
    );
  }
  return (
    <Table
      rows={rows}
      columns={[
        { key: 'vaccineName', header: 'Vaccine' },
        { key: 'doseNumber', header: 'Dose #' },
        { key: 'administeredDate', header: 'Administered', render: (r) => new Date(r.administeredDate).toLocaleDateString() },
        { key: 'nextDueDate', header: 'Next due', render: (r) => (r.nextDueDate ? new Date(r.nextDueDate).toLocaleDateString() : '—') },
      ]}
    />
  );
}

function HistoryForm({ section, form, setForm, onSubmit }) {
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  if (section === 'problems') {
    return (
      <form className="space-y-3" onSubmit={onSubmit}>
        <Input label="Condition" value={form.condition || ''} onChange={set('condition')} required />
        <Input label="ICD code" value={form.icdCode || ''} onChange={set('icdCode')} />
        <Input label="Onset date" type="date" value={form.onsetDate || ''} onChange={set('onsetDate')} />
      </form>
    );
  }
  if (section === 'surgical-history' || section === 'medical-history') {
    return (
      <form className="space-y-3" onSubmit={onSubmit}>
        <Select label="Type" value={form.type || (section === 'surgical-history' ? 'procedure' : 'illness')} onChange={set('type')}>
          {section === 'surgical-history' ? (
            <option value="procedure">Procedure</option>
          ) : (
            <>
              <option value="hospitalization">Hospitalization</option>
              <option value="illness">Illness</option>
              <option value="other">Other</option>
            </>
          )}
        </Select>
        <Input label="Description" value={form.description || ''} onChange={set('description')} required />
        <Input label="Date" type="date" value={form.eventDate || ''} onChange={set('eventDate')} />
        <Input label="Facility" value={form.facility || ''} onChange={set('facility')} />
      </form>
    );
  }
  if (section === 'family-history') {
    return (
      <form className="space-y-3" onSubmit={onSubmit}>
        <Select label="Relation" value={form.relation || 'parent'} onChange={set('relation')}>
          {['spouse', 'parent', 'child', 'sibling', 'guardian', 'friend', 'other'].map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
        <Input label="Condition" value={form.condition || ''} onChange={set('condition')} required />
        <Input label="Notes" value={form.notes || ''} onChange={set('notes')} />
      </form>
    );
  }
  return (
    <form className="space-y-3" onSubmit={onSubmit}>
      <Input label="Vaccine name" value={form.vaccineName || ''} onChange={set('vaccineName')} required />
      <Input
        label="Dose #"
        type="number"
        value={form.doseNumber || ''}
        onChange={(e) => setForm({ ...form, doseNumber: e.target.value ? Number(e.target.value) : undefined })}
      />
      <Input label="Administered date" type="date" value={form.administeredDate || ''} onChange={set('administeredDate')} required />
      <Input label="Next due date" type="date" value={form.nextDueDate || ''} onChange={set('nextDueDate')} />
    </form>
  );
}

function Timeline({ patientId }) {
  const [events, setEvents] = useState([]);

  useEffect(() => {
    api.get(`/patients/${patientId}/timeline`).then(setEvents);
  }, [patientId]);

  if (events.length === 0) return <p className="text-sm text-slate-500 dark:text-slate-400">No timeline events yet.</p>;

  return (
    <ol className="space-y-3 border-l-2 border-slate-200 dark:border-slate-700 pl-4">
      {events.map((e) => (
        <li key={`${e.type}-${e.id}`} className="relative">
          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-brand-600" />
          <div className="text-xs text-slate-400">{new Date(e.date).toLocaleString()}</div>
          <div className="text-sm font-medium text-slate-800 dark:text-slate-200 capitalize">
            {e.type} <Badge tone="neutral">{e.type}</Badge>
          </div>
          <div className="text-sm text-slate-600 dark:text-slate-400">{e.summary}</div>
          {e.assessment && <div className="text-xs text-slate-500 dark:text-slate-400">Assessment: {e.assessment}</div>}
        </li>
      ))}
    </ol>
  );
}

function VitalsTrends({ patientId }) {
  const [readings, setReadings] = useState(null);

  useEffect(() => {
    api.get(`/patients/${patientId}/vitals-history`).then(setReadings);
  }, [patientId]);

  if (readings === null) return <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>;
  if (readings.length === 0) return <p className="text-sm text-slate-500 dark:text-slate-400">No vitals recorded yet.</p>;

  const chartData = readings.map((r) => ({
    date: new Date(r.recordedAt).toLocaleDateString(),
    'BP Systolic': r.bloodPressureSystolic,
    'BP Diastolic': r.bloodPressureDiastolic,
    Pulse: r.pulse,
  }));

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <h3 className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-200">Blood pressure &amp; pulse trend</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.3} />
          <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <Tooltip contentStyle={{ fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="BP Systolic" stroke="#0d9488" strokeWidth={2} connectNulls dot={{ r: 3 }} />
          <Line type="monotone" dataKey="BP Diastolic" stroke="#f59e0b" strokeWidth={2} connectNulls dot={{ r: 3 }} />
          <Line type="monotone" dataKey="Pulse" stroke="#10b981" strokeWidth={2} connectNulls dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>

      <Table
        rows={readings}
        columns={[
          { key: 'recordedAt', header: 'Date', render: (r) => new Date(r.recordedAt).toLocaleString() },
          { key: 'bloodPressureSystolic', header: 'BP', render: (r) => (r.bloodPressureSystolic ? `${r.bloodPressureSystolic}/${r.bloodPressureDiastolic}` : '—') },
          { key: 'pulse', header: 'Pulse', render: (r) => r.pulse ?? '—' },
          { key: 'temperatureCelsius', header: 'Temp (°C)', render: (r) => r.temperatureCelsius ?? '—' },
          { key: 'weightKg', header: 'Weight (kg)', render: (r) => r.weightKg ?? '—' },
          { key: 'bmi', header: 'BMI', render: (r) => r.bmi ?? '—' },
        ]}
        emptyMessage="No vitals recorded"
      />
    </div>
  );
}

function Medications({ patientId }) {
  const [prescriptions, setPrescriptions] = useState([]);

  useEffect(() => {
    api.get(`/patients/${patientId}/medications`).then(setPrescriptions);
  }, [patientId]);

  if (prescriptions.length === 0) return <p className="text-sm text-slate-500 dark:text-slate-400">No medication history yet.</p>;

  return (
    <div className="space-y-3">
      {prescriptions.map((rx) => (
        <div key={rx.id} className="rounded-md border border-slate-200 dark:border-slate-700 bg-white p-3 dark:bg-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">Dr. {rx.physician.fullName}</span>
            <Badge tone={rx.status === 'active' ? 'success' : 'neutral'}>{rx.status}</Badge>
          </div>
          <div className="text-xs text-slate-400">{new Date(rx.createdAt).toLocaleString()}</div>
          <ul className="mt-2 space-y-1 text-sm text-slate-700 dark:text-slate-300">
            {rx.items.map((item) => (
              <li key={item.id}>
                {item.drug.name} — {item.dosage}, {item.frequency}, {item.duration} ({item.route})
              </li>
            ))}
          </ul>
          <a
            className="mt-2 inline-block text-xs text-brand-600 hover:underline cursor-pointer"
            onClick={() => api.downloadFile(`/prescriptions/${rx.id}/pdf`, `prescription-${rx.id}.pdf`)}
          >
            Download PDF
          </a>
        </div>
      ))}
    </div>
  );
}

const ATTACHMENT_TYPE_LABEL = { lab_report: 'Lab report', imaging: 'Imaging', referral: 'Referral', other: 'Other' };

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Documents({ patientId, canUpload, canDelete }) {
  const [attachments, setAttachments] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [type, setType] = useState('other');
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get(`/patients/${patientId}/attachments`).then(setAttachments);
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  const resetForm = () => {
    setFile(null);
    setType('other');
    setNotes('');
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Choose a file first.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', type);
      if (notes) formData.append('notes', notes);
      await api.uploadFile(`/patients/${patientId}/attachments`, formData);
      setModalOpen(false);
      resetForm();
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const remove = async (attachmentId) => {
    await api.delete(`/patients/${patientId}/attachments/${attachmentId}`);
    load();
  };

  return (
    <div>
      {canUpload && (
        <Button
          variant="secondary"
          onClick={() => {
            resetForm();
            setModalOpen(true);
          }}
          className="mb-3"
        >
          + Upload document
        </Button>
      )}
      <Table
        rows={attachments}
        columns={[
          { key: 'originalName', header: 'Name' },
          { key: 'type', header: 'Type', render: (r) => ATTACHMENT_TYPE_LABEL[r.type] ?? r.type },
          { key: 'sizeBytes', header: 'Size', render: (r) => formatFileSize(r.sizeBytes) },
          { key: 'uploadedBy', header: 'Uploaded by', render: (r) => r.uploadedBy?.fullName ?? '—' },
          { key: 'createdAt', header: 'Date', render: (r) => new Date(r.createdAt).toLocaleString() },
          {
            key: 'actions',
            header: '',
            render: (r) => (
              <div className="flex gap-3">
                <a
                  className="text-xs text-brand-600 hover:underline cursor-pointer"
                  onClick={() => api.downloadFile(`/patients/${patientId}/attachments/${r.id}/download`, r.originalName)}
                >
                  Download
                </a>
                {canDelete && (
                  <a className="text-xs text-red-600 hover:underline cursor-pointer" onClick={() => remove(r.id)}>
                    Delete
                  </a>
                )}
              </div>
            ),
          },
        ]}
        emptyMessage="No documents uploaded yet"
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Upload document"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={uploading}>
              {uploading ? 'Uploading…' : 'Upload'}
            </Button>
          </>
        }
      >
        <form className="space-y-3" onSubmit={submit}>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">File</label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.tiff"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-700 dark:text-slate-300"
            />
          </div>
          <Select label="Type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="lab_report">Lab report</option>
            <option value="imaging">Imaging</option>
            <option value="referral">Referral</option>
            <option value="other">Other</option>
          </Select>
          <Input label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          {error && <p className="text-sm text-red-600">{error}</p>}
        </form>
      </Modal>
    </div>
  );
}

function AiOverview({ state, startedRef, onGenerate }) {
  useEffect(() => {
    // startedRef is owned by the parent and survives this component unmounting/remounting on
    // tab switches, so a request already in flight (or done) is never restarted here.
    if (!startedRef.current) onGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="max-w-2xl rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">AI overview</h3>
        <Button variant="secondary" onClick={onGenerate} disabled={state.status === 'loading'}>
          {state.status === 'loading' ? 'Generating…' : 'Regenerate'}
        </Button>
      </div>

      {(state.status === 'loading' || state.status === 'idle') && (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Summarizing chart…</p>
      )}

      {state.status === 'error' && (
        <div className="mt-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-700 dark:bg-red-900/30 dark:text-red-300">
          {state.error}
        </div>
      )}

      {state.status === 'done' && (
        <>
          <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{state.summary}</p>
          <p className="mt-3 text-xs text-slate-400">
            Generated {new Date(state.generatedAt).toLocaleString()} · AI-generated — verify against the chart before
            relying on it clinically.
          </p>
        </>
      )}
    </div>
  );
}

function StartEncounterModal({ open, onClose, patientId, onCreated }) {
  const [physicians, setPhysicians] = useState([]);
  const [physicianId, setPhysicianId] = useState('');
  const [visitType, setVisitType] = useState('new');

  useEffect(() => {
    if (open) api.get('/physicians').then((list) => {
      setPhysicians(list);
      if (list[0]) setPhysicianId(list[0].id);
    });
  }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    const encounter = await api.post('/encounters', {
      patientId,
      physicianId,
      visitDate: new Date().toISOString().slice(0, 10),
      visitType,
    });
    onClose();
    onCreated(encounter.id);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Start encounter"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>Start</Button>
        </>
      }
    >
      <form className="space-y-3" onSubmit={submit}>
        <Select label="Physician" value={physicianId} onChange={(e) => setPhysicianId(e.target.value)}>
          {physicians.map((p) => (
            <option key={p.id} value={p.id}>
              Dr. {p.fullName}
            </option>
          ))}
        </Select>
        <Select label="Visit type" value={visitType} onChange={(e) => setVisitType(e.target.value)}>
          <option value="new">New</option>
          <option value="follow_up">Follow-up</option>
        </Select>
      </form>
    </Modal>
  );
}
