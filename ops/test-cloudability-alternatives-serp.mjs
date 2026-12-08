import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const file = 'cloudability-alternatives.html';

test('Cloudability alternatives page has hero serp-lead and export-audit meta hook', () => {
  const html = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const mainOpen = html.indexOf('<main');
  const heroSlice = html.slice(mainOpen, html.indexOf('<h2', mainOpen));
  assert.match(heroSlice, /class="serp-lead"/);
  assert.doesNotMatch(heroSlice, /data-ds-f042-panel/);
  assert.match(
    html,
    /meta name="description" content="[^"]*Cloudability alternatives[^"]*billing-export|export[^"]*24,999 \/ \$499/,
  );
  assert.match(html, /id="finops-alternatives-faq"/);
  const faqBlock = html.slice(
    html.indexOf('id="finops-alternatives-faq"'),
    html.indexOf('<h2>Related</h2>'),
  );
  assert.match(faqBlock, /class="serp-lead"/);
  const costReviewLinks = html.match(/href="\/cloud-ai-cost-review"/g) || [];
  assert.ok(costReviewLinks.length >= 4, 'expected multiple crawlable links to /cloud-ai-cost-review');
});