#!/usr/bin/env node
/** V-148/V-154: No retired /solution-assessment in shared chrome on money pages */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');

const files = [
  'proof-assets/responsible-ai-governance-checklist.html',
  'cloud-ai-cost-review.html',
  'pricing.html',
  'ai-readiness-report.html',
  'ai-workflow-pilot.html',
];

for (const file of files) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  assert.doesNotMatch(html, /href="\/solution-assessment"/, `${file}: must not link retired /solution-assessment`);
  assert.match(
    html,
    /href="\/pricing">Fixed-price services/,
    `${file}: nav dropdown must point to /pricing`,
  );
}

console.log('test-visits-chrome-v148.mjs: OK');