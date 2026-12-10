/** F-085: V-208 main-query answer to F-054 inline jump on governance checklist */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const page = read('proof-assets/responsible-ai-governance-checklist.html');
const script = read('script.js');

assert.match(page, /data-ds-f085-cue/);
assert.match(page, /data-ds-f085-jump="1"/);
assert.match(page, /governance-checklist-enquiry-f054/);
assert.match(script, /installChecklistMainqueryInlineJumpF085/);
assert.match(script, /checklist_mainquery_jump_f085_\$\{arm\}/);
assert.match(script, /click_checklist_mainquery_inline_jump/);
assert.ok(SIGNAL_EVENTS.has('click_checklist_mainquery_inline_jump'));

console.log('test-checklist-mainquery-inline-jump-f085.mjs: OK');