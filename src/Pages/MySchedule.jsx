import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import Button from '../components/ui/Button';
import { AvailabilityRows, useAvailabilityEditor } from '../components/AvailabilityEditor';

export default function MySchedule() {
  const { user } = useAuth();
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'not-found'
  const [physicianId, setPhysicianId] = useState(null);
  const [physicianName, setPhysicianName] = useState('');
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    // GET /physicians doesn't have a "find my own record" endpoint — matched client-side via the
    // shared userId field, same approach used on the admin-facing Users page.
    api.get('/physicians').then((list) => {
      const mine = list.find((p) => p.userId === user?.userId);
      if (mine) {
        setPhysicianId(mine.id);
        setPhysicianName(mine.fullName);
        setStatus('ready');
      } else {
        setStatus('not-found');
      }
    });
  }, [user]);

  const { rows, loading, saving, error, updateRow, submit } = useAvailabilityEditor(physicianId);

  const handleSave = async (e) => {
    e.preventDefault();
    setSavedMessage('');
    const ok = await submit();
    if (ok) setSavedMessage('Your availability has been updated.');
  };

  if (status === 'loading') return <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>;
  if (status === 'not-found') {
    return <p className="text-sm text-slate-500 dark:text-slate-400">No physician profile is linked to your account.</p>;
  }

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">My availability</h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Dr. {physicianName} — set the days and hours you're available for appointments.
      </p>

      <div className="mt-4 max-w-2xl rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        {loading ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>
        ) : (
          <form className="space-y-2" onSubmit={handleSave}>
            <AvailabilityRows rows={rows} updateRow={updateRow} />
            {error && <p className="text-sm text-red-600">{error}</p>}
            {savedMessage && <p className="text-sm text-emerald-600 dark:text-emerald-400">{savedMessage}</p>}
            <div className="pt-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
