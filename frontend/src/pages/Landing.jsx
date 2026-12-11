import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Check,
  ChevronRight,
  Dumbbell,
  Flame,
  HeartPulse,
  Menu,
  ShieldCheck,
  Star,
  TrendingUp,
  Trophy,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import Logo from '../components/Logo';
import ProgressRing from '../components/ProgressRing';

const FEATURES = [
  {
    icon: Dumbbell,
    title: 'Workout logging',
    text: 'Build sessions in seconds — sets, reps, weight, distance and duration. Every detail captured.',
  },
  {
    icon: UtensilsCrossed,
    title: 'Nutrition & macros',
    text: 'Track calories, protein, carbs and fats against goals you control. No guesswork, no guilt.',
  },
  {
    icon: TrendingUp,
    title: 'Progress intelligence',
    text: 'Weight, body fat and measurements plotted over time. See the transformation, not just the number.',
  },
  {
    icon: Flame,
    title: 'Streaks that stick',
    text: 'Daily momentum tracking that rewards consistency. Miss a day? The chart tells the truth.',
  },
  {
    icon: BellRing,
    title: 'Smart reminders',
    text: 'Workouts, meals, water and weigh-ins — scheduled around your week, not someone else’s.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by design',
    text: 'Your data lives in your own account, secured with JWT auth and encrypted passwords.',
  },
];

const STEPS = [
  { n: '01', title: 'Set your baseline', text: 'Add your weight, goal and daily targets. FITTRACK calibrates your dashboard around you.' },
  { n: '02', title: 'Log the work', text: 'Every workout, meal and check-in takes under a minute. Consistency becomes automatic.' },
  { n: '03', title: 'Watch it compound', text: 'Charts, streaks and milestones turn effort into proof. Adjust, progress, repeat.' },
];

const TESTIMONIALS = [
  {
    quote: 'The streak system changed everything for me. I stopped negotiating with myself and just showed up.',
    name: 'Marcus Reid',
    role: 'Down 14 kg in 5 months',
    initials: 'MR',
  },
  {
    quote: 'Finally one place for lifts, meals and measurements. My coach and I actually use the same numbers now.',
    name: 'Priya Shah',
    role: 'Half-marathon finisher',
    initials: 'PS',
  },
  {
    quote: 'It looks like a luxury product and works like a serious training tool. That combination is rare.',
    name: 'Daniel Okafor',
    role: 'Powerlifter, 3× national qualifier',
    initials: 'DO',
  },
];

const NAV_LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#how', label: 'How it works' },
  { href: '#results', label: 'Results' },
];

const Landing = () => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="overflow-x-hidden">
      {/* NAV */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-line/10 bg-page/80 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link to="/" aria-label="FITTRACK home">
            <Logo size={38} />
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} className="text-xs font-medium uppercase tracking-[0.16em] text-muted transition hover:text-gold">
                {l.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link to="/login" className="btn-ghost !px-4 !py-2.5 !text-xs">
              Sign in
            </Link>
            <Link to="/register" className="btn-gold !px-5 !py-2.5 !text-xs">
              Start free <ArrowRight size={14} />
            </Link>
          </div>

          <button className="btn-icon md:hidden" onClick={() => setMenuOpen((v) => !v)} aria-label="Toggle menu">
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-line/10 bg-page/95 px-5 py-4 md:hidden">
            <nav className="flex flex-col gap-1">
              {NAV_LINKS.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm text-muted hover:bg-gold/10 hover:text-gold"
                >
                  {l.label}
                </a>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link to="/login" className="btn-ghost !text-xs">Sign in</Link>
                <Link to="/register" className="btn-gold !text-xs">Start free</Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* HERO */}
      <section className="relative overflow-hidden pt-[72px]">
        <div className="dot-grid absolute inset-0 opacity-[0.35]" />
        <div className="absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full bg-gold/15 blur-[130px]" />
        <div className="absolute -left-52 top-1/2 h-[420px] w-[420px] rounded-full bg-gold/10 blur-[120px]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:pb-28 lg:pt-20">
          <div className="animate-fade-up">
            <span className="badge">
              <Zap size={12} /> The all-in-one fitness OS
            </span>

            <h1 className="display mt-6 text-[52px] leading-[0.92] text-body sm:text-7xl xl:text-[88px]">
              No excuses.
              <br />
              <span className="gold-text">Just progress.</span>
            </h1>

            <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted">
              FITTRACK is the dark-mode command center for people who take training seriously. Log workouts, dial in
              nutrition, track your body and build the streak that changes everything.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className="btn-gold">
                Start training free <ArrowRight size={17} />
              </Link>
              <Link to="/login" className="btn-outline">
                View live demo <ChevronRight size={17} />
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3">
              {['No credit card', 'Demo data included', 'Cancel anytime'].map((t) => (
                <span key={t} className="inline-flex items-center gap-2 text-xs text-muted">
                  <Check size={14} className="text-gold" /> {t}
                </span>
              ))}
            </div>

            <div className="mt-10 flex items-center gap-4">
              <div className="flex -space-x-2.5">
                {['MR', 'PS', 'DO', 'AK'].map((i) => (
                  <span
                    key={i}
                    className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-page bg-surface2 font-display text-[10px] font-semibold text-gold"
                  >
                    {i}
                  </span>
                ))}
              </div>
              <div>
                <div className="flex items-center gap-0.5 text-gold">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={13} fill="currentColor" strokeWidth={0} />
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  <span className="font-semibold text-body">4.9/5</span> from 2,400+ athletes
                </p>
              </div>
            </div>
          </div>

          {/* Dashboard mockup */}
          <div className="relative animate-fade-up [animation-delay:120ms]">
            <div className="absolute -inset-6 rounded-[32px] bg-gold/10 blur-2xl" />
            <div className="glass-strong relative overflow-hidden p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-muted">Tuesday, week 6</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-body">Your progress</p>
                </div>
                <span className="badge"><Flame size={12} /> 12-day streak</span>
              </div>

              <div className="mt-6 flex items-center gap-6">
                <ProgressRing value={78} size={132} stroke={10} label="78%" sublabel="Weekly goal" />
                <div className="flex-1 space-y-3">
                  {[
                    { label: 'Workouts', value: '4 / 5', pct: 80 },
                    { label: 'Protein', value: '162 / 180g', pct: 90 },
                    { label: 'Calories', value: '2,140 / 2,400', pct: 89 },
                  ].map((m) => (
                    <div key={m.label}>
                      <div className="flex items-center justify-between text-[10px] uppercase tracking-wider">
                        <span className="text-muted">{m.label}</span>
                        <span className="text-body">{m.value}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface2">
                        <div className="h-full rounded-full bg-gradient-to-r from-gold-dark to-gold-light" style={{ width: `${m.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex h-24 items-end gap-2">
                {[42, 68, 30, 88, 55, 96, 74].map((h, i) => (
                  <div key={i} className="flex h-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t ${i === 5 ? 'bg-gradient-to-t from-gold-dark to-gold-light shadow-gold' : 'bg-gold/25'}`}
                      style={{ height: `${h}%` }}
                    />
                  </div>
                ))}
              </div>

              <div className="mt-5 space-y-2">
                {[
                  { icon: Dumbbell, name: 'Push Day — Chest & Triceps', meta: '62 min · 480 kcal' },
                  { icon: HeartPulse, name: 'Morning Run — 5K', meta: '32 min · 340 kcal' },
                ].map(({ icon: Icon, name, meta }) => (
                  <div key={name} className="flex items-center gap-3 rounded-xl border border-line/15 bg-surface2/50 px-3 py-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold/10 text-gold">
                      <Icon size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-body">{name}</p>
                      <p className="text-[10px] text-muted">{meta}</p>
                    </div>
                    <Check size={15} className="text-gold" />
                  </div>
                ))}
              </div>
            </div>

            <div className="glass absolute -bottom-16 -left-6 hidden items-center gap-2.5 px-4 py-3 sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold/15 text-gold">
                <TrendingUp size={15} />
              </span>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted">Weight trend</p>
                <p className="text-sm font-semibold text-body">−3.8 kg <span className="text-[10px] font-normal text-muted">/ 6 wks</span></p>
              </div>
            </div>

            <div className="glass absolute -right-4 -top-5 hidden items-center gap-2 px-3.5 py-2.5 sm:flex">
              <Trophy size={15} className="text-gold" />
              <p className="text-[11px] font-medium text-body">New PR · Bench 80 kg</p>
            </div>
          </div>
        </div>

        {/* Stats band */}
        <div className="relative border-y border-line/15 bg-surface/40 backdrop-blur">
          <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-line/10 px-5 sm:px-8 lg:grid-cols-4">
            {[
              ['12,400+', 'Athletes training'],
              ['486k', 'Workouts logged'],
              ['3.9M', 'Meals tracked'],
              ['92%', 'Stay consistent'],
            ].map(([value, label]) => (
              <div key={label} className="px-4 py-7 text-center">
                <p className="font-display text-3xl font-semibold text-body">{value}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-muted">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <div className="max-w-2xl">
          <p className="eyebrow">Built for the work</p>
          <h2 className="display mt-3 text-4xl text-body sm:text-5xl">
            Everything you need.
            <br />
            <span className="gold-text">Nothing you don't.</span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Six tightly integrated tools replace the spreadsheet, the notes app and the three fitness apps you never
            open.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="glass group card-pad transition duration-300 hover:-translate-y-1 hover:border-gold/40">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-line/25 bg-gold/10 text-gold transition group-hover:bg-gold group-hover:text-black">
                <Icon size={22} strokeWidth={1.7} />
              </span>
              <h3 className="mt-5 font-display text-xl font-semibold uppercase tracking-wide text-body">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="relative overflow-hidden border-y border-line/15 bg-surface/30 py-20 lg:py-28">
        <div className="dot-grid absolute inset-0 opacity-20" />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <p className="eyebrow">The system</p>
              <h2 className="display mt-3 text-4xl text-body sm:text-5xl">
                Three steps to
                <br />
                <span className="gold-text">unrecognizable.</span>
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              No 47-page onboarding. Set your baseline, log the work, and let the data build the case for you.
            </p>
          </div>

          <div className="mt-12 grid gap-4 lg:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="relative rounded-2xl border border-line/20 bg-page/60 p-6 lg:p-7">
                <span className="font-display text-5xl font-bold italic text-gold/25">{s.n}</span>
                <h3 className="mt-4 font-display text-2xl font-semibold uppercase tracking-wide text-body">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
                <span className="absolute right-6 top-6 h-2 w-2 rounded-full bg-gold" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RESULTS */}
      <section id="results" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Receipts, not promises</p>
          <h2 className="display mt-3 text-4xl text-body sm:text-5xl">
            Real people. <span className="gold-text">Real progress.</span>
          </h2>
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="glass corner-accent card-pad">
              <div className="flex gap-0.5 text-gold">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={14} fill="currentColor" strokeWidth={0} />
                ))}
              </div>
              <blockquote className="mt-4 text-sm leading-relaxed text-body/90">“{t.quote}”</blockquote>
              <figcaption className="mt-6 flex items-center gap-3 border-t border-line/15 pt-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line/30 bg-gold/10 font-display text-xs font-semibold text-gold">
                  {t.initials}
                </span>
                <div>
                  <p className="text-sm font-medium text-body">{t.name}</p>
                  <p className="text-[11px] text-muted">{t.role}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="px-5 pb-20 sm:px-8 lg:pb-28">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-br from-gold/20 via-surface to-surface px-6 py-16 text-center sm:px-12">
          <div className="dot-grid absolute inset-0 opacity-25" />
          <div className="absolute left-1/2 top-0 h-[280px] w-[520px] -translate-x-1/2 rounded-full bg-gold/20 blur-[100px]" />
          <div className="relative">
            <p className="eyebrow">Your next chapter starts today</p>
            <h2 className="display mx-auto mt-4 max-w-3xl text-4xl text-body sm:text-6xl">
              The body you want is built <span className="gold-text">one logged day</span> at a time.
            </h2>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/register" className="btn-gold">
                Create free account <ArrowRight size={17} />
              </Link>
              <Link to="/login" className="btn-outline">
                Explore the demo
              </Link>
            </div>
            <p className="mt-4 text-[11px] uppercase tracking-[0.18em] text-muted">Demo login: demo@fittrack.com / demo1234</p>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-line/15 bg-surface/30">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-12 sm:px-8 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xs">
            <Logo size={32} />
            <p className="mt-4 text-xs leading-relaxed text-muted">
              The luxury dark-mode fitness tracker for people who train, track and transform on purpose.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {[
              { title: 'Product', links: ['Features', 'How it works', 'Results'] },
              { title: 'Account', links: ['Sign in', 'Create account', 'Demo'] },
              { title: 'Company', links: ['About', 'Privacy', 'Terms'] },
            ].map((col) => (
              <div key={col.title}>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">{col.title}</p>
                <ul className="mt-3 space-y-2">
                  {col.links.map((l) => (
                    <li key={l}>
                      <a href="#features" className="text-xs text-muted transition hover:text-body">{l}</a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="border-t border-line/10 px-5 py-5 text-center text-[10px] uppercase tracking-[0.18em] text-muted">
          © {new Date().getFullYear()} FITTRACK · Train • Track • Transform
        </div>
      </footer>
    </div>
  );
};

export default Landing;
