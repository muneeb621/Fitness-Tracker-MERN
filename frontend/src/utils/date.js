export const toISODate = (date = new Date()) => {
  const d = new Date(date);
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
};

export const todayISO = () => toISODate(new Date());

export const addDays = (isoDate, days) => {
  const d = new Date(`${isoDate}T12:00:00`);
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

export const formatDate = (date, opts = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  new Date(date).toLocaleDateString('en-US', opts);

export const formatShortDate = (date) =>
  new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export const formatTime = (date) =>
  new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export const timeAgo = (date) => {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatShortDate(date);
};

export const friendlyDay = (isoDate) => {
  const today = todayISO();
  if (isoDate === today) return 'Today';
  if (isoDate === addDays(today, -1)) return 'Yesterday';
  if (isoDate === addDays(today, 1)) return 'Tomorrow';
  return formatDate(`${isoDate}T12:00:00`, { weekday: 'long', month: 'short', day: 'numeric' });
};

export const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
};

export const clamp = (n, min, max) => Math.min(Math.max(n, min), max);

export const pct = (value, goal) => (goal > 0 ? Math.round((value / goal) * 100) : 0);

export const num = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
