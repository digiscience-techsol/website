import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const file = 'aws-cost-explorer-alternatives.html';

test('AWS Cost Explorer alternatives V-205: first-screen verdict, table, when-SaaS-wins, vendor docs', () => {
  const html = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  assert.match(html, /id="aws-ce-verdict-first-screen"/);
  assert.match(html, /id="when-finops-saas-wins"/);
  assert.match(html, /When a FinOps SaaS platform wins/i);
  assert.match(html, /Checked 9 December 2026/);
  const block = html.slice(
    html.indexOf('id="aws-ce-comparison-block"'),
    html.indexOf('id="when-finops-saas-wins"'),
  );
  assert.match(block, /<table[^>]*id="finops-alternatives-compared"/);
  assert.match(block, /Stay on Cost Explorer/);
  assert.match(block, /FinOps and cloud cost platforms/);
  const vendorDocLinks = block.match(/href="https:\/\/(docs\.aws\.amazon\.com|opencost\.io)[^"]+"/g) || [];
  assert.ok(vendorDocLinks.length >= 3, `expected ≥3 vendor doc links in comparison block, got ${vendorDocLinks.length}`);
});