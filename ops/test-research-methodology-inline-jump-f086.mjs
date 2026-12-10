/** F-086: Methodology section to F-082 inline jump on FinOps export research */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const page = read('research/finops-export-review-scope-2026/index.html');
const script = read('script.js');

assert.match(page, /data-ds-f086-cue/);
assert.match(page, /data-ds-f086-jump="1"/);
assert.match(page, /finops-export-scope-enquiry-f082/);
assert.match(script, /installResearchMethodologyInlineJumpF086/);
assert.match(script, /research_methodology_f086_\$\{arm\}/);
assert.match(script, /click_research_methodology_inline_jump/);
assert.ok(SIGNAL_EVENTS.has('click_research_methodology_inline_jump'));

console.log('test-research-methodology-inline-jump-f086.mjs: OK');