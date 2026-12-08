#!/usr/bin/env node
/** F-042: Inline FinOps hub enquiry A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const cloud = fs.readFileSync(path.join(root, 'cloudability-alternatives.html'), 'utf8');
const aws = fs.readFileSync(path.join(root, 'aws-cost-explorer-alternatives.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(cloud, /inline_form_f042/);
assert.match(cloud, /data-ds-f042-panel/);
assert.match(cloud, /cloudabilityAlternativesInlineForm/);
assert.match(cloud, /data-ds-form-name="cloudability_alternatives_inline"/);
assert.match(cloud, /data-ds-f042-enquiry="1"/);

assert.match(aws, /inline_form_f042/);
assert.match(aws, /awsCostExplorerAlternativesInlineForm/);
assert.match(aws, /data-ds-form-name="aws_cost_explorer_alternatives_inline"/);
assert.match(aws, /data-ds-f042-enquiry="1"/);

assert.match(script, /installInlineFormAbF042/);
assert.match(script, /dsInlineFormArmF042/);
assert.match(script, /inline_form_f042_\$\{arm\}/);
assert.match(script, /DS_INLINE_FORM_F042_SESSION/);
assert.match(script, /\/cloudability-alternatives/);
assert.match(script, /\/aws-cost-explorer-alternatives/);

console.log('test-inline-form-f042.mjs: OK');