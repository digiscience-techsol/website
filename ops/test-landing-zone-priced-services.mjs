import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const guide = 'guides/azure-aws-ai-landing-zone-readiness/index.html';

test('landing zone guide has priced-services module and crawlable links to three service URLs', () => {
  const html = readFileSync(new URL(`../${guide}`, import.meta.url), 'utf8');
  assert.match(html, /id="landing-zone-guide-priced-services"/);
  for (const svc of ['/cloud-ai-cost-review', '/ai-readiness-report', '/ai-workflow-pilot']) {
    assert.ok(
      (html.match(new RegExp(`href="${svc}"`, 'g')) || []).length >= 2,
      `expected multiple crawlable links to ${svc} in landing zone guide`,
    );
  }
  const section = html.slice(
    html.indexOf('id="landing-zone-guide-priced-services"'),
    html.indexOf('</section>', html.indexOf('id="landing-zone-guide-priced-services"')) + 10,
  );
  assert.match(section, /24,999|24999/);
  assert.match(section, /29,999|29999/);
  assert.match(section, /74,999|74999/);
});