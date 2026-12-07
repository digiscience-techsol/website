#!/usr/bin/env node
/** F-032: Inline workflow-pilot enquiry A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(root, 'ai-workflow-pilot.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(page, /inline_form_f032/);
assert.match(page, /data-ds-f032-panel/);
assert.match(page, /workflowPilotInlineForm/);
assert.match(page, /data-ds-form-name="workflow_pilot_inline"/);
assert.match(page, /data-ds-service-key="ai-workflow-pilot"/);
assert.match(page, /name="need"/);
assert.match(script, /installInlineFormAbF032/);
assert.match(script, /dsInlineFormArmF032/);
assert.match(script, /inline_form_f032_\$\{arm\}/);
assert.match(script, /DS_INLINE_FORM_F032_SESSION/);

console.log('test-inline-form-f032.mjs: OK');