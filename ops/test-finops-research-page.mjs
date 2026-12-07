import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('..', import.meta.url).pathname;
const page = 'research/state-of-finops-2026-practitioner-takeaways/index.html';
const csv = 'research/state-of-finops-2026-practitioner-takeaways/finops-scope-metrics.csv';

test('FinOps secondary research page exists with Dataset JSON-LD and CSV', () => {
  const html = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8');
  assert.ok(existsSync(`${root}/${csv}`));
  assert.match(html, /"@type":"Dataset"/);
  assert.match(html, /finops-scope-metrics\.csv/);
  assert.match(html, /not official FinOps Foundation/i);
  assert.match(html, /rel="canonical" href="https:\/\/digisciencetechsol\.com\/research\/state-of-finops-2026-practitioner-takeaways\/"/);
  assert.match(html, /href="\/cloud-ai-cost-review"/);
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.ok(blocks.length >= 1);
  const graph = JSON.parse(blocks[0][1]);
  const dataset = graph['@graph'].find((n) => n['@type'] === 'Dataset');
  assert.ok(dataset.distribution?.some((d) => d.contentUrl?.includes('finops-scope-metrics.csv')));
});

test('Sitemap lists FinOps research URL', () => {
  const sitemap = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
  assert.match(sitemap, /state-of-finops-2026-practitioner-takeaways/);
});