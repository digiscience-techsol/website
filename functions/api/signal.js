// Anonymous, aggregate-only funnel counters. Stores no IP, user agent, cookie or identifier: only a per-day count per event name
// and per page-combination, in LEADS_KV key sig:YYYYMMDD. Consent-aware clients (GPC/DNT, declined) do not call this.
import { SIGNAL_EVENTS, parseIntentPages, comboKey, BOT_UA, dayKey } from '../_lib/leadkit.js';

const ORIGINS = new Set(['https://digisciencetechsol.com', 'https://www.digisciencetechsol.com']);

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const origin = request.headers.get('origin') || '';
  if (!ORIGINS.has(origin)) return new Response(null, { status: 204 });
  if (BOT_UA.test(request.headers.get('user-agent') || '')) return new Response(null, { status: 204 });
  let body;
  try { body = JSON.parse((await request.text()).slice(0, 2000)); } catch { return new Response(null, { status: 204 }); }
  const e = String((body && body.e) || '');
  if (!SIGNAL_EVENTS.has(e) || !env.LEADS_KV) return new Response(null, { status: 204 });
  const key = `sig:${dayKey()}`;
  try {
    const day = (await env.LEADS_KV.get(key, 'json')) || { events: {}, combos: {} };
    day.events[e] = (day.events[e] || 0) + 1;
    if (e === 'intent_combo') {
      const k = comboKey(body.c);
      if (k.includes('+')) day.combos[k] = (day.combos[k] || 0) + 1;
    }
    await env.LEADS_KV.put(key, JSON.stringify(day), { expirationTtl: 60 * 86400 });
  } catch { /* counters are best effort */ }
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
}
