#!/usr/bin/env node
/** F-030: Inline readiness-report enquiry A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(root, 'ai-readiness-report.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(page, /inline_form_f030/);
assert.match(page, /data-ds-f030-panel/);
assert.match(page, /readinessReportInlineForm/);
assert.match(page, /data-ds-form-name="readiness_report_inline"/);
assert.match(page, /data-ds-service-key="ai-readiness-report"/);
assert.match(page, /name="need"/);
assert.match(script, /installInlineFormAbF030/);
assert.match(script, /dsInlineFormArmF030/);
assert.match(script, /inline_form_f030_\$\{arm\}/);
assert.match(script, /DS_INLINE_FORM_F030_SESSION/);

console.log('test-inline-form-f030.mjs: OK');