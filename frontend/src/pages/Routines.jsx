import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Dumbbell, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import Modal from '../components/Modal';
import EmptyState, { PageLoader } from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { WORKOUT_TYPES, TYPE_COLORS } from '../utils/constants';
import { fromDisplayWeight, toDisplayWeight, weightUnit } from '../utils/units';

const emptyRoutine = () => ({
  name: '',
  type: 'strength',
  notes: '',
  tags: '',
  exercises: [{ name: '', sets: 3, reps: 10, weight: 0 }],
});

const Routines = () => {
  const toast = useToast();
  const { user } = useAuth();
  const units = user?.preferences?.units || 'metric';
  const navigate = useNavigate();
  const [routines, setRoutines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyRoutine);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/routines');
      setRoutines(data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyRoutine());
    setModalOpen(true);
  };

  const openEdit = (routine) => {
    setEditing(routine);
    setForm({
      name: routine.name,
      type: routine.type,
      notes: routine.notes || '',
      tags: (routine.tags || []).join(', '),
      exercises: routine.exercises?.length
        ? routine.exercises.map((exercise) => ({
            ...exercise,
            weight: toDisplayWeight(exercise.weight, units),
          }))
        : [{ name: '', sets: 3, reps: 10, weight: 0 }],
    });
    setModalOpen(true);
  };

  const setExercise = (index, key, value) =>
    setForm((current) => ({
      ...current,
      exercises: current.exercises.map((exercise, i) =>
        i === index ? { ...exercise, [key]: value } : exercise
      ),
    }));

  const addExercise = () =>
    setForm((current) => ({
      ...current,
      exercises: [...current.exercises, { name: '', sets: 3, reps: 10, weight: 0 }],
    }));

  const removeExercise = (index) =>
    setForm((current) => ({
      ...current,
      exercises: current.exercises.filter((_, i) => i !== index),
    }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Give the routine a name');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        tags: String(form.tags || '')
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
        exercises: form.exercises
          .filter((exercise) => exercise.name.trim())
          .map((exercise) => ({
            ...exercise,
            weight: fromDisplayWeight(exercise.weight, units),
          })),
      };
      if (editing) {
        await api.put(`/routines/${editing._id}`, payload);
        toast.success('Routine updated');
      } else {
        await api.post('/routines', payload);
        toast.success('Routine saved');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (routine) => {
    if (!window.confirm(`Delete routine “${routine.name}”?`)) return;
    try {
      await api.delete(`/routines/${routine._id}`);
      setRoutines((list) => list.filter((item) => item._id !== routine._id));
      toast.success('Routine deleted');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const useRoutine = (routine) => {
    navigate('/app/workouts', { state: { routine } });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Repeat what works</p>
          <h2 className="display mt-2 text-4xl text-body">Routines</h2>
          <p className="mt-2 text-sm text-muted">Save your best sessions as templates and log them in one click.</p>
        </div>
        <button onClick={openCreate} className="btn-gold shrink-0">
          <Plus size={17} /> New routine
        </button>
      </div>

      {loading ? (
        <PageLoader />
      ) : routines.length === 0 ? (
        <div className="glass">
          <EmptyState
            icon={ClipboardList}
            title="No routines yet"
            message="Build a reusable template once, then log it whenever you train."
            action={<button onClick={openCreate} className="btn-gold !py-2.5 !text-xs"><Plus size={14} /> Create routine</button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {routines.map((routine) => (
            <div key={routine._id} className="glass corner-accent flex flex-col card-pad">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-display text-lg font-semibold text-body">{routine.name}</h3>
                  <p className={`mt-1 text-[10px] font-semibold uppercase tracking-wider ${TYPE_COLORS[routine.type] || 'text-muted'}`}>
                    {routine.type}
                  </p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gold/10 text-gold">
                  <Dumbbell size={16} />
                </span>
              </div>

              {routine.tags?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {routine.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-gold/10 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider text-gold">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <ul className="mt-3 flex-1 space-y-1.5 text-xs text-muted">
                {(routine.exercises || []).slice(0, 4).map((exercise, index) => (
                  <li key={index} className="flex min-w-0 justify-between gap-3">
                    <span className="min-w-0 truncate text-body/90">{exercise.name}</span>
                    <span className="shrink-0">
                      {exercise.sets}×{exercise.reps}{exercise.weight ? ` · ${toDisplayWeight(exercise.weight, units)}${weightUnit(units)}` : ''}
                    </span>
                  </li>
                ))}
                {(routine.exercises || []).length > 4 && (
                  <li className="text-[11px] text-muted">+{routine.exercises.length - 4} more exercises</li>
                )}
                {(routine.exercises || []).length === 0 && <li className="text-[11px]">No exercises saved.</li>}
              </ul>

              <div className="mt-4 flex gap-2">
                <button onClick={() => useRoutine(routine)} className="btn-gold flex-1 !py-2 !text-[11px]">
                  <Dumbbell size={13} /> Log workout
                </button>
                <button onClick={() => openEdit(routine)} className="btn-ghost !px-3 !py-2 !text-[11px]" aria-label="Edit routine">
                  <Pencil size={13} />
                </button>
                <button onClick={() => remove(routine)} className="btn-danger !px-3 !py-2 !text-[11px]" aria-label="Delete routine">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit routine' : 'New routine'}
        subtitle="Save the structure, then log it whenever you train."
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost">Cancel</button>
            <button type="submit" form="routine-form" disabled={saving} className="btn-gold">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <ClipboardList size={16} />}
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Save routine'}
            </button>
          </>
        }
      >
        <form id="routine-form" onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="r-name">Routine name</label>
            <input
              id="r-name"
              className="input"
              required
              placeholder="e.g. Upper Body Push"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="r-type">Type</label>
              <select id="r-type" className="select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {WORKOUT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="r-tags">Tags</label>
              <input
                id="r-tags"
                className="input"
                placeholder="push, upper-body"
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
              />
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
              {form.exercises.length === 0 && (
                <p className="rounded-xl border border-dashed border-line/25 px-4 py-5 text-center text-xs text-muted">No exercises added yet.</p>
              )}
              {form.exercises.map((exercise, index) => (
                <div key={index} className="space-y-2 rounded-xl border border-line/15 bg-surface2/40 p-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      className="input min-w-0 flex-1 !py-2 !text-xs"
                      placeholder="Exercise name"
                      value={exercise.name}
                      onChange={(e) => setExercise(index, 'name', e.target.value)}
                    />
                    <button type="button" onClick={() => removeExercise(index)} className="btn-icon !h-9 !w-9 shrink-0" aria-label="Remove exercise">
                      <X size={14} />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input className="input min-w-0 !py-2 !pl-3 !pr-7 !text-xs" type="number" min="0" placeholder="Sets" value={exercise.sets} onChange={(e) => setExercise(index, 'sets', Number(e.target.value))} />
                    <input className="input min-w-0 !py-2 !pl-3 !pr-7 !text-xs" type="number" min="0" placeholder="Reps" value={exercise.reps} onChange={(e) => setExercise(index, 'reps', Number(e.target.value))} />
                    <input className="input min-w-0 !py-2 !pl-3 !pr-7 !text-xs" type="number" min="0" step="0.5" placeholder={weightUnit(units)} value={exercise.weight} onChange={(e) => setExercise(index, 'weight', Number(e.target.value))} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="r-notes">Notes</label>
            <textarea
              id="r-notes"
              rows="2"
              className="textarea"
              placeholder="Tempo, rest periods, cues…"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Routines;
