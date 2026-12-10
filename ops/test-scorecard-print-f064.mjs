/** F-064: scorecard Print/PDF click instrumentation */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'ai-governance-readiness-scorecard.html'), 'utf8');

assert.match(script, /scorecard_print_click: 'scorecard_print_click'/);
assert.ok(SIGNAL_EVENTS.has('scorecard_print_click'));
assert.match(html, /dsTrackEvent\('scorecard_print_click'/);
assert.match(html, /getElementById\('scPrint'\)/);
assert.match(html, /window\.print\(\)/);

console.log('PASS F-064 scorecard_print_click');