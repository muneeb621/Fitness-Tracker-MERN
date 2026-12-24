import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LifeBuoy,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import Modal from '../components/Modal';
import EmptyState, { PageLoader } from '../components/EmptyState';
import { useToast } from '../context/ToastContext';
import { formatDate, timeAgo } from '../utils/date';

const FAQS = [
  {
    q: 'How do I change my calorie and macro targets?',
    a: 'Open Settings → Daily Goals. Update calories, protein, carbs, fats, water and weekly workout targets. Your dashboard and nutrition rings update immediately.',
  },
  {
    q: 'Does deleting a workout break my streak?',
    a: 'Your current streak is recalculated from the workouts you have logged. If you delete a session that was part of the streak, the streak adjusts to reflect the remaining history.',
  },
  {
    q: 'Can I switch between dark and light mode?',
    a: 'Yes. Use the sun/moon button in the top bar, or go to Settings → Preferences. The signature Dark Gold theme is the default; Light Mode is available for bright environments.',
  },
  {
    q: 'Where is my data stored?',
    a: 'Your account data is stored in MongoDB behind a JWT-authenticated API. Passwords are hashed with bcrypt and never returned by the API. Each user can only access their own records.',
  },
  {
    q: 'How do reminders reach me?',
    a: 'Reminders are stored in your account with a time and repeat days. This build exposes them in-app; wiring email or push delivery only requires connecting a provider to the reminder scheduler.',
  },
];

const STATUS_STYLES = {
  open: '!border-sky-400/30 !bg-sky-400/10 !text-sky-400',
  'in-progress': '!border-gold/30 !bg-gold/10 !text-gold',
  resolved: '!border-emerald-400/30 !bg-emerald-400/10 !text-emerald-400',
  closed: '!border-line/30 !bg-surface2 !text-muted',
};

const TUTORIAL_STEPS = [
  {
    id: 1,
    title: 'Getting Started',
    content:
      'Welcome to FITTRACK! This step-by-step guide will help you make the most of your fitness journey. Start by setting up your profile in the Settings section, where you can add your name, goals, and daily targets.',
  },
  {
    id: 2,
    title: 'Logging Workouts',
    content:
      'To log a workout, navigate to the Workouts page and click the "Add Workout" button. Select the type of exercise, duration, and any notes. Your streaks will be automatically tracked and displayed on your dashboard.',
  },
  {
    id: 3,
    title: 'Tracking Nutrition',
    content:
      'Use the Nutrition page to log your daily food intake and macronutrients. You can set daily calorie and macro goals in Settings → Daily Goals. The app will track your progress against your targets.',
  },
  {
    id: 4,
    title: 'Monitoring Progress',
    content:
      'Your progress is visualized through charts and stats on the Dashboard and Progress pages. You can view weight trends, goal weight tracking, and celebrate milestones. All data is stored securely in your account.',
  },
  {
    id: 5,
    title: 'Community & Social',
    content:
      'Connect with friends through the Community page. Search for other users, view their public profiles, and follow them to stay updated on their fitness journey. You can also participate in the Forum/Q&A board to ask questions and share tips.',
  },
  {
    id: 6,
    title: 'Privacy & Data Controls',
    content:
      'FITTRACK respects your privacy. In Settings → Privacy & Data Control, you can toggle your profile visibility (Public/Private), export all your personal data as JSON, or permanently delete your account. GDPR consent is required during registration.',
  },
];

const Support = () => {
  const toast = useToast();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [reply, setReply] = useState('');
  const [replying, setReplying] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [form, setForm] = useState({ subject: '', category: 'technical', priority: 'medium', message: '' });
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(1);

  const load = async () => {
    try {
      const { data } = await api.get('/support');
      setTickets(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(getErrorMessage ? getErrorMessage(err) : err?.response?.data?.message || 'Failed to load tickets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) {
      toast.error('Subject and message are required');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post('/support', form);
      setTickets((t) => [data, ...t]);
      setExpanded(data._id);
      setModalOpen(false);
      setForm({ subject: '', category: 'technical', priority: 'medium', message: '' });
      toast.success('Ticket submitted — support will reply within 24 hours');
    } catch (err) {
      toast.error(getErrorMessage ? getErrorMessage(err) : err?.response?.data?.message || 'Failed to submit ticket');
    } finally {
      setSaving(false);
    }
  };

  const sendReply = async (ticket) => {
    if (!reply.trim()) return;
    setReplying(true);
    try {
      const { data } = await api.post(`/support/${ticket._id}/reply`, { message: reply.trim() });
      setTickets((list) => list.map((t) => (t._id === data._id ? data : t)));
      setReply('');
      toast.success('Reply sent');
    } catch (err) {
      toast.error(getErrorMessage ? getErrorMessage(err) : err?.response?.data?.message || 'Failed to send reply');
    } finally {
      setReplying(false);
    }
  };

  const closeTicket = async (ticket) => {
    try {
      const { data } = await api.put(`/support/${ticket._id}/close`);
      setTickets((list) => list.map((t) => (t._id === data._id ? data : t)));
      toast.success('Ticket closed');
    } catch (err) {
      toast.error(getErrorMessage ? getErrorMessage(err) : err?.response?.data?.message || 'Failed to close ticket');
    }
  };

  const nextTutorialStep = () => {
    if (tutorialStep < TUTORIAL_STEPS.length) {
      setTutorialStep(tutorialStep + 1);
    } else {
      setShowTutorial(false);
      setTutorialStep(1);
    }
  };

  const prevTutorialStep = () => {
    if (tutorialStep > 1) {
      setTutorialStep(tutorialStep - 1);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">We have your back</p>
          <h2 className="display mt-2 text-4xl text-body">Support</h2>
          <p className="mt-2 text-sm text-muted">Questions, issues, feature ideas — bring them here.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setTutorialStep(1);
              setShowTutorial(true);
            }}
            className="btn-ghost shrink-0"
          >
            <Sparkles size={16} className="text-gold" /> Tutorial & Guide
          </button>
          <button type="button" onClick={() => setModalOpen(true)} className="btn-gold shrink-0">
            <Plus size={17} /> New ticket
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        {/* FAQ */}
        <div className="min-w-0 space-y-4">
          <div className="glass corner-accent card-pad">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/10 text-gold">
                <LifeBuoy size={20} />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Quick answers</h3>
                <p className="text-[11px] text-muted">Most questions are already covered.</p>
              </div>
            </div>

            <div className="mt-5 space-y-2">
              {FAQS.map((faq, i) => (
                <div key={faq.q} className="overflow-hidden rounded-xl border border-line/15 bg-surface2/40">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === i ? -1 : i)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                    aria-expanded={openFaq === i}
                  >
                    <span className="min-w-0 break-words text-xs font-medium text-body [overflow-wrap:anywhere]">{faq.q}</span>
                    <ChevronDown
                      size={15}
                      className={`shrink-0 text-muted transition-transform ${openFaq === i ? 'rotate-180 text-gold' : ''}`}
                    />
                  </button>
                  {openFaq === i && (
                    <p className="break-words border-t border-line/10 px-4 py-3 text-xs leading-relaxed text-muted [overflow-wrap:anywhere]">{faq.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="glass card-pad">
            <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Response times</h3>
            <div className="mt-3 space-y-2 text-xs text-muted">
              <p className="flex justify-between">
                <span>Technical issue</span>
                <span className="text-body">Under 24h</span>
              </p>
              <p className="flex justify-between">
                <span>Account & billing</span>
                <span className="text-body">Under 24h</span>
              </p>
              <p className="flex justify-between">
                <span>Feature requests</span>
                <span className="text-body">Reviewed weekly</span>
              </p>
            </div>
          </div>
        </div>

        {/* Tickets */}
        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h3 className="min-w-0 font-display text-lg font-semibold uppercase tracking-wide text-body">Your tickets</h3>
            <span className="shrink-0 text-[11px] text-muted">{tickets.length} total</span>
          </div>

          {loading ? (
            <PageLoader />
          ) : tickets.length === 0 ? (
            <div className="glass">
              <EmptyState
                icon={MessageSquare}
                title="No tickets yet"
                message="Everything running smoothly? If not, open a ticket and we'll jump in."
                action={
                  <button type="button" onClick={() => setModalOpen(true)} className="btn-gold !py-2.5 !text-xs">
                    <Plus size={14} /> Open a ticket
                  </button>
                }
              />
            </div>
          ) : (
            tickets.map((ticket) => {
              const isOpen = expanded === ticket._id;
              return (
                <div key={ticket._id} className="glass min-w-0 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setExpanded(isOpen ? null : ticket._id);
                      setReply('');
                    }}
                    className="flex w-full items-start gap-3 px-5 py-4 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gold/10 text-gold">
                      <MessageSquare size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="min-w-0 max-w-full break-words text-sm font-medium text-body [overflow-wrap:anywhere]">{ticket.subject}</span>
                        <span className={`badge shrink-0 ${STATUS_STYLES[ticket.status] || ''}`}>{ticket.status}</span>
                      </span>
                      <span className="mt-1 block break-words text-[11px] text-muted [overflow-wrap:anywhere]">
                        {ticket.category} · {ticket.priority} priority · {timeAgo(ticket.createdAt)} ·{' '}
                        {ticket.replies?.length || 0} replies
                      </span>
                    </span>
                    <ChevronDown
                      size={16}
                      className={`mt-1 shrink-0 text-muted transition-transform ${isOpen ? 'rotate-180 text-gold' : ''}`}
                    />
                  </button>

                  {isOpen && (
                    <div className="min-w-0 border-t border-line/15 px-5 py-4">
                      <div className="min-w-0 space-y-3">
                        <div className="min-w-0 rounded-xl border border-line/15 bg-surface2/40 p-3.5">
                          <p className="text-[10px] uppercase tracking-wider text-gold">You · {formatDate(ticket.createdAt)}</p>
                          <p className="mt-1.5 break-words text-xs leading-relaxed text-body/90 [overflow-wrap:anywhere]">{ticket.message}</p>
                        </div>
                        {(ticket.replies || []).map((r) => (
                          <div
                            key={r._id}
                            className={`min-w-0 rounded-xl border p-3.5 ${
                              r.sender === 'support' ? 'border-gold/20 bg-gold/[0.06]' : 'border-line/15 bg-surface2/40'
                            }`}
                          >
                            <p
                              className={`text-[10px] uppercase tracking-wider ${
                                r.sender === 'support' ? 'text-gold' : 'text-muted'
                              }`}
                            >
                              {r.sender === 'support' ? 'FITTRACK Support' : 'You'} · {timeAgo(r.createdAt)}
                            </p>
                            <p className="mt-1.5 break-words text-xs leading-relaxed text-body/90 [overflow-wrap:anywhere]">{r.message}</p>
                          </div>
                        ))}

                        {ticket.status !== 'closed' && (
                          <div className="mt-4 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
                            <input
                              className="input min-w-0 sm:flex-1 !py-2.5"
                              placeholder="Write a reply…"
                              value={reply}
                              onChange={(e) => setReply(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && sendReply(ticket)}
                            />
                            <button
                              type="button"
                              onClick={() => sendReply(ticket)}
                              disabled={replying || !reply.trim()}
                              className="btn-gold shrink-0 !px-4 !py-2.5 !text-[11px]"
                            >
                              {replying ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Send
                            </button>
                            <button
                              type="button"
                              onClick={() => closeTicket(ticket)}
                              className="btn-ghost shrink-0 !px-4 !py-2.5 !text-[11px]"
                            >
                              <XCircle size={14} /> Close
                            </button>
                          </div>
                        )}

                        {ticket.status === 'closed' && (
                          <p className="mt-4 inline-flex items-center gap-1.5 text-[11px] text-muted">
                            <CheckCircle2 size={13} className="text-emerald-400" /> This ticket is closed. Open a new
                            ticket if you need more help.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* New Ticket Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Open a Support Ticket"
        subtitle="Describe your issue or request and our team will respond."
      >
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label">Subject</label>
            <input
              className="input"
              placeholder="e.g., Unable to export monthly PDF report"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Category</label>
              <select
                className="select"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="technical">Technical Issue</option>
                <option value="account">Account & Billing</option>
                <option value="feature">Feature Request</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="label">Priority</label>
              <select
                className="select"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label">Message</label>
            <textarea
              className="input min-h-[110px]"
              placeholder="Provide details so we can help faster..."
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-ghost">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-gold">
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Submit Ticket
            </button>
          </div>
        </form>
      </Modal>

      {/* Tutorial Modal */}
      <Modal
        open={showTutorial}
        onClose={() => setShowTutorial(false)}
        title={`FITTRACK Tutorial — Step ${tutorialStep} of ${TUTORIAL_STEPS.length}`}
        subtitle={TUTORIAL_STEPS[tutorialStep - 1].title}
        footer={
          <>
            {tutorialStep > 1 && (
              <button type="button" onClick={prevTutorialStep} className="btn-ghost shrink-0">
                <ChevronLeft size={14} /> Previous
              </button>
            )}
            <button type="button" onClick={nextTutorialStep} className="btn-gold shrink-0">
              {tutorialStep < TUTORIAL_STEPS.length ? (
                <>
                  Next <ChevronRight size={14} />
                </>
              ) : (
                'Got it!'
              )}
            </button>
          </>
        }
      >
        <div className="space-y-4 pt-2">
          <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">
            {TUTORIAL_STEPS[tutorialStep - 1].title}
          </h3>
          <p className="text-sm leading-relaxed text-muted">{TUTORIAL_STEPS[tutorialStep - 1].content}</p>
          <div className="pt-2">
            <small className="text-[10px] uppercase tracking-wider text-gold">
              Step {tutorialStep} of {TUTORIAL_STEPS.length}
            </small>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Support;