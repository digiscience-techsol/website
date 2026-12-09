#!/usr/bin/env node
/** F-060: No retired /solution-assessment on governance scorecard (nav, post-result copy, footer) */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const file = 'ai-governance-readiness-scorecard.html';
const html = fs.readFileSync(path.join(root, file), 'utf8');

assert.doesNotMatch(html, /href="\/solution-assessment"/, `${file}: must not link retired /solution-assessment`);
assert.match(
  html,
  /href="\/pricing">Fixed-price services/,
  `${file}: nav dropdown must point to /pricing`,
);
assert.match(
  html,
  /href="\/ai-readiness-report">AI Readiness Report/,
  `${file}: post-result copy must point to AI Readiness Report`,
);

console.log('test-scorecard-chrome-f060.mjs: OK');