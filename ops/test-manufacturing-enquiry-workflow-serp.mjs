import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const guide = 'guides/manufacturing-enquiry-workflow/index.html';

test('Manufacturing enquiry workflow guide has SERP pack aligned with F-076 enquiry path', () => {
  const html = readFileSync(new URL(`../${guide}`, import.meta.url), 'utf8');
  assert.match(html, /class="serp-lead"/);
  assert.match(html, /<title>Manufacturing RFQ Enquiry Workflow: Intake to Quote \| DigiScience<\/title>/);
  assert.match(
    html,
    /meta name="description" content="[^"]*Manufacturing RFQ enquiry workflow[^"]*5-step intake-to-quote[^"]*synthetic triage/,
  );
  assert.match(html, /data-ds-manufacturing-guide-enquiry="1"/);
  assert.match(html, /manufacturing_guide_f076/);
  const heroSlice = html.slice(html.indexOf('page-hero'), html.indexOf('</section>', html.indexOf('page-hero')) + 10);
  assert.match(heroSlice, /href="\/contact\?service=cost-review#lead-form"/);
  assert.match(html, /"dateModified":"2026-12-09"/);
});