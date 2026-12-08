/** F-049: post-estimator honest enquiry → /contact?service=cost-review */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'cloud-waste-triage.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'assets/cloud-waste-triage.js'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(html, /waste_estimator_f049/);
assert.match(js, /cwt-enquiry-contact/);
assert.match(js, /\/contact\?service=cost-review#lead-form/);
assert.match(js, /click_waste_estimator_enquiry/);
assert.match(js, /billing export only/i);
assert.match(script, /click_waste_estimator_enquiry/);
assert.ok(SIGNAL_EVENTS.has('click_waste_estimator_enquiry'));

console.log('PASS F-049 waste estimator enquiry CTA');