#!/usr/bin/env node
/** F-037: homepage sticky → cost-review contact */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const script = read('script.js');
const homeBlock = script.split('// F-037: homepage')[1].split('// RBI FREE-AI')[0];
assert.ok(homeBlock, 'F-037 home block present');
assert.match(homeBlock, /kind: 'home'/);
assert.match(homeBlock, /contact\?service=cost-review#lead-form[\s\S]*click_service_cost-review/);

const index = read('index.html');
assert.match(index, /home_sticky_f037/);
assert.ok((index.match(/contact\?service=cost-review#lead-form/g) || []).length >= 2, 'hero CTAs use cost-review');

console.log('test-home-sticky-f037.mjs: OK');