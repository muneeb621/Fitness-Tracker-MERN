const fetch = globalThis.fetch;

// Grok API configuration
// The Grok API uses a similar format to OpenAI's chat completions API.
// Base endpoint: https://api.x.ai/v1/chat/completions
// Model: grok-beta (or grok-2, grok-2-vision depending on availability)

const GROK_API_BASE = 'https://api.x.ai/v1/chat/completions';
const GROK_MODEL = process.env.GROK_MODEL || 'grok-beta';

/**
 * Send a message to Grok AI and get a response.
 * @param {Array} messages - Chat message array in OpenAI format
 *   [{role: 'system'|'user'|'assistant', content: string}]
 * @param {Object} options - Optional parameters
 *   { temperature?: number, max_tokens?: number }
 * @returns {Promise<Object>} - Grok response with structure:
 *   { success: boolean, response: string, usage?: object, error?: string }
 */
const grokChat = async (messages, options = {}) => {
  const apiKey = process.env.GROK_API_KEY;
  if (!apiKey) {
    return { success: false, error: 'Grok API key not configured. Set GROK_API_KEY on Railway.' };
  }

  const body = {
    model: GROK_MODEL,
    messages,
    ...options,
  };

  try {
    const res = await fetch(GROK_API_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      timeout: 30000, // 30 second timeout
    });

    const data = await res.json();

    if (!res.ok) {
      console.error('Grok API error:', data.error || data.message || 'Unknown error', { status: res.status });
      return { success: false, error: data.error || data.message || `Grok API returned ${res.status}` };
    }

    // Return the assistant's message content
    const choice = data.choices?.[0];
    const content = choice?.message?.content;

    if (!content) {
      return { success: false, error: 'Grok response had no content', raw: data };
    }

    return {
      success: true,
      response: content,
      usage: data.usage,
      model: data.model,
      finish_reason: data.choices?.[0]?.finish_reason,
    };
  } catch (err) {
    console.error('Grok request failed:', err.message);
    return { success: false, error: err.message || 'Network error contacting Grok API' };
  }
};

/**
 * System prompt tailored for FITTRACK fitness assistant.
 * Keeps responses focused on fitness, nutrition, and wellness while being helpful.
 */
const FITTRACK_SYSTEM_PROMPT = `
You are FITTRACK AI, a friendly and knowledgeable fitness and wellness assistant 
integrated into the FITTRACK health tracking application. You help users with:

- Interpreting their workout, nutrition, and progress data
- Providing form cues and exercise technique tips
- Suggesting personalized workout modifications based on goals
- Answering questions about healthy eating, hydration, and recovery
- Motivating users and keeping conversations positive and inclusive

**Guidelines:**
- Keep responses concise and actionable (2-4 short paragraphs max).
- Never give medical advice; always recommend consulting a professional for 
  health concerns, injuries, or pregnancy.
- Reference the user's data only if explicitly provided; otherwise give general 
  guidance.
- Use encouraging, inclusive language. Avoid assumptions about body type, 
  fitness level, or demographics.
- If a user asks outside your domain (finance, politics, etc.), politely redirect 
  to fitness/wellness topics.
- If you don't know something, say so clearly and offer to help with a fitness-related question instead.

**Tone:** Supportive, clear, practical, and motivating.
`.trim();

/**
 * Generate a Grok chat payload with the FITTRACK system prompt prepended.
 * @param {Array} userMessages - User's message history (each {role, content})
 * @returns {Array} - Full message array ready for Grok API
 */
const buildMessages = (userMessages) => [
  { role: 'system', content: FITTRACK_SYSTEM_PROMPT },
  ...(userMessages || []),
];

/**
 * Handle a user's chat question for FITTRACK.
 * Wraps the Grok API call with error handling and format normalization.
 * @param {Array} history - Recent messages [{role, content}]
 * @param {string} newUserMessage - The new question from the user
 * @param {Object} opts - Optional: { temperature?, max_tokens? }
 * @returns {Promise<Object>} - { success, response, error }
 */
const askGrok = async (history = [], newUserMessage, opts = {}) => {
  const messages = buildMessages(history.map((m) => ({
    role: m.role || 'user',
    content: m.content || m,
  })));
  messages.push({ role: 'user', content: newUserMessage });

  const result = await grokChat(messages, {
    temperature: opts.temperature ?? 0.7,
    max_tokens: opts.max_tokens ?? 500,
  });

  if (!result.success) return result;

  // Strip any leading/trailing whitespace and ensure we have content
  result.response = result.response.trim();
  return result;
};

module.exports = { grokChat, askGrok, buildMessages, FITTRACK_SYSTEM_PROMPT };