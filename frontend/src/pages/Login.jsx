import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../api/client';

const Login = () => {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(form.email.trim(), form.password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}`);
      navigate('/app');
    } catch (err) {
      if (err?.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
        toast.info('Verify your email to finish signing in');
        navigate('/register', { state: { verifyEmail: form.email.trim() } });
        return;
      }
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => setForm({ email: 'demo@fittrack.com', password: 'demo1234' });

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to pick up right where you left off."
      footer={
        <>
          New to FITTRACK?{' '}
          <Link to="/register" className="font-semibold text-gold hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        <div>
          <label className="label" htmlFor="email">Email or username</label>
          <div className="relative">
            <Mail size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id="email"
              type="text"
              required
              autoComplete="username"
              className="input pl-11"
              placeholder="you@example.com or username"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <Lock size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              id="password"
              type={show ? 'text' : 'password'}
              required
              autoComplete="current-password"
              className="input px-11"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted transition hover:text-gold"
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading} className="btn-gold w-full">
          {loading ? <Loader2 size={17} className="animate-spin" /> : <ArrowRight size={17} />}
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <button onClick={fillDemo} className="btn-ghost mt-3 w-full !text-xs">
        Use demo account
      </button>

      <div className="mt-6 flex items-center gap-3">
        <span className="h-px flex-1 bg-line/15" />
        <span className="text-[10px] uppercase tracking-[0.2em] text-muted">Demo credentials</span>
        <span className="h-px flex-1 bg-line/15" />
      </div>
      <p className="mt-3 text-center text-xs text-muted">
        <span className="text-gold">demo@fittrack.com</span> / <span className="text-gold">demo1234</span>
      </p>
    </AuthShell>
  );
};

export default Login;
