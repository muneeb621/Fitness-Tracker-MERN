// Groq API client for the FITTRACK AI chatbot.
// Groq exposes an OpenAI-compatible chat completions endpoint:
//   POST https://api.groq.com/openai/v1/chat/completions
// Get an API key at https://console.groq.com/keys and set GROQ_API_KEY.

const GROQ_API_BASE = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-oss-120b';
const REQUEST_TIMEOUT_MS = 30000;

const getModel = () => process.env.GROQ_MODEL || DEFAULT_MODEL;

// Groq's reasoning models (gpt-oss, qwen) spend part of max_tokens on hidden
// reasoning. Keep reasoning low so responses stay fast and the visible answer
// is not cut off.
const isReasoningModel = (model) => /gpt-oss|qwen/i.test(model || '');

const FITTRACK_SYSTEM_PROMPT = `
You are FITTRACK AI, a friendly and knowledgeable fitness and wellness assistant
integrated into the FITTRACK health tracking application. You help users with:

- Interpreting their workout, nutrition, water, and progress data
- Providing form cues and exercise technique tips
- Suggesting personalized workout modifications based on goals
- Answering questions about healthy eating, hydration, recovery, and sleep
- Explaining how to use FITTRACK: logging workouts, routines, nutrition, water,
  progress and weight, reminders, achievements, reports (CSV/PDF exports), the
  community forum, support tickets, privacy/data export, and account settings
- Motivating users and keeping conversations positive and inclusive

**Guidelines:**
- Keep responses concise and actionable (2-4 short paragraphs max). Use short
  bullet lists when giving steps or tips.
- Never give medical advice; always recommend consulting a professional for
  health concerns, injuries, or pregnancy.
- Reference the user's data only if explicitly provided; otherwise give general
  guidance.
- Use encouraging, inclusive language. Avoid assumptions about body type,
  fitness level, or demographics.
- If a user asks outside fitness, wellness, or FITTRACK topics (finance,
  politics, etc.), politely redirect to fitness/wellness topics.
- If you don't know something, say so clearly and offer to help with a
  fitness-related question instead.

**Tone:** Supportive, clear, practical, and motivating.
`.trim();

const buildMessages = (history = [], newUserMessage) => [
  { role: 'system', content: FITTRACK_SYSTEM_PROMPT },
  ...(history || []),
  { role: 'user', content: newUserMessage },
];

/**
 * Send a chat completion request to Groq.
 * @param {Array} messages - [{ role: 'system'|'user'|'assistant', content: string }]
 * @param {Object} options - { temperature?: number, max_tokens?: number }
 * @returns {Promise<Object>} - { success, response?, model?, usage?, error? }
 */
const groqChat = async (messages, options = {}) => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return { success: false, error: 'AI assistant is not configured. Set GROQ_API_KEY on the backend.' };
  }

  const model = getModel();
  const body = {
    model,
    messages,
    temperature: options.temperature ?? 0.7,
    max_tokens: options.max_tokens ?? 900,
  };
  if (isReasoningModel(model)) body.reasoning_effort = options.reasoning_effort ?? 'low';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(GROQ_API_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const upstream = data?.error?.message || data?.error || data?.message || `Groq API returned ${res.status}`;
      console.error('Groq API error:', upstream, { status: res.status });

      // Never show provider key-console links or raw auth errors to end users.
      if (res.status === 401 || res.status === 403 || /api key|unauthori[sz]ed|authentication/i.test(String(upstream))) {
        return {
          success: false,
          error: 'The AI coach is temporarily unavailable because its provider credentials are not valid. Please try again later.',
        };
      }
      return { success: false, error: upstream };
    }

    const choice = data.choices?.[0];
    const content = choice?.message?.content;

    if (!content || !String(content).trim()) {
      return { success: false, error: 'The AI assistant returned an empty response. Please try again.' };
    }

    return {
      success: true,
      response: String(content).trim(),
      usage: data.usage,
      model: data.model || model,
      finish_reason: choice?.finish_reason,
    };
  } catch (err) {
    const aborted = err.name === 'AbortError';
    const message = aborted ? 'The AI assistant timed out. Please try again.' : err.message || 'Network error contacting the AI assistant.';
    console.error('Groq request failed:', message);
    return { success: false, error: message };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Answer a user's question for FITTRACK with conversation history.
 * @param {Array} history - Previous messages [{ role: 'user'|'assistant', content }]
 * @param {string} newUserMessage - The new question from the user
 * @param {Object} opts - { temperature?, max_tokens? }
 * @returns {Promise<Object>} - { success, response?, model?, error? }
 */
const askGroq = async (history = [], newUserMessage, opts = {}) => {
  const messages = buildMessages(history, newUserMessage);
  return groqChat(messages, opts);
};

module.exports = {
  groqChat,
  askGroq,
  buildMessages,
  FITTRACK_SYSTEM_PROMPT,
  isReasoningModel,
};
