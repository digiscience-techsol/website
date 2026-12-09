#!/usr/bin/env node
/** F-082: Inline cost-review enquiry on FinOps export scope research page A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(
  path.join(root, 'research/finops-export-review-scope-2026/index.html'),
  'utf8'
);
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(page, /inline_research_f082/);
assert.match(page, /data-ds-f082-panel/);
assert.match(page, /finopsExportScopeInlineFormF082/);
assert.match(page, /data-ds-form-name="finops_export_scope_inline"/);
assert.match(page, /data-ds-f082-enquiry="1"/);
assert.match(page, /id="finops-export-scope-enquiry-f082"/);

const heroSlice = page.slice(0, page.indexOf('id="matrix"'));
assert.doesNotMatch(heroSlice, /data-ds-f082-panel/);

assert.match(script, /installInlineFormAbF082/);
assert.match(script, /dsInlineResearchArmF082/);
assert.match(script, /inline_research_f082_\$\{arm\}/);
assert.match(script, /DS_INLINE_RESEARCH_F082_SESSION/);
assert.match(script, /\/research\/finops-export-review-scope-2026/);
assert.match(script, /data-ds-f082-enquiry="1"/);

console.log('test-inline-research-f082.mjs: OK');