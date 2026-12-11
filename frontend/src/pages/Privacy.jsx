import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Logo from '../components/Logo';

const SECTIONS = [
  {
    title: 'What we collect',
    body: 'Your name, email, profile details, and the fitness data you choose to log: workouts, meals, body measurements, reminders, and support messages. Passwords are hashed with bcrypt and never stored in plain text.',
  },
  {
    title: 'How we use it',
    body: 'Your data is used solely to power your account: dashboards, charts, reports, streaks and reminders. We do not sell personal data or share it with advertisers.',
  },
  {
    title: 'Who can see it',
    body: 'Your records are private to your account. Community search only lists profiles you mark as public, and you can switch back to private at any time in Settings → Privacy & Data Control.',
  },
  {
    title: 'Your rights',
    body: 'You can export every record we hold as JSON, withdraw consent, or permanently delete your account and associated data from Settings → Privacy & Data Control. Deletion is immediate and irreversible.',
  },
  {
    title: 'Security',
    body: 'All API routes require a signed JWT, passwords are hashed, requests are rate limited, and input is sanitized against injection. Keep your password private and sign out on shared devices.',
  },
];

const Privacy = () => (
  <div className="min-h-screen px-5 py-10 sm:px-8">
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between">
        <Link to="/">
          <Logo size={36} />
        </Link>
        <Link to="/register" className="inline-flex items-center gap-1.5 text-xs text-gold hover:underline">
          <ArrowLeft size={14} /> Back to sign up
        </Link>
      </div>

      <p className="eyebrow mt-10">Legal</p>
      <h1 className="display mt-2 text-4xl text-body">Privacy Policy</h1>
      <p className="mt-3 text-sm text-muted">
        FITTRACK stores your training data so you can see your progress. Here is exactly what that means.
      </p>

      <div className="mt-8 space-y-4">
        {SECTIONS.map((section) => (
          <section key={section.title} className="glass card-pad">
            <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-body">{section.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{section.body}</p>
          </section>
        ))}
      </div>

      <p className="mt-8 text-center text-[11px] uppercase tracking-[0.2em] text-muted">
        Train <span className="text-gold">•</span> Track <span className="text-gold">•</span> Transform
      </p>
    </div>
  </div>
);

export default Privacy;
