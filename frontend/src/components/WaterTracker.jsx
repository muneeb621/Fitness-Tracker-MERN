import { useCallback, useEffect, useState } from 'react';
import { Droplets, Loader2, RotateCcw, Plus } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { pct, todayISO } from '../utils/date';

const QUICK_AMOUNTS = [250, 500];

/**
 * Daily hydration tracker. Renders a progress bar, quick-add buttons and an
 * undo action. Works for any date passed via the `date` prop (YYYY-MM-DD).
 */
const WaterTracker = ({ date = todayISO(), className = '' }) => {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get(`/water?date=${date}`);
      setData(res);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (amount) => {
    if (saving) return;
    setSaving(true);
    try {
      const { data: res } = await api.post('/water', { amount, date });
      setData(res);
      toast.success(`+${amount} ml logged`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const undo = async () => {
    const last = data?.entries?.[data.entries.length - 1];
    if (!last || saving) return;
    setSaving(true);
    try {
      await api.delete(`/water/${last._id}`);
      await load();
      toast.info('Last water entry removed');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const total = data?.total || 0;
  const goal = data?.goal || 3000;
  const percent = pct(total, goal);

  return (
    <div className={`glass card-pad ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-400/10 text-sky-400">
            <Droplets size={17} />
          </span>
          <div>
            <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Hydration</h3>
            <p className="text-[11px] text-muted">{date === todayISO() ? 'Today' : 'Selected day'}</p>
          </div>
        </div>
        <span className={`badge ${percent >= 100 ? '!border-sky-400/40 !text-sky-300' : ''}`}>
          {Math.round(percent)}%
        </span>
      </div>

      {loading ? (
        <div className="skeleton mt-4 h-16" />
      ) : (
        <>
          <div className="mt-4 flex items-end justify-between">
            <p className="font-display text-2xl font-semibold text-body">
              {(total / 1000).toFixed(2)} <span className="text-sm font-normal text-muted">/ {(goal / 1000).toFixed(1)} L</span>
            </p>
            <p className="text-[11px] text-muted">
              {Math.max(goal - total, 0) > 0
                ? `${((goal - total) / 1000).toFixed(2)} L to go`
                : 'Goal reached — nice work'}
            </p>
          </div>

          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface2">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-600 to-sky-400 transition-all duration-700"
              style={{ width: `${Math.min(percent, 100)}%` }}
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {QUICK_AMOUNTS.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => add(amount)}
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-400/25 bg-sky-400/10 px-3 py-2 text-[11px] font-medium text-sky-300 transition hover:bg-sky-400/20 disabled:opacity-50"
              >
                <Plus size={13} /> {amount} ml
              </button>
            ))}
            <button
              type="button"
              onClick={undo}
              disabled={saving || !data?.entries?.length}
              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-line/25 px-3 py-2 text-[11px] text-muted transition hover:text-body disabled:opacity-40"
              title="Remove the last entry"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
              Undo
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default WaterTracker;
