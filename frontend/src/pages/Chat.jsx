import { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Send, Sparkles, Trash2, User } from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const SUGGESTIONS = [
  'Give me a 30-minute full-body workout for beginners',
  'How much protein should I eat to build muscle?',
  'How do I log a workout and keep my streak?',
  'Tips for staying hydrated during the day',
  'How do I export my progress report?',
];

const MAX_HISTORY = 10;
const WELCOME = {
  role: 'assistant',
  content:
    "Hi, I'm FITTRACK AI. Ask me anything about workouts, nutrition, recovery, or how to use the app. How can I help today?",
};

const storageKey = (userId) => `fittrack_chat_${userId || 'guest'}`;

const loadMessages = (userId) => {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [WELCOME];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : [WELCOME];
  } catch {
    return [WELCOME];
  }
};

const Chat = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [messages, setMessages] = useState(() => loadMessages(user?._id));
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setMessages(loadMessages(user?._id));
  }, [user?._id]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey(user?._id), JSON.stringify(messages.slice(-40)));
    } catch {
      /* storage unavailable — keep chat in memory */
    }
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, user?._id]);

  const send = async (text) => {
    const trimmed = (text ?? input).trim();
    if (!trimmed || sending) return;

    const userMessage = { role: 'user', content: trimmed };
    const history = messages
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .slice(-MAX_HISTORY)
      .map(({ role, content }) => ({ role, content }));

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setSending(true);

    try {
      const { data } = await api.post('/chat', { message: trimmed, history });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.response }]);
    } catch (err) {
      const msg = getErrorMessage(err);
      toast.error(msg);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Sorry, I couldn't answer that right now. ${msg}`, error: true },
      ]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const clearChat = () => {
    setMessages([WELCOME]);
    setInput('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Your personal coach</p>
          <h2 className="display mt-2 text-4xl text-body">Ask FITTRACK AI</h2>
          <p className="mt-2 text-sm text-muted">
            Get answers on training, nutrition, recovery, and how to use the app.
          </p>
        </div>
        <button type="button" onClick={clearChat} className="btn-ghost shrink-0" disabled={sending}>
          <Trash2 size={15} /> Clear chat
        </button>
      </div>

      <div className="glass corner-accent flex min-h-[60vh] flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite">
          {messages.map((m, i) => {
            const isUser = m.role === 'user';
            return (
              <div key={i} className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    isUser ? 'bg-surface2 text-muted' : 'bg-gold/10 text-gold'
                  }`}
                >
                  {isUser ? <User size={16} /> : <Bot size={16} />}
                </span>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl border px-4 py-3 text-sm leading-relaxed [overflow-wrap:anywhere] sm:max-w-[75%] ${
                    isUser
                      ? 'rounded-tr-sm border-gold/25 bg-gold/10 text-body'
                      : m.error
                        ? 'rounded-tl-sm border-red-400/25 bg-red-400/5 text-red-300'
                        : 'rounded-tl-sm border-line/15 bg-surface2/50 text-body/90'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold/10 text-gold">
                <Bot size={16} />
              </span>
              <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-line/15 bg-surface2/50 px-4 py-3 text-sm text-muted">
                <Loader2 size={14} className="animate-spin text-gold" /> Thinking…
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {messages.length <= 1 && (
          <div className="flex flex-wrap gap-2 border-t border-line/10 px-4 py-3 sm:px-6">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                disabled={sending}
                className="chip text-left transition hover:border-gold/40 hover:text-gold disabled:opacity-50"
              >
                <Sparkles size={12} className="shrink-0 text-gold" /> {s}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-end gap-2 border-t border-line/15 bg-surface2/30 p-3 sm:p-4"
        >
          <textarea
            ref={inputRef}
            className="textarea min-h-[46px] flex-1 resize-none !py-2.5"
            rows={1}
            maxLength={2000}
            placeholder="Ask about workouts, nutrition, or the app…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label="Message FITTRACK AI"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="btn-gold shrink-0 !px-4 !py-2.5 !text-xs"
            aria-label="Send message"
          >
            {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      <p className="text-center text-[11px] text-muted">
        FITTRACK AI provides general fitness guidance, not medical advice. Consult a professional for health concerns.
      </p>
    </div>
  );
};

export default Chat;
