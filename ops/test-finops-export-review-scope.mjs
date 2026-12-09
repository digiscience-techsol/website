import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('..', import.meta.url).pathname;
const page = 'research/finops-export-review-scope-2026/index.html';
const csv = 'research/finops-export-review-scope-2026/export-review-scope-matrix.csv';

test('FinOps export review scope research page with Dataset JSON-LD and matrix CSV', () => {
  const html = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8');
  assert.ok(existsSync(`${root}/${csv}`));
  assert.match(html, /"@type":"Dataset"/);
  assert.match(html, /export-review-scope-matrix\.csv/);
  assert.match(html, /not official FinOps Foundation/i);
  assert.match(
    html,
    /rel="canonical" href="https:\/\/digisciencetechsol\.com\/research\/finops-export-review-scope-2026\/"/
  );
  assert.match(html, /href="\/cloud-ai-cost-review"/);
  assert.match(html, /href="\/aws-cost-optimization"/);
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.ok(blocks.length >= 1);
  const graph = JSON.parse(blocks[0][1]);
  const dataset = graph['@graph'].find((n) => n['@type'] === 'Dataset');
  assert.ok(dataset.distribution?.some((d) => d.contentUrl?.includes('export-review-scope-matrix.csv')));
});

test('Sitemap lists export review scope research URL', () => {
  const sitemap = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
  assert.match(sitemap, /finops-export-review-scope-2026/);
});

test('Hub pages link to export review scope research', () => {
  const aws = readFileSync(new URL('../aws-cost-optimization.html', import.meta.url), 'utf8');
  const alt = readFileSync(new URL('../cloudability-alternatives.html', import.meta.url), 'utf8');
  const checklist = readFileSync(
    new URL('../proof-assets/responsible-ai-governance-checklist.html', import.meta.url),
    'utf8'
  );
  const target = '/research/finops-export-review-scope-2026/';
  assert.match(aws, new RegExp(`href="${target.replace(/\//g, '\\/')}"`));
  assert.match(alt, new RegExp(`href="${target.replace(/\//g, '\\/')}"`));
  assert.match(checklist, new RegExp(`href="${target.replace(/\//g, '\\/')}"`));
});