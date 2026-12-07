#!/usr/bin/env node
/** F-022: Baymard-style required (*) vs optional marking on contact + quick_need */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const contact = fs.readFileSync(path.join(root, 'contact.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
const pricing = fs.readFileSync(path.join(root, 'pricing.html'), 'utf8');

assert.match(contact, /field_marks_f022/);
assert.match(contact, /class="ds-field-legend"/);
assert.match(contact, /ds-field-mark-required[^>]*>\*<\/span>[\s\S]*name="name"/);
assert.match(contact, /ds-field-mark-optional[^>]*>\(optional\)<\/span>[\s\S]*name="company"/);

assert.match(script, /installFieldRequirementMarksF022/);
assert.match(script, /form\[data-quick-form\]/);
assert.match(script, /field_marks_f022/);
assert.match(script, /ds-field-mark-required/);

assert.match(css, /\.ds-field-legend/);
assert.match(css, /\.ds-field-mark-required/);

assert.match(pricing, /data-quick-form/);

console.log('test-field-marks-f022.mjs: OK');