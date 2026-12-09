/** F-058: Below-submit trust line on scorecard optional gap-report form */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'ai-governance-readiness-scorecard.html'), 'utf8');

const block = script.split('// F-058: Compact below-submit trust on scorecard optional gap-report form')[1].split('// F-052:')[0];
assert.ok(block, 'F-058 block present');
assert.match(block, /scorecard_submit_trust_f058_/);
assert.match(block, /installScorecardSubmitTrustF058/);
assert.match(block, /dsScorecardSubmitTrustArmF058/);
assert.match(block, /sc-submit-trust-f058/);
assert.match(block, /getElementById\('scLead'\)/);
assert.match(block, /DS_TRUST_PURPOSE\.scorecard_lead_form/);
assert.match(block, /href="\/privacy"/);

assert.match(html, /scorecard_submit_trust_f058/);
assert.match(html, /ds-gate-marker:\s*scorecard_submit_trust_f058/);
assert.match(html, /sc-submit-trust-f058/);
assert.match(html, /id="scLead"/);

console.log('PASS F-058 scorecard below-submit trust');