/** F-062: Scorecard optional details summary copy A/B (gap-count curiosity vs neutral) */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'ai-governance-readiness-scorecard.html'), 'utf8');

const block = script.split('// F-062: Optional gap-report <details> summary copy A/B')[1].split('// F-052:')[0];
assert.ok(block, 'F-062 block present');
assert.match(block, /scorecard_summary_f062_/);
assert.match(block, /installScorecardSummaryF062/);
assert.match(block, /dsScorecardSummaryArmF062/);
assert.match(block, /dsScorecardSummaryCuriosityCopyF062/);
assert.match(block, /getElementById\('scReportOpt'\)/);
assert.match(block, /details\.open/);

assert.match(html, /scorecard_summary_f062/);
assert.match(html, /ds-gate-marker:\s*scorecard_summary_f062/);
assert.match(html, /id="scReportOpt"/);
assert.match(html, /Optional: email me the one-page gap report/);

console.log('PASS F-062 scorecard optional details summary copy A/B');