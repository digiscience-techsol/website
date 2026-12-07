#!/usr/bin/env node
/** F-026: Progressive profiling light — localStorage prefill + 2nd form_start expands optional block */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(script, /installProgressiveProfilingLightF026/);
assert.match(script, /pp_light_f026_\$\{arm\}/);
assert.match(script, /DS_PP_LIGHT_F026_SESSION/);
assert.match(script, /DS_PP_LIGHT_F026_KEY/);
assert.match(script, /details\.optional-intake/);
assert.match(script, /__dsPpLightF026Save/);
assert.match(script, /dsPpLightF026OnFormStart/);
assert.match(script, /dsTrackingOptedOut\(\)\) return 'off'/);

console.log('test-pp-light-f026.mjs: OK');