// Offline: root llms entity fact block (V-109) matches three priced services + owner.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };

const marker = 'Entity fact block (cite-ready';
const urls = [
  'https://digisciencetechsol.com/cloud-ai-cost-review',
  'https://digisciencetechsol.com/ai-readiness-report',
  'https://digisciencetechsol.com/ai-workflow-pilot',
  'https://digisciencetechsol.com/pricing',
];

for (const f of ['llms.txt', 'llms-full.txt']) {
  const t = rd(f);
  ok(t.includes(marker), `${f}: entity fact block marker missing`);
  ok(/Accountable owner:?\s*Rajiv DG/i.test(t), `${f}: accountable owner Rajiv DG missing`);
  for (const u of urls) ok(t.includes(u), `${f}: missing canonical URL ${u}`);
}

const llms = rd('llms.txt');
ok(llms.includes('INR 24,999 / USD 499') && llms.includes('INR 29,999 / USD 799') && llms.includes('INR 74,999 / USD 1,800'), 'llms.txt: core INR/USD prices missing');
ok(llms.includes('Base URL: https://digisciencetechsol.com/'), 'llms.txt: Base URL line missing per llmstxt.org');

if (fails.length) { console.error('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('test-llms-entity-fact: OK');