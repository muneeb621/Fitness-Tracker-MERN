import { Link } from 'react-router-dom';
import { Dumbbell, Flame, TrendingUp } from 'lucide-react';
import Logo from './Logo';

const AuthShell = ({ children, title, subtitle, footer }) => (
  <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
    {/* Brand panel */}
    <div className="relative hidden overflow-hidden border-r border-line/20 lg:flex lg:flex-col lg:justify-between lg:p-12">
      <div className="dot-grid absolute inset-0 opacity-40" />
      <div className="absolute -left-32 top-1/3 h-[420px] w-[420px] rounded-full bg-gold/15 blur-[110px]" />
      <div className="absolute -right-20 bottom-0 h-[320px] w-[320px] rounded-full bg-gold/10 blur-[100px]" />

      <div className="relative">
        <Link to="/">
          <Logo size={40} />
        </Link>
      </div>

      <div className="relative max-w-lg">
        <p className="eyebrow">The fitness operating system</p>
        <h1 className="display mt-4 text-6xl text-body">
          No excuses.
          <br />
          <span className="gold-text">Just progress.</span>
        </h1>
        <p className="mt-5 max-w-md text-sm leading-relaxed text-muted">
          Log every rep, every meal and every milestone. FITTRACK turns consistent effort into visible, measurable
          transformation.
        </p>

        <div className="mt-10 grid grid-cols-3 gap-3">
          {[
            { icon: Dumbbell, label: 'Workouts', value: '1,248' },
            { icon: Flame, label: 'Calories', value: '486k' },
            { icon: TrendingUp, label: 'PRs broken', value: '3,902' },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="glass p-4">
              <Icon size={18} className="text-gold" />
              <p className="mt-3 font-display text-xl font-semibold text-body">{value}</p>
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="relative text-[11px] uppercase tracking-[0.24em] text-muted">
        Train <span className="text-gold">•</span> Track <span className="text-gold">•</span> Transform
      </p>
    </div>

    {/* Form panel */}
    <div className="flex items-center justify-center px-5 py-10 sm:px-8">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-8 lg:hidden">
          <Link to="/">
            <Logo size={36} />
          </Link>
        </div>
        <p className="eyebrow">Member access</p>
        <h2 className="display mt-2 text-4xl text-body">{title}</h2>
        {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>
  </div>
);

export default AuthShell;
