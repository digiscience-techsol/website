#!/usr/bin/env node
/** F-075: Contact service chip → focus first empty required field */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const contact = read('contact.html');
const script = read('script.js');

assert.match(contact, /contact_chip_focus_f075/);
assert.match(script, /installContactChipFocusF075/);
assert.match(script, /dsContactChipFocusArmF075/);
assert.match(script, /contact_chip_focus_f075_\$\{arm\}/);
assert.match(script, /dsFirstEmptyRequiredFieldF075/);
assert.match(script, /contact_chip_focus_path/);
assert.match(script, /dsContactChipFocusArmF075\(\) !== 'focus'/);

console.log('test-contact-chip-focus-f075.mjs: OK');