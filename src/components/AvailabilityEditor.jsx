import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import Input from './ui/Input';

export const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
export const DAY_LABELS = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
};

const DEFAULT_ROW = (dayOfWeek) => ({ dayOfWeek, enabled: false, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 15 });

/**
 * Shared state/logic behind the day-by-day availability form — used both by the admin-facing
 * modal (Users page, editing any physician) and the physician's own self-service page, so the
 * fetch/validate/save behavior can't drift between the two entry points.
 */
export function useAvailabilityEditor(physicianId) {
  const [rows, setRows] = useState(DAYS.map(DEFAULT_ROW));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!physicianId) return;
    setLoading(true);
    setError('');
    api
      .get(`/physicians/${physicianId}/availability`)
      .then((existing) => {
        setRows(
          DAYS.map((day) => {
            const match = existing.find((e) => e.dayOfWeek === day);
            return match
              ? {
                  dayOfWeek: day,
                  enabled: true,
                  startTime: match.startTime,
                  endTime: match.endTime,
                  slotDurationMinutes: match.slotDurationMinutes,
                }
              : DEFAULT_ROW(day);
          }),
        );
      })
      .finally(() => setLoading(false));
  }, [physicianId]);

  const updateRow = (day, patch) => setRows((rs) => rs.map((r) => (r.dayOfWeek === day ? { ...r, ...patch } : r)));

  /** Returns true on success, false on validation/save failure (error state is already set). */
  const submit = async () => {
    setError('');
    const enabledRows = rows.filter((r) => r.enabled);
    for (const r of enabledRows) {
      if (r.startTime >= r.endTime) {
        setError(`${DAY_LABELS[r.dayOfWeek]}: start time must be before end time.`);
        return false;
      }
    }
    setSaving(true);
    try {
      // setAvailability does a full delete-then-recreate for this physician — sending only the
      // enabled days is correct: an unlisted day simply has no availability row, which the
      // booking calendar already treats as "no slots that day".
      await api.put(`/physicians/${physicianId}/availability`, {
        slots: enabledRows.map((r) => ({
          dayOfWeek: r.dayOfWeek,
          startTime: r.startTime,
          endTime: r.endTime,
          slotDurationMinutes: Number(r.slotDurationMinutes),
        })),
      });
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { rows, loading, saving, error, updateRow, submit };
}

export function AvailabilityRows({ rows, updateRow }) {
  return (
    <>
      {rows.map((r) => (
        <div key={r.dayOfWeek} className="flex items-center gap-2">
          <label className="flex w-28 shrink-0 items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={r.enabled} onChange={(e) => updateRow(r.dayOfWeek, { enabled: e.target.checked })} />
            {DAY_LABELS[r.dayOfWeek]}
          </label>
          <Input
            type="time"
            value={r.startTime}
            disabled={!r.enabled}
            onChange={(e) => updateRow(r.dayOfWeek, { startTime: e.target.value })}
            className="w-28"
          />
          <span className="text-xs text-slate-400">to</span>
          <Input
            type="time"
            value={r.endTime}
            disabled={!r.enabled}
            onChange={(e) => updateRow(r.dayOfWeek, { endTime: e.target.value })}
            className="w-28"
          />
          <Input
            type="number"
            min="5"
            max="120"
            value={r.slotDurationMinutes}
            disabled={!r.enabled}
            onChange={(e) => updateRow(r.dayOfWeek, { slotDurationMinutes: e.target.value })}
            className="w-20"
          />
          <span className="text-xs text-slate-400">min slots</span>
        </div>
      ))}
    </>
  );
}
