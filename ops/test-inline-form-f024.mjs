#!/usr/bin/env node
/** F-024: Inline cost-review enquiry A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const cost = fs.readFileSync(path.join(root, 'cloud-ai-cost-review.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(cost, /inline_form_f024/);
assert.match(cost, /data-ds-f024-panel/);
assert.match(cost, /costReviewInlineForm/);
assert.match(cost, /data-ds-form-name="cost_review_inline"/);
assert.match(cost, /data-ds-service-key="cost-review"/);
assert.match(cost, /name="need"/);
assert.match(script, /installInlineFormAbF024/);
assert.match(script, /dsInlineFormArmF024/);
assert.match(script, /inline_form_f024_\$\{arm\}/);
assert.match(script, /DS_INLINE_FORM_F024_SESSION/);
assert.match(script, /form\.dataset\.dsFormName/);
assert.match(script, /dataset\.dsValidateAs === 'contact'/);

console.log('test-inline-form-f024.mjs: OK');