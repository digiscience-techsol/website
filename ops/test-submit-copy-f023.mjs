#!/usr/bin/env node
/** F-023: Contact submit button copy A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const contact = fs.readFileSync(path.join(root, 'contact.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(contact, /submit_copy_f023/);
assert.match(contact, />Submit enquiry</);
assert.match(script, /installSubmitCopyAbF023/);
assert.match(script, /dsSubmitCopyArmF023/);
assert.match(script, /submit_copy_f023_\$\{arm\}/);
assert.match(script, /Send my enquiry/);
assert.match(script, /Submit enquiry/);
assert.match(script, /DS_SUBMIT_COPY_F023_SESSION/);
assert.match(script, /dsTrackingOptedOut\(\)\) return 'submit'/);

console.log('test-submit-copy-f023.mjs: OK');