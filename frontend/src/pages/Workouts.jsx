import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Dumbbell,
  Flame,
  Pencil,
  Plus,
  Search,
  Timer,
  Trash2,
  X,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import Modal from '../components/Modal';
import EmptyState, { PageLoader } from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { WORKOUT_TYPES, INTENSITIES, TYPE_COLORS } from '../utils/constants';
import { formatDate, formatTime, todayISO } from '../utils/date';
import { fromDisplayWeight, toDisplayWeight, weightUnit } from '../utils/units';

const emptyForm = () => ({
  name: '',
  type: 'strength',
  date: `${todayISO()}T18:00`,
  duration: 45,
  caloriesBurned: 300,
  intensity: 'moderate',
  notes: '',
  tags: '',
  exercises: [{ name: '', sets: 3, reps: 10, weight: 0 }],
});

const toLocalInput = (date) => {
  const d = new Date(date);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
};

const Workouts = () => {
  const toast = useToast();
  const { user } = useAuth();
  const units = user?.preferences?.units || 'metric';
  const location = useLocation();
  const navigate = useNavigate();
  const [workouts, setWorkouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [tag, setTag] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [total, setTotal] = useState(0);

  const load = async (opts = {}) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: 50 });
      if (opts.search ?? search) params.set('search', opts.search ?? search);
      if ((opts.type ?? type) !== 'all') params.set('type', opts.type ?? type);
      if ((opts.tag ?? tag).trim()) params.set('tag', (opts.tag ?? tag).trim());
      const { data } = await api.get(`/workouts?${params}`);
      setWorkouts(data.workouts);
      setTotal(data.total);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => load(), 280);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, type, tag]);

  useEffect(() => {
    const routine = location.state?.routine;
    if (!routine) return;
    setEditing(null);
    setForm({
      name: routine.name,
      type: routine.type || 'strength',
      date: `${todayISO()}T18:00`,
      duration: 45,
      caloriesBurned: 300,
      intensity: 'moderate',
      notes: routine.notes || '',
      tags: (routine.tags || []).join(', '),
      exercises: (routine.exercises || []).map((exercise) => ({
        ...exercise,
        weight: toDisplayWeight(exercise.weight, units),
      })),
    });
    setModalOpen(true);
    navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setModalOpen(true);
  };

  const openEdit = (w) => {
    setEditing(w);
    setForm({
      name: w.name,
      type: w.type,
      date: toLocalInput(w.date),
      duration: w.duration,
      caloriesBurned: w.caloriesBurned,
      intensity: w.intensity,
      notes: w.notes || '',
      tags: (w.tags || []).join(', '),
      exercises: w.exercises?.length
        ? w.exercises.map((e) => ({ ...e, weight: toDisplayWeight(e.weight, units) }))
        : [],
    });
    setModalOpen(true);
  };

  const setExercise = (index, key, value) => {
    setForm((f) => ({
      ...f,
      exercises: f.exercises.map((e, i) => (i === index ? { ...e, [key]: value } : e)),
    }));
  };

  const addExercise = () =>
    setForm((f) => ({ ...f, exercises: [...f.exercises, { name: '', sets: 3, reps: 10, weight: 0 }] }));

  const removeExercise = (index) =>
    setForm((f) => ({ ...f, exercises: f.exercises.filter((_, i) => i !== index) }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.duration) {
      toast.error('Give the workout a name and duration');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        duration: Number(form.duration),
        caloriesBurned: Number(form.caloriesBurned) || 0,
        date: new Date(form.date).toISOString(),
        tags: String(form.tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        exercises: form.exercises
          .filter((ex) => ex.name.trim())
          .map((ex) => ({ ...ex, weight: fromDisplayWeight(ex.weight, units) })),
      };
      if (editing) {
        await api.put(`/workouts/${editing._id}`, payload);
        toast.success('Workout updated');
      } else {
        await api.post('/workouts', payload);
        toast.success('Workout logged — streak protected');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (w) => {
    if (!window.confirm(`Delete “${w.name}”? This cannot be undone.`)) return;
    try {
      await api.delete(`/workouts/${w._id}`);
      setWorkouts((list) => list.filter((x) => x._id !== w._id));
      setTotal((t) => Math.max(0, t - 1));
      toast.success('Workout deleted');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const summary = useMemo(() => {
    const minutes = workouts.reduce((s, w) => s + w.duration, 0);
    const calories = workouts.reduce((s, w) => s + (w.caloriesBurned || 0), 0);
    return { minutes, calories };
  }, [workouts]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Training log</p>
          <h2 className="display mt-2 text-4xl text-body">Workouts</h2>
          <p className="mt-2 text-sm text-muted">Every session, every set. This is where the work lives.</p>
        </div>
        <button onClick={openCreate} className="btn-gold shrink-0">
          <Plus size={17} /> Log workout
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Sessions shown', value: total, icon: Dumbbell },
          { label: 'Minutes in view', value: summary.minutes.toLocaleString(), icon: Timer },
          { label: 'Calories in view', value: summary.calories.toLocaleString(), icon: Flame },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="glass flex items-center gap-3 px-4 py-3.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/10 text-gold"><Icon size={16} /></span>
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted">{label}</p>
              <p className="font-display text-xl font-semibold text-body">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="glass overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line/15 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              className="input !py-2.5 pl-10"
              placeholder="Search workouts…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={15} className="hidden text-muted sm:block" />
            <select className="select !w-auto !py-2.5" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="all">All types</option>
              {WORKOUT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <input
              className="input !w-32 !py-2.5 !text-xs"
              placeholder="Filter tag…"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              aria-label="Filter by tag"
            />
          </div>
        </div>

        {loading ? (
          <PageLoader />
        ) : workouts.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title="No workouts found"
            message={search || type !== 'all' || tag ? 'Try a different search or filter.' : 'Log your first session and start the streak.'}
            action={<button onClick={openCreate} className="btn-gold !py-2.5 !text-xs"><Plus size={14} /> Log workout</button>}
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Workout</th>
                    <th>Type</th>
                    <th>Date</th>
                    <th>Duration</th>
                    <th>Calories</th>
                    <th>Intensity</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {workouts.map((w) => (
                    <tr key={w._id}>
                      <td>
                        <p className="font-medium text-body">{w.name}</p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {w.exercises?.length
                            ? `${w.exercises.length} exercise${w.exercises.length === 1 ? '' : 's'}`
                            : 'No exercise details'}
                        </p>
                        {(w.tags || []).length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {w.tags.map((t) => (
                              <span key={t} className="rounded-full bg-gold/10 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider text-gold">
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`inline-flex items-center gap-1.5 rounded-full border border-line/20 bg-surface2/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${TYPE_COLORS[w.type] || 'text-muted'}`}>
                          {w.type}
                        </span>
                      </td>
                      <td>
                        <p className="text-xs text-body">{formatDate(w.date)}</p>
                        <p className="text-[10px] text-muted">{formatTime(w.date)}</p>
                      </td>
                      <td className="text-xs">{w.duration} min</td>
                      <td className="text-xs">{w.caloriesBurned} kcal</td>
                      <td>
                        <span className="text-[10px] uppercase tracking-wider text-muted">{w.intensity}</span>
                      </td>
                      <td>
                        <div className="flex justify-end gap-1.5">
                          <button onClick={() => openEdit(w)} className="btn-icon !h-8 !w-8" title="Edit" aria-label="Edit workout">
                            <Pencil size={14} />
                          </button>
                          <button onClick={() => remove(w)} className="btn-icon !h-8 !w-8 hover:!border-red-400/40 hover:!text-red-400" title="Delete" aria-label="Delete workout">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="divide-y divide-line/10 md:hidden">
              {workouts.map((w) => (
                <div key={w._id} className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold/10 text-gold"><Dumbbell size={17} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-body">{w.name}</p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {formatDate(w.date)} · {formatTime(w.date)} · {w.duration} min · {w.caloriesBurned} kcal
                      </p>
                      {(w.tags || []).length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {w.tags.map((t) => (
                            <span key={t} className="rounded-full bg-gold/10 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider text-gold">
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className={`text-[10px] font-semibold uppercase tracking-wider ${TYPE_COLORS[w.type]}`}>{w.type}</span>
                  </div>
                  <div className="mt-3 flex justify-end gap-2">
                    <button onClick={() => openEdit(w)} className="btn-ghost !px-3 !py-1.5 !text-[10px]"><Pencil size={12} /> Edit</button>
                    <button onClick={() => remove(w)} className="btn-danger !px-3 !py-1.5 !text-[10px]"><Trash2 size={12} /> Delete</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit workout' : 'Log a workout'}
        subtitle={editing ? 'Update the details of this session.' : 'Capture the work while it is fresh.'}
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost">Cancel</button>
            <button type="submit" form="workout-form" disabled={saving} className="btn-gold">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Dumbbell size={16} />}
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Log workout'}
            </button>
          </>
        }
      >
        <form id="workout-form" onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="w-name">Workout name</label>
            <input
              id="w-name"
              className="input"
              required
              placeholder="e.g. Push Day — Chest & Triceps"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="w-type">Type</label>
              <select id="w-type" className="select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {WORKOUT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="w-intensity">Intensity</label>
              <select id="w-intensity" className="select" value={form.intensity} onChange={(e) => setForm({ ...form, intensity: e.target.value })}>
                {INTENSITIES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="label" htmlFor="w-date">Date & time</label>
              <input id="w-date" type="datetime-local" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="w-duration">Duration (min)</label>
              <input id="w-duration" type="number" min="1" max="600" className="input" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="w-calories">Calories burned</label>
              <input id="w-calories" type="number" min="0" className="input" value={form.caloriesBurned} onChange={(e) => setForm({ ...form, caloriesBurned: e.target.value })} />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="label !mb-0">Exercises</span>
              <button type="button" onClick={addExercise} className="inline-flex items-center gap-1 text-[11px] font-medium text-gold hover:underline">
                <Plus size={13} /> Add exercise
              </button>
            </div>
            <div className="space-y-2">
              {form.exercises.length === 0 && <p className="rounded-xl border border-dashed border-line/25 px-4 py-5 text-center text-xs text-muted">No exercises added yet.</p>}
              {form.exercises.map((ex, i) => (
                <div key={i} className="space-y-2 rounded-xl border border-line/15 bg-surface2/40 p-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      className="input min-w-0 flex-1 !py-2 !text-xs"
                      placeholder="Exercise name"
                      value={ex.name}
                      onChange={(e) => setExercise(i, 'name', e.target.value)}
                    />
                    <button type="button" onClick={() => removeExercise(i)} className="btn-icon !h-9 !w-9 shrink-0" aria-label="Remove exercise">
                      <X size={14} />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input className="input min-w-0 !py-2 !pl-3 !pr-7 !text-xs" type="number" min="0" placeholder="Sets" value={ex.sets} onChange={(e) => setExercise(i, 'sets', Number(e.target.value))} />
                    <input className="input min-w-0 !py-2 !pl-3 !pr-7 !text-xs" type="number" min="0" placeholder="Reps" value={ex.reps} onChange={(e) => setExercise(i, 'reps', Number(e.target.value))} />
                    <input className="input min-w-0 !py-2 !pl-3 !pr-7 !text-xs" type="number" min="0" step="0.5" placeholder={weightUnit(units)} value={ex.weight} onChange={(e) => setExercise(i, 'weight', Number(e.target.value))} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="w-tags">Tags</label>
            <input
              id="w-tags"
              className="input"
              placeholder="e.g. push, upper-body, morning"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
            />
            <p className="mt-1.5 text-[11px] text-muted">Comma-separated, up to 10 tags. Used for quick filtering.</p>
          </div>

          <div>
            <label className="label" htmlFor="w-notes">Notes</label>
            <textarea id="w-notes" rows="2" className="textarea" placeholder="How did it feel?" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Workouts;
