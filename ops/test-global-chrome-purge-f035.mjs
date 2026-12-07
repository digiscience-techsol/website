#!/usr/bin/env node
/** F-035 / V-020: retired /solution-assessment must not appear in shared header/footer chrome */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const retired = /href="\/solution-assessment"/;

function chromeOf(file) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const parts = [];
  const hdr = html.match(/<header class="topbar">[\s\S]*?<\/header>/);
  const ftr = html.match(/<footer class="footer">[\s\S]*?<\/footer>/);
  if (hdr) parts.push(hdr[0]);
  if (ftr) parts.push(ftr[0]);
  return parts.join('\n');
}

const funnelPages = [
  'index.html',
  'contact.html',
  'pricing.html',
  'cloud-ai-cost-review.html',
  'ai-readiness-report.html',
  'ai-workflow-pilot.html',
  'rbi-free-ai-implementation-checklist.html',
];

for (const file of funnelPages) {
  const chrome = chromeOf(file);
  assert.doesNotMatch(chrome, retired, `${file} header/footer must not link retired /solution-assessment`);
}

const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const contact = fs.readFileSync(path.join(root, 'contact.html'), 'utf8');
assert.match(index, /chrome_purge_v020_f035/);
assert.match(contact, /chrome_purge_v020_f035/);

console.log('test-global-chrome-purge-f035.mjs: OK');