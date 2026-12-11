import { useEffect, useState } from 'react';
import {
  BellRing,
  Clock,
  Dumbbell,
  Droplets,
  Loader2,
  Moon,
  Pencil,
  Plus,
  Scale,
  Trash2,
  UtensilsCrossed,
  Sparkles,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import Modal from '../components/Modal';
import EmptyState, { PageLoader } from '../components/EmptyState';
import { useToast } from '../context/ToastContext';
import { DAYS, REMINDER_TYPES } from '../utils/constants';

const TYPE_META = {
  workout: { icon: Dumbbell, label: 'Workout' },
  meal: { icon: UtensilsCrossed, label: 'Meal' },
  water: { icon: Droplets, label: 'Water' },
  sleep: { icon: Moon, label: 'Sleep' },
  'weigh-in': { icon: Scale, label: 'Weigh-in' },
  custom: { icon: Sparkles, label: 'Custom' },
};

const emptyReminder = () => ({
  title: '',
  time: '07:00',
  days: [1, 2, 3, 4, 5],
  type: 'workout',
  note: '',
  enabled: true,
});

const displayTime = (time) => {
  const [h, m] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
};

const daySummary = (days) => {
  if (!days?.length) return 'No days selected';
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return 'Weekdays';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
  return DAYS.filter((d) => days.includes(d.value)).map((d) => d.label.slice(0, 3)).join(', ');
};

const Reminders = () => {
  const toast = useToast();
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyReminder);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get('/reminders');
      setReminders(data);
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
    setForm(emptyReminder());
    setModalOpen(true);
  };

  const openEdit = (r) => {
    setEditing(r);
    setForm({ title: r.title, time: r.time, days: [...r.days], type: r.type, note: r.note || '', enabled: r.enabled });
    setModalOpen(true);
  };

  const toggleDay = (day) =>
    setForm((f) => ({
      ...f,
      days: f.days.includes(day) ? f.days.filter((d) => d !== day) : [...f.days, day],
    }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.time) {
      toast.error('Give the reminder a title and time');
      return;
    }
    if (!form.days.length) {
      toast.error('Select at least one day');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/reminders/${editing._id}`, form);
        toast.success('Reminder updated');
      } else {
        await api.post('/reminders', form);
        toast.success('Reminder created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (reminder) => {
    setReminders((list) => list.map((r) => (r._id === reminder._id ? { ...r, enabled: !r.enabled } : r)));
    try {
      await api.patch(`/reminders/${reminder._id}/toggle`);
    } catch (err) {
      setReminders((list) => list.map((r) => (r._id === reminder._id ? { ...r, enabled: reminder.enabled } : r)));
      toast.error(getErrorMessage(err));
    }
  };

  const remove = async (reminder) => {
    if (!window.confirm(`Delete “${reminder.title}”?`)) return;
    try {
      await api.delete(`/reminders/${reminder._id}`);
      setReminders((list) => list.filter((r) => r._id !== reminder._id));
      toast.success('Reminder deleted');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const active = reminders.filter((r) => r.enabled).length;
  const sorted = [...reminders].sort((a, b) => (a.enabled === b.enabled ? a.time.localeCompare(b.time) : a.enabled ? -1 : 1));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">On autopilot</p>
          <h2 className="display mt-2 text-4xl text-body">Reminders</h2>
          <p className="mt-2 text-sm text-muted">Remove the decision. The schedule does the remembering.</p>
        </div>
        <button onClick={openCreate} className="btn-gold shrink-0">
          <Plus size={17} /> New reminder
        </button>
      </div>

      <div className="glass flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold/10 text-gold"><BellRing size={18} /></span>
          <div>
            <p className="text-sm font-medium text-body">{active} active reminder{active === 1 ? '' : 's'}</p>
            <p className="text-[11px] text-muted">Delivered at the times you set, on the days you choose.</p>
          </div>
        </div>
        <span className="chip self-start sm:self-auto"><Clock size={12} /> Local time</span>
      </div>

      {loading ? (
        <PageLoader />
      ) : reminders.length === 0 ? (
        <div className="glass">
          <EmptyState
            icon={BellRing}
            title="No reminders yet"
            message="Set a workout, meal or water reminder and let consistency run itself."
            action={<button onClick={openCreate} className="btn-gold !py-2.5 !text-xs"><Plus size={14} /> Create reminder</button>}
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sorted.map((r) => {
            const meta = TYPE_META[r.type] || TYPE_META.custom;
            const Icon = meta.icon;
            return (
              <div
                key={r._id}
                className={`glass card-pad flex h-full flex-col transition ${r.enabled ? '' : 'opacity-60'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line/25 bg-gold/10 text-gold">
                      <Icon size={19} strokeWidth={1.8} />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-body">{r.title}</p>
                      <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{meta.label}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => toggle(r)}
                    role="switch"
                    aria-checked={r.enabled}
                    aria-label={`Toggle ${r.title}`}
                    className={`relative h-6 w-11 shrink-0 rounded-full border transition ${
                      r.enabled ? 'border-gold/50 bg-gold/80' : 'border-line/30 bg-surface2'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-all ${
                        r.enabled ? 'left-[22px]' : 'left-0.5 bg-muted'
                      }`}
                    />
                  </button>
                </div>

                <div className="mt-4 flex items-baseline gap-2">
                  <p className="font-display text-3xl font-semibold tracking-tight text-body">{displayTime(r.time)}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted">· {daySummary(r.days)}</p>
                </div>

                {r.note && <p className="mt-2 text-xs leading-relaxed text-muted">{r.note}</p>}

                <div className="mt-4 flex gap-1">
                  {DAYS.map((d) => (
                    <span
                      key={d.value}
                      className={`flex h-6 w-6 items-center justify-center rounded-md text-[10px] font-semibold ${
                        r.days.includes(d.value) ? 'bg-gold/20 text-gold' : 'bg-surface2/60 text-muted/50'
                      }`}
                      title={d.label}
                    >
                      {d.short}
                    </span>
                  ))}
                </div>

                <div className="mt-auto flex justify-end gap-1.5 border-t border-line/10 pt-3">
                  <button onClick={() => openEdit(r)} className="btn-ghost !px-3 !py-1.5 !text-[10px]"><Pencil size={12} /> Edit</button>
                  <button onClick={() => remove(r)} className="btn-danger !px-3 !py-1.5 !text-[10px]"><Trash2 size={12} /> Delete</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit reminder' : 'New reminder'}
        subtitle="Small prompts, compounding results."
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost">Cancel</button>
            <button type="submit" form="reminder-form" disabled={saving} className="btn-gold">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <BellRing size={16} />}
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create reminder'}
            </button>
          </>
        }
      >
        <form id="reminder-form" onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="r-title">Title</label>
            <input id="r-title" className="input" required placeholder="e.g. Evening lift" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="r-time">Time</label>
              <input id="r-time" type="time" className="input" required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="r-type">Type</label>
              <select id="r-type" className="select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {REMINDER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </div>

          <div>
            <span className="label">Repeat on</span>
            <div className="grid grid-cols-7 gap-1.5">
              {DAYS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => toggleDay(d.value)}
                  className={`rounded-lg border py-2 text-[11px] font-semibold transition ${
                    form.days.includes(d.value)
                      ? 'border-gold/50 bg-gold/20 text-gold'
                      : 'border-line/20 bg-surface2/50 text-muted hover:border-gold/30'
                  }`}
                  title={d.label}
                >
                  {d.short}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="r-note">Note</label>
            <input id="r-note" className="input" placeholder="Optional detail" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line/15 bg-surface2/50 px-4 py-3">
            <span>
              <span className="block text-sm text-body">Enabled</span>
              <span className="block text-[11px] text-muted">Pause without deleting</span>
            </span>
            <input type="checkbox" className="h-4 w-4 accent-[#D4A359]" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
          </label>
        </form>
      </Modal>
    </div>
  );
};

export default Reminders;
