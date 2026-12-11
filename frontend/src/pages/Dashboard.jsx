import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Dumbbell,
  Flame,
  Plus,
  Timer,
  TrendingUp,
  Trophy,
  UtensilsCrossed,
  Droplets,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import StatCard from '../components/StatCard';
import Insights from '../pages/Insights';
import WeeklyChart from '../components/WeeklyChart';
import WorkoutMix from '../components/WorkoutMix';
import WeightChart from '../components/WeightChart';
import ProgressRing from '../components/ProgressRing';
import WaterTracker from '../components/WaterTracker';
import EmptyState, { Spinner } from '../components/EmptyState';
import { formatDate, formatTime, friendlyDay, greeting, pct, todayISO } from '../utils/date';
import { TYPE_COLORS } from '../utils/constants';
import { toDisplayWeight, weightUnit } from '../utils/units';

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [nutrition, setNutrition] = useState(null);
  const [recent, setRecent] = useState([]);
  const [progress, setProgress] = useState(null);
  const [weeklyMetric, setWeeklyMetric] = useState('minutes');
  const units = user?.preferences?.units || 'metric';

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.get('/workouts/stats'),
      api.get(`/nutrition?date=${todayISO()}`),
      api.get('/workouts?limit=4'),
      api.get('/progress/summary'),
      api.get('/api/insights/weekly'),
    ])
      .then(([s, n, w, p, i]) => {
        if (!alive) return;
        setStats(s.data);
        setNutrition(n.data);
        setRecent(w.data.workouts);
        setProgress(p.data);
        setInsights(i.data);
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const firstName = user?.name?.split(' ')[0] || 'Athlete';
  const goals = user?.dailyGoals || {};
  const weekGoal = goals.workoutsPerWeek || 4;
  const latestWeight = progress?.latest?.weight;
  const weightChange = progress?.change?.weight;
  const caloriePct = nutrition ? pct(nutrition.summary.calories, nutrition.summary.goals.calories) : 0;
  const macroBars = nutrition
    ? [
        { label: 'Protein', value: nutrition.summary.protein, goal: nutrition.summary.goals.protein, unit: 'g' },
        { label: 'Carbs', value: nutrition.summary.carbs, goal: nutrition.summary.goals.carbs, unit: 'g' },
        { label: 'Fats', value: nutrition.summary.fats, goal: nutrition.summary.goals.fats, unit: 'g' },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-gold">
            {formatDate(new Date(), { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h2 className="display mt-2 text-4xl text-body sm:text-5xl">
            {greeting()}, <span className="gold-text">{firstName}.</span>
          </h2>
          <p className="mt-2 text-sm text-muted">Momentum is built today. Here is where you stand.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => navigate('/app/nutrition')} className="btn-ghost !px-4 !py-2.5 !text-xs">
            <UtensilsCrossed size={15} /> Add meal
          </button>
          <button onClick={() => navigate('/app/workouts')} className="btn-gold !px-4 !py-2.5 !text-xs">
            <Plus size={15} /> Log workout
          </button>
        </div>
      </div>

      {/* Stats */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-[124px]" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={Dumbbell}
            label="This week"
            value={stats?.thisWeek ?? 0}
            suffix={`/ ${weekGoal} workouts`}
            hint={`${Math.max(weekGoal - (stats?.thisWeek ?? 0), 0)} remaining to hit your goal`}
            accent
          />
          <StatCard
            icon={Timer}
            label="Training time"
            value={Math.round((stats?.totalMinutes ?? 0) / 60)}
            suffix="hrs total"
            hint={`${stats?.totalWorkouts ?? 0} sessions logged all-time`}
          />
          <StatCard
            icon={Flame}
            label="Calories burned"
            value={(stats?.totalCalories ?? 0).toLocaleString()}
            suffix="kcal"
            hint="Across every logged workout"
          />
          <StatCard
            icon={Trophy}
            label="Current streak"
            value={stats?.streak?.current ?? 0}
            suffix="days"
            hint={`Personal best: ${stats?.streak?.longest ?? 0} days`}
          />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        {/* Left column */}
        <div className="space-y-6">
          <div className="glass card-pad">
            <div className="mb-4 flex items-center justify-end gap-1">
              {[
                { value: 'minutes', label: 'Minutes' },
                { value: 'workouts', label: 'Sessions' },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setWeeklyMetric(option.value)}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition ${
                    weeklyMetric === option.value
                      ? 'bg-gold/15 text-gold'
                      : 'text-muted hover:text-body'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {loading ? (
              <div className="skeleton h-[220px]" />
            ) : (
              <WeeklyChart data={stats?.weekly || []} goal={60} metric={weeklyMetric} />
            )}
          </div>

          <div className="glass card-pad">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Workout mix</h3>
                <p className="text-[11px] text-muted">Sessions by training type</p>
              </div>
              <span className="badge">{stats?.byType?.length || 0} types</span>
            </div>
            <div className="mt-4">
              {loading ? <div className="skeleton h-[180px]" /> : <WorkoutMix data={stats?.byType || []} />}
            </div>
          </div>

          <div className="glass overflow-hidden">
            <div className="flex items-center justify-between border-b border-line/15 px-5 py-4 sm:px-6">
              <div>
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Recent sessions</h3>
                <p className="text-[11px] text-muted">Your last four logged workouts</p>
              </div>
              <Link to="/app/workouts" className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-gold hover:underline">
                View all <ArrowUpRight size={13} />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3 p-5">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-14" />)}</div>
            ) : recent.length === 0 ? (
              <EmptyState
                icon={Dumbbell}
                title="No workouts yet"
                message="Your first session is the hardest. Log it and the rest gets easier."
                action={<Link to="/app/workouts" className="btn-gold !py-2.5 !text-xs"><Plus size={14} /> Log first workout</Link>}
              />
            ) : (
              <div className="divide-y divide-line/10">
                {recent.map((w) => (
                  <button
                    key={w._id}
                    onClick={() => navigate('/app/workouts')}
                    className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-gold/[0.04] sm:px-6"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line/20 bg-gold/10 text-gold">
                      <Dumbbell size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-body">{w.name}</p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {friendlyDay(w.date.slice(0, 10))} · {formatTime(w.date)} · {w.duration} min
                      </p>
                    </div>
                    <div className="hidden text-right sm:block">
                      <p className="text-sm font-semibold text-body">{w.caloriesBurned} <span className="text-[10px] font-normal text-muted">kcal</span></p>
                      <p className={`text-[10px] uppercase tracking-wider ${TYPE_COLORS[w.type] || 'text-muted'}`}>{w.type}</p>
                    </div>
                    <ChevronRight size={15} className="text-muted" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Streak banner */}
          <div className="relative overflow-hidden rounded-2xl border border-gold/30 bg-gradient-to-r from-gold/15 via-surface to-surface p-5 sm:p-6">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold/20 blur-3xl" />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/15 text-gold">
                  <Flame size={26} />
                </span>
                <div>
                  <p className="font-display text-2xl font-semibold uppercase tracking-wide text-body">
                    {stats?.streak?.current || 0}-day streak
                  </p>
                  <p className="text-xs text-muted">Consistency compounds. Protect the streak.</p>
                </div>
              </div>
              <Link to="/app/workouts" className="btn-outline shrink-0 !px-4 !py-2.5 !text-[11px]">
                Keep it alive <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          <div className="glass corner-accent card-pad">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Today's fuel</h3>
                <p className="text-[11px] text-muted">{friendlyDay(todayISO())}</p>
              </div>
              <Link to="/app/nutrition" className="text-[11px] font-medium uppercase tracking-wider text-gold hover:underline">
                Details
              </Link>
            </div>

            {loading ? (
              <div className="skeleton mt-5 h-[190px]" />
            ) : (
              <>
                <div className="mt-5 flex items-center justify-center">
                  <ProgressRing value={caloriePct} size={168} stroke={11} label={nutrition?.summary.calories?.toLocaleString() || 0} sublabel={`of ${nutrition?.summary.goals.calories?.toLocaleString() || 0} kcal`} />
                </div>

                <div className="mt-6 space-y-4">
                  {macroBars.map((m) => (
                    <div key={m.label}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-muted">{m.label}</span>
                        <span className="font-medium text-body">{m.value}{m.unit} <span className="text-muted">/ {m.goal}{m.unit}</span></span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface2">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-gold-dark to-gold-light transition-all duration-700"
                          style={{ width: `${Math.min(pct(m.value, m.goal), 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex items-center gap-2 rounded-xl border border-line/15 bg-surface2/50 px-3 py-2.5">
                  <Droplets size={15} className="text-sky-400" />
                  <p className="text-[11px] text-muted">
                    Hydration goal <span className="font-medium text-body">{(goals.water || 3000) / 1000} L</span> — track it below.
                  </p>
                </div>
              </>
            )}
          </div>

          <WaterTracker date={todayISO()} />

          <div className="glass card-pad">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Body progress</h3>
                <p className="text-[11px] text-muted">Latest weight check-in</p>
              </div>
              <Link to="/app/progress" className="text-[11px] font-medium uppercase tracking-wider text-gold hover:underline">
                Details
              </Link>
            </div>

            {loading ? (
              <div className="skeleton mt-4 h-[180px]" />
            ) : latestWeight == null ? (
              <div className="mt-4 rounded-xl border border-line/15 bg-surface2/50 p-4 text-center">
                <p className="text-sm text-muted">No check-ins yet.</p>
                <Link to="/app/progress" className="btn-ghost mt-3 !py-2 !text-[11px]">
                  <Plus size={13} /> Add check-in
                </Link>
              </div>
            ) : (
              <>
                <div className="mt-4 flex items-end justify-between">
                  <p className="font-display text-3xl font-semibold text-body">
                    {toDisplayWeight(latestWeight, units)}
                    <span className="ml-1 font-sans text-xs font-normal text-muted">{weightUnit(units)}</span>
                  </p>
                  {weightChange != null && (
                    <span className={`inline-flex items-center gap-1 text-xs font-medium ${weightChange <= 0 ? 'text-emerald-400' : 'text-gold'}`}>
                      {weightChange <= 0 ? <ArrowUpRight size={13} /> : <TrendingUp size={13} />}
                      {toDisplayWeight(Math.abs(weightChange), units)} {weightUnit(units)} since start
                    </span>
                  )}
                </div>
                <div className="mt-3">
                  <WeightChart data={progress?.chart || []} height={150} units={units} />
                </div>
              </>
            )}
          </div>

          <div className="glass card-pad">
            <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Quick actions</h3>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {[
                { to: '/app/workouts', icon: Dumbbell, label: 'Log workout' },
                { to: '/app/nutrition', icon: UtensilsCrossed, label: 'Add meal' },
                { to: '/app/progress', icon: TrendingUp, label: 'Check-in' },
                { to: '/app/reminders', icon: Timer, label: 'Reminders' },
              ].map(({ to, icon: Icon, label }) => (
                <Link
                  key={to}
                  to={to}
                  className="flex flex-col gap-2 rounded-xl border border-line/15 bg-surface2/50 p-3.5 text-muted transition hover:border-gold/40 hover:text-gold"
                >
                  <Icon size={18} />
                  <span className="text-[11px] font-medium uppercase tracking-wider">{label}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="glass card-pad">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Weekly goal</h3>
              <span className="badge">{stats?.thisWeek || 0}/{weekGoal}</span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface2">
              <div
                className="h-full rounded-full bg-gradient-to-r from-gold-dark to-gold-light"
                style={{ width: `${Math.min(pct(stats?.thisWeek || 0, weekGoal), 100)}%` }}
              />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              {stats?.thisWeek >= weekGoal
                ? 'Weekly target hit. Everything from here is a bonus — recover well.'
                : `You need ${weekGoal - (stats?.thisWeek || 0)} more session${weekGoal - (stats?.thisWeek || 0) === 1 ? '' : 's'} to hit your weekly target.`}
            </p>
          </div>
        </div>
      </div>

      {loading && (
        <div className="flex justify-center py-4"><Spinner /></div>
      )}
    </div>
  );
};

export default Dashboard;
