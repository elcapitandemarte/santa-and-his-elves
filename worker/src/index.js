// POST /chat {character, game, history} -> {text}
// The API key stays here as a secret; the game never sees it. Nothing is stored.
import Anthropic from '@anthropic-ai/sdk';
import { buildSystem, cleanHistory, PERSONAS, FALLBACK_LINE } from '../../src/persona.js';

const recent = new Map(); // visitor -> send times (best effort, per server instance)

function cors(env, req) {
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim());
  const ok = allowed.includes('*') || allowed.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? (allowed.includes('*') ? '*' : origin) : 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin'
  };
}
const reply = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

function tooMany(env, visitor) {
  const now = Date.now(), windowMs = 10 * 60 * 1000, limit = +env.PER_VISITOR_LIMIT || 30;
  const times = (recent.get(visitor) || []).filter((t) => now - t < windowMs);
  if (times.length >= limit) return true;
  times.push(now);
  recent.set(visitor, times);
  if (recent.size > 5000) recent.clear();
  return false;
}

export default {
  async fetch(req, env) {
    const headers = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const url = new URL(req.url);
    if (req.method !== 'POST' || url.pathname !== '/chat') return reply({ error: 'not_found' }, 404, headers);
    if (headers['Access-Control-Allow-Origin'] === 'null') return reply({ error: 'origin' }, 403, headers);
    if (tooMany(env, req.headers.get('CF-Connecting-IP') || 'unknown')) return reply({ error: 'rate_limited' }, 429, headers);

    let body;
    try { body = await req.json(); } catch { return reply({ error: 'bad_json' }, 400, headers); }
    const character = PERSONAS[body?.character] ? body.character : null;
    const messages = cleanHistory(body?.history);
    if (!character || !messages) return reply({ error: 'bad_request' }, 400, headers);

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      const res = await client.beta.messages.create({
        model: env.MODEL || 'claude-opus-5-6',
        max_tokens: 2000,
        output_config: { effort: 'low' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: buildSystem(character, body.game),
        messages
      });
      if (res.stop_reason === 'refusal') return reply({ text: FALLBACK_LINE }, 200, headers);
      const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join(' ').trim();
      return reply({ text: text || FALLBACK_LINE }, 200, headers);
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) return reply({ error: 'busy' }, 503, headers);
      if (err instanceof Anthropic.APIError) return reply({ error: 'upstream', status: err.status }, 502, headers);
      return reply({ error: 'failed' }, 500, headers);
    }
  }
};
