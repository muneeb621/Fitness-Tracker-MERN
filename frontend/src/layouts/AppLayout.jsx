import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Dumbbell,
  UtensilsCrossed,
  TrendingUp,
  Trophy,
  FileBarChart2,
  BellRing,
  LifeBuoy,
  Settings,
  Users,
  ClipboardList,
  LogOut,
  Menu,
  X,
  Bell,
  CheckCheck,
  Moon,
  Sun,
  Plus,
  MessageCircle,
  Bot,
} from 'lucide-react';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import api, { assetUrl } from '../api/client';
import { timeAgo } from '../utils/date';
import { useToast } from '../context/ToastContext';

const NAV = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true, title: 'Dashboard' },
  { to: '/app/workouts', label: 'Workouts', icon: Dumbbell, title: 'Workouts' },
  { to: '/app/routines', label: 'Routines', icon: ClipboardList, title: 'Routines' },
  { to: '/app/nutrition', label: 'Nutrition', icon: UtensilsCrossed, title: 'Nutrition' },
  { to: '/app/progress', label: 'Progress', icon: TrendingUp, title: 'Progress' },
  { to: '/app/achievements', label: 'Achievements', icon: Trophy, title: 'Achievements' },
  { to: '/app/reports', label: 'Reports', icon: FileBarChart2, title: 'Reports' },
  { to: '/app/chat', label: 'AI Coach', icon: Bot, title: 'AI Coach' },
  { to: '/app/reminders', label: 'Reminders', icon: BellRing, title: 'Reminders' },
  { to: '/app/support', label: 'Support', icon: LifeBuoy, title: 'Support' },
  { to: '/app/community', label: 'Community', icon: Users, title: 'Community' },
  { to: '/app/settings', label: 'Settings', icon: Settings, title: 'Settings' },
];

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

const Avatar = ({ user, size = 'h-9 w-9' }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [user?.avatar]);

  if (user?.avatar && !imgError) {
    return (
      <img
        src={assetUrl(user.avatar)}
        alt={user.name}
        onError={() => setImgError(true)}
        className={`${size} shrink-0 rounded-full border border-line/40 object-cover`}
      />
    );
  }

  return (
    <span
      className={`${size} flex shrink-0 items-center justify-center rounded-full border border-line/40 bg-gold/15 font-display text-sm font-semibold text-gold`}
    >
      {initials(user?.name)}
    </span>
  );
};

const AppLayout = () => {
  const { user, logout, updateUser } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const bellRef = useRef(null);

  const current = NAV.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)));

  const loadNotifications = async () => {
    try {
      const { data } = await api.get('/notifications?limit=12');
      setNotifications(data.notifications || []);
      setUnread(data.unread || 0);
    } catch {
      /* silent */
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = window.setInterval(loadNotifications, 60000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
    setBellOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onClick = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const markAll = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications((n) => n.map((x) => ({ ...x, read: true })));
      setUnread(0);
    } catch {
      /* silent */
    }
  };

  const markOne = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((n) => n.map((x) => (x._id === id ? { ...x, read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
    } catch {
      /* silent */
    }
  };

  const toggleTheme = async () => {
    const theme = user?.preferences?.theme === 'light' ? 'dark' : 'light';
    try {
      const { data } = await api.put('/auth/preferences', { theme });
      updateUser(data.user);
      toast.success(`${theme === 'light' ? 'Light' : 'Dark gold'} theme enabled`);
    } catch {
      toast.error('Could not switch theme');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const resolveNotificationLink = (link) => {
    if (!link) return null;
    if (link.startsWith('/app') || link.startsWith('http')) return link;
    return `/app${link.startsWith('/') ? link : `/${link}`}`;
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <NavLink to="/app">
          <Logo size={36} />
        </NavLink>
        <button className="btn-icon lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
          <X size={17} />
        </button>
      </div>
      <div className="gold-rule mx-5" />

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
          >
            <Icon size={18} strokeWidth={1.9} />
            {label}
            {to === '/app/reminders' && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-gold" />}
          </NavLink>
        ))}
      </nav>

      <div className="mx-3 mb-4 rounded-xl border border-line/20 bg-gradient-to-br from-gold/10 to-transparent p-4">
        <p className="eyebrow">Stay consistent</p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Log every session. The streak is built one day at a time.
        </p>
        <button onClick={() => navigate('/app/workouts')} className="btn-gold mt-3 w-full !px-3 !py-2 !text-[11px]">
          <Plus size={14} /> Log workout
        </button>
      </div>

      <div className="border-t border-line/15 p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Avatar user={user} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-body">{user?.name}</p>
            <p className="truncate text-[11px] text-muted">{user?.email}</p>
          </div>
          <button onClick={handleLogout} className="text-muted transition hover:text-red-400" title="Sign out" aria-label="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-[268px]">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] border-r border-line/15 bg-surface/60 backdrop-blur-xl lg:block">
        {sidebar}
      </aside>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] border-r border-line/20 bg-surface shadow-card animate-fade-in">
            {sidebar}
          </aside>
        </div>
      )}

      {/* Topbar */}
      <header className="sticky top-0 z-30 border-b border-line/10 bg-page/80 backdrop-blur-xl">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
          <button className="btn-icon lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            <Menu size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold uppercase tracking-wide text-body">
              {current?.title || 'Dashboard'}
            </h1>
            <p className="hidden text-[11px] uppercase tracking-[0.18em] text-muted sm:block">Train • Track • Transform</p>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button onClick={toggleTheme} className="btn-icon" aria-label="Toggle theme" title="Toggle theme">
              {user?.preferences?.theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>

            <div className="relative" ref={bellRef}>
              <button onClick={() => setBellOpen((v) => !v)} className="btn-icon relative" aria-label="Notifications">
                <Bell size={17} />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold px-1 text-[9px] font-bold text-black">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line/25 bg-surface shadow-card animate-fade-up">
                  <div className="flex items-center justify-between border-b border-line/15 px-4 py-3">
                    <p className="text-sm font-semibold text-body">Notifications</p>
                    <button onClick={markAll} className="inline-flex items-center gap-1 text-[11px] text-gold hover:underline">
                      <CheckCheck size={13} /> Mark all read
                    </button>
                  </div>
                  <div className="max-h-[340px] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-8 text-center text-sm text-muted">You're all caught up.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n._id}
                          onClick={() => {
                            if (!n.read) markOne(n._id);
                            const target = resolveNotificationLink(n.link);
                            if (target) navigate(target);
                            setBellOpen(false);
                          }}
                          className={`flex w-full gap-3 border-b border-line/10 px-4 py-3 text-left transition hover:bg-gold/5 ${
                            n.read ? 'opacity-60' : ''
                          }`}
                        >
                          <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.read ? 'bg-muted/40' : 'bg-gold'}`} />
                          <span className="min-w-0">
                            <span className="block text-xs font-semibold text-body">{n.title}</span>
                            <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{n.message}</span>
                            <span className="mt-1 block text-[10px] uppercase tracking-wider text-muted/70">{timeAgo(n.createdAt)}</span>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <NavLink to="/app/settings" className="ml-1 hidden items-center gap-2 sm:flex">
              <Avatar user={user} />
            </NavLink>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
};

export default AppLayout;