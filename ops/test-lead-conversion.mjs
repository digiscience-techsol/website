// Inbound conversion tests: filter, scoring, lead record/queue, quarantine, ops state, anonymous signals, unsubscribe. No network, no real leads.
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
globalThis.crypto ||= webcrypto;
const base = new URL('../functions/', import.meta.url);
const kit = await import(new URL('_lib/leadkit.js', base));
const {onRequest: leadReq} = await import(new URL('api/lead.js', base));
const {onRequest: stateReq} = await import(new URL('api/leads/state.js', base));
const {onRequest: signalReq} = await import(new URL('api/signal.js', base));
const {onRequest: unsubReq} = await import(new URL('api/unsubscribe.js', base));
let calls = [];
globalThis.fetch = async (url, o) => { calls.push({url, o}); return new Response('{}', {status: 200}); };
class KV { m = new Map();
  async get(k, t) { const v = this.m.get(k); return v === undefined ? null : (t === 'json' ? JSON.parse(v) : v); }
  async put(k, v) { this.m.set(k, v); }
  async list({prefix = ''} = {}) { return {keys: [...this.m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({name})), list_complete: true}; } }
const ORIGIN = 'https://digisciencetechsol.com';
const post = (payload, env) => leadReq({request: new Request(ORIGIN + '/api/lead', {method: 'POST', headers: {origin: ORIGIN, 'content-type': 'application/json'}, body: JSON.stringify(payload)}), env});
const real = {formType: 'contact', sourcePage: '/contact', name: 'Asha Rao', email: 'asha@acmefin.in', company: 'Acme Finance NBFC', role: 'CTO', businessProblem: 'We are an NBFC and need an RBI FREE-AI board policy and an AI inventory before the audit.', consent: true, clientProof: {interacted: true, dwellMs: 42000}};
let n = 0; const t = async (name, fn) => { calls = []; await fn(); n++; console.log('PASS', name); };

await t('classify: real, test, spam, solicitation, disposable, too fast', () => {
  const L = (o) => ({fullName: 'Asha Rao', businessEmail: 'asha@acmefin.in', company: 'Acme', role: '', businessProblem: 'We need an AI policy for our lending business.', businessContext: '', workflowPain: '', formType: 'contact', ...o});
  assert.equal(kit.classifyLead(L({}), {clientProof: {dwellMs: 30000}}).quality, 'real');
  assert.equal(kit.classifyLead(L({businessEmail: 'qa@example.invalid'}), {}).quality, 'test');
  assert.equal(kit.classifyLead(L({fullName: 'Samuelnes', company: 'google', businessProblem: 'READ THE NEWS AND EARN $50,000,000 PER MONTH'}), {}).quality, 'spam');
  assert.equal(kit.classifyLead(L({businessProblem: 'Hi, our prices start from just $195. I just visited digisciencetechsol.com'}), {clientProof: {dwellMs: 9000}}).quality, 'spam');
  assert.notEqual(kit.classifyLead(L({businessEmail: 'x@mailinator.com'}), {clientProof: {dwellMs: 1000}}).quality, 'real');
  assert.ok(kit.classifyLead(L({}), {clientProof: {dwellMs: 900}}).reasons.includes('submitted_too_fast'));
  assert.equal(kit.classifyLead(L({fullName: 'Hello http://x.com/a Admin'}), {}).quality, 'spam');
});
await t('score: fit and intent separate, tiers, scorecard and pages', () => {
  const lead = {businessEmail: 'asha@acmefin.in', company: 'Acme Finance NBFC', role: 'CTO', industry: '', businessProblem: real.businessProblem, desiredOutcome: '', governanceRequirements: '', formType: 'design_partner', timeline: '', budgetRange: '', websiteOrLinkedIn: ''};
  const s = kit.scoreLead(lead, {intentPages: ['pricing', 'design_partner']});
  assert.equal(s.tier, 'Hot'); assert.ok(s.fit >= 50 && s.intent >= 35); assert.equal(s.total, Math.min(s.fit + s.intent, 100));
  const low = kit.scoreLead({...lead, businessEmail: 'x@gmail.com', role: '', company: '', businessProblem: 'hello there', formType: 'scorecard'}, {scorecard: {score: 3, gaps: [0]}});
  assert.equal(low.tier, 'Nurture'); assert.ok(low.breakdown.intent.scorecard_low_readiness);
});
await t('contact form accepts name, email and need without company (progressive profiling)', async () => {
  const kv = new KV;
  const r = await post({formType: 'contact', sourcePage: '/contact', name: 'Priya Nair', email: 'priya@scalebank.in', company: '', businessProblem: 'Need a DPDP-ready AI vendor review before we pilot a claims assistant.', consent: true, clientProof: {interacted: true, dwellMs: 35000}}, {LEADS_KV: kv});
  assert.equal(r.status, 200);
  const rec = JSON.parse(kv.m.get([...kv.m.keys()].find((k) => k.startsWith('DST-'))));
  assert.equal(rec.lead.company, '');
  assert.equal(rec.quality, 'real');
});
await t('real lead is stored with quality/score/queue/unsub token, and notified', async () => {
  const kv = new KV; const r = await post({...real, nurtureOptIn: true, scorecard: {score: 5, gaps: [0, 1, 99, 'x']}, intentPages: ['pricing', 'bogus']}, {LEADS_KV: kv, LEAD_WEBHOOK_URL: 'https://mock.invalid'});
  assert.equal(r.status, 200);
  const id = [...kv.m.keys()].find((k) => k.startsWith('DST-')); const rec = JSON.parse(kv.m.get(id));
  assert.equal(rec.quality, 'real'); assert.equal(rec.status, 'New'); assert.ok(rec.fitScore > 0); assert.equal(rec.engagement.reply, 'pending');
  assert.deepEqual(rec.lead.scorecard.gaps, [0, 1]); assert.deepEqual(rec.lead.intentPages, ['pricing']); assert.equal(rec.lead.nurtureOptIn, true);
  assert.deepEqual(JSON.parse(kv.m.get('inbox:pending')), [id]); assert.deepEqual(JSON.parse(kv.m.get('idx:nurture')), [id]);
  assert.equal(kv.m.get('tok:' + rec.engagement.unsubToken), id);
  assert.ok(calls.some((c) => c.url === 'https://mock.invalid'));
});
await t('quarantine: spam is stored, never notified or queued, sender sees normal success', async () => {
  const kv = new KV; const r = await post({...real, name: 'Samuelnes', company: 'google', email: 'a@gmail.com', businessProblem: 'READ THE NEWS AND EARN $50,000,000 PER MONTH', clientProof: {dwellMs: 20000}}, {LEADS_KV: kv});
  assert.equal(r.status, 400); // strong keyword spam is still rejected up front, as before
  const r2 = await post({...real, businessProblem: 'Our prices start from $195 for video. I just visited digisciencetechsol.com', email: 'joanna@gmail.com', company: 'Sadye Duke', name: 'Joanna Riggs'}, {LEADS_KV: kv, LEAD_WEBHOOK_URL: 'https://mock.invalid', RESEND_API_KEY: 'k', LEAD_NOTIFICATION_FROM: 'a@b.c', LEAD_NOTIFICATION_TO: 'd@e.f'});
  assert.equal(r2.status, 200); assert.equal(calls.length, 0);
  const rec = JSON.parse(kv.m.get([...kv.m.keys()].find((k) => k.startsWith('DST-')))); assert.equal(rec.quality, 'spam'); assert.equal(rec.status, 'Quarantined');
  assert.equal(kv.m.get('inbox:pending'), undefined);
});
await t('test leads are tagged and never queued for reply', async () => {
  const kv = new KV; await post({...real, email: 'qa@example.invalid', name: 'Synthetic QA'}, {LEADS_KV: kv});
  assert.equal(JSON.parse(kv.m.get([...kv.m.keys()].find((k) => k.startsWith('DST-')))).quality, 'test'); assert.equal(kv.m.get('inbox:pending'), undefined);
});
await t('ops state endpoint: auth, pending view, ack with whitelisted patch and dequeue', async () => {
  const kv = new KV; await post(real, {LEADS_KV: kv}); const id = [...kv.m.keys()].find((k) => k.startsWith('DST-'));
  const call = (m, path, body, tok = 'good') => stateReq({request: new Request(ORIGIN + '/api/leads/state' + path, {method: m, headers: {authorization: 'Bearer ' + tok}, body: body ? JSON.stringify(body) : undefined}), env: {LEADS_KV: kv, LEAD_DASHBOARD_TOKEN: 'good'}});
  assert.equal((await call('GET', '?view=pending', null, 'bad')).status, 401);
  const p = await (await call('GET', '?view=pending')).json(); assert.equal(p.leads.length, 1); assert.ok(p.leads[0].engagement.unsubToken);
  await call('POST', '', {op: 'ack', leadId: id, patch: {reply: 'sent', evil: 'x', replyId: 'rid'}, dequeue: true});
  const rec = JSON.parse(kv.m.get(id)); assert.equal(rec.engagement.reply, 'sent'); assert.equal(rec.engagement.evil, undefined); assert.ok(rec.engagement.unsubToken);
  assert.deepEqual(JSON.parse(kv.m.get('inbox:pending')), []);
});
await t('anonymous signal: whitelisted counters only, bots and foreign origins ignored, no identifiers stored', async () => {
  const kv = new KV; const s = (body, o = ORIGIN, ua = 'Mozilla/5.0') => signalReq({request: new Request(ORIGIN + '/api/signal', {method: 'POST', headers: {origin: o, 'user-agent': ua, 'cf-connecting-ip': '1.2.3.4'}, body: JSON.stringify(body)}), env: {LEADS_KV: kv}});
  await s({e: 'page_pricing'}); await s({e: 'intent_combo', c: ['pricing', 'design_partner']}); await s({e: 'evil'}); await s({e: 'page_pricing'}, 'https://evil.example'); await s({e: 'page_pricing'}, ORIGIN, 'Googlebot/2.1');
  const key = [...kv.m.keys()].find((k) => k.startsWith('sig:')); const day = JSON.parse(kv.m.get(key));
  assert.equal(day.events.page_pricing, 1); assert.equal(day.events.evil, undefined); assert.equal(day.combos['design_partner+pricing'], 1);
  assert.ok(!kv.m.get(key).includes('1.2.3.4') && !/mozilla/i.test(kv.m.get(key)));
});
await t('unsubscribe: GET only confirms, POST records and blocks future nurture', async () => {
  const kv = new KV; await post({...real, nurtureOptIn: true}, {LEADS_KV: kv}); const id = [...kv.m.keys()].find((k) => k.startsWith('DST-')); const tok = JSON.parse(kv.m.get(id)).engagement.unsubToken;
  const env = {LEADS_KV: kv};
  const g = await unsubReq({request: new Request(ORIGIN + '/api/unsubscribe?t=' + tok), env}); assert.equal(g.status, 200); assert.equal(JSON.parse(kv.m.get(id)).engagement.unsubscribedAt, undefined);
  const p = await unsubReq({request: new Request(ORIGIN + '/api/unsubscribe', {method: 'POST', body: new URLSearchParams({t: tok})}), env}); assert.equal(p.status, 200);
  assert.ok(JSON.parse(kv.m.get(id)).engagement.unsubscribedAt);
  const st = await stateReq({request: new Request(ORIGIN + '/api/leads/state?view=unsub&email=asha@acmefin.in', {headers: {authorization: 'Bearer good'}}), env: {...env, LEAD_DASHBOARD_TOKEN: 'good'}});
  assert.equal((await st.json()).unsubscribed, true);
  assert.equal((await unsubReq({request: new Request(ORIGIN + '/api/unsubscribe?t=zz'), env})).status, 400);
});
console.log(`${n} inbound-conversion tests passed; no network, no real leads.`);
