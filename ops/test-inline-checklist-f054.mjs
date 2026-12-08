#!/usr/bin/env node
/** F-054: Inline readiness enquiry on governance checklist A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(root, 'proof-assets/responsible-ai-governance-checklist.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(page, /inline_checklist_f054/);
assert.match(page, /data-ds-f054-panel/);
assert.match(page, /governanceChecklistInlineForm/);
assert.match(page, /data-ds-form-name="governance_checklist_inline"/);
assert.match(page, /data-ds-f054-enquiry="1"/);
assert.match(page, /id="governance-checklist-enquiry-f054"/);

assert.match(script, /installInlineFormAbF054/);
assert.match(script, /dsInlineChecklistArmF054/);
assert.match(script, /inline_checklist_f054_\$\{arm\}/);
assert.match(script, /DS_INLINE_CHECKLIST_F054_SESSION/);
assert.match(script, /\/proof-assets\/responsible-ai-governance-checklist/);

console.log('test-inline-checklist-f054.mjs: OK');