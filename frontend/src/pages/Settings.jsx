import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  Check,
  Loader2,
  Lock,
  Moon,
  Palette,
  Save,
  ShieldCheck,
  Sun,
  Target,
  User as UserIcon,
} from 'lucide-react';
import api, { assetUrl, getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ACTIVITY_LEVELS, GOALS } from '../utils/constants';
import { formatDate } from '../utils/date';
import {
  fromDisplayLength,
  fromDisplayWeight,
  lengthUnit,
  toDisplayLength,
  toDisplayWeight,
  weightBounds,
  weightUnit,
} from '../utils/units';

const Section = ({ icon: Icon, title, description, children }) => (
  <section className="glass card-pad">
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line/25 bg-gold/10 text-gold">
        <Icon size={18} />
      </span>
      <div>
        <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">{title}</h3>
        {description && <p className="mt-0.5 text-[11px] text-muted">{description}</p>}
      </div>
    </div>
    <div className="mt-5">{children}</div>
  </section>
);

const Toggle = ({ checked, onChange, label, hint }) => (
  <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line/15 bg-surface2/50 px-4 py-3">
    <span>
      <span className="block text-sm text-body">{label}</span>
      {hint && <span className="mt-0.5 block text-[11px] text-muted">{hint}</span>}
    </span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition ${checked ? 'border-gold/50 bg-gold/80' : 'border-line/30 bg-surface2'}`}
    >
      <span className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5 bg-muted'}`} />
    </button>
  </label>
);

const Settings = () => {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuth();
  const toast = useToast();
  const units = user?.preferences?.units || 'metric';
  const heightLimits = { min: units === 'imperial' ? 20 : 50, max: units === 'imperial' ? 102 : 260 };
  const weightLimits = weightBounds(20, 400, units);
  const fileRef = useRef(null);
  const [profile, setProfile] = useState({});
  const [goals, setGoals] = useState({});
  const [prefs, setPrefs] = useState({});
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [saving, setSaving] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!user) return;
    setProfile({
      name: user.name || '',
      username: user.username || '',
      email: user.email || '',
      age: user.age ?? '',
      gender: user.gender || 'prefer-not-to-say',
      height: user.height != null ? toDisplayLength(user.height, units) : '',
      weight: user.weight != null ? toDisplayWeight(user.weight, units) : '',
      goal: user.goal || 'maintain',
      activityLevel: user.activityLevel || 'moderate',
    });
    setGoals({
      calories: user.dailyGoals?.calories ?? 2400,
      protein: user.dailyGoals?.protein ?? 160,
      carbs: user.dailyGoals?.carbs ?? 260,
      fats: user.dailyGoals?.fats ?? 70,
      water: user.dailyGoals?.water ?? 3000,
      workoutsPerWeek: user.dailyGoals?.workoutsPerWeek ?? 4,
    });
    setPrefs({
      theme: user.preferences?.theme || 'dark',
      units: user.preferences?.units || 'metric',
      emailNotifications: user.preferences?.emailNotifications ?? true,
      pushNotifications: user.preferences?.pushNotifications ?? true,
      isPublic: user.preferences?.isPublic ?? true,
    });
  }, [user]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving('profile');
    try {
      const payload = {
        ...profile,
        age: profile.age === '' ? undefined : Number(profile.age),
        height: profile.height === '' ? undefined : fromDisplayLength(profile.height, units),
        weight: profile.weight === '' ? undefined : fromDisplayWeight(profile.weight, units),
      };
      const { data } = await api.put('/auth/profile', payload);
      updateUser(data.user);

      if (data.requiresVerification) {
        toast.info(`Verify ${data.email} to finish updating your email`);
        navigate('/register', { state: { verifyEmail: data.email } });
        return;
      }

      toast.success('Profile updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving('');
    }
  };

  const saveGoals = async (e) => {
    e.preventDefault();
    setSaving('goals');
    try {
      const numeric = Object.fromEntries(Object.entries(goals).map(([k, v]) => [k, Number(v)]));
      const { data } = await api.put('/auth/profile', { dailyGoals: numeric });
      updateUser(data.user);
      toast.success('Daily goals updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving('');
    }
  };

  const savePrefs = async (next = prefs) => {
    setSaving('prefs');
    try {
      const { data } = await api.put('/auth/preferences', next);
      updateUser(data.user);
      toast.success('Preferences saved');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving('');
    }
  };

  const setTheme = async (theme) => {
    setPrefs((p) => ({ ...p, theme }));
    setSaving('theme');
    try {
      const { data } = await api.put('/auth/preferences', { theme });
      updateUser(data.user);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving('');
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirm) {
      toast.error('New passwords do not match');
      return;
    }
    setSaving('password');
    try {
      await api.put('/auth/password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving('');
    }
  };

  const uploadAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5 MB');
      return;
    }
    const body = new FormData();
    body.append('avatar', file);
    setUploading(true);
    try {
      // Do NOT set Content-Type manually so browser/Axios attaches the multipart boundary
      const { data } = await api.post('/auth/avatar', body);
      updateUser(data.user);
      toast.success('Profile photo updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const initials = (user?.name || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  // Export user data as JSON for GDPR
  const exportUserData = async () => {
    try {
      const { data } = await api.get('/gdpr/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fittrack-data-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Data exported successfully');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  // Delete user account permanently
  const deleteUserAccount = async () => {
    if (
      !window.confirm(
        'Are you sure you want to permanently delete your FITTRACK account? This action cannot be undone. All your workout data, nutrition records, progress photos, and profile information will be lost.'
      )
    ) {
      return;
    }
    try {
      const { data } = await api.delete('/gdpr/account');
      toast.success(data.message || 'Account deleted');
      setTimeout(() => {
        if (typeof logout === 'function') {
          logout();
        }
        navigate('/login', { replace: true });
      }, 1500);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  // Grant or withdraw GDPR consent
  const toggleConsent = async () => {
    const next = !user?.consentGiven;
    try {
      const { data } = await api.put('/gdpr/consent', { consentGiven: next });
      updateUser({ ...user, consentGiven: data.consentGiven, consentDate: data.consentDate });
      toast.success(next ? 'Consent recorded' : 'Consent withdrawn');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">Your account</p>
        <h2 className="display mt-2 text-4xl text-body">Settings</h2>
        <p className="mt-2 text-sm text-muted">Tune the system around your body, goals and schedule.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.4fr]">
        {/* Left: profile identity */}
        <div className="space-y-6">
          <div className="glass corner-accent card-pad text-center">
            <div className="relative mx-auto h-24 w-24">
              {user?.avatar ? (
                <img
                  src={assetUrl(user.avatar)}
                  alt={user.name}
                  className="h-24 w-24 rounded-full border-2 border-gold/40 object-cover"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-gold/40 bg-gold/10 font-display text-3xl font-semibold text-gold">
                  {initials}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-line/40 bg-surface text-gold shadow transition hover:bg-gold hover:text-black disabled:opacity-50"
                aria-label="Upload profile photo"
              >
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={uploadAvatar} />
            </div>

            <h3 className="mt-4 font-display text-2xl font-semibold text-body">{user?.name}</h3>
            <p className="text-xs text-muted">{user?.email}</p>
            <span className="badge mt-3">{GOALS.find((g) => g.value === user?.goal)?.label || 'Maintain'}</span>

            <div className="mt-6 grid grid-cols-2 gap-2 text-left">
              {[
                ['Height', user?.height ? `${toDisplayLength(user.height, units)} ${lengthUnit(units)}` : '—'],
                ['Weight', user?.weight ? `${toDisplayWeight(user.weight, units)} ${weightUnit(units)}` : '—'],
                ['Age', user?.age || '—'],
                ['Member since', user?.createdAt ? formatDate(user.createdAt, { month: 'short', year: 'numeric' }) : '—'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-line/15 bg-surface2/50 p-3">
                  <p className="text-[9px] uppercase tracking-[0.14em] text-muted">{label}</p>
                  <p className="mt-1 text-xs font-medium text-body">{value}</p>
                </div>
              ))}
            </div>

            <p className="mt-4 text-[10px] leading-relaxed text-muted">JPG, PNG or WebP · max 5 MB</p>
          </div>

          <Section icon={Palette} title="Appearance" description="Theme applies across the app instantly.">
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'dark', label: 'Dark Gold', icon: Moon, preview: 'bg-[#0B0B0D] border-[#D4A359]' },
                { value: 'light', label: 'Light', icon: Sun, preview: 'bg-[#F4F2EE] border-[#B8863B]' },
              ].map(({ value, label, icon: Icon, preview }) => (
                <button
                  type="button"
                  key={value}
                  onClick={() => setTheme(value)}
                  className={`rounded-xl border p-3 text-left transition ${prefs.theme === value ? 'border-gold/60 bg-gold/10' : 'border-line/20 bg-surface2/40 hover:border-gold/30'
                    }`}
                >
                  <span className={`mb-3 flex h-14 items-center justify-center rounded-lg border ${preview}`}>
                    <Icon size={18} className={value === 'dark' ? 'text-gold' : 'text-[#B8863B]'} />
                  </span>
                  <span className="flex items-center justify-between text-[11px] font-medium text-body">
                    {label}
                    {prefs.theme === value && <Check size={13} className="text-gold" />}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="label" htmlFor="s-units">Units</label>
                <select
                  id="s-units"
                  className="select"
                  value={prefs.units}
                  onChange={(e) => setPrefs({ ...prefs, units: e.target.value })}
                >
                  <option value="metric">Metric (kg, cm)</option>
                  <option value="imperial">Imperial (lb, in)</option>
                </select>
              </div>
              <Toggle
                checked={prefs.emailNotifications}
                onChange={(v) => setPrefs({ ...prefs, emailNotifications: v })}
                label="Email notifications"
                hint="Weekly summaries and account updates"
              />
              <Toggle
                checked={prefs.pushNotifications}
                onChange={(v) => setPrefs({ ...prefs, pushNotifications: v })}
                label="Push notifications"
                hint="Streaks, reminders and milestones"
              />
              <button type="button" onClick={() => savePrefs()} disabled={saving === 'prefs'} className="btn-gold w-full !py-2.5 !text-[11px]">
                {saving === 'prefs' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save preferences
              </button>
            </div>
          </Section>

          {/* Privacy & Data Control Section - GDPR */}
          <Section icon={ShieldCheck} title="Privacy & Data Control" description="Manage your privacy settings and data rights.">
            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="privacy-visibility">Profile visibility</label>
                <select
                  id="privacy-visibility"
                  className="select"
                  value={prefs.isPublic !== undefined ? (prefs.isPublic ? 'public' : 'private') : 'public'}
                  onChange={(e) => {
                    const next = { ...prefs, isPublic: e.target.value === 'public' };
                    setPrefs(next);
                    savePrefs(next);
                  }}
                >
                  <option value="public">Public — anyone can view your profile and fitness data</option>
                  <option value="private">Private — only you can view your profile and fitness data</option>
                </select>
                <p className="mt-1 text-[10px] text-muted">
                  Controls who can see your workouts, progress photos, and fitness data.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="data-export">Export data</label>
                  <button
                    id="data-export"
                    type="button"
                    onClick={exportUserData}
                    className="w-full rounded-lg border border-gold/30 bg-gold/5 px-3 py-2 text-[10px] uppercase tracking-wider text-gold transition hover:bg-gold/10 focus:outline-none focus:ring-2 focus:ring-gold/25"
                    aria-label="Export all personal data as JSON"
                  >
                    Export Personal Data (JSON)
                  </button>
                </div>
                <div>
                  <label className="label" htmlFor="data-delete">Delete account</label>
                  <button
                    id="data-delete"
                    type="button"
                    onClick={deleteUserAccount}
                    className="w-full rounded-lg border border-red-500 bg-red-500/10 px-3 py-2 text-[10px] uppercase tracking-wider text-red-400 transition hover:bg-red-500/20 hover:text-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/25"
                    aria-label="Permanently delete your FITTRACK account"
                  >
                    Delete Account (Permanent)
                  </button>
                </div>
              </div>

              <div className="mt-4 border-t border-line/10 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted">
                    Your current consent status:{' '}
                    <span className={user?.consentGiven ? 'text-gold' : 'text-red-400'}>
                      {user?.consentGiven ? 'Given' : 'Not given'}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={toggleConsent}
                    className="rounded-lg border border-line/25 px-3 py-1.5 text-[10px] uppercase tracking-wider text-muted transition hover:border-gold/40 hover:text-gold"
                  >
                    {user?.consentGiven ? 'Withdraw consent' : 'Give consent'}
                  </button>
                </div>
                <p className="mt-1 text-[10px] text-muted">
                  Required for account registration and data processing. You can withdraw consent at any time in settings.
                </p>
              </div>
            </div>
          </Section>
        </div>

        {/* Right: forms */}
        <div className="space-y-6">
          <Section icon={UserIcon} title="Profile" description="Used to personalize targets and your dashboard.">
            <form onSubmit={saveProfile} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="s-name">Full name</label>
                  <input id="s-name" className="input" value={profile.name || ''} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="s-username">Username</label>
                  <input
                    id="s-username"
                    className="input"
                    value={profile.username || ''}
                    onChange={(e) => setProfile({ ...profile, username: e.target.value })}
                    placeholder="alexcarter"
                    minLength={3}
                    maxLength={30}
                    pattern="[A-Za-z0-9_]+"
                    title="3-30 characters: letters, numbers and underscores"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="s-email">Email</label>
                  <input id="s-email" type="email" className="input" value={profile.email || ''} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label" htmlFor="s-age">Age</label>
                  <input id="s-age" type="number" min="10" max="100" className="input" value={profile.age ?? ''} onChange={(e) => setProfile({ ...profile, age: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="s-gender">Gender</label>
                  <select id="s-gender" className="select" value={profile.gender || 'prefer-not-to-say'} onChange={(e) => setProfile({ ...profile, gender: e.target.value })}>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                    <option value="prefer-not-to-say">Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="s-goal">Primary goal</label>
                  <select id="s-goal" className="select" value={profile.goal || 'maintain'} onChange={(e) => setProfile({ ...profile, goal: e.target.value })}>
                    {GOALS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="label" htmlFor="s-height">Height ({lengthUnit(units)})</label>
                  <input id="s-height" type="number" min={heightLimits.min} max={heightLimits.max} className="input" value={profile.height ?? ''} onChange={(e) => setProfile({ ...profile, height: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="s-weight">Weight ({weightUnit(units)})</label>
                  <input id="s-weight" type="number" step="0.1" min={weightLimits.min} max={weightLimits.max} className="input" value={profile.weight ?? ''} onChange={(e) => setProfile({ ...profile, weight: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="s-activity">Activity level</label>
                  <select id="s-activity" className="select" value={profile.activityLevel || 'moderate'} onChange={(e) => setProfile({ ...profile, activityLevel: e.target.value })}>
                    {ACTIVITY_LEVELS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={saving === 'profile'} className="btn-gold !py-2.5 !text-[11px]">
                  {saving === 'profile' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save profile
                </button>
              </div>
            </form>
          </Section>

          <Section icon={Target} title="Daily goals" description="These targets drive your rings, macros and weekly progress.">
            <form onSubmit={saveGoals} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ['calories', 'Calories (kcal)', 500, 10000, 50],
                  ['protein', 'Protein (g)', 0, 600, 5],
                  ['carbs', 'Carbs (g)', 0, 900, 5],
                  ['fats', 'Fats (g)', 0, 400, 5],
                  ['water', 'Water (ml)', 0, 12000, 100],
                  ['workoutsPerWeek', 'Workouts / week', 1, 21, 1],
                ].map(([key, label, min, max, step]) => (
                  <div key={key}>
                    <label className="label" htmlFor={`g-${key}`}>{label}</label>
                    <input
                      id={`g-${key}`}
                      type="number"
                      min={min}
                      max={max}
                      step={step}
                      className="input"
                      value={goals[key] ?? ''}
                      onChange={(e) => setGoals({ ...goals, [key]: e.target.value })}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={saving === 'goals'} className="btn-gold !py-2.5 !text-[11px]">
                  {saving === 'goals' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save goals
                </button>
              </div>
            </form>
          </Section>

          <Section icon={ShieldCheck} title="Security" description="Change your password. Sessions stay signed in until the token expires.">
            <form onSubmit={savePassword} className="space-y-3">
              <div>
                <label className="label" htmlFor="s-current">Current password</label>
                <input id="s-current" type="password" required className="input" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="s-new">New password</label>
                  <input id="s-new" type="password" required minLength={8} className="input" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="s-confirm">Confirm new password</label>
                  <input id="s-confirm" type="password" required minLength={8} className="input" value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={saving === 'password'} className="btn-outline !py-2.5 !text-[11px]">
                  {saving === 'password' ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />} Update password
                </button>
              </div>
            </form>
          </Section>
        </div>
      </div>
    </div>
  );
};

export default Settings;