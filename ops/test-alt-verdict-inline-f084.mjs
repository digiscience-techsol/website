/** F-084: Verdict-to-inline cue on AWS Cost Explorer alternatives */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const aws = read('aws-cost-explorer-alternatives.html');
const script = read('script.js');

assert.match(aws, /alt_verdict_inline_f084/);
assert.match(aws, /data-ds-f084-cue/);
assert.match(aws, /data-ds-f084-jump="1"/);
assert.match(aws, /#aws-cost-explorer-enquiry-f042/);

assert.match(script, /installAltVerdictInlineF084/);
assert.match(script, /alt_verdict_inline_f084_\$\{arm\}/);
assert.match(script, /dsAltVerdictInlineArmF084/);
assert.match(script, /click_alt_verdict_inline_jump/);
assert.ok(SIGNAL_EVENTS.has('click_alt_verdict_inline_jump'));

console.log('test-alt-verdict-inline-f084.mjs: OK');