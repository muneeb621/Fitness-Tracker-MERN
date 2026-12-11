import { Activity } from 'lucide-react';

const EmptyState = ({ icon: Icon = Activity, title, message, action }) => (
  <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
    <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-line/20 bg-gold/10 text-gold">
      <Icon size={24} strokeWidth={1.6} />
    </span>
    <h3 className="display text-xl text-body">{title}</h3>
    {message && <p className="mt-2 max-w-sm text-sm text-muted">{message}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const Spinner = ({ size = 22, className = '' }) => (
  <span
    className={`inline-block animate-spin rounded-full border-2 border-gold/25 border-t-gold ${className}`}
    style={{ width: size, height: size }}
    role="status"
    aria-label="Loading"
  />
);

export const PageLoader = () => (
  <div className="flex min-h-[50vh] items-center justify-center">
    <Spinner size={32} />
  </div>
);

export default EmptyState;
