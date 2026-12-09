#!/usr/bin/env node
/** V-184: No retired /solution-assessment on RFQ triage guide shared chrome */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const file = 'guides/enquiry-process-flowchart-and-rfq-triage/index.html';
const html = fs.readFileSync(path.join(root, file), 'utf8');

assert.doesNotMatch(html, /href="\/solution-assessment"/, `${file}: must not link retired /solution-assessment`);
assert.match(
  html,
  /href="\/pricing">Fixed-price services/,
  `${file}: nav dropdown must point to /pricing`,
);

console.log('test-visits-chrome-v184.mjs: OK');