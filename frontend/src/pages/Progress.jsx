import { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  ImagePlus,
  Loader2,
  Minus,
  Pencil,
  Plus,
  Scale,
  Trash2,
  TrendingUp,
  Ruler,
  Activity,
} from 'lucide-react';
import api, { assetUrl, getErrorMessage } from '../api/client';
import Modal from '../components/Modal';
import WeightChart from '../components/WeightChart';
import TrendChart from '../components/TrendChart';
import EmptyState, { PageLoader } from '../components/EmptyState';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, todayISO } from '../utils/date';
import {
  fromDisplayLength,
  fromDisplayWeight,
  lengthUnit,
  toDisplayLength,
  toDisplayWeight,
  weightBounds,
  weightUnit,
} from '../utils/units';

const emptyEntry = () => ({
  date: todayISO(),
  weight: '',
  bodyFat: '',
  muscleMass: '',
  chest: '',
  waist: '',
  hips: '',
  arms: '',
  thighs: '',
  restingHeartRate: '',
  vo2Max: '',
  runTime5k: '',
  benchPress: '',
  squat: '',
  deadlift: '',
  notes: '',
});

const PERFORMANCE_FIELDS = [
  { key: 'restingHeartRate', label: 'Resting HR', unit: 'bpm', step: '1', min: 30, max: 220, invert: true },
  { key: 'vo2Max', label: 'VO₂ max', unit: 'ml/kg/min', step: '0.1', min: 10, max: 90 },
  { key: 'runTime5k', label: '5K time', unit: 'min', step: '0.1', min: 5, max: 180, invert: true },
  { key: 'benchPress', label: 'Bench press', unit: 'kg', step: '0.5', min: 0, max: 500 },
  { key: 'squat', label: 'Squat', unit: 'kg', step: '0.5', min: 0, max: 700 },
  { key: 'deadlift', label: 'Deadlift', unit: 'kg', step: '0.5', min: 0, max: 700 },
];

const WEIGHT_FIELDS = new Set(['weight', 'muscleMass', 'benchPress', 'squat', 'deadlift']);
const LENGTH_FIELDS = new Set(['chest', 'waist', 'hips', 'arms', 'thighs']);

const Change = ({ value, invert = false }) => {
  if (value == null) return <span className="text-muted">—</span>;
  if (value === 0) return <span className="inline-flex items-center gap-0.5 text-muted"><Minus size={12} /> no change</span>;
  const good = invert ? value > 0 : value < 0;
  const Icon = value > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 ${good ? 'text-emerald-400' : 'text-gold'}`}>
      <Icon size={12} /> {Math.abs(value)}
    </span>
  );
};

const Progress = () => {
  const toast = useToast();
  const { user } = useAuth();
  const units = user?.preferences?.units || 'metric';
  const [entries, setEntries] = useState([]);
  const [measurementMetric, setMeasurementMetric] = useState('waist');
  const [performanceMetric, setPerformanceMetric] = useState('benchPress');
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyEntry);
  const [saving, setSaving] = useState(false);
  const [photoEntry, setPhotoEntry] = useState(null);
  const [photoFiles, setPhotoFiles] = useState([]);
  const [photoBusy, setPhotoBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [list, sum] = await Promise.all([api.get('/progress'), api.get('/progress/summary')]);
      setEntries(list.data);
      setSummary(sum.data);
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
    setForm(emptyEntry());
    setModalOpen(true);
  };

  const openEdit = (entry) => {
    setEditing(entry);
    setForm({
      date: entry.date.slice(0, 10),
      weight: toDisplayWeight(entry.weight, units),
      bodyFat: entry.bodyFat ?? '',
      muscleMass: toDisplayWeight(entry.muscleMass, units),
      chest: toDisplayLength(entry.chest, units),
      waist: toDisplayLength(entry.waist, units),
      hips: toDisplayLength(entry.hips, units),
      arms: toDisplayLength(entry.arms, units),
      thighs: toDisplayLength(entry.thighs, units),
      restingHeartRate: entry.restingHeartRate ?? '',
      vo2Max: entry.vo2Max ?? '',
      runTime5k: entry.runTime5k ?? '',
      benchPress: toDisplayWeight(entry.benchPress, units),
      squat: toDisplayWeight(entry.squat, units),
      deadlift: toDisplayWeight(entry.deadlift, units),
      notes: entry.notes || '',
    });
    setModalOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    const numeric = [
      'weight',
      'bodyFat',
      'muscleMass',
      'chest',
      'waist',
      'hips',
      'arms',
      'thighs',
      ...PERFORMANCE_FIELDS.map((f) => f.key),
    ];
    if (numeric.every((k) => form[k] === '' || form[k] == null)) {
      toast.error('Add at least one measurement');
      return;
    }
    setSaving(true);
    try {
      const payload = { date: new Date(`${form.date}T07:00:00`).toISOString(), notes: form.notes };
      numeric.forEach((k) => {
        if (form[k] === '' || form[k] == null) return;
        if (WEIGHT_FIELDS.has(k)) payload[k] = fromDisplayWeight(form[k], units);
        else if (LENGTH_FIELDS.has(k)) payload[k] = fromDisplayLength(form[k], units);
        else payload[k] = Number(form[k]);
      });
      if (editing) {
        await api.put(`/progress/${editing._id}`, payload);
        toast.success('Check-in updated');
      } else {
        await api.post('/progress', payload);
        toast.success('Check-in logged');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (entry) => {
    if (!window.confirm('Delete this check-in?')) return;
    try {
      await api.delete(`/progress/${entry._id}`);
      toast.success('Check-in deleted');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const openPhotos = (entry) => {
    setPhotoEntry(entry);
    setPhotoFiles([]);
  };

  const uploadPhotos = async () => {
    if (!photoEntry || photoFiles.length === 0) {
      toast.error('Choose at least one image first');
      return;
    }
    setPhotoBusy(true);
    try {
      const formData = new FormData();
      photoFiles.forEach((file) => formData.append('photos', file));
      const { data } = await api.post(`/progress/${photoEntry._id}/photos`, formData);
      setPhotoEntry(data);
      setPhotoFiles([]);
      load();
      toast.success(`${photoFiles.length} photo${photoFiles.length === 1 ? '' : 's'} uploaded`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async (url) => {
    if (!photoEntry) return;
    setPhotoBusy(true);
    try {
      const { data } = await api.delete(`/progress/${photoEntry._id}/photos`, { data: { url } });
      setPhotoEntry(data);
      load();
      toast.info('Photo removed');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPhotoBusy(false);
    }
  };

  const gallery = entries
    .flatMap((entry) => (entry.photos || []).map((url) => ({ url, date: entry.date })))
    .slice(0, 8);

  const latest = summary?.latest;
  const change = summary?.change || {};
  const measurements = [
    { key: 'chest', label: 'Chest' },
    { key: 'waist', label: 'Waist' },
    { key: 'hips', label: 'Hips' },
    { key: 'arms', label: 'Arms' },
    { key: 'thighs', label: 'Thighs' },
  ];
  const weightLimits = weightBounds(20, 400, units);
  const muscleLimits = weightBounds(5, 200, units);

  const chronological = [...entries].reverse();
  const measurementTrend = chronological
    .filter((e) => e[measurementMetric] != null)
    .map((e) => ({
      date: e.date,
      value: toDisplayLength(e[measurementMetric], units),
    }));
  const performanceField = PERFORMANCE_FIELDS.find((f) => f.key === performanceMetric);
  const performanceTrend = chronological
    .filter((e) => e[performanceMetric] != null)
    .map((e) => ({
      date: e.date,
      value: WEIGHT_FIELDS.has(performanceMetric)
        ? toDisplayWeight(e[performanceMetric], units)
        : e[performanceMetric],
    }));
  const performanceUnit = WEIGHT_FIELDS.has(performanceMetric)
    ? weightUnit(units)
    : performanceField?.unit || '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Proof of work</p>
          <h2 className="display mt-2 text-4xl text-body">Progress</h2>
          <p className="mt-2 text-sm text-muted">The scale is one metric. The trend is the truth.</p>
        </div>
        <button onClick={openCreate} className="btn-gold shrink-0">
          <Plus size={17} /> Add check-in
        </button>
      </div>

      {loading ? (
        <PageLoader />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={Scale}
              label="Current weight"
              value={latest?.weight != null ? toDisplayWeight(latest.weight, units) : '—'}
              suffix={weightUnit(units)}
              hint={<span className="inline-flex items-center gap-1">Since start: <Change value={change.weight != null ? toDisplayWeight(change.weight, units) : change.weight} /></span>}
              accent
            />
            <StatCard
              icon={Activity}
              label="Body fat"
              value={latest?.bodyFat != null ? latest.bodyFat : '—'}
              suffix="%"
              hint={<span className="inline-flex items-center gap-1">Change: <Change value={change.bodyFat} /></span>}
            />
            <StatCard
              icon={Ruler}
              label="Waist"
              value={latest?.waist != null ? toDisplayLength(latest.waist, units) : '—'}
              suffix={lengthUnit(units)}
              hint={<span className="inline-flex items-center gap-1">Change: <Change value={change.waist != null ? toDisplayLength(change.waist, units) : change.waist} /></span>}
            />
            <StatCard
              icon={TrendingUp}
              label="Check-ins"
              value={summary?.totalEntries ?? 0}
              suffix="logged"
              hint={latest ? `Last: ${formatDate(latest.date, { month: 'short', day: 'numeric' })}` : 'Start your history'}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            <div className="glass card-pad">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Weight trend</h3>
                  <p className="text-[11px] text-muted">Every check-in, plotted over time</p>
                </div>
                <span className="badge"><TrendingUp size={11} /> {summary?.chart?.length || 0} points</span>
              </div>
              <div className="mt-4">
                <WeightChart data={summary?.chart || []} height={260} units={units} />
              </div>
            </div>

            <div className="glass card-pad">
              <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Measurements</h3>
              <p className="text-[11px] text-muted">Latest recorded values ({lengthUnit(units)})</p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                {measurements.map(({ key, label }) => (
                  <div key={key} className="rounded-xl border border-line/15 bg-surface2/50 p-3.5">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{label}</p>
                    <p className="mt-1.5 font-display text-2xl font-semibold text-body">
                      {latest?.[key] != null ? toDisplayLength(latest[key], units) : '—'}
                      <span className="ml-1 font-sans text-[10px] font-normal text-muted">{lengthUnit(units)}</span>
                    </p>
                    <p className="mt-1 text-[10px]"><Change value={change[key] != null ? toDisplayLength(change[key], units) : change[key]} /></p>
                  </div>
                ))}
                <div className="rounded-xl border border-gold/25 bg-gold/10 p-3.5">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-gold">Muscle mass</p>
                  <p className="mt-1.5 font-display text-2xl font-semibold text-body">
                    {latest?.muscleMass != null ? toDisplayWeight(latest.muscleMass, units) : '—'}
                    <span className="ml-1 font-sans text-[10px] font-normal text-muted">{weightUnit(units)}</span>
                  </p>
                  <p className="mt-1 text-[10px] text-muted">Current</p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <div className="glass card-pad">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Measurement trend</h3>
                  <p className="text-[11px] text-muted">Track each measurement over time</p>
                </div>
                <select
                  className="select !w-auto !py-2 !text-xs"
                  value={measurementMetric}
                  onChange={(e) => setMeasurementMetric(e.target.value)}
                  aria-label="Measurement to chart"
                >
                  {measurements.map((m) => (
                    <option key={m.key} value={m.key}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div className="mt-4">
                <TrendChart
                  points={measurementTrend}
                  unit={lengthUnit(units)}
                  label={`${measurements.find((m) => m.key === measurementMetric)?.label || 'Measurement'} trend`}
                  height={240}
                />
              </div>
            </div>

            <div className="glass card-pad">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Performance trend</h3>
                  <p className="text-[11px] text-muted">Cardio and strength benchmarks over time</p>
                </div>
                <select
                  className="select !w-auto !py-2 !text-xs"
                  value={performanceMetric}
                  onChange={(e) => setPerformanceMetric(e.target.value)}
                  aria-label="Performance metric to chart"
                >
                  {PERFORMANCE_FIELDS.map((f) => (
                    <option key={f.key} value={f.key}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div className="mt-4">
                <TrendChart
                  points={performanceTrend}
                  unit={performanceUnit}
                  label={`${performanceField?.label || 'Performance'} trend`}
                  decimals={performanceMetric === 'restingHeartRate' ? 0 : 1}
                  height={240}
                />
              </div>
            </div>
          </div>

          <div className="glass overflow-hidden">
            <div className="flex items-center justify-between border-b border-line/15 px-5 py-4">
              <div>
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Performance metrics</h3>
                <p className="text-[11px] text-muted">Cardio and strength benchmarks over time</p>
              </div>
              <span className="badge"><Activity size={11} /> Latest</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 p-4 sm:grid-cols-3">
              {PERFORMANCE_FIELDS.map(({ key, label, unit, invert }) => {
                const isWeight = WEIGHT_FIELDS.has(key);
                return (
                  <div key={key} className="rounded-xl border border-line/15 bg-surface2/50 p-3.5">
                    <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{label}</p>
                    <p className="mt-1.5 font-display text-2xl font-semibold text-body">
                      {latest?.[key] != null
                        ? (isWeight ? toDisplayWeight(latest[key], units) : latest[key])
                        : '—'}
                      <span className="ml-1 font-sans text-[10px] font-normal text-muted">
                        {isWeight ? weightUnit(units) : unit}
                      </span>
                    </p>
                    <p className="mt-1 text-[10px]">
                      <Change
                        value={change[key] != null && isWeight ? toDisplayWeight(change[key], units) : change[key]}
                        invert={invert}
                      />
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {gallery.length > 0 && (
            <div className="glass overflow-hidden">
              <div className="flex items-center justify-between border-b border-line/15 px-5 py-4">
                <div>
                  <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Progress photos</h3>
                  <p className="text-[11px] text-muted">Visual proof beats the scale</p>
                </div>
                <span className="badge"><Camera size={11} /> {gallery.length}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
                {gallery.map(({ url, date }) => {
                  const entry = entries.find((e) => (e.photos || []).includes(url));
                  return (
                    <button
                      key={url}
                      type="button"
                      onClick={() => entry && openPhotos(entry)}
                      className="group relative aspect-[4/5] overflow-hidden rounded-xl border border-line/20 bg-surface2"
                    >
                      <img src={assetUrl(url)} alt={`Progress on ${date}`} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-left text-[10px] text-white/90">
                        {formatDate(date, { month: 'short', day: 'numeric' })}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="glass overflow-hidden">
            <div className="flex items-center justify-between border-b border-line/15 px-5 py-4">
              <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Check-in history</h3>
              <span className="text-[11px] text-muted">{entries.length} entries</span>
            </div>

            {entries.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title="No check-ins yet"
                message="Log your weight and measurements to start the chart."
                action={<button onClick={openCreate} className="btn-gold !py-2.5 !text-xs"><Plus size={14} /> Add check-in</button>}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Weight ({weightUnit(units)})</th>
                      <th>Body fat</th>
                      <th>Waist ({lengthUnit(units)})</th>
                      <th>Chest ({lengthUnit(units)})</th>
                      <th>Arms ({lengthUnit(units)})</th>
                      <th>Photos</th>
                      <th>Notes</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry._id}>
                        <td className="whitespace-nowrap text-xs">{formatDate(entry.date)}</td>
                        <td className="text-xs">{entry.weight != null ? `${toDisplayWeight(entry.weight, units)} ${weightUnit(units)}` : '—'}</td>
                        <td className="text-xs">{entry.bodyFat != null ? `${entry.bodyFat}%` : '—'}</td>
                        <td className="text-xs">{entry.waist != null ? `${toDisplayLength(entry.waist, units)} ${lengthUnit(units)}` : '—'}</td>
                        <td className="text-xs">{entry.chest != null ? `${toDisplayLength(entry.chest, units)} ${lengthUnit(units)}` : '—'}</td>
                        <td className="text-xs">{entry.arms != null ? `${toDisplayLength(entry.arms, units)} ${lengthUnit(units)}` : '—'}</td>
                        <td>
                          <button
                            type="button"
                            onClick={() => openPhotos(entry)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line/20 px-2 py-1 text-[10px] text-muted transition hover:border-gold/40 hover:text-gold"
                            title="Manage progress photos"
                          >
                            <Camera size={12} /> {entry.photos?.length || 0}
                          </button>
                        </td>
                        <td className="max-w-[180px] truncate text-xs text-muted">{entry.notes || '—'}</td>
                        <td>
                          <div className="flex justify-end gap-1.5">
                            <button onClick={() => openEdit(entry)} className="btn-icon !h-8 !w-8" aria-label="Edit check-in"><Pencil size={14} /></button>
                            <button onClick={() => remove(entry)} className="btn-icon !h-8 !w-8 hover:!border-red-400/40 hover:!text-red-400" aria-label="Delete check-in"><Trash2 size={14} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit check-in' : 'New check-in'}
        subtitle="Same time, same conditions — that is what makes the trend honest."
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost">Cancel</button>
            <button type="submit" form="progress-form" disabled={saving} className="btn-gold">
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Scale size={16} />}
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Save check-in'}
            </button>
          </>
        }
      >
        <form id="progress-form" onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="p-date">Date</label>
              <input id="p-date" type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="p-weight">Weight ({weightUnit(units)})</label>
              <input id="p-weight" type="number" step="0.1" min={weightLimits.min} max={weightLimits.max} className="input" placeholder="82.4" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="p-fat">Body fat (%)</label>
              <input id="p-fat" type="number" step="0.1" min="1" max="70" className="input" placeholder="19.1" value={form.bodyFat} onChange={(e) => setForm({ ...form, bodyFat: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="p-muscle">Muscle mass ({weightUnit(units)})</label>
              <input id="p-muscle" type="number" step="0.1" min={muscleLimits.min} max={muscleLimits.max} className="input" placeholder="63.2" value={form.muscleMass} onChange={(e) => setForm({ ...form, muscleMass: e.target.value })} />
            </div>
          </div>

          <div className="divider !my-2" />
          <p className="label">Measurements ({lengthUnit(units)})</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {measurements.map(({ key, label }) => (
              <div key={key}>
                <label className="label" htmlFor={`p-${key}`}>{label}</label>
                <input id={`p-${key}`} type="number" step="0.1" min="0" className="input" placeholder="0" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
              </div>
            ))}
          </div>

          <div className="divider !my-2" />
          <p className="label">Performance metrics</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {PERFORMANCE_FIELDS.map(({ key, label, unit, step, min, max }) => {
              const isWeight = WEIGHT_FIELDS.has(key);
              const limits = isWeight ? weightBounds(min, max, units) : { min, max };
              return (
                <div key={key}>
                  <label className="label" htmlFor={`p-${key}`}>
                    {label} <span className="text-muted">({isWeight ? weightUnit(units) : unit})</span>
                  </label>
                  <input
                    id={`p-${key}`}
                    type="number"
                    step={isWeight && units === 'imperial' ? '0.5' : step}
                    min={limits.min}
                    max={limits.max}
                    className="input"
                    placeholder="—"
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  />
                </div>
              );
            })}
          </div>

          <div>
            <label className="label" htmlFor="p-notes">Notes</label>
            <textarea id="p-notes" rows="2" className="textarea" placeholder="Energy, sleep, how clothes fit…" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(photoEntry)}
        onClose={() => setPhotoEntry(null)}
        title="Progress photos"
        subtitle={photoEntry ? formatDate(photoEntry.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : ''}
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setPhotoEntry(null)} className="btn-ghost">Close</button>
            <button type="button" onClick={uploadPhotos} disabled={photoBusy || photoFiles.length === 0} className="btn-gold">
              {photoBusy ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
              {photoBusy ? 'Working…' : 'Upload photos'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line/30 bg-surface2/40 px-4 py-6 text-center transition hover:border-gold/40">
            <ImagePlus size={22} className="text-gold" />
            <span className="text-xs text-body">
              {photoFiles.length > 0 ? `${photoFiles.length} image${photoFiles.length === 1 ? '' : 's'} selected` : 'Choose up to 4 photos (jpg, png, webp)'}
            </span>
            <span className="text-[10px] text-muted">Max 5 MB each</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="sr-only"
              onChange={(e) => setPhotoFiles(Array.from(e.target.files || []).slice(0, 4))}
            />
          </label>

          {photoEntry?.photos?.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photoEntry.photos.map((url) => (
                <div key={url} className="group relative overflow-hidden rounded-xl border border-line/20">
                  <img src={assetUrl(url)} alt="Progress" className="aspect-[4/5] w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(url)}
                    disabled={photoBusy}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-red-300 opacity-0 transition hover:bg-black/80 group-hover:opacity-100 disabled:opacity-40"
                    aria-label="Delete photo"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-line/15 bg-surface2/40 px-4 py-6 text-center text-xs text-muted">
              No photos for this check-in yet.
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default Progress;
