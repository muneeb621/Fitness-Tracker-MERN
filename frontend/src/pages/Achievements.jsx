import { useEffect, useState } from 'react';
import {
  Activity,
  Dumbbell,
  Droplets,
  Flame,
  Loader2,
  Scale,
  Trophy,
  UtensilsCrossed,
  Zap,
  Lock,
  CheckCircle2,
  TrendingUp,
  History,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import EmptyState, { PageLoader } from '../components/EmptyState';
import { formatDate } from '../utils/date';
import { formatDistance, formatVolume, formatWeight } from '../utils/units';

const ICONS = {
  dumbbell: Dumbbell,
  trophy: Trophy,
  flame: Flame,
  zap: Zap,
  scale: Scale,
  activity: Activity,
  droplets: Droplets,
  utensils: UtensilsCrossed,
};

const SummaryTile = ({ icon: Icon, label, value, hint }) => (
  <div className="glass card-pad">
    <div className="flex items-center justify-between">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold/25 bg-gold/10 text-gold">
        <Icon size={18} />
      </span>
      <p className="font-display text-2xl font-semibold text-body">{value}</p>
    </div>
    <p className="mt-3 text-[10px] uppercase tracking-[0.16em] text-muted">{label}</p>
    {hint && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
  </div>
);

const BadgeCard = ({ badge }) => {
  const Icon = ICONS[badge.icon] || Trophy;
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-4 transition ${
        badge.earned
          ? 'border-gold/35 bg-gradient-to-br from-gold/12 via-surface to-surface'
          : 'border-line/15 bg-surface2/40'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${
            badge.earned ? 'bg-gold/15 text-gold' : 'bg-surface2 text-muted'
          }`}
        >
          <Icon size={20} />
        </span>
        {badge.earned ? (
          <CheckCircle2 size={16} className="text-gold" />
        ) : (
          <Lock size={14} className="text-muted/70" />
        )}
      </div>
      <p className={`mt-3 text-sm font-semibold ${badge.earned ? 'text-body' : 'text-muted'}`}>{badge.title}</p>
      <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{badge.description}</p>

      <div className="mt-3">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted">
          <span>{badge.earned ? 'Earned' : 'Progress'}</span>
          <span>{Math.min(badge.value, badge.target).toLocaleString()} / {badge.target.toLocaleString()}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface2">
          <div
            className={`h-full rounded-full ${badge.earned ? 'bg-gradient-to-r from-gold-dark to-gold-light' : 'bg-muted/40'}`}
            style={{ width: `${badge.progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};

const Achievements = () => {
  const toast = useToast();
  const { user } = useAuth();
  const units = user?.preferences?.units || 'metric';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exerciseList, setExerciseList] = useState([]);
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [series, setSeries] = useState([]);
  const [seriesLoading, setSeriesLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .get('/achievements')
      .then(({ data: res }) => alive && setData(res))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => alive && setLoading(false));
    api
      .get('/workouts/exercise-history')
      .then(({ data: res }) => alive && setExerciseList(res.exercises || []))
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadExercise = async (name) => {
    if (selectedExercise === name) {
      setSelectedExercise(null);
      setSeries([]);
      return;
    }
    setSelectedExercise(name);
    setSeriesLoading(true);
    try {
      const { data: res } = await api.get('/workouts/exercise-history', { params: { name } });
      setSeries(res.series || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setSeries([]);
    } finally {
      setSeriesLoading(false);
    }
  };

  if (loading) return <PageLoader />;

  const stats = data?.stats || {};
  const badges = data?.badges || [];
  const prs = data?.prs || [];
  const earned = badges.filter((b) => b.earned);
  const locked = badges.filter((b) => !b.earned);

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Proof of work</p>
        <h2 className="display mt-2 text-4xl text-body">Achievements</h2>
        <p className="mt-2 text-sm text-muted">
          Badges for consistency, personal records on the bar. Keep stacking.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile
          icon={Trophy}
          label="Badges earned"
          value={`${stats.earnedBadges || 0} / ${stats.totalBadges || 0}`}
          hint={earned.length ? earned[0].title + ' unlocked' : 'Your first badge is close'}
        />
        <SummaryTile icon={Dumbbell} label="Workouts logged" value={stats.workouts || 0} hint="All-time sessions" />
        <SummaryTile icon={Flame} label="Longest streak" value={`${stats.longestStreak || 0}d`} hint="Personal best" />
        <SummaryTile icon={Zap} label="Calories burned" value={(stats.totalCalories || 0).toLocaleString()} hint="Across every workout" />
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Badge collection</h3>
          <span className="badge">{earned.length} unlocked</span>
        </div>
        {badges.length === 0 ? (
          <EmptyState icon={Trophy} title="No badges yet" message="Log a workout to start earning badges." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[...earned, ...locked].map((badge) => (
              <BadgeCard key={badge.id} badge={badge} />
            ))}
          </div>
        )}
      </section>

      <section className="glass overflow-hidden">
        <div className="flex items-center justify-between border-b border-line/15 px-5 py-4">
          <div>
            <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Personal records</h3>
            <p className="text-[11px] text-muted">Heaviest recorded set for each exercise</p>
          </div>
          <span className="badge">{prs.length}</span>
        </div>

        {prs.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title="No lifts recorded"
            message="Add exercises with weight and reps to your workouts to build your PR board."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line/15 text-[10px] uppercase tracking-[0.14em] text-muted">
                  <th className="px-5 py-3 font-medium">Exercise</th>
                  <th className="px-4 py-3 font-medium">Best set</th>
                  <th className="px-4 py-3 font-medium">Workout</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 text-right font-medium">Est. 1RM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/10">
                {prs.map((pr) => (
                  <tr key={`${pr.exercise}-${pr.date}`} className="transition hover:bg-gold/[0.04]">
                    <td className="px-5 py-3 font-medium text-body">{pr.exercise}</td>
                    <td className="px-4 py-3 text-body">
                      {pr.weight > 0 ? formatWeight(pr.weight, units) : '—'}
                      {pr.reps > 0 ? <span className="text-muted"> × {pr.reps}</span> : null}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">{pr.workout || '—'}</td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {formatDate(pr.date, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-gold">
                      {pr.weight > 0 && pr.reps > 0
                        ? formatWeight(pr.weight * (1 + pr.reps / 30), units, 0)
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="glass overflow-hidden">
        <div className="flex items-center justify-between border-b border-line/15 px-5 py-4">
          <div>
            <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Exercise history</h3>
            <p className="text-[11px] text-muted">Track how each lift has progressed over time</p>
          </div>
          <span className="badge"><History size={11} /> {exerciseList.length}</span>
        </div>

        {exerciseList.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="No exercise history yet"
            message="Log workouts with named exercises to build per-exercise trends."
          />
        ) : (
          <div className="grid gap-4 p-4 lg:grid-cols-[1fr_1.4fr]">
            <div className="max-h-[340px] space-y-1 overflow-y-auto pr-1">
              {exerciseList.map((item) => (
                <button
                  key={item.exercise}
                  type="button"
                  onClick={() => loadExercise(item.exercise)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                    selectedExercise === item.exercise
                      ? 'border-gold/40 bg-gold/10'
                      : 'border-line/15 bg-surface2/40 hover:border-gold/25'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-body">{item.exercise}</p>
                    <p className="text-[10px] text-muted">{item.sessions} session{item.sessions === 1 ? '' : 's'}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-semibold text-gold">{item.bestWeight > 0 ? formatWeight(item.bestWeight, units) : '—'}</p>
                    <p className="text-[9px] uppercase tracking-wider text-muted">best</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-line/15 bg-surface2/30 p-4">
              {!selectedExercise ? (
                <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center">
                  <TrendingUp size={24} className="text-gold/40" />
                  <p className="mt-2 text-xs text-muted">Pick an exercise to see its progression.</p>
                </div>
              ) : seriesLoading ? (
                <div className="flex min-h-[180px] items-center justify-center">
                  <Loader2 size={18} className="animate-spin text-gold" />
                </div>
              ) : series.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted">No data points for this exercise.</p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-body">{selectedExercise}</p>
                    <span className="text-[10px] uppercase tracking-wider text-muted">{series.length} points</span>
                  </div>
                  <div className="mt-4 flex h-36 items-end gap-1.5">
                    {series.slice(-16).map((point, index) => {
                      const max = Math.max(...series.map((p) => p.weight || 0), 1);
                      const height = point.weight > 0 ? Math.max((point.weight / max) * 100, 6) : 4;
                      return (
                        <div key={`${point.date}-${index}`} className="group relative flex h-full flex-1 items-end">
                          <div
                            className="w-full rounded-t bg-gradient-to-t from-gold-dark to-gold-light transition-all duration-500"
                            style={{ height: `${height}%` }}
                          />
                          <span className="pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded bg-surface px-1.5 py-0.5 text-[9px] text-body opacity-0 shadow group-hover:opacity-100">
                            {point.weight > 0 ? formatWeight(point.weight, units) : formatDistance(point.distance, units)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-[9px] uppercase tracking-[0.14em] text-muted">
                          <th className="py-1.5 font-medium">Date</th>
                          <th className="py-1.5 font-medium">Weight</th>
                          <th className="py-1.5 font-medium">Reps</th>
                          <th className="py-1.5 font-medium">Sets</th>
                          <th className="py-1.5 text-right font-medium">Volume</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line/10">
                        {[...series].reverse().slice(0, 6).map((point, index) => (
                          <tr key={`${point.date}-row-${index}`}>
                            <td className="py-1.5 text-muted">{formatDate(point.date, { month: 'short', day: 'numeric' })}</td>
                            <td className="py-1.5 text-body">{point.weight > 0 ? formatWeight(point.weight, units) : '—'}</td>
                            <td className="py-1.5 text-body">{point.reps || '—'}</td>
                            <td className="py-1.5 text-body">{point.sets || '—'}</td>
                            <td className="py-1.5 text-right text-gold">{point.volume ? formatVolume(point.volume, units) : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default Achievements;
