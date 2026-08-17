import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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

  const loadPatient = useCallback(() => {
    api.get(`/patients/${id}`).then(setPatient);
  }, [id]);

  useEffect(() => {
    loadPatient();
  }, [loadPatient]);

  if (!patient) return <p className="text-slate-500">Loading…</p>;

  const canStartEncounter = ['admin', 'front_desk', 'nurse', 'physician'].includes(user?.role);

  return (
    <div>
      <button onClick={() => navigate('/patients')} className="text-sm text-brand-600 hover:underline">
        ← Back to patients
      </button>

      <div className="mt-2 flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{patient.fullName}</h1>
          <p className="text-sm text-slate-500">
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
            { key: 'medications', label: 'Medications' },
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
        {tab === 'medications' && <Medications patientId={id} />}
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
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 text-sm text-slate-800">{value || '—'}</div>
    </div>
  );
}

function Allergies({ patientId, canEdit }) {
  const [allergies, setAllergies] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ allergen: '', reaction: '', severity: 'mild' });

  const load = useCallback(() => {
    api.get(`/patients/${patientId}/allergies`).then(setAllergies);
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    await api.post(`/patients/${patientId}/allergies`, form);
    setModalOpen(false);
    setForm({ allergen: '', reaction: '', severity: 'mild' });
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
          <Input label="Allergen" value={form.allergen} onChange={(e) => setForm({ ...form, allergen: e.target.value })} required />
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

function HistoryTab({ patientId, canEdit }) {
  const [section, setSection] = useState('problems');
  const [rows, setRows] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({});

  const activeSection = HISTORY_SECTIONS.find((s) => s.key === section);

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
    setForm({});
    load();
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {HISTORY_SECTIONS.map((s) => (
          <button
            key={s.key}
            onClick={() => setSection(s.key)}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              section === s.key ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {canEdit && (
        <Button variant="secondary" onClick={() => setModalOpen(true)} className="mb-3">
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
      <Input label="Dose #" type="number" value={form.doseNumber || ''} onChange={set('doseNumber')} />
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

  if (events.length === 0) return <p className="text-sm text-slate-500">No timeline events yet.</p>;

  return (
    <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
      {events.map((e) => (
        <li key={`${e.type}-${e.id}`} className="relative">
          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-brand-600" />
          <div className="text-xs text-slate-400">{new Date(e.date).toLocaleString()}</div>
          <div className="text-sm font-medium text-slate-800 capitalize">
            {e.type} <Badge tone="neutral">{e.type}</Badge>
          </div>
          <div className="text-sm text-slate-600">{e.summary}</div>
          {e.assessment && <div className="text-xs text-slate-500">Assessment: {e.assessment}</div>}
        </li>
      ))}
    </ol>
  );
}

function Medications({ patientId }) {
  const [prescriptions, setPrescriptions] = useState([]);

  useEffect(() => {
    api.get(`/patients/${patientId}/medications`).then(setPrescriptions);
  }, [patientId]);

  if (prescriptions.length === 0) return <p className="text-sm text-slate-500">No medication history yet.</p>;

  return (
    <div className="space-y-3">
      {prescriptions.map((rx) => (
        <div key={rx.id} className="rounded-md border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-800">Dr. {rx.physician.fullName}</span>
            <Badge tone={rx.status === 'active' ? 'success' : 'neutral'}>{rx.status}</Badge>
          </div>
          <div className="text-xs text-slate-400">{new Date(rx.createdAt).toLocaleString()}</div>
          <ul className="mt-2 space-y-1 text-sm text-slate-700">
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
