/** F-057: Scorecard band-routed primary priced CTA */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

const block = script.split('// F-057: Band-matched primary priced enquiry CTA')[1].split('// F-052:')[0];
assert.ok(block, 'F-057 block present');
assert.match(block, /scorecard_band_cta_f057_/);
assert.match(block, /dsScorecardBandCtaArmF057/);
assert.match(block, /click_scorecard_band_service/);
assert.match(block, /ai-readiness-report/);
assert.match(block, /ai-workflow-pilot/);
assert.match(block, /cost-review/);
assert.match(block, /getElementById\('scBook'\)/);

assert.match(script, /click_scorecard_band_service: 'click_scorecard_band_service'/);
assert.ok(SIGNAL_EVENTS.has('click_scorecard_band_service'));

console.log('PASS F-057 scorecard band-routed CTA');