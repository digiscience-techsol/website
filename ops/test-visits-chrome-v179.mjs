#!/usr/bin/env node
/** V-179: No retired /solution-assessment on RBI + DPDP free resource templates */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');

const files = [
  'rbi-free-ai-implementation-checklist.html',
  'dpdp-rules-ai-compliance-nbfc.html',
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

console.log('test-visits-chrome-v179.mjs: OK');