#!/usr/bin/env node
/** F-080: Inline readiness enquiry on AI Readiness Report service page A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(root, 'ai-readiness-report.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(page, /inline_readiness_hub_f080/);
assert.match(page, /data-ds-f080-panel/);
assert.match(page, /aiReadinessReportInlineFormF080/);
assert.match(page, /data-ds-form-name="ai_readiness_report_inline"/);
assert.match(page, /data-ds-f080-enquiry="1"/);
assert.match(page, /id="ai-readiness-report-enquiry-f080"/);

const heroSlice = page.slice(0, page.indexOf('What you get'));
assert.doesNotMatch(heroSlice, /data-ds-f080-panel/);

assert.match(script, /installInlineFormAbF080/);
assert.match(script, /dsInlineReadinessHubArmF080/);
assert.match(script, /inline_readiness_hub_f080_\$\{arm\}/);
assert.match(script, /DS_INLINE_READINESS_HUB_F080_SESSION/);
assert.match(script, /\/ai-readiness-report/);
assert.match(script, /data-ds-f080-enquiry="1"/);

console.log('test-inline-readiness-hub-f080.mjs: OK');