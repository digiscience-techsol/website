/** F-051: FinOps alternatives hubs priced enquiry sticky A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const cloud = fs.readFileSync(path.join(root, 'cloudability-alternatives.html'), 'utf8');
const aws = fs.readFileSync(path.join(root, 'aws-cost-explorer-alternatives.html'), 'utf8');
const leadkit = fs.readFileSync(path.join(root, 'functions/_lib/leadkit.js'), 'utf8');

const block = script.split('// F-051: Priced cost-review sticky')[1].split('const dsFinopsContext')[0];
assert.ok(block, 'F-051 alt sticky block present');
assert.match(block, /DS_ALT_STICKY_F051_PATHS/);
assert.match(block, /alt_sticky_f051_/);
assert.match(script, /ctx\.kind = 'alt_finops'/);
assert.match(script, /altStickyEnquiry: true/);
assert.match(script, /click_alt_sticky_enquiry/);
assert.match(leadkit, /click_alt_sticky_enquiry/);
assert.match(cloud, /alt_sticky_f051/);
assert.match(aws, /alt_sticky_f051/);

console.log('PASS F-051 alt sticky');