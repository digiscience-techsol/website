/** F-073: Scorecard optional-email priced service bridge chips */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'ai-governance-readiness-scorecard.html'), 'utf8');

const block = script.split('// F-073: Priced readiness/cost chips after optional gap-report email step')[1].split('// F-052:')[0];
assert.ok(block, 'F-073 block present');
assert.match(block, /scorecard_email_bridge_f073_/);
assert.match(block, /click_scorecard_email_bridge/);
assert.match(block, /ai-readiness-report/);
assert.match(block, /cost-review/);
assert.match(block, /getElementById\('scReportOpt'\)/);
assert.match(script, /click_scorecard_email_bridge: 'click_scorecard_email_bridge'/);
assert.ok(SIGNAL_EVENTS.has('click_scorecard_email_bridge'));
assert.match(html, /sc-bridge-f073/);
assert.match(html, /scorecard_email_bridge_f073/);

console.log('PASS F-073 scorecard optional-email bridge');