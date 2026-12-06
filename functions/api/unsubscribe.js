// DPDP: withdrawal of consent as easy as giving it. GET shows a confirm button (so mail scanners that prefetch links cannot unsubscribe anyone); POST records it.
import { sha256Hex } from '../_lib/leadkit.js';

const page = (title, body, status = 200) => new Response(
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${title} | DigiScience Techsol</title><body style="font-family:system-ui,sans-serif;max-width:34rem;margin:3rem auto;padding:0 1rem;line-height:1.5"><h1>${title}</h1>${body}<p><a href="/privacy">Privacy notice</a></p></body></html>`,
  { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' } });

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  let token = url.searchParams.get('t') || '';
  if (request.method === 'POST') {
    try { token = String((await request.formData()).get('t') || token); } catch { /* keep query token */ }
  }
  if (!/^[a-f0-9]{24}$/.test(token)) return page('Link not valid', '<p>This unsubscribe link is not valid. Reply STOP to any email from us and we will remove you.</p>', 400);
  if (request.method === 'GET') {
    return page('Unsubscribe', `<p>Confirm that you want us to stop emailing you.</p><form method="post" action="/api/unsubscribe"><input type="hidden" name="t" value="${token}"><button type="submit" style="padding:.6rem 1.2rem;font-size:1rem">Unsubscribe</button></form>`);
  }
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const kv = env.LEADS_KV;
  if (!kv) return page('Unavailable', '<p>Please reply STOP to any email from us and we will remove you.</p>', 503);
  const leadId = await kv.get(`tok:${token}`);
  if (leadId) {
    const rec = await kv.get(leadId, 'json');
    if (rec) {
      rec.engagement = { ...(rec.engagement || {}), unsubscribedAt: new Date().toISOString() };
      await kv.put(leadId, JSON.stringify(rec), { metadata: { submittedAt: rec.lead?.submittedAt, company: rec.lead?.company, email: rec.lead?.businessEmail, status: rec.status } });
      const email = String(rec.lead?.businessEmail || '').toLowerCase();
      if (email) await kv.put(`unsub:${await sha256Hex(email)}`, new Date().toISOString());
    }
  }
  return page('You are unsubscribed', '<p>We will not email you again unless you contact us. Thank you.</p>');
}
