// Offline consistency test: sitemap <-> files <-> llms files <-> IndexNow key files.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const xml = rd('sitemap.xml');
const entries = [...xml.matchAll(/<loc>https:\/\/digisciencetechsol\.com([^<]*)<\/loc><lastmod>([^<]*)<\/lastmod>/g)];
ok(entries.length > 40, 'sitemap has too few entries');
const today = new Date().toISOString().slice(0, 10);
const seen = new Set();
for (const [, p, lm] of entries) {
  ok(!seen.has(p), `duplicate sitemap url ${p}`); seen.add(p);
  ok(/^\d{4}-\d{2}-\d{2}$/.test(lm) && lm <= today, `bad lastmod ${lm} for ${p}`);
  const c = p === '/' ? ['index.html'] : p.endsWith('/') ? [p.slice(1) + 'index.html'] : [p.slice(1) + '.html', p.slice(1)];
  const f = c.find((x) => fs.existsSync(path.join(root, x)));
  ok(f, `sitemap url has no file: ${p}`);
  if (f) ok(!/noindex/i.test((rd(f).match(/<meta name="robots"[^>]*>/i) || [''])[0]), `noindex page listed in sitemap: ${p}`);
}
const B = '/research/ai-governance-disclosure-benchmark/';
ok(seen.has(B), 'benchmark missing from sitemap');
const moneyLastmod = {
  '/pricing': '2026-12-08',
  '/cloud-ai-cost-review': '2026-12-09',
  '/ai-readiness-report': '2026-12-09',
  '/ai-workflow-pilot': '2026-12-09',
};
const lmByPath = Object.fromEntries(entries.map(([, p, lm]) => [p, lm]));
for (const [p, want] of Object.entries(moneyLastmod)) {
  ok(seen.has(p), `money URL missing from sitemap: ${p}`);
  ok(lmByPath[p] === want, `sitemap lastmod for ${p} want ${want}, got ${lmByPath[p]}`);
}
const robots = rd('robots.txt');
ok(/Sitemap:\s*https:\/\/digisciencetechsol\.com\/sitemap\.xml/.test(robots), 'robots.txt must reference sitemap.xml');
for (const f of ['llms.txt', 'llms-full.txt']) {
  const t = rd(f);
  ok(t.includes('https://digisciencetechsol.com' + B + 'scores.csv'), `${f}: scores.csv URL missing`);
  ok(t.includes('https://digisciencetechsol.com' + B + 'evidence.csv'), `${f}: evidence.csv URL missing`);
}
ok(rd('llms.txt').includes('Q: How many Indian NBFCs, fintechs and insurers publicly disclose AI governance?'), 'llms.txt: benchmark answer-first Q&A missing');
ok(rd('llms.txt').includes('Q: What does a fixed-price cloud and AI cost review cost and include?'), 'llms.txt: cost review service Q&A missing');
const home = rd('index.html');
ok(/"@type":"ItemList"/.test(home) && home.includes('"price":"24999"') && home.includes('https://digisciencetechsol.com/cloud-ai-cost-review'), 'index.html: ItemList + Offer JSON-LD incomplete');
ok(/"@type":"Organization"/.test(home) && home.includes('founder#person') && home.includes('"@type":"Person"') && home.includes('#website'), 'index.html: Organization + Person + WebSite JSON-LD incomplete');
ok(home.includes('id="home-priced-services"'), 'index.html: home-priced-services section missing');
ok((home.match(/href="\/cloud-ai-cost-review"/g) || []).length >= 2, 'index.html: need multiple crawlable links to cost review');
{
  const body = rd('cloud-ai-cost-review.html');
  ok(/"@type":"Product"/.test(body) && !/ProfessionalService/.test(body), 'cloud-ai-cost-review.html: Product JSON-LD missing or ProfessionalService still present');
  ok(body.includes('"price":"24999"') && body.includes('"price":"499"'), 'cloud-ai-cost-review.html: INR/USD Offer prices missing');
  ok(body.includes('id="service-facts"'), 'cloud-ai-cost-review.html: service-facts block missing');
}
for (const [page, inr, usd] of [
  ['ai-readiness-report.html', '"price":"29999"', '"price":"799"'],
  ['ai-workflow-pilot.html', '"price":"74999"', '"price":"1800"'],
]) {
  const body = rd(page);
  ok(/"@type":"Product"/.test(body) && !/ProfessionalService/.test(body), `${page}: Product JSON-LD missing or ProfessionalService still present`);
  ok(body.includes(inr) && body.includes(usd), `${page}: INR/USD Offer prices missing`);
  ok(body.includes('id="service-facts"'), `${page}: service-facts block missing`);
}
const html = rd('research/ai-governance-disclosure-benchmark/index.html');
ok(/id="executive-summary"/.test(html) && /1 of 28/.test(html), 'benchmark page: answer-first summary/headline missing');
ok(fs.existsSync(path.join(root, 'research/ai-governance-disclosure-benchmark/scores.csv')) && fs.existsSync(path.join(root, 'research/ai-governance-disclosure-benchmark/evidence.csv')), 'benchmark CSVs missing');
try { execFileSync('node', [path.join(root, 'ops/indexnow-prepare.mjs')], { stdio: 'pipe' }); } catch (e) { fails.push('indexnow-prepare: ' + (e.stderr || e.message).toString().trim()); }
if (fails.length) { console.error('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(`test-sitemap-indexnow: OK (${entries.length} sitemap urls)`);
