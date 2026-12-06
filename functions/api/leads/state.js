// Operator endpoint for the inbound runner (ceo/tools/inbound.py): reads the ops queue and writes engagement state back into the same lead record.
import { isOpsAuthorized, sha256Hex } from '../../_lib/leadkit.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const ENGAGEMENT_KEYS = new Set(['reply', 'replySentAt', 'replyId', 'scorecardSentAt', 'scorecardId', 'nurtureSent', 'nurtureStopped', 'telegramAt', 'bookedAt', 'repliedAt', 'note']);
const loadMany = async (kv, ids) => (await Promise.all(ids.map(async (id) => kv.get(id, 'json')))).filter(Boolean);

export async function onRequest({ request, env }) {
  if (!env.LEADS_KV) return json({ ok: false, error: 'Lead storage is not configured' }, 503);
  if (!(await isOpsAuthorized(request, env))) return json({ ok: false, error: 'Unauthorized' }, 401);
  const kv = env.LEADS_KV;
  const url = new URL(request.url);

  if (request.method === 'GET') {
    const view = url.searchParams.get('view');
    if (view === 'pending') return json({ ok: true, leads: await loadMany(kv, (await kv.get('inbox:pending', 'json')) || []) });
    if (view === 'nurture') return json({ ok: true, leads: await loadMany(kv, (await kv.get('idx:nurture', 'json')) || []) });
    if (view === 'signals') {
      const day = /^\d{8}$/.test(url.searchParams.get('day') || '') ? url.searchParams.get('day') : new Date().toISOString().slice(0, 10).replace(/-/g, '');
      return json({ ok: true, day, data: (await kv.get(`sig:${day}`, 'json')) || { events: {}, combos: {} }, watermark: (await kv.get(`wm:sig:${day}`, 'json')) || {} });
    }
    if (view === 'unsub') {
      const email = String(url.searchParams.get('email') || '').toLowerCase();
      return json({ ok: true, unsubscribed: Boolean(email && await kv.get(`unsub:${await sha256Hex(email)}`)) });
    }
    return json({ ok: false, error: 'Unknown view' }, 400);
  }

  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'Bad JSON' }, 400); }

  if (body.op === 'watermark') {
    if (!/^\d{8}$/.test(String(body.day || ''))) return json({ ok: false, error: 'Bad day' }, 400);
    await kv.put(`wm:sig:${body.day}`, JSON.stringify(body.value || {}), { expirationTtl: 7 * 86400 });
    return json({ ok: true });
  }
  if (body.op === 'ack' && /^DST-\d{8}-[A-Z0-9]{8}$/.test(String(body.leadId || ''))) {
    const rec = await kv.get(body.leadId, 'json');
    if (!rec) return json({ ok: false, error: 'Unknown lead' }, 404);
    const patch = {};
    for (const [k, v] of Object.entries(body.patch || {})) if (ENGAGEMENT_KEYS.has(k)) patch[k] = v;
    rec.engagement = { ...(rec.engagement || {}), ...patch };
    if (body.status && ['New', 'Contacted', 'Booked', 'Closed'].includes(body.status)) rec.status = body.status;
    await kv.put(body.leadId, JSON.stringify(rec), { metadata: { submittedAt: rec.lead?.submittedAt, company: rec.lead?.company, email: rec.lead?.businessEmail, status: rec.status } });
    if (body.dequeue) {
      const pending = ((await kv.get('inbox:pending', 'json')) || []).filter((id) => id !== body.leadId);
      await kv.put('inbox:pending', JSON.stringify(pending));
    }
    return json({ ok: true });
  }
  return json({ ok: false, error: 'Unknown op' }, 400);
}
