/** F-072: Scorecard post-complete focus path to optional gap form */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'ai-governance-readiness-scorecard.html'), 'utf8');

const block = script.split('// F-072: Post-complete scroll/focus to optional gap form')[1].split('// F-052:')[0];
assert.ok(block, 'F-072 block present');
assert.match(block, /scorecard_form_focus_f072_/);
assert.match(block, /dsScorecardFormFocusArmF072/);
assert.match(block, /installScorecardFormFocusF072/);
assert.match(block, /getElementById\('scReportOpt'\)/);
assert.match(block, /scorecard_form_focus_path/);
assert.match(block, /preventScroll: true/);

assert.match(html, /scorecard_form_focus_f072/);
assert.match(html, /id="scReportOpt"/);
assert.match(html, /id="scLead"/);

console.log('PASS F-072 scorecard form focus path');