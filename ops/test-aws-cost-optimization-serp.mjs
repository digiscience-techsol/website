import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const file = 'aws-cost-optimization.html';

test('AWS cost optimization page has hero serp-lead and billing-export meta hook', () => {
  const html = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const mainOpen = html.indexOf('<main');
  const heroSlice = html.slice(mainOpen, html.indexOf('<h2', mainOpen));
  assert.match(heroSlice, /class="serp-lead"/);
  assert.match(
    html,
    /meta name="description" content="[^"]*AWS cost optimization[^"]*billing-export[^"]*24,999 \/ \$499/i,
  );
  assert.match(html, /aws-cost-optimization-faq/);
  const faqBlock = html.slice(
    html.indexOf('id="aws-cost-optimization-faq"'),
    html.indexOf('<h2>Related</h2>'),
  );
  assert.match(faqBlock, /class="serp-lead"/);
  assert.match(faqBlock, /Is DigiScience an AWS cost optimization platform/i);
  const costReviewLinks = html.match(/href="\/cloud-ai-cost-review"/g) || [];
  assert.ok(costReviewLinks.length >= 4, 'expected multiple crawlable links to /cloud-ai-cost-review');
});