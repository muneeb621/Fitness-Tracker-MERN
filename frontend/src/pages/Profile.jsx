import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  Dumbbell,
  Flame,
  Loader2,
  Settings,
  TrendingUp,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import api, { assetUrl, getErrorMessage } from '../api/client';
import EmptyState, { PageLoader } from '../components/EmptyState';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/date';
import { TYPE_COLORS } from '../utils/constants';

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

const GOAL_LABEL = { lose: 'Cutting', gain: 'Building', maintain: 'Maintaining' };

const Profile = () => {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [following, setFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get(`/community/users/${id}`)
      .then(({ data }) => {
        if (!active) return;
        setProfile(data);
        setFollowing(Boolean(data.isFollowing));
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const toggleFollow = async () => {
    if (!profile || profile.isSelf) return;
    setFollowBusy(true);
    try {
      const { data } = await api.post(`/community/${profile.user._id}/follow`);
      setFollowing(Boolean(data.isFollowing));
      setProfile((current) => ({
        ...current,
        stats: {
          ...current.stats,
          followers: Math.max(0, current.stats.followers + (data.isFollowing ? 1 : -1)),
        },
      }));
      toast.success(data.isFollowing ? `Following ${profile.user.name}` : `Unfollowed ${profile.user.name}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setFollowBusy(false);
    }
  };

  if (loading) return <PageLoader />;

  if (error) {
    return (
      <div className="glass">
        <EmptyState
          icon={Users}
          title="Profile unavailable"
          message={error}
          action={<button onClick={() => navigate(-1)} className="btn-ghost !py-2.5 !text-xs"><ArrowLeft size={14} /> Go back</button>}
        />
      </div>
    );
  }

  if (!profile) return null;

  const { user, stats, recentWorkouts } = profile;

  return (
    <div className="space-y-6">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition hover:text-gold">
        <ArrowLeft size={14} /> Back
      </button>

      <div className="glass corner-accent card-pad">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {user.avatar ? (
            <img
              src={assetUrl(user.avatar)}
              alt={user.name}
              className="h-20 w-20 shrink-0 rounded-2xl border border-line/30 object-cover"
            />
          ) : (
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-line/30 bg-gold/10 font-display text-2xl font-semibold text-gold">
              {initials(user.name)}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <h2 className="display text-3xl text-body">{user.name}</h2>
            {user.username && <p className="mt-1 text-sm text-gold">@{user.username}</p>}
            <p className="mt-1.5 text-xs text-muted">
              {GOAL_LABEL[user.goal] || 'Maintaining'} · Member since{' '}
              {formatDate(user.createdAt, { month: 'short', year: 'numeric' })}
            </p>
          </div>

          {profile.isSelf ? (
            <Link to="/app/settings" className="btn-ghost shrink-0 !px-4 !py-2.5 !text-xs">
              <Settings size={14} /> Edit profile
            </Link>
          ) : (
            <button
              type="button"
              onClick={toggleFollow}
              disabled={followBusy}
              className={following ? 'btn-ghost shrink-0 !px-4 !py-2.5 !text-xs' : 'btn-gold shrink-0 !px-4 !py-2.5 !text-xs'}
            >
              {followBusy ? (
                <Loader2 size={14} className="animate-spin" />
              ) : following ? (
                <UserMinus size={14} />
              ) : (
                <UserPlus size={14} />
              )}
              {following ? 'Unfollow' : 'Follow'}
            </button>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Workouts', value: stats.workouts, icon: Dumbbell },
            { label: 'Check-ins', value: stats.checkins, icon: TrendingUp },
            { label: 'Current streak', value: `${stats.currentStreak}d`, icon: Flame },
            { label: 'Followers', value: stats.followers, icon: Users },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-xl border border-line/15 bg-surface2/50 p-3.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold/10 text-gold">
                <Icon size={14} />
              </span>
              <p className="mt-2 font-display text-xl font-semibold text-body">{value}</p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="glass overflow-hidden">
        <div className="flex items-center justify-between border-b border-line/15 px-5 py-4">
          <div>
            <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Recent workouts</h3>
            <p className="text-[11px] text-muted">Latest sessions shared publicly</p>
          </div>
          <span className="badge"><CalendarDays size={11} /> {recentWorkouts.length}</span>
        </div>

        {recentWorkouts.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted">No workouts logged yet.</p>
        ) : (
          <div className="divide-y divide-line/10">
            {recentWorkouts.map((workout) => (
              <div key={workout._id} className="flex items-center gap-3 px-5 py-3.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/10 text-gold">
                  <Dumbbell size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-body">{workout.name}</p>
                  <p className="text-[11px] text-muted">
                    {formatDate(workout.date)} · {workout.duration} min · {workout.caloriesBurned} kcal
                  </p>
                </div>
                <span className={`text-[10px] font-semibold uppercase tracking-wider ${TYPE_COLORS[workout.type] || 'text-muted'}`}>
                  {workout.type}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Profile;
