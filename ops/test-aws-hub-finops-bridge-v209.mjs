import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const hub = readFileSync(new URL('../aws-cost-optimization.html', import.meta.url), 'utf8');
const research = '/research/finops-export-review-scope-2026/';
const offer = '/cloud-ai-cost-review';

test('AWS hub V-209: contextual crawl links to research + cost review in main', () => {
  assert.match(hub, /id="aws-cost-optimization-finops-research-bridge"/);
  const main = hub.split('<h2>Related</h2>')[0];
  const researchInMain = (main.match(new RegExp(`href="${research.replace(/\//g, '\\/')}"`, 'g')) || [])
    .length;
  const offerInMain = (main.match(new RegExp(`href="${offer}"`, 'g')) || []).length;
  assert.ok(researchInMain >= 2, `expected ≥2 research hrefs in main, got ${researchInMain}`);
  assert.ok(offerInMain >= 2, `expected ≥2 cost-review hrefs in main, got ${offerInMain}`);
  assert.match(main, /billing export review scope matrix/i);
  assert.match(main, /Cloud &amp; AI Cost Review/);
});