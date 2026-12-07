#!/usr/bin/env node
/** F-021: contact need field is single-line input, not textarea */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const contact = fs.readFileSync(path.join(root, 'contact.html'), 'utf8');

assert.match(contact, /need_singleline_f021/);
assert.match(contact, /name="businessProblem"[^>]*maxlength="300"/);
assert.ok(/<input[^>]*name="businessProblem"[^>]*>/.test(contact) && /<input[^>]*type="text"[^>]*name="businessProblem"/.test(contact));
assert.doesNotMatch(contact, /<textarea[^>]*name="businessProblem"/);

console.log('test-need-singleline-f021.mjs: OK');