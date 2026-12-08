#!/usr/bin/env node
/** F-055: Contact service confirmation chip A/B from ?service= */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const contact = read('contact.html');
const script = read('script.js');
const css = read('services.css');

assert.match(contact, /contact_service_chip_f055/);
assert.match(script, /installContactServiceChipF055/);
assert.match(script, /DS_SERVICE_CHIP_META_F055/);
assert.match(script, /contact_service_chip_f055_\$\{arm\}/);
assert.match(script, /dsContactServiceChipArmF055/);
assert.match(script, /DS_PAID_CONTACT_SERVICE_KEYS/);
assert.match(script, /contact-service-chip-f055/);
assert.match(css, /\.contact-service-chip-f055/);
assert.match(css, /\.contact-service-chip-change/);

console.log('test-contact-service-chip-f055.mjs: OK');