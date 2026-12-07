import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const SECTION_ID = 'home-service-discovery';

test('homepage hero has three-service discovery module with crawlable links', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, new RegExp(`id="${SECTION_ID}"`));
  const start = html.indexOf(`id="${SECTION_ID}"`);
  const sectionEnd = html.indexOf('</nav>', start);
  assert.ok(sectionEnd > start, 'discovery nav not closed');
  const block = html.slice(start, sectionEnd);
  for (const svc of ['/cloud-ai-cost-review', '/ai-readiness-report', '/ai-workflow-pilot']) {
    assert.match(block, new RegExp(`href="${svc}"`), `missing crawlable link to ${svc} in #${SECTION_ID}`);
  }
  assert.match(block, /serp-lead/);
  assert.match(block, /24,999|24999/);
  assert.match(block, /29,999|29999/);
  assert.match(block, /74,999|74999/);
  const heroStart = html.indexOf('<section class="hero');
  const heroEnd = html.indexOf('</section>', heroStart);
  assert.ok(start > heroStart && start < heroEnd, 'discovery module should live inside homepage hero');
});