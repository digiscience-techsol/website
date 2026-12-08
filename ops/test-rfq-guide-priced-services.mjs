import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const guide = 'guides/enquiry-process-flowchart-and-rfq-triage/index.html';

test('RFQ triage guide has priced-services module and crawlable links to three service URLs', () => {
  const html = readFileSync(new URL(`../${guide}`, import.meta.url), 'utf8');
  assert.match(html, /class="serp-lead"/);
  assert.match(html, /meta name="description" content="[^"]*6-stage B2B RFQ triage[^"]*fixed-price Pilot/);
  assert.match(html, /id="rfq-guide-priced-services"/);
  for (const svc of ['/cloud-ai-cost-review', '/ai-readiness-report', '/ai-workflow-pilot']) {
    assert.ok(
      (html.match(new RegExp(`href="${svc}"`, 'g')) || []).length >= 2,
      `expected multiple crawlable links to ${svc} in RFQ triage guide`,
    );
  }
  const section = html.slice(
    html.indexOf('id="rfq-guide-priced-services"'),
    html.indexOf('</section>', html.indexOf('id="rfq-guide-priced-services"')) + 10,
  );
  assert.match(section, /24,999|24999/);
  assert.match(section, /29,999|29999/);
  assert.match(section, /74,999|74999/);
  assert.match(html, /href="\/guides\/aws-cost-audit-checklist\/"/);
  const checklistLinks = html.match(/href="\/guides\/aws-cost-audit-checklist\/"/g) || [];
  assert.ok(
    checklistLinks.length >= 2,
    'expected multiple crawlable links to aws-cost-audit-checklist from RFQ triage guide',
  );
});