import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UtensilsCrossed,
  Flame,
  CalendarDays,
  History,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import Modal from '../components/Modal';
import ProgressRing from '../components/ProgressRing';
import WaterTracker from '../components/WaterTracker';
import EmptyState, { PageLoader } from '../components/EmptyState';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { MEAL_TYPES } from '../utils/constants';
import { addDays, formatDate, friendlyDay, pct, todayISO } from '../utils/date';

const emptyMeal = (date) => ({
  name: '',
  mealType: 'breakfast',
  date,
  calories: '',
  protein: '',
  carbs: '',
  fats: '',
  servings: 1,
  notes: '',
});

const MEAL_ICONS = {
  breakfast: '☀️',
  lunch: '🥗',
  dinner: '🍽️',
  snack: '🍎',
};

const Nutrition = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [date, setDate] = useState(todayISO());
  const [data, setData] = useState(null);
  const [trend, setTrend] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyMeal(todayISO()));
  const [saving, setSaving] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [historyType, setHistoryType] = useState('all');
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);

  const loadHistory = async (opts = {}) => {
    setHistoryLoading(true);
    try {
      const params = { page: opts.page ?? historyPage, limit: 12 };
      const q = (opts.search ?? historySearch).trim();
      if (q) params.search = q;
      const mt = opts.mealType ?? historyType;
      if (mt !== 'all') params.mealType = mt;
      const { data } = await api.get('/nutrition/history', { params });
      setHistory(data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    const t = window.setTimeout(() => loadHistory({ page: 1 }), 280);
    if (historyPage !== 1) setHistoryPage(1);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historySearch, historyType]);

  const load = async (day = date) => {
    setLoading(true);
    try {
      const [n, t] = await Promise.all([api.get(`/nutrition?date=${day}`), api.get('/nutrition/trend')]);
      setData(n.data);
      setTrend(t.data.days);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const openCreate = (mealType = 'breakfast') => {
    setEditing(null);
    setForm(emptyMeal(date));
    setForm((f) => ({ ...f, mealType }));
    setModalOpen(true);
  };

  const openEdit = (meal) => {
    setEditing(meal);
    setForm({
      name: meal.name,
      mealType: meal.mealType,
      date: meal.date.slice(0, 10),
      calories: meal.calories,
      protein: meal.protein,
      carbs: meal.carbs,
      fats: meal.fats,
      servings: meal.servings,
      notes: meal.notes || '',
    });
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || form.calories === '') {
      toast.error('Meal name and calories are required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        calories: Number(form.calories),
        protein: Number(form.protein) || 0,
        carbs: Number(form.carbs) || 0,
        fats: Number(form.fats) || 0,
        servings: Number(form.servings) || 1,
        date: new Date(`${form.date}T12:00:00`).toISOString(),
      };
      if (editing) {
        await api.put(`/nutrition/${editing._id}`, payload);
        toast.success('Meal updated');
      } else {
        await api.post('/nutrition', payload);
        toast.success('Meal logged');
      }
      setModalOpen(false);
      load();
      if (history) loadHistory();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (meal) => {
    if (!window.confirm(`Delete “${meal.name}”?`)) return;
    try {
      await api.delete(`/nutrition/${meal._id}`);
      toast.success('Meal deleted');
      load();
      if (history) loadHistory();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const grouped = useMemo(() => {
    const groups = { breakfast: [], lunch: [], dinner: [], snack: [] };
    (data?.entries || []).forEach((e) => groups[e.mealType]?.push(e));
    return groups;
  }, [data]);

  const summary = data?.summary;
  const caloriePct = summary ? pct(summary.calories, summary.goals.calories) : 0;
  const remaining = summary ? summary.goals.calories - summary.calories : 0;
  const maxTrend = Math.max(2400, ...trend.map((d) => d.calories));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Fuel the work</p>
          <h2 className="display mt-2 text-4xl text-body">Nutrition</h2>
          <p className="mt-2 text-sm text-muted">Calories in, macros dialed. No guesswork.</p>
        </div>
        <button onClick={() => openCreate()} className="btn-gold shrink-0">
          <Plus size={17} /> Add meal
        </button>
      </div>

      {/* Date nav */}
      <div className="glass flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button onClick={() => setDate(addDays(date, -1))} className="btn-icon" aria-label="Previous day"><ChevronLeft size={17} /></button>
          <div className="relative">
            <CalendarDays size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="date"
              className="input !w-auto !py-2.5 pl-9"
              value={date}
              max={todayISO()}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
          </div>
          <button onClick={() => setDate(addDays(date, 1))} className="btn-icon" disabled={date >= todayISO()} aria-label="Next day"><ChevronRight size={17} /></button>
          {date !== todayISO() && (
            <button onClick={() => setDate(todayISO())} className="btn-ghost !px-3 !py-2 !text-[10px]">Today</button>
          )}
        </div>
        <p className="px-2 text-sm text-muted">
          <span className="font-medium text-body">{friendlyDay(date)}</span>
          {summary && <span> · {summary.meals} meals logged</span>}
        </p>
      </div>

      {loading ? (
        <PageLoader />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_1.6fr]">
          {/* Summary column */}
          <div className="space-y-6">
            <div className="glass corner-accent card-pad">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Daily intake</h3>
                <span className={`badge ${remaining < 0 ? '!border-red-400/30 !bg-red-400/10 !text-red-400' : ''}`}>
                  <Flame size={11} /> {remaining >= 0 ? `${remaining} left` : `${Math.abs(remaining)} over`}
                </span>
              </div>

              <div className="mt-6 flex justify-center">
                <ProgressRing
                  value={caloriePct}
                  size={184}
                  stroke={12}
                  label={summary?.calories.toLocaleString() || 0}
                  sublabel={`of ${summary?.goals.calories.toLocaleString()} kcal`}
                />
              </div>

              <div className="mt-7 space-y-4">
                {[
                  { label: 'Protein', value: summary?.protein, goal: summary?.goals.protein, color: 'from-gold-dark to-gold-light' },
                  { label: 'Carbs', value: summary?.carbs, goal: summary?.goals.carbs, color: 'from-sky-600 to-sky-400' },
                  { label: 'Fats', value: summary?.fats, goal: summary?.goals.fats, color: 'from-violet-600 to-violet-400' },
                ].map((m) => (
                  <div key={m.label}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted">{m.label}</span>
                      <span className="text-body">{m.value}g <span className="text-muted">/ {m.goal}g</span></span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface2">
                      <div className={`h-full rounded-full bg-gradient-to-r ${m.color} transition-all duration-700`} style={{ width: `${Math.min(pct(m.value, m.goal), 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 grid grid-cols-3 divide-x divide-line/10 rounded-xl border border-line/15 bg-surface2/40 py-3 text-center">
                {[
                  ['Protein', summary?.protein, summary?.goals.protein],
                  ['Carbs', summary?.carbs, summary?.goals.carbs],
                  ['Fats', summary?.fats, summary?.goals.fats],
                ].map(([label, value, goal]) => (
                  <div key={label} className="px-2">
                    <p className="text-[9px] uppercase tracking-[0.14em] text-muted">{label}</p>
                    <p className="mt-1 text-xs font-medium text-body">{value} / {goal}g</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Water tracking for the selected day */}
            <WaterTracker date={date} />

            {/* 7 day trend */}
            <div className="glass card-pad">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">7-day intake</h3>
                <span className="text-[10px] uppercase tracking-wider text-muted">goal {user?.dailyGoals?.calories || 2400}</span>
              </div>
              <div className="mt-5 flex h-32 items-end gap-2">
                {trend.map((d) => {
                  const height = d.calories ? Math.max((d.calories / maxTrend) * 100, 6) : 3;
                  const isSelected = d.date === date;
                  return (
                    <div key={d.date} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                      <div className="relative flex w-full flex-1 items-end justify-center">
                        <div
                          className={`w-full max-w-[26px] rounded-t transition-all duration-500 ${
                            isSelected ? 'bg-gradient-to-t from-gold-dark to-gold-light shadow-gold' : 'bg-gold/25 group-hover:bg-gold/50'
                          }`}
                          style={{ height: `${height}%` }}
                        />
                        <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-surface px-1.5 py-0.5 text-[9px] text-body opacity-0 shadow group-hover:opacity-100">
                          {d.calories}
                        </span>
                      </div>
                      <span className={`text-[9px] uppercase tracking-wider ${isSelected ? 'text-gold' : 'text-muted'}`}>{d.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            {/* Macro distribution */}
            <div className="glass card-pad">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Macro distribution</h3>
                <span className="text-[10px] uppercase tracking-wider text-muted">% of calories</span>
              </div>
              {(() => {
                const proteinKcal = (summary?.protein || 0) * 4;
                const carbsKcal = (summary?.carbs || 0) * 4;
                const fatsKcal = (summary?.fats || 0) * 9;
                const totalKcal = proteinKcal + carbsKcal + fatsKcal;
                const segments = [
                  { label: 'Protein', kcal: proteinKcal, color: 'bg-gold', text: 'text-gold' },
                  { label: 'Carbs', kcal: carbsKcal, color: 'bg-sky-400', text: 'text-sky-400' },
                  { label: 'Fats', kcal: fatsKcal, color: 'bg-violet-400', text: 'text-violet-400' },
                ];
                if (totalKcal === 0) {
                  return <p className="mt-5 text-sm text-muted">Log meals to see your macro split.</p>;
                }
                return (
                  <>
                    <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-surface2" role="img" aria-label="Macronutrient distribution of calories">
                      {segments.map((s) => (
                        <div
                          key={s.label}
                          className={s.color}
                          style={{ width: `${(s.kcal / totalKcal) * 100}%` }}
                          title={`${s.label}: ${Math.round((s.kcal / totalKcal) * 100)}%`}
                        />
                      ))}
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      {segments.map((s) => (
                        <div key={s.label} className="rounded-lg border border-line/15 bg-surface2/50 px-2 py-2 text-center">
                          <p className={`text-xs font-semibold ${s.text}`}>{Math.round((s.kcal / totalKcal) * 100)}%</p>
                          <p className="mt-0.5 text-[9px] uppercase tracking-wider text-muted">{s.label}</p>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {/* Meals column */}
          <div className="space-y-4">
            {MEAL_TYPES.map((mealType) => {
              const meals = grouped[mealType.value] || [];
              const calories = meals.reduce((s, m) => s + m.calories, 0);
              return (
                <div key={mealType.value} className="glass overflow-hidden">
                  <div className="flex items-center justify-between border-b border-line/15 px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">{MEAL_ICONS[mealType.value]}</span>
                      <h3 className="font-display text-base font-semibold uppercase tracking-wide text-body">{mealType.label}</h3>
                      <span className="chip">{meals.length}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted"><span className="font-semibold text-body">{calories}</span> kcal</span>
                      <button onClick={() => openCreate(mealType.value)} className="btn-icon !h-8 !w-8" aria-label={`Add ${mealType.label}`}>
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>

                  {meals.length === 0 ? (
                    <p className="px-5 py-4 text-xs text-muted">Nothing logged for {mealType.label.toLowerCase()}.</p>
                  ) : (
                    <div className="divide-y divide-line/10">
                      {meals.map((m) => (
                        <div key={m._id} className="group flex items-center gap-3 px-5 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-body">{m.name}</p>
                            <p className="mt-0.5 text-[10px] text-muted">
                              P {m.protein}g · C {m.carbs}g · F {m.fats}g{m.servings !== 1 ? ` · ${m.servings} servings` : ''}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-medium text-body">{m.calories} <span className="text-[9px] font-normal text-muted">kcal</span></span>
                          <div className="flex shrink-0 gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                            <button onClick={() => openEdit(m)} className="btn-icon !h-7 !w-7" aria-label="Edit meal"><Pencil size={12} /></button>
                            <button onClick={() => remove(m)} className="btn-icon !h-7 !w-7 hover:!border-red-400/40 hover:!text-red-400" aria-label="Delete meal"><Trash2 size={12} /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {data?.entries.length === 0 && (
              <div className="glass">
                <EmptyState
                  icon={UtensilsCrossed}
                  title="Nothing logged yet"
                  message="Add your first meal to start tracking calories and macros."
                  action={<button onClick={() => openCreate()} className="btn-gold !py-2.5 !text-xs"><Plus size={14} /> Add meal</button>}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Searchable meal history */}
      <div className="glass overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line/15 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/10 text-gold">
              <History size={16} />
            </span>
            <div>
              <h3 className="font-display text-base font-semibold uppercase tracking-wide text-body">Meal history</h3>
              <p className="text-[11px] text-muted">Search and filter everything you have logged.</p>
            </div>
          </div>
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:justify-end">
            <div className="relative flex-1 sm:max-w-xs">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input
                className="input !py-2.5 pl-10"
                placeholder="Search meals…"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                aria-label="Search meal history"
              />
            </div>
            <select
              className="select sm:w-40"
              value={historyType}
              onChange={(e) => setHistoryType(e.target.value)}
              aria-label="Filter meal history by type"
            >
              <option value="all">All meals</option>
              {MEAL_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
        </div>

        {historyLoading && !history ? (
          <div className="p-6 text-center text-sm text-muted"><Loader2 size={16} className="mx-auto animate-spin" /></div>
        ) : !history || history.entries.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">
            {historySearch || historyType !== 'all' ? 'No meals match that search.' : 'No meals logged yet.'}
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-line/10 px-4 py-2 text-[11px] text-muted">
              <span>{history.total} meal{history.total === 1 ? '' : 's'}</span>
              <span>Total: <span className="font-medium text-body">{history.totals.calories.toLocaleString()} kcal</span></span>
              <span>P {history.totals.protein}g · C {history.totals.carbs}g · F {history.totals.fats}g</span>
            </div>
            <div className="divide-y divide-line/10">
              {history.entries.map((meal) => (
                <div key={meal._id} className="group flex items-center gap-3 px-4 py-3">
                  <span className="text-base">{MEAL_ICONS[meal.mealType] || '🍽️'}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-body">{meal.name}</p>
                    <p className="mt-0.5 text-[10px] text-muted">
                      {formatDate(meal.date, { month: 'short', day: 'numeric', year: 'numeric' })} ·{' '}
                      P {meal.protein}g · C {meal.carbs}g · F {meal.fats}g
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-body">
                    {meal.calories} <span className="text-[9px] font-normal text-muted">kcal</span>
                  </span>
                  <div className="flex shrink-0 gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                    <button onClick={() => openEdit(meal)} className="btn-icon !h-7 !w-7" aria-label="Edit meal"><Pencil size={12} /></button>
                    <button onClick={() => remove(meal)} className="btn-icon !h-7 !w-7 hover:!border-red-400/40 hover:!text-red-400" aria-label="Delete meal"><Trash2 size={12} /></button>
                  </div>
                </div>
              ))}
            </div>
            {history.pages > 1 && (
              <div className="flex items-center justify-between border-t border-line/10 px-4 py-3 text-xs text-muted">
                <button
                  type="button"
                  className="btn-ghost !px-3 !py-1.5 !text-[11px]"
                  disabled={history.page <= 1 || historyLoading}
                  onClick={() => {
                    const next = history.page - 1;
                    setHistoryPage(next);
                    loadHistory({ page: next });
                  }}
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                <span>Page {history.page} of {history.pages}</span>
                <button
                  type="button"
                  className="btn-ghost !px-3 !py-1.5 !text-[11px]"
                  disabled={history.page >= history.pages || historyLoading}
                  onClick={() => {
                    const next = history.page + 1;
                    setHistoryPage(next);
                    loadHistory({ page: next });
                  }}
                >
                  Next <ChevronRight size={13} />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit meal' : 'Add a meal'}
        subtitle={editing ? 'Update the nutrition details.' : 'Log what you ate and keep the macros honest.'}
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost">Cancel</button>
            <button type="submit" form="meal-form" disabled={saving} className="btn-gold">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <UtensilsCrossed size={16} />}
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add meal'}
            </button>
          </>
        }
      >
        <form id="meal-form" onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="m-name">Meal name</label>
            <input id="m-name" className="input" required placeholder="e.g. Grilled chicken & rice" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="m-type">Meal</label>
              <select id="m-type" className="select" value={form.mealType} onChange={(e) => setForm({ ...form, mealType: e.target.value })}>
                {MEAL_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="m-date">Date</label>
              <input id="m-date" type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="m-cal">Calories</label>
              <input id="m-cal" type="number" min="0" required className="input" placeholder="520" value={form.calories} onChange={(e) => setForm({ ...form, calories: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="m-serv">Servings</label>
              <input id="m-serv" type="number" min="0.1" step="0.5" className="input" value={form.servings} onChange={(e) => setForm({ ...form, servings: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              ['protein', 'Protein (g)'],
              ['carbs', 'Carbs (g)'],
              ['fats', 'Fats (g)'],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="label" htmlFor={`m-${key}`}>{label}</label>
                <input id={`m-${key}`} type="number" min="0" className="input" placeholder="0" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
              </div>
            ))}
          </div>

          <div>
            <label className="label" htmlFor="m-notes">Notes</label>
            <textarea id="m-notes" rows="2" className="textarea" placeholder="Optional notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Nutrition;
