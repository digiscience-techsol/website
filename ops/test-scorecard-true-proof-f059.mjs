/** F-059: Compact true-proof card on scorecard result panel (before optional email) */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'ai-governance-readiness-scorecard.html'), 'utf8');

const block = script.split('// F-059: Compact F-011 true-proof card on scorecard result')[1].split('// F-052:')[0];
assert.ok(block, 'F-059 block present');
assert.match(block, /scorecard_true_proof_f059_/);
assert.match(block, /installScorecardTrueProofF059/);
assert.match(block, /dsScorecardTrueProofArmF059/);
assert.match(block, /scTrueProofF059/);
assert.match(block, /click_proof_asset/);
assert.match(block, /getElementById\('scReportOpt'\)/);
assert.match(block, /DS_BENCHMARK_URL/);
assert.match(block, /DS_SAMPLE_URL/);

assert.match(html, /scorecard_true_proof_f059/);
assert.match(html, /ds-gate-marker:\s*scorecard_true_proof_f059/);
assert.match(html, /sc-true-proof-f059/);
assert.match(html, /id="scReportOpt"/);

console.log('PASS F-059 scorecard true-proof card');