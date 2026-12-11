import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, MailCheck, ShieldCheck } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../api/client';
import { GOALS } from '../utils/constants';

const Register = () => {
  const { register, verifyOtp, resendOtp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const prefilledEmail = location.state?.verifyEmail || '';

  const [step, setStep] = useState(prefilledEmail ? 'verify' : 'details');
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: prefilledEmail,
    password: '',
    goal: 'maintain',
    consent: false,
  });
  const [otp, setOtp] = useState('');
  const [devCode, setDevCode] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const otpRef = useRef(null);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = window.setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'verify') otpRef.current?.focus();
  }, [step]);

  const fillSample = () => {
    setForm({
      name: 'John Doe',
      username: 'johndoe',
      email: 'user@example.com',
      password: 'password123',
      goal: 'maintain',
      consent: true,
    });
    toast.info('Sample details filled in — review and submit when ready');
  };

  const submitDetails = async (e) => {
    e.preventDefault();
    if (!/^[a-zA-Z0-9_]{3,30}$/.test(form.username.trim())) {
      toast.error('Username must be 3-30 characters using letters, numbers and underscores');
      return;
    }
    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (!form.consent) {
      toast.error('You must provide informed consent to register');
      return;
    }

    setLoading(true);
    try {
      const result = await register({
        ...form,
        consentGiven: form.consent,
        email: form.email.trim(),
      });
      setDevCode(result.devCode || '');
      setOtp('');
      setStep('verify');
      setResendIn(result.resendAfterSeconds ?? 60);
      toast.success(result.message || 'Verification code sent — check your inbox');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const submitOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error('Enter the 6-digit code from your email');
      return;
    }

    setVerifying(true);
    try {
      const user = await verifyOtp(form.email.trim(), otp);
      toast.success(`Welcome to FITTRACK, ${user.name.split(' ')[0]}`);
      navigate('/app', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
      setOtp('');
      otpRef.current?.focus();
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    if (resendIn > 0 || resending) return;

    setResending(true);
    try {
      const result = await resendOtp(form.email.trim());
      setDevCode(result.devCode || '');
      setOtp('');
      setResendIn(result.resendAfterSeconds ?? 60);
      toast.success('A new verification code is on its way');
      otpRef.current?.focus();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const backToDetails = () => {
    setStep('details');
    setOtp('');
    setDevCode('');
    setResendIn(0);
  };

  const isVerify = step === 'verify';

  return (
    <AuthShell
      title={isVerify ? 'Verify your email' : 'Start your journey'}
      subtitle={
        isVerify
          ? prefilledEmail
            ? `Enter the 6-digit code sent to ${form.email || 'your email'}, or resend it below.`
            : `Enter the 6-digit code we sent to ${form.email || 'your email'} to activate your account.`
          : 'Create your free account. No card required.'
      }
      footer={
        isVerify ? (
          <>
            Already verified?{' '}
            <Link to="/login" className="font-semibold text-gold hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            Already a member?{' '}
            <Link to="/login" className="font-semibold text-gold hover:underline">
              Sign in
            </Link>
          </>
        )
      }
    >
      {isVerify ? (
        <form onSubmit={submitOtp} className="space-y-5">
          <div className="glass flex items-start gap-3 p-4">
            <MailCheck size={18} className="mt-0.5 shrink-0 text-gold" />
            <p className="text-xs leading-relaxed text-muted">
              Check your inbox (and spam folder) for the code. It expires in 10 minutes.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="otp">Verification code</label>
            <input
              id="otp"
              ref={otpRef}
              inputMode="numeric"
              autoComplete="one-time-code"
              className="input text-center text-2xl font-semibold tracking-[0.45em]"
              placeholder="••••••"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              disabled={verifying}
              aria-describedby="otp-hint"
            />
            <p id="otp-hint" className="mt-2 text-[11px] text-muted">
              Enter the 6 digits exactly as they appear in the email.
            </p>
          </div>

          {devCode && (
            <p className="rounded-xl border border-gold/25 bg-gold/5 px-3 py-2 text-center text-xs text-muted">
              Development mode (SMTP not configured). Use code{' '}
              <span className="font-semibold tracking-[0.2em] text-gold">{devCode}</span>
            </p>
          )}

          <button type="submit" disabled={verifying || otp.length !== 6} className="btn-gold w-full">
            {verifying ? <Loader2 size={17} className="animate-spin" /> : <ShieldCheck size={17} />}
            {verifying ? 'Verifying…' : 'Verify & continue'}
          </button>

          <div className="flex items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={backToDetails}
              className="inline-flex items-center gap-1.5 font-semibold text-muted transition hover:text-gold"
            >
              <ArrowLeft size={14} /> Change email
            </button>
            <button
              type="button"
              onClick={resend}
              disabled={resendIn > 0 || resending}
              className="font-semibold text-gold transition hover:underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
            >
              {resending ? 'Sending…' : resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <form onSubmit={submitDetails} className="space-y-5">
            <div>
              <label className="label" htmlFor="name">Full name</label>
              <input
                id="name"
                name="name"
                required
                className="input"
                placeholder="Alex Carter"
                value={form.name}
                onChange={change}
              />
            </div>

            <div>
              <label className="label" htmlFor="username">Username</label>
              <input
                id="username"
                name="username"
                required
                autoComplete="username"
                className="input"
                placeholder="alexcarter"
                minLength={3}
                maxLength={30}
                pattern="[A-Za-z0-9_]+"
                title="3-30 characters: letters, numbers and underscores"
                value={form.username}
                onChange={change}
              />
              <p className="mt-1.5 text-[11px] text-muted">Unique handle used to find you in Community.</p>
            </div>

            <div>
              <label className="label" htmlFor="email">Email address</label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                className="input"
                placeholder="you@example.com"
                value={form.email}
                onChange={change}
              />
            </div>

            <div>
              <label className="label" htmlFor="password">Password</label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={show ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="input pr-11"
                  placeholder="At least 8 characters"
                  value={form.password}
                  onChange={change}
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

            <div>
              <label className="label" htmlFor="goal">Primary goal</label>
              <select id="goal" name="goal" className="select" value={form.goal} onChange={change}>
                {GOALS.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </select>
            </div>

            {/* Informed Consent Checkbox */}
            <div className="space-y-2">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="consent"
                  checked={form.consent}
                  onChange={(e) => setForm({ ...form, consent: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-300 cursor-pointer focus:ring-2 focus:ring-gold focus:outline-none transition"
                  required
                  aria-label="I give informed consent for FITTRACK to collect and process my personal data for fitness tracking purposes"
                />
                <div>
                  <p className="font-medium text-body">
                    I give informed consent for FITTRACK to collect and process my personal data
                    for fitness tracking purposes as described in our Privacy Policy.
                  </p>
                  <span className="text-[10px] text-muted ml-2">
                    <Link
                      to="/privacy"
                      className="text-gold hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Privacy Policy
                    </Link>
                  </span>
                </div>
              </label>
            </div>

            <button type="submit" disabled={loading} className="btn-gold w-full">
              {loading ? <Loader2 size={17} className="animate-spin" /> : <ArrowRight size={17} />}
              {loading ? 'Sending code…' : 'Create account'}
            </button>

            <p className="text-center text-[11px] leading-relaxed text-muted">
              By creating an account you agree to train hard, track honestly and transform consistently.
            </p>
          </form>
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={fillSample}
              className="text-[10px] uppercase tracking-[0.15em] text-gold hover:underline"
            >
              Fill sample details
            </button>
          </div>
        </>
      )}
    </AuthShell>
  );
};

export default Register;
